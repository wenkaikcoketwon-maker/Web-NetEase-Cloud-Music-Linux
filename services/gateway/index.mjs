import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

import cors from 'cors';
import express from 'express';
import { createProxyMiddleware } from 'http-proxy-middleware';

const require = createRequire(import.meta.url);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const BASE_DIR = path.resolve(__dirname, '..', '..');
const PLUGINS_DIR = path.join(BASE_DIR, 'plugins');
const THEMES_DIR = path.join(BASE_DIR, 'themes');
const DATA_DIR = process.env.WEBNCM_DATA_DIR
  ? path.resolve(process.env.WEBNCM_DATA_DIR)
  : path.join(BASE_DIR, 'data');
const BACKGROUNDS_DIR = path.join(DATA_DIR, 'backgrounds');
const REGISTRY_PATH = path.join(BASE_DIR, 'registry', 'index.json');
const PLUGIN_CONFIGS_DIR = path.join(DATA_DIR, 'plugin-configs');
const STATE_PATH = path.join(DATA_DIR, 'webncm-state.json');
const NCM_COOKIE_PATH = path.join(DATA_DIR, 'ncm-cookie.json');
const FRONTEND_DIST_DIR = path.join(BASE_DIR, 'frontend', 'dist');

const GATEWAY_HOST = process.env.GATEWAY_HOST || '127.0.0.1';
const GATEWAY_PORT = Number(process.env.GATEWAY_PORT || 4321);
const NCM_API_HOST = process.env.NCM_API_HOST || '127.0.0.1';
const NCM_API_PORT = Number(process.env.NCM_API_PORT || 30488);
const FURIGANA_URL = process.env.FURIGANA_URL || 'http://127.0.0.1:4322';
const DISABLE_INTERNAL_NCM = process.env.DISABLE_INTERNAL_NCM === '1';
const ENABLE_UNBLOCK = process.env.ENABLE_UNBLOCK === '1';
const DEFAULT_REGISTRY_URL =
  'https://raw.githubusercontent.com/wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux/main/registry/index.json';
const DEFAULT_SUBMISSION_URL =
  'https://github.com/wenkaikcoketwon-maker/Web-NetEase-Cloud-Music-Linux/blob/main/docs/PLUGIN_SUBMISSION.md';

const ID_RE = /^[a-z0-9][a-z0-9_-]*$/i;
const IMAGE_HOST_RE = /(^|\.)(126\.net|music\.126\.net|127\.nl)$/i;
const BG_ALLOWED_EXTS = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const BG_MAX_BYTES = 10 * 1024 * 1024;
const BG_FILENAME_RE = /^[a-z0-9][a-z0-9_-]*\.(jpg|jpeg|png|webp|gif)$/i;
const BUILTIN_PLUGINS = new Set(['glass-theme', 'jp-furigana', 'custom-backdrop']);
const REPO_RE = /^[a-z0-9_.-]+\/[a-z0-9_.-]+$/i;
const PINNED_REF_RE = /^(v\d+\.\d+(\.\d+)?([-+._a-z0-9]*)?|[0-9a-f]{7,40})$/i;
const FORBIDDEN_REFS = new Set(['', 'main', 'master', 'head', 'develop', 'dev', 'latest']);

fs.mkdirSync(PLUGIN_CONFIGS_DIR, { recursive: true });
fs.mkdirSync(THEMES_DIR, { recursive: true });
fs.mkdirSync(PLUGINS_DIR, { recursive: true });
fs.mkdirSync(BACKGROUNDS_DIR, { recursive: true });

// 关键：在加载 netease-cloud-music-api-alger 之前确保 anonymous_token 文件存在
const anonTokenPath = path.resolve(os.tmpdir(), 'anonymous_token');
if (!fs.existsSync(anonTokenPath)) {
  fs.writeFileSync(anonTokenPath, '', 'utf-8');
}

function readJsonSafe(filePath, fallback) {
  try {
    return JSON.parse(fs.readFileSync(filePath, 'utf-8'));
  } catch {
    return fallback;
  }
}

function writeJsonSafe(filePath, data, mode) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const opts = mode ? { encoding: 'utf-8', mode } : { encoding: 'utf-8' };
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2) + '\n', opts);
  if (mode) {
    try {
      fs.chmodSync(filePath, mode);
    } catch {
      // ignore chmod errors on unsupported fs
    }
  }
}

