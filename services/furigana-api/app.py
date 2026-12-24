"""日语歌词振假名（Furigana）微服务

基于 fugashi (MeCab + UniDic-lite) 分词，支持：
- 精准前后缀送假名剥离（仅对汉字标注假名）
- 非日语行/中文翻译防误标
- 用户自定义读音覆盖 (data/furigana-overrides.json)
- SQLite 本地持久化缓存 (data/furigana_cache.db)
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sqlite3
import tempfile
import threading
import time
from pathlib import Path
from typing import Any

import fugashi
import jaconv
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parents[2]
DATA_DIR = Path(os.environ.get("WEBNCM_DATA_DIR", str(BASE_DIR / "data")))
DATA_DIR.mkdir(parents=True, exist_ok=True)

DB_PATH = DATA_DIR / "furigana_cache.db"
OVERRIDES_PATH = DATA_DIR / "furigana-overrides.json"

if not OVERRIDES_PATH.exists():
    OVERRIDES_PATH.write_text("{}\n", encoding="utf-8")

# 汉字（含迭代符号々〆ヵヶ）与假名正则
KANJI_RE = re.compile(r"[\u4e00-\u9fff々〆ヵヶ]")
KANA_CHAR_RE = re.compile(r"[\u3040-\u309f\u30a0-\u30ff]")
KANA_OR_JP_RE = re.compile(r"[\u3040-\u30ff]")
ASCII_WORD_RE = re.compile(r"^[A-Za-z0-9\s'\".,!?;:()\[\]{}<>~`@#$%^&*+=|\\/\-_]+$")
# 日语歌曲中常见的纯中文制作人员/提示行（不含假名时避免误标日语假名）
CREDIT_LINE_RE = re.compile(
    r"^\s*(?:作词|作曲|编曲|词|曲|词曲|制作人?|执行制作|联合制作|配唱制作|监制|策划|统筹|出品人?|出品|发行|制作|"
    r"混音|母带|录音|缩混|声乐|和声|吉他|贝斯|木吉他|电吉他|钢琴|键盘|弦乐|鼓|打击乐|合成器|编写|采样|"
    r"翻译|校对|时间轴|轴|歌词|鸣谢|演唱|原唱|翻唱|歌手|艺人|艺术家|OP|SP)\s*[:：]"
)
INSTRUMENTAL_CN_RE = re.compile(r"^\s*纯音乐[，,、。\s]*请欣赏\s*$")
OVERRIDES_LOCK = threading.Lock()
MAX_OVERRIDES_COUNT = 5000
MAX_OVERRIDE_LEN = 64

app = FastAPI(title="WebNCM Furigana API", version="1.0.0")
tagger = fugashi.Tagger()


def init_db() -> None:
    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS furigana_cache (
                cache_key TEXT PRIMARY KEY,
                payload TEXT NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """
        )
        conn.commit()


init_db()


def load_overrides() -> tuple[dict[str, str], int]:
    try:
        with OVERRIDES_LOCK:
            st = OVERRIDES_PATH.stat()
            mtime = int(st.st_mtime_ns)
            raw = json.loads(OVERRIDES_PATH.read_text(encoding="utf-8"))
        if isinstance(raw, dict):
            return {str(k): str(v) for k, v in raw.items() if k and v}, mtime
    except Exception:
        pass
    return {}, 0


def save_overrides(raw: dict[str, Any]) -> tuple[dict[str, str], int]:
    if not isinstance(raw, dict):
        raise HTTPException(status_code=400, detail="overrides must be an object")
    if len(raw) > MAX_OVERRIDES_COUNT:
        raise HTTPException(
            status_code=400,
            detail=f"too many overrides (max {MAX_OVERRIDES_COUNT})",
        )

    cleaned: dict[str, str] = {}
    for k, v in raw.items():
        if not isinstance(k, str) or not isinstance(v, str):
            raise HTTPException(
                status_code=400,
                detail="override keys and values must be strings",
            )
        ck = k.strip()
        cv = v.strip()
        if not ck or not cv:
            continue
        if len(ck) > MAX_OVERRIDE_LEN or len(cv) > MAX_OVERRIDE_LEN:
            raise HTTPException(
                status_code=400,
                detail=f"override key/value too long (max {MAX_OVERRIDE_LEN} chars)",
            )
        cleaned[ck] = cv

    payload = json.dumps(cleaned, ensure_ascii=False, indent=2) + "\n"
    with OVERRIDES_LOCK:
        fd, tmp_path = tempfile.mkstemp(
            dir=str(DATA_DIR),
            prefix=".furigana-overrides-",
            suffix=".tmp",
        )
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(payload)
            os.replace(tmp_path, OVERRIDES_PATH)
        except Exception:
            try:
                os.unlink(tmp_path)
            except OSError:
                pass
            raise
        mtime = int(OVERRIDES_PATH.stat().st_mtime_ns)
    return cleaned, mtime


