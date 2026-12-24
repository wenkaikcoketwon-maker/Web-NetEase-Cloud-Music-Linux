export interface RubyToken {
  text: string;
  ruby?: string;
}

export interface LyricLine {
  id: string;
  time: number;
  text: string;
  trText?: string;
  rubyTokens?: RubyToken[];
}

interface RawTimedLine {
  time: number;
  text: string;
  order: number;
}

const TIME_TAG_RE = /\[(\d{1,3}):(\d{1,2})(?:[.:](\d{1,3}))?\]/g;
const OFFSET_TAG_RE = /^\[offset:\s*([+-]?\d+)\s*\]$/i;
const META_TAG_RE = /^\[[a-zA-Z]+:.*\]$/;
const TR_ALIGNMENT_TOLERANCE_SEC = 0.45;

function parseJsonLyricLine(line: string): RawTimedLine | null {
  const trimmed = line.trim();
  if (!trimmed.startsWith('{') || !trimmed.endsWith('}')) return null;
  try {
    const parsed = JSON.parse(trimmed) as {
      t?: unknown;
      c?: Array<{ tx?: unknown }>;
    };
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.c)) {
      return null;
    }
    const ms = Number(parsed.t);
    if (!Number.isFinite(ms) || ms < 0) return null;
    const text = parsed.c
      .map((part) => (part && typeof part.tx === 'string' ? part.tx : ''))
      .join('')
      .trim();
    if (!text) return null;
    return { time: ms / 1000, text, order: 0 };
  } catch {
    return null;
  }
}

export function parseLrc(raw?: string | null): Array<{ time: number; text: string }> {
  if (!raw || typeof raw !== 'string') return [];

  const rows: RawTimedLine[] = [];
  let offsetSec = 0;
  let order = 0;

  const lines = raw.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const offsetMatch = OFFSET_TAG_RE.exec(line);
    if (offsetMatch) {
      const offsetMs = Number(offsetMatch[1]);
      if (Number.isFinite(offsetMs)) {
        offsetSec = offsetMs / 1000;
      }
      continue;
    }

    const jsonLine = parseJsonLyricLine(line);
    if (jsonLine) {
      rows.push({ ...jsonLine, order: order++ });
      continue;
    }

    TIME_TAG_RE.lastIndex = 0;
    const times: number[] = [];
    let match: RegExpExecArray | null;
    while ((match = TIME_TAG_RE.exec(line)) !== null) {
      const min = Number(match[1]);
      const sec = Number(match[2]);
      const fracRaw = match[3] || '';
      const frac = fracRaw ? Number(fracRaw) / Math.pow(10, fracRaw.length) : 0;
      const total = min * 60 + sec + frac;
      if (Number.isFinite(total)) {
        times.push(total);
      }
    }

    if (times.length === 0) {
      if (META_TAG_RE.test(line)) continue;
      continue;
    }

    const text = line.replace(TIME_TAG_RE, '').trim();
    if (!text) continue;

    for (const t of times) {
      rows.push({
        time: Math.max(0, t + offsetSec),
        text,
        order: order++
      });
    }
  }

  rows.sort((a, b) => (a.time !== b.time ? a.time - b.time : a.order - b.order));
  return rows.map(({ time, text }) => ({ time, text }));
}

function isUsefulTranslation(text: string): boolean {
  const t = text.trim();
  return Boolean(t) && t !== '//' && t !== '/';
}

export function parseLyrics(lrcRaw?: string | null, tlyricRaw?: string | null): LyricLine[] {
  const originals = parseLrc(lrcRaw);
  if (originals.length === 0) return [];

  const result: LyricLine[] = originals.map((item, idx) => ({
    id: `${idx}-${Math.round(item.time * 1000)}`,
    time: item.time,
    text: item.text
  }));

  const translations = parseLrc(tlyricRaw).filter((item) => isUsefulTranslation(item.text));
  if (translations.length === 0) return result;

  const matched = new Set<number>();
  for (const tr of translations) {
    let bestIdx = -1;
    let bestDiff = TR_ALIGNMENT_TOLERANCE_SEC + 0.0001;
    for (let i = 0; i < result.length; i += 1) {
      if (matched.has(i)) continue;
      const diff = Math.abs(result[i].time - tr.time);
      if (diff <= TR_ALIGNMENT_TOLERANCE_SEC && diff < bestDiff) {
        bestDiff = diff;
        bestIdx = i;
      }
    }
    if (bestIdx !== -1) {
      result[bestIdx].trText = tr.text;
      matched.add(bestIdx);
    }
  }

  return result;
}

export function findActiveLyricIndex(lines: LyricLine[], currentTime: number): number {
  if (!lines.length) return -1;
  const target = currentTime + 0.06;
  if (target < lines[0].time) return -1;

  let lo = 0;
  let hi = lines.length - 1;
  let ans = 0;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    if (lines[mid].time <= target) {
      ans = mid;
      lo = mid + 1;
    } else {
      hi = mid - 1;
    }
  }
  return ans;
}

export function formatLyricTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}