const COOKIE_ATTR_NAMES = new Set([
  'path',
  'domain',
  'expires',
  'max-age',
  'samesite',
  'secure',
  'httponly',
  'priority',
  'partitioned'
]);

function parseCookieMap(raw) {
  const map = new Map();
  if (!raw || typeof raw !== 'string') return map;
  const cleaned = raw.trim().replace(/^cookie\s*:\s*/i, '').replace(/[\r\n]+/g, '; ');
  for (const part of cleaned.split(/;\s*/)) {
    const trimmed = part.trim();
    if (!trimmed) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 1) continue;
    const k = trimmed.slice(0, eq).trim();
    const v = trimmed.slice(eq + 1).trim();
    if (!k || COOKIE_ATTR_NAMES.has(k.toLowerCase())) continue;
    if (v === '') continue;
    map.set(k, v);
  }
  return map;
}

function serializeCookieMap(map) {
  return Array.from(map.entries())
    .map(([k, v]) => `${k}=${v}`)
    .join('; ');
}

function normalizeCookieInput(input) {
  if (typeof input !== 'string') return '';
  const trimmed = input.trim().replace(/^cookie\s*:\s*/i, '');
  if (!trimmed) return '';
  let map;
  if (!trimmed.includes('=') && !trimmed.includes(';') && !/\s/.test(trimmed)) {
    map = new Map([['MUSIC_U', trimmed]]);
  } else {
    map = parseCookieMap(trimmed);
  }
  if (!map.has('MUSIC_U')) {
    return '';
  }
  if (!map.has('os')) {
    map.set('os', 'pc');
  }
  return serializeCookieMap(map);
}

function readSavedNcmCookie() {
  const data = readJsonSafe(NCM_COOKIE_PATH, null);
  if (data && typeof data.cookie === 'string' && data.cookie.trim()) {
    return data.cookie.trim();
  }
  return '';
}

function mergeCookies(incomingCookie, savedCookie) {
  const merged = parseCookieMap(incomingCookie);
  const saved = parseCookieMap(savedCookie);
  for (const [k, v] of saved.entries()) {
    merged.set(k, v);
  }
  return serializeCookieMap(merged);
}

function isQrLoginPath(rawUrl) {
  const pathname = String(rawUrl || '').split('?')[0];
  return pathname.startsWith('/login/qr') || pathname.startsWith('/api/ncm/login/qr');
}

function getState() {
  const defaults = {
    enabledPlugins: {
      'glass-theme': true,
      'jp-furigana': true,
      'custom-backdrop': true
    },
    pluginOrder: ['glass-theme', 'jp-furigana', 'custom-backdrop'],
    activeTheme: 'catppuccin-mocha-lavender',
    customCss: ''
  };
  const saved = readJsonSafe(STATE_PATH, null);
  if (!saved || typeof saved !== 'object') {
    return defaults;
  }
  return {
    ...defaults,
    ...saved,
    enabledPlugins: {
      ...defaults.enabledPlugins,
      ...(saved.enabledPlugins || {})
    }
  };
}

function listPlugins() {
  const state = getState();
  const entries = fs.readdirSync(PLUGINS_DIR, { withFileTypes: true });
  const plugins = [];
  for (const ent of entries) {
    if (!ent.isDirectory() || ent.name.startsWith('_') || ent.name.startsWith('.') || !ID_RE.test(ent.name)) {
      continue;
    }
    const manifestPath = path.join(PLUGINS_DIR, ent.name, 'manifest.json');
    if (!fs.existsSync(manifestPath)) continue;
    const manifest = readJsonSafe(manifestPath, null);
    if (!manifest || !manifest.id) continue;
    const enabled =
      state.enabledPlugins[manifest.id] !== undefined
        ? Boolean(state.enabledPlugins[manifest.id])
        : manifest.defaultEnabled !== false;
    plugins.push({
      ...manifest,
      dir: ent.name,
      enabled,
      builtin: BUILTIN_PLUGINS.has(manifest.id)
    });
  }
  const order = Array.isArray(state.pluginOrder) ? state.pluginOrder : [];
  plugins.sort((a, b) => {
    const ia = order.indexOf(a.id);
    const ib = order.indexOf(b.id);
    if (ia === -1 && ib === -1) return a.id.localeCompare(b.id);
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });
  return plugins;
}