def to_hiragana(text: str) -> str:
    """片假名转平假名，保留长音符号并做基础清洗。"""
    if not text or text == "*":
        return ""
    return jaconv.kata2hira(text.strip())


def split_okurigana(surface: str, reading_hira: str) -> list[dict[str, str]]:
    """对含汉字的词做前后缀送假名剥离，并对齐中间假名片段。

    例:
      ("食べる", "たべる")     -> [{"text": "食", "ruby": "た"}, {"text": "べる"}]
      ("お姉さん", "おねえさん") -> [{"text": "お"}, {"text": "姉", "ruby": "ねえ"}, {"text": "さん"}]
      ("思い出す", "おもいだす") -> [{"text": "思", "ruby": "おも"}, {"text": "い"}, {"text": "出", "ruby": "だ"}, {"text": "す"}]
    """
    if not KANJI_RE.search(surface):
        return [{"text": surface}]
    if not reading_hira:
        return [{"text": surface}]

    surface_hira = to_hiragana(surface)
    if surface_hira == reading_hira:
        return [{"text": surface}]

    # 1) 剥离公共前缀（假名部分）
    prefix_len = 0
    max_prefix = min(len(surface_hira), len(reading_hira))
    while prefix_len < max_prefix and not KANJI_RE.match(surface[prefix_len]) and surface_hira[prefix_len] == reading_hira[prefix_len]:
        prefix_len += 1

    # 2) 剥离公共后缀（假名部分）
    suffix_len = 0
    rem_s = len(surface_hira) - prefix_len
    rem_r = len(reading_hira) - prefix_len
    while (
        suffix_len < min(rem_s, rem_r)
        and not KANJI_RE.match(surface[len(surface) - 1 - suffix_len])
        and surface_hira[len(surface_hira) - 1 - suffix_len] == reading_hira[len(reading_hira) - 1 - suffix_len]
    ):
        suffix_len += 1

    tokens: list[dict[str, str]] = []
    if prefix_len > 0:
        tokens.append({"text": surface[:prefix_len]})

    mid_s = surface[prefix_len : len(surface) - suffix_len if suffix_len > 0 else len(surface)]
    mid_r = reading_hira[prefix_len : len(reading_hira) - suffix_len if suffix_len > 0 else len(reading_hira)]

    # 3) 中间段如仍包含汉字与假名交替（如 思い出す），尝试按假名锚点拆开
    if mid_s and mid_r and KANJI_RE.search(mid_s) and KANA_CHAR_RE.search(mid_s):
        parts = re.findall(r"[\u4e00-\u9fff々〆ヵヶ]+|[^\u4e00-\u9fff々〆ヵヶ]+", mid_s)
        pattern_parts: list[str] = []
        is_kanji_flags: list[bool] = []
        for part in parts:
            if KANJI_RE.search(part):
                pattern_parts.append(r"(.+?)")
                is_kanji_flags.append(True)
            else:
                pattern_parts.append(f"({re.escape(to_hiragana(part))})")
                is_kanji_flags.append(False)
        anchored = re.fullmatch("".join(pattern_parts), mid_r)
        if anchored:
            groups = anchored.groups()
            for part, is_k, grp in zip(parts, is_kanji_flags, groups):
                if is_k and grp:
                    tokens.append({"text": part, "ruby": grp})
                else:
                    tokens.append({"text": part})
        else:
            tokens.append({"text": mid_s, "ruby": mid_r})
    elif mid_s:
        if KANJI_RE.search(mid_s) and mid_r:
            tokens.append({"text": mid_s, "ruby": mid_r})
        else:
            tokens.append({"text": mid_s})

    if suffix_len > 0:
        tokens.append({"text": surface[len(surface) - suffix_len :]})

    return tokens


def apply_overrides_to_line(line: str, overrides: dict[str, str]) -> list[tuple[str, str | None]]:
    """按最长键优先匹配用户自定义读音覆盖，返回 [(text, override_ruby_or_None), ...]。"""
    if not overrides:
        return [(line, None)]
    keys = sorted(overrides.keys(), key=len, reverse=True)
    pattern = re.compile("|".join(re.escape(k) for k in keys))
    segments: list[tuple[str, str | None]] = []
    pos = 0
    for m in pattern.finditer(line):
        if m.start() > pos:
            segments.append((line[pos : m.start()], None))
        matched = m.group(0)
        segments.append((matched, to_hiragana(overrides[matched])))
        pos = m.end()
    if pos < len(line):
        segments.append((line[pos:], None))
    return segments