function listThemes() {
  const entries = fs.readdirSync(THEMES_DIR, { withFileTypes: true });
  const themes = [];
  for (const ent of entries) {
    if (!ent.isFile() || !ent.name.endsWith('.json')) continue;
    const id = ent.name.slice(0, -5);
    if (!ID_RE.test(id)) continue;
    const data = readJsonSafe(path.join(THEMES_DIR, ent.name), null);
    if (!data || typeof data !== 'object') continue;
    themes.push({
      id: data.id || id,
      ...data
    });
  }
  return themes;
}

async function startInternalNcmApi() {
  if (DISABLE_INTERNAL_NCM) {
    console.log('[gateway] DISABLE_INTERNAL_NCM=1, skipping embedded NCM API startup.');
    return;
  }
  const ncmServer = require('netease-cloud-music-api-alger/server');
  await ncmServer.serveNcmApi({
    port: NCM_API_PORT,
    host: NCM_API_HOST
  });
  console.log(`[gateway] Embedded NCM API listening on http://${NCM_API_HOST}:${NCM_API_PORT}`);
}

const app = express();
app.disable('x-powered-by');
app.use(cors({ origin: true, credentials: true }));

// 1) 反向代理网易云 API（必须放在 express.json() 之前，确保 POST body 原样透传）
app.use(
  '/api/ncm',
  createProxyMiddleware({
    target: `http://${NCM_API_HOST}:${NCM_API_PORT}`,
    changeOrigin: true,
    pathRewrite: { '^/api/ncm': '' },
    proxyTimeout: 20000,
    timeout: 20000,
    on: {
      proxyReq: (proxyReq, req) => {
        if (isQrLoginPath(req.originalUrl || req.url)) return;
        const savedCookie = readSavedNcmCookie();
        if (!savedCookie) return;
        const incoming = req.headers.cookie || '';
        const merged = mergeCookies(incoming, savedCookie);
        if (merged) {
          proxyReq.setHeader('Cookie', merged);
        }
      },
      proxyRes: (proxyRes) => {
        const setCookie = proxyRes.headers['set-cookie'];
        if (Array.isArray(setCookie)) {
          // 清理 Domain= 与 SameSite=None/Secure 防止 127.0.0.1 HTTP 丢弃登录 Cookie
          proxyRes.headers['set-cookie'] = setCookie.map((c) =>
            c
              .replace(/;\s*Domain=[^;]*/gi, '')
              .replace(/;\s*Secure/gi, '')
              .replace(/;\s*SameSite=None/gi, '; SameSite=Lax')
          );
        }
      },
      error: (err, _req, res) => {
        console.error('[gateway] /api/ncm proxy error:', err.message);
        if (res && !res.headersSent) {
          res.status(502).json({ code: 502, message: 'NCM API unavailable' });
        }
      }
    }
  })
);

let registryCache = null;
let registryCacheAt = 0;
const REGISTRY_TTL_MS = 5 * 60 * 1000;

async function loadRegistry(forceRefresh = false) {
  const remoteUrl = (process.env.WEBNCM_REGISTRY_URL ?? DEFAULT_REGISTRY_URL).trim();
  const now = Date.now();
  if (remoteUrl && !forceRefresh && registryCache && now - registryCacheAt < REGISTRY_TTL_MS) {
    return registryCache;
  }

  if (remoteUrl) {
    try {
      const r = await fetch(remoteUrl, { signal: AbortSignal.timeout(4000) });
      if (r.ok) {
        const json = await r.json();
        if (json && Array.isArray(json.plugins)) {
          registryCache = {
            source: 'remote',
            updatedAt: json.updatedAt || new Date().toISOString(),
            submissionUrl: json.submissionUrl || DEFAULT_SUBMISSION_URL,
            plugins: json.plugins
          };
          registryCacheAt = now;
          return registryCache;
        }
      }
    } catch (err) {
      console.warn('[gateway] remote registry fetch failed, falling back to local:', err.message);
    }
  }

  const local = readJsonSafe(REGISTRY_PATH, { plugins: [] });
  return {
    source: 'local',
    updatedAt: local?.updatedAt || new Date().toISOString(),
    submissionUrl: local?.submissionUrl || DEFAULT_SUBMISSION_URL,
    plugins: Array.isArray(local?.plugins) ? local.plugins : []
  };
}

function listBackgroundFiles() {
  if (!fs.existsSync(BACKGROUNDS_DIR)) return [];
  const entries = fs.readdirSync(BACKGROUNDS_DIR, { withFileTypes: true });
  const files = [];
  for (const ent of entries) {
    if (!ent.isFile() || !BG_FILENAME_RE.test(ent.name)) continue;
    const full = path.join(BACKGROUNDS_DIR, ent.name);
    try {
      const st = fs.statSync(full);
      files.push({
        filename: ent.name,
        url: `/backgrounds/${ent.name}`,
        size: st.size,
        createdAt: st.mtimeMs
      });
    } catch {
      // ignore vanished file
    }
  }
  files.sort((a, b) => b.createdAt - a.createdAt);
  return files;
}

function sanitizeRelativeAsset(rawPath) {
  if (!rawPath || typeof rawPath !== 'string') return '';
  const cleaned = rawPath.trim().replace(/^\/+/, '');
  if (!cleaned || cleaned.includes('..') || cleaned.includes('\\')) return '';
  return cleaned;
}

// 2) JSON body 解析（仅作用于后续网关自身路由）
app.use(express.json({ limit: '16mb' }));

// 2.5) 本地单用户网易云会话持久化（data/ncm-cookie.json, 0o600）
app.get('/api/auth/session', (_req, res) => {
  res.json({ ok: true, hasCookie: Boolean(readSavedNcmCookie()) });
});

app.post('/api/auth/cookie', async (req, res) => {
  const raw = req.body && typeof req.body.cookie === 'string' ? req.body.cookie : '';
  const normalized = normalizeCookieInput(raw);
  if (!normalized) {
    return res.status(400).json({
      ok: false,
      code: 400,
      message: '未检测到有效的 MUSIC_U Cookie，请输入完整的 Cookie 字符串或 MUSIC_U 值'
    });
  }

  try {
    const statusRes = await fetch(
      `http://${NCM_API_HOST}:${NCM_API_PORT}/login/status?timestamp=${Date.now()}`,
      {
        headers: { Cookie: normalized },
        signal: AbortSignal.timeout(10000)
      }
    );
    const json = await statusRes.json().catch(() => null);
    const profile = json?.data?.profile || null;
    const account = json?.data?.account || null;
    const code = Number(json?.data?.code ?? json?.code ?? statusRes.status);

    if (!statusRes.ok || !profile || !profile.userId) {
      return res.status(400).json({
        ok: false,
        code: Number.isFinite(code) ? code : 400,
        message: 'Cookie 无效或已过期，未能获取到登录账号信息'
      });
    }

    writeJsonSafe(
      NCM_COOKIE_PATH,
      {
        cookie: normalized,
        userId: Number(profile.userId),
        updatedAt: Date.now()
      },
      0o600
    );

    return res.json({
      ok: true,
      code,
      profile,
      account
    });
  } catch (err) {
    console.error('[gateway] POST /api/auth/cookie error:', err.message);
    return res.status(502).json({
      ok: false,
      code: 502,
      message: '校验失败：无法连接到本地 NCM API'
    });
  }
});

app.post('/api/auth/logout', async (_req, res) => {
  const savedCookie = readSavedNcmCookie();
  if (savedCookie) {
    try {
      await fetch(`http://${NCM_API_HOST}:${NCM_API_PORT}/logout?timestamp=${Date.now()}`, {
        headers: { Cookie: savedCookie },
        signal: AbortSignal.timeout(6000)
      });
    } catch {
      // best effort upstream logout
    }
  }
  try {
    if (fs.existsSync(NCM_COOKIE_PATH)) {
      fs.unlinkSync(NCM_COOKIE_PATH);
    }
  } catch (err) {
    console.warn('[gateway] failed to remove ncm-cookie.json:', err.message);
  }
  res.json({ ok: true });
});

// 3) 聚合健康检查
app.get('/health', async (_req, res) => {
  const result = {
    ok: true,
    gateway: { ok: true, port: GATEWAY_PORT },
    ncmApi: { ok: false, url: `http://${NCM_API_HOST}:${NCM_API_PORT}` },
    furiganaApi: { ok: false, url: FURIGANA_URL }
  };

  try {
    const r = await fetch(`http://${NCM_API_HOST}:${NCM_API_PORT}/banner?type=0`, {
      signal: AbortSignal.timeout(4000)
    });
    result.ncmApi.ok = r.ok;
    result.ncmApi.status = r.status;
  } catch (err) {
    result.ncmApi.error = err.message;
  }

  try {
    const r = await fetch(`${FURIGANA_URL}/health`, {
      signal: AbortSignal.timeout(3000)
    });
    result.furiganaApi.ok = r.ok;
    result.furiganaApi.status = r.status;
  } catch (err) {
    result.furiganaApi.error = err.message;
  }

  result.ok = result.gateway.ok && result.ncmApi.ok && result.furiganaApi.ok;
  res.status(result.ok ? 200 : 503).json(result);
});