def annotate_line(line: str, overrides: dict[str, str]) -> list[dict[str, str]]:
    if not line or ASCII_WORD_RE.match(line) or not KANJI_RE.search(line):
        return [{"text": line}] if line else []
    if not KANA_OR_JP_RE.search(line) and (
        CREDIT_LINE_RE.match(line) or INSTRUMENTAL_CN_RE.match(line)
    ):
        return [{"text": line}]

    out: list[dict[str, str]] = []
    # 保留前导/尾随空白与中间空白，防止 MeCab 吞掉歌词空格
    chunks = re.split(r"(\s+)", line)
    for chunk in chunks:
        if not chunk:
            continue
        if chunk.isspace():
            out.append({"text": chunk})
            continue
        if not KANJI_RE.search(chunk):
            out.append({"text": chunk})
            continue

        for seg_text, seg_override in apply_overrides_to_line(chunk, overrides):
            if seg_override is not None:
                out.extend(split_okurigana(seg_text, seg_override))
                continue
            for word in tagger(seg_text):
                surface = word.surface
                if not surface:
                    continue
                if not KANJI_RE.search(surface):
                    out.append({"text": surface})
                    continue
                # UniDic-lite 优先取 kana（更贴近书写读音，避免把 を/は/へ 误成 お/わ/え），其次 pron
                kana = getattr(word.feature, "kana", None)
                pron = getattr(word.feature, "pron", None)
                raw_reading = kana if (kana and kana != "*") else pron
                reading = to_hiragana(raw_reading or "")
                out.extend(split_okurigana(surface, reading))

    # 合并相邻纯文本 token，减少 DOM 节点数量
    merged: list[dict[str, str]] = []
    for tok in out:
        if not tok.get("ruby") and merged and not merged[-1].get("ruby"):
            merged[-1]["text"] += tok["text"]
        else:
            merged.append(tok)
    return merged


class FuriganaRequest(BaseModel):
    songId: str = Field(default="")
    lines: list[str] = Field(default_factory=list)
    force: bool = Field(default=False)


class OverridesUpdateRequest(BaseModel):
    overrides: dict[str, str] = Field(default_factory=dict)


@app.get("/health")
def health() -> dict[str, Any]:
    return {"ok": True, "service": "furigana-api"}


@app.get("/overrides")
def get_overrides() -> dict[str, Any]:
    data, mtime = load_overrides()
    return {"ok": True, "overrides": data, "mtime": mtime}


@app.put("/overrides")
def put_overrides(req: OverridesUpdateRequest) -> dict[str, Any]:
    cleaned, mtime = save_overrides(req.overrides)
    return {"ok": True, "overrides": cleaned, "mtime": mtime}


@app.post("/furigana")
def furigana(req: FuriganaRequest) -> dict[str, Any]:
    lines = req.lines[:2000]
    overrides, overrides_mtime = load_overrides()

    joined = "\n".join(lines)
    is_japanese = bool(req.force or KANA_OR_JP_RE.search(joined))

    if not is_japanese:
        return {
            "cached": False,
            "isJapanese": False,
            "results": [[{"text": line}] if line else [] for line in lines],
        }

    overrides_sig = hashlib.sha1(
        json.dumps(overrides, ensure_ascii=False, sort_keys=True).encode("utf-8")
    ).hexdigest()[:12]
    key_src = f"v2|{req.songId}|{int(req.force)}|{overrides_mtime}|{overrides_sig}|{joined}"
    cache_key = hashlib.sha256(key_src.encode("utf-8")).hexdigest()

    with sqlite3.connect(DB_PATH) as conn:
        row = conn.execute(
            "SELECT payload FROM furigana_cache WHERE cache_key = ?",
            (cache_key,),
        ).fetchone()
        if row:
            return {
                "cached": True,
                "isJapanese": True,
                "results": json.loads(row[0]),
            }

    results = [annotate_line(line, overrides) for line in lines]

    with sqlite3.connect(DB_PATH) as conn:
        conn.execute(
            "INSERT OR REPLACE INTO furigana_cache(cache_key, payload, updated_at) VALUES (?, ?, ?)",
            (cache_key, json.dumps(results, ensure_ascii=False), int(time.time())),
        )
        conn.commit()

    return {
        "cached": False,
        "isJapanese": True,
        "results": results,
    }


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("FURIGANA_PORT", "4322"))
    host = os.environ.get("FURIGANA_HOST", "127.0.0.1")
    uvicorn.run(app, host=host, port=port, log_level="info")