// 4) 振假名接口转发
app.post('/api/furigana', async (req, res) => {
  try {
    const upstream = await fetch(`${FURIGANA_URL}/furigana`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body || {}),
      signal: AbortSignal.timeout(15000)
    });
    const text = await upstream.text();
    res.status(upstream.status).type('application/json').send(text);
  } catch (err) {
    console.error('[gateway] /api/furigana error:', err.message);
    res.status(502).json({
      ok: false,
      error: 'furigana-api unavailable',
      cached: false,
      isJapanese: false,
      results: []
    });
  }
});

app.get('/api/furigana/overrides', async (_req, res) => {
  try {
    const upstream = await fetch(`${FURIGANA_URL}/overrides`, {
      signal: AbortSignal.timeout(8000)
    });
    const text = await upstream.text();
    res.status(upstream.status).type('application/json').send(text);
  } catch (err) {
    console.error('[gateway] GET /api/furigana/overrides error:', err.message);
    res.status(502).json({ ok: false, error: 'furigana-api unavailable', overrides: {} });
  }
});

app.put('/api/furigana/overrides', async (req, res) => {
  try {
    const upstream = await fetch(`${FURIGANA_URL}/overrides`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(req.body || {}),
      signal: AbortSignal.timeout(8000)
    });
    const text = await upstream.text();
    res.status(upstream.status).type('application/json').send(text);
  } catch (err) {
    console.error('[gateway] PUT /api/furigana/overrides error:', err.message);
    res.status(502).json({ ok: false, error: 'furigana-api unavailable' });
  }
});

// 5) 可选音源解灰接口（默认禁用，设置 ENABLE_UNBLOCK=1 显式启用）
let unblockMatch = null;
app.post('/api/unblock', async (req, res) => {
  if (!ENABLE_UNBLOCK) {
    return res.json({
      ok: false,
      error: 'unblock is disabled by default (set ENABLE_UNBLOCK=1 to enable)'
    });
  }
  try {
    if (!unblockMatch) {
      unblockMatch = require('@unblockneteasemusic/server');
    }
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { id } = body;
    const explicitSources = Array.isArray(body.sources) ? body.sources : null;
    const sources = explicitSources && explicitSources.length > 0
      ? explicitSources
      : ['bilibili', 'pyncmd', 'migu', 'kugou'];
    const allowKuwo = Boolean(explicitSources && explicitSources.includes('kuwo'));
    if (!id) {
      return res.status(400).json({ ok: false, error: 'missing song id' });
    }
    const data = await unblockMatch(id, sources);
    const url = typeof data?.url === 'string' ? data.url : '';
    const size = Number(data?.size || 0);
    if (!url || (!allowKuwo && /kuwo\.cn/i.test(url)) || (size > 0 && size < 80 * 1024)) {
      return res.json({ ok: false, error: 'blocked invalid/expired unblock audio' });
    }
    return res.json({ ok: true, data });
  } catch (err) {
    console.warn('[gateway] /api/unblock failed:', err.message);
    return res.json({ ok: false, error: err.message });
  }
});

// 6) 白名单封面图片代理（防动态取色 Canvas CORS 污染）
app.get('/api/image-proxy', async (req, res) => {
  const rawUrl = String(req.query.url || '');
  if (!rawUrl) {
    return res.status(400).json({ error: 'missing url' });
  }
  let parsed;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return res.status(400).json({ error: 'invalid url' });
  }
  if (!['http:', 'https:'].includes(parsed.protocol) || !IMAGE_HOST_RE.test(parsed.hostname)) {
    return res.status(403).json({ error: 'host not allowed' });
  }
  try {
    const imgRes = await fetch(parsed.toString(), {
      headers: {
        Referer: 'https://music.163.com/',
        'User-Agent': 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36'
      },
      signal: AbortSignal.timeout(10000)
    });
    if (!imgRes.ok) {
      return res.status(imgRes.status).end();
    }
    const contentType = imgRes.headers.get('content-type') || 'image/jpeg';
    const buf = Buffer.from(await imgRes.arrayBuffer());
    res.setHeader('Content-Type', contentType);
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(buf);
  } catch (err) {
    console.warn('[gateway] image-proxy error:', err.message);
    return res.status(502).end();
  }
});

// 7) 插件与主题管理 API
app.get('/api/plugins', (_req, res) => {
  res.json({ ok: true, plugins: listPlugins() });
});

app.get('/api/plugins/market', async (req, res) => {
  const forceRefresh = req.query.refresh === '1' || req.query.refresh === 'true';
  const registry = await loadRegistry(forceRefresh);
  const installedIds = new Set(listPlugins().map((p) => p.id));
  const plugins = registry.plugins.map((entry) => ({
    ...entry,
    installed: installedIds.has(entry.id),
    builtin: BUILTIN_PLUGINS.has(entry.id) || Boolean(entry.builtin)
  }));
  res.json({
    ok: true,
    source: registry.source,
    updatedAt: registry.updatedAt,
    submissionUrl: registry.submissionUrl,
    plugins
  });
});

app.post('/api/plugins/install', async (req, res) => {
  const id = String(req.body?.id || '').trim();
  if (!id || !ID_RE.test(id)) {
    return res.status(400).json({ ok: false, error: '无效的插件 ID' });
  }
  if (BUILTIN_PLUGINS.has(id)) {
    return res.status(400).json({ ok: false, error: '内置插件不可通过商店覆盖安装' });
  }

  const registry = await loadRegistry(false);
  const entry = registry.plugins.find((p) => p && p.id === id);
  if (!entry) {
    return res.status(404).json({ ok: false, error: '插件未在已审核商店白名单中' });
  }

  const repo = String(entry.repo || '').trim();
  const ref = String(entry.ref || '').trim();
  if (!REPO_RE.test(repo)) {
    return res.status(400).json({ ok: false, error: '插件仓库格式无效' });
  }
  if (!ref || FORBIDDEN_REFS.has(ref.toLowerCase()) || !PINNED_REF_RE.test(ref)) {
    return res.status(400).json({ ok: false, error: '插件必须锁定版本 tag 或 commit SHA，拒绝动态分支' });
  }

  const subpath = sanitizeRelativeAsset(entry.subpath || '');
  const entryFile = sanitizeRelativeAsset(entry.entry || 'index.mjs');
  const styleFile = entry.style ? sanitizeRelativeAsset(entry.style) : '';
  if (!entryFile) {
    return res.status(400).json({ ok: false, error: '插件入口文件路径无效' });
  }

  const baseRaw = `https://raw.githubusercontent.com/${repo}/${ref}${subpath ? `/${subpath}` : ''}`;
  const tmpDir = path.join(PLUGINS_DIR, `.tmp-${id}-${Date.now()}`);
  const targetDir = path.join(PLUGINS_DIR, id);

  try {
    fs.mkdirSync(tmpDir, { recursive: true });

    const manifestRes = await fetch(`${baseRaw}/manifest.json`, { signal: AbortSignal.timeout(12000) });
    if (!manifestRes.ok) throw new Error(`下载 manifest.json 失败 (HTTP ${manifestRes.status})`);
    const manifestText = await manifestRes.text();
    const manifest = JSON.parse(manifestText);
    if (!manifest || manifest.id !== id) {
      throw new Error('manifest.json 中的插件 ID 与白名单不一致');
    }
    fs.writeFileSync(path.join(tmpDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n', 'utf-8');

    const entryRes = await fetch(`${baseRaw}/${entryFile}`, { signal: AbortSignal.timeout(15000) });
    if (!entryRes.ok) throw new Error(`下载入口脚本失败 (HTTP ${entryRes.status})`);
    const entryCode = await entryRes.text();
    if (!entryCode.trim()) throw new Error('插件入口脚本为空');
    const entryOut = path.join(tmpDir, entryFile);
    fs.mkdirSync(path.dirname(entryOut), { recursive: true });
    fs.writeFileSync(entryOut, entryCode, 'utf-8');

    if (styleFile) {
      const styleRes = await fetch(`${baseRaw}/${styleFile}`, { signal: AbortSignal.timeout(12000) });
      if (styleRes.ok) {
        const styleCss = await styleRes.text();
        const styleOut = path.join(tmpDir, styleFile);
        fs.mkdirSync(path.dirname(styleOut), { recursive: true });
        fs.writeFileSync(styleOut, styleCss, 'utf-8');
      }
    }

    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
    fs.renameSync(tmpDir, targetDir);

    const state = getState();
    const nextOrder = Array.isArray(state.pluginOrder) ? [...state.pluginOrder] : [];
    if (!nextOrder.includes(id)) nextOrder.push(id);
    writeJsonSafe(STATE_PATH, {
      ...state,
      pluginOrder: nextOrder,
      enabledPlugins: { ...state.enabledPlugins, [id]: true }
    });

    const installedPlugin = listPlugins().find((p) => p.id === id) || { ...manifest, dir: id, enabled: true };
    return res.json({ ok: true, plugin: installedPlugin });
  } catch (err) {
    try {
      if (fs.existsSync(tmpDir)) fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {
      // ignore cleanup error
    }
    return res.status(502).json({ ok: false, error: err.message || '安装失败' });
  }
});

app.delete('/api/plugins/:id', (req, res) => {
  const id = String(req.params.id || '').trim();
  if (!ID_RE.test(id)) {
    return res.status(400).json({ ok: false, error: '无效的插件 ID' });
  }
  if (BUILTIN_PLUGINS.has(id)) {
    return res.status(400).json({ ok: false, error: '内置插件不允许卸载，请改用开关禁用' });
  }
  const targetDir = path.join(PLUGINS_DIR, id);
  try {
    if (fs.existsSync(targetDir)) {
      fs.rmSync(targetDir, { recursive: true, force: true });
    }
    const state = getState();
    const nextEnabled = { ...state.enabledPlugins };
    delete nextEnabled[id];
    const nextOrder = (Array.isArray(state.pluginOrder) ? state.pluginOrder : []).filter((pid) => pid !== id);
    writeJsonSafe(STATE_PATH, {
      ...state,
      enabledPlugins: nextEnabled,
      pluginOrder: nextOrder
    });
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || '卸载失败' });
  }
});

// 7.5) 本地自定义背景壁纸存储 API（data/backgrounds/）
app.use('/backgrounds', express.static(BACKGROUNDS_DIR, { maxAge: '7d' }));

app.get('/api/backgrounds', (_req, res) => {
  res.json({ ok: true, backgrounds: listBackgroundFiles() });
});

app.post('/api/backgrounds/upload', (req, res) => {
  try {
    const rawName = String(req.body?.filename || 'wallpaper.jpg');
    const rawData = String(req.body?.dataBase64 || '');
    if (!rawData) {
      return res.status(400).json({ ok: false, error: '缺少图片数据' });
    }

    const baseName = path.basename(rawName);
    const ext = path.extname(baseName).toLowerCase();
    if (!BG_ALLOWED_EXTS.has(ext)) {
      return res.status(400).json({ ok: false, error: '仅支持 jpg / jpeg / png / webp / gif 图片' });
    }

    const cleanB64 = rawData.replace(/^data:image\/[a-zA-Z0-9+.-]+;base64,/, '');
    const buf = Buffer.from(cleanB64, 'base64');
    if (!buf.length) {
      return res.status(400).json({ ok: false, error: '图片内容为空或 Base64 无效' });
    }
    if (buf.length > BG_MAX_BYTES) {
      return res.status(413).json({ ok: false, error: '图片大小超出 10MB 限制' });
    }

    const rawSlug = baseName
      .slice(0, -ext.length)
      .toLowerCase()
      .replace(/[^a-z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 32);
    const filename = `${rawSlug || 'bg'}-${Date.now()}${ext}`;
    const targetPath = path.join(BACKGROUNDS_DIR, filename);
    fs.writeFileSync(targetPath, buf);

    const st = fs.statSync(targetPath);
    return res.json({
      ok: true,
      background: {
        filename,
        url: `/backgrounds/${filename}`,
        size: st.size,
        createdAt: st.mtimeMs
      }
    });
  } catch (err) {
    console.error('[gateway] background upload error:', err.message);
    return res.status(500).json({ ok: false, error: err.message || '上传失败' });
  }
});

app.delete('/api/backgrounds/:filename', (req, res) => {
  const safeName = path.basename(String(req.params.filename || ''));
  if (!safeName || safeName.includes('..') || !BG_FILENAME_RE.test(safeName)) {
    return res.status(400).json({ ok: false, error: '无效的壁纸文件名' });
  }
  const targetPath = path.join(BACKGROUNDS_DIR, safeName);
  try {
    if (fs.existsSync(targetPath)) {
      fs.unlinkSync(targetPath);
    }
    return res.json({ ok: true });
  } catch (err) {
    return res.status(500).json({ ok: false, error: err.message || '删除失败' });
  }
});

app.get('/api/state', (_req, res) => {
  res.json({ ok: true, state: getState() });
});

app.put('/api/state', (req, res) => {
  const current = getState();
  const patch = req.body && typeof req.body === 'object' ? req.body : {};
  const next = {
    ...current,
    ...patch,
    enabledPlugins: {
      ...current.enabledPlugins,
      ...(patch.enabledPlugins && typeof patch.enabledPlugins === 'object'
        ? patch.enabledPlugins
        : {})
    }
  };
  writeJsonSafe(STATE_PATH, next);
  res.json({ ok: true, state: next });
});

app.get('/api/plugins/:id/config', (req, res) => {
  const id = req.params.id;
  if (!ID_RE.test(id)) {
    return res.status(400).json({ ok: false, error: 'invalid plugin id' });
  }
  const cfgPath = path.join(PLUGIN_CONFIGS_DIR, `${id}.json`);
  const config = readJsonSafe(cfgPath, {});
  res.json({ ok: true, config });
});

app.put('/api/plugins/:id/config', (req, res) => {
  const id = req.params.id;
  if (!ID_RE.test(id)) {
    return res.status(400).json({ ok: false, error: 'invalid plugin id' });
  }
  const cfg = req.body && typeof req.body === 'object' ? req.body : {};
  const cfgPath = path.join(PLUGIN_CONFIGS_DIR, `${id}.json`);
  writeJsonSafe(cfgPath, cfg);
  res.json({ ok: true, config: cfg });
});

app.get('/api/themes', (_req, res) => {
  res.json({ ok: true, themes: listThemes() });
});

app.put('/api/themes/:id', (req, res) => {
  const id = req.params.id;
  if (!ID_RE.test(id)) {
    return res.status(400).json({ ok: false, error: 'invalid theme id' });
  }
  const payload = req.body && typeof req.body === 'object' ? req.body : {};
  const themePath = path.join(THEMES_DIR, `${id}.json`);
  const saved = { id, ...payload };
  writeJsonSafe(themePath, saved);
  res.json({ ok: true, theme: saved });
});

// 8) 插件静态资源托管（禁用强缓存，方便热重载）
app.use(
  '/plugins',
  express.static(PLUGINS_DIR, {
    etag: false,
    lastModified: true,
    setHeaders: (res) => {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    }
  })
);

// 9) 清理旧版 Service Worker（防止残留 v1 SW 劫持缓存）
app.get('/sw.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
  res.setHeader('Pragma', 'no-cache');
  res.setHeader('Expires', '0');
  res.send(
    "self.addEventListener('install', () => self.skipWaiting());\nself.addEventListener('activate', (e) => e.waitUntil(self.registration.unregister()));\n"
  );
});

// 10) 前端静态产物托管与 SPA 回退
if (fs.existsSync(FRONTEND_DIST_DIR)) {
  app.use(
    express.static(FRONTEND_DIST_DIR, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith('.html')) {
          res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          res.setHeader('Pragma', 'no-cache');
          res.setHeader('Expires', '0');
        } else if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
        }
      }
    })
  );
}
app.get('*', (req, res, next) => {
  if (req.path.startsWith('/api/') || req.path.startsWith('/plugins/')) {
    return next();
  }
  const indexHtml = path.join(FRONTEND_DIST_DIR, 'index.html');
  if (fs.existsSync(indexHtml)) {
    res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    return res.sendFile(indexHtml);
  }
  return res.status(503).send('Frontend build not found. Run npm run build in web-ncm/frontend.');
});

async function main() {
  await startInternalNcmApi();
  app.listen(GATEWAY_PORT, GATEWAY_HOST, () => {
    console.log(`[gateway] WebNCM Gateway listening on http://${GATEWAY_HOST}:${GATEWAY_PORT}`);
    console.log(`[gateway] Serving frontend dist: ${FRONTEND_DIST_DIR} (exists=${fs.existsSync(FRONTEND_DIST_DIR)})`);
  });
}

main().catch((err) => {
  console.error('[gateway] Fatal startup error:', err);
  process.exit(1);
});
