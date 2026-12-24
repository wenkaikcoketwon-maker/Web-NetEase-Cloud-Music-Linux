const PLUGIN_ID = 'glass-theme';
const FURIGANA_PLUGIN_ID = 'jp-furigana';
const BUILTIN_PLUGINS = new Set(['glass-theme', 'jp-furigana', 'custom-backdrop']);

const DARK_DEFAULTS = {
  colorMode: 'dark',
  onAccent: '#11111b',
  surfaceRgb: '24, 24, 37',
  surfaceLowestRgb: '17, 17, 27',
  surfaceHighRgb: '45, 46, 66',
  borderRgb: '255, 255, 255',
  hoverRgb: '255, 255, 255',
  highlightRgb: '255, 255, 255',
  highlightAlpha: 0.08,
  shadowColor: 'rgba(0, 0, 0, 0.34)',
  scrimRgb: '14, 14, 24',
  textPrimary: '#e6eaf8',
  textMuted: '#a6adc8'
};

const LIGHT_DEFAULTS = {
  colorMode: 'light',
  onAccent: '#ffffff',
  surfaceRgb: '255, 255, 255',
  surfaceLowestRgb: '242, 244, 252',
  surfaceHighRgb: '246, 247, 253',
  borderRgb: '30, 41, 59',
  hoverRgb: '30, 41, 59',
  highlightRgb: '255, 255, 255',
  highlightAlpha: 0.72,
  shadowColor: 'rgba(30, 41, 59, 0.1)',
  scrimRgb: '242, 244, 252',
  textPrimary: '#363a4f',
  textMuted: '#6c6f85'
};

const DEFAULT_CONFIG = {
  presetId: 'catppuccin-mocha-lavender',
  ...DARK_DEFAULTS,
  bgMode: 'aurora',
  gradientAngle: 135,
  gradientStops: ['#11111b', '#1e1e2e', '#282342'],
  auroraColors: ['#7c6bf0', '#b4befe', '#4c3f7a'],
  auroraSpeed: 18,
  auroraEnabled: true,
  bgBlur: 18,
  bgBrightness: 0.86,
  bgScrim: 0.34,
  accentColor: '#b4befe',
  perfMode: 'balanced',
  glassAlphaMaster: 1,
  glassAlphaSidebar: 0.42,
  glassAlphaHeader: 0.3,
  glassAlphaContent: 0,
  glassAlphaCard: 0.36,
  glassAlphaPlaybar: 0.58,
  glassAlphaModal: 0.78,
  glassBlur: 18,
  glassSaturate: 1.38,
  glassNoiseOpacity: 0.032,
  glassBorderAlpha: 0.12,
  radiusScale: 1.15,
  floatingPlaybar: true,
  roundIcons: true,
  springMotion: true
};

const DEFAULT_FURIGANA_CONFIG = {
  enabled: true,
  rubyScale: 0.52,
  rubyOpacity: 0.84,
  rubyColorMode: 'accent'
};

const MANAGED_CSS_VARS = [
  '--surface-rgb',
  '--surface-lowest-rgb',
  '--surface-high-rgb',
  '--border-rgb',
  '--hover-rgb',
  '--highlight-rgb',
  '--highlight-alpha',
  '--shadow-color',
  '--on-accent',
  '--scrim-rgb',
  '--text-primary',
  '--text-muted',
  '--accent',
  '--accent-rgb',
  '--bg-angle',
  '--grad-1',
  '--grad-2',
  '--grad-3',
  '--aurora-1',
  '--aurora-2',
  '--aurora-3',
  '--aurora-speed',
  '--bg-blur',
  '--bg-brightness',
  '--bg-scrim',
  '--glass-alpha-master',
  '--glass-alpha-sidebar',
  '--glass-alpha-header',
  '--glass-alpha-content',
  '--glass-alpha-card',
  '--glass-alpha-playbar',
  '--glass-alpha-modal',
  '--glass-blur',
  '--glass-blur-soft',
  '--glass-blur-strong',
  '--glass-saturate',
  '--glass-noise',
  '--glass-border-alpha',
  '--radius-scale',
  '--radius-xs',
  '--radius-sm',
  '--radius-md',
  '--radius-lg',
  '--radius-xl'
];

const ICONS = {
  palette:
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="13.5" cy="6.5" r="0.6" fill="currentColor"/><circle cx="17.5" cy="10.5" r="0.6" fill="currentColor"/><circle cx="8.5" cy="7.5" r="0.6" fill="currentColor"/><circle cx="6.5" cy="12.5" r="0.6" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/></svg>',
  close:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>',
  sparkles:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/></svg>',
  layers:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="m12.83 2.18a2 2 0 0 0-1.66 0L2.6 6.08a1 1 0 0 0 0 1.83l8.58 3.91a2 2 0 0 0 1.66 0l8.58-3.9a1 1 0 0 0 0-1.83Z"/><path d="m22 17.65-9.17 4.16a2 2 0 0 1-1.66 0L2 17.65"/><path d="m22 12.65-9.17 4.16a2 2 0 0 1-1.66 0L2 12.65"/></svg>',
  shapes:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect width="8" height="8" x="3" y="3" rx="2.5"/><rect width="8" height="8" x="13" y="3" rx="4"/><rect width="8" height="8" x="3" y="13" rx="4"/><rect width="8" height="8" x="13" y="13" rx="2.5"/></svg>',
  sliders:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><line x1="4" x2="4" y1="21" y2="14"/><line x1="4" x2="4" y1="10" y2="3"/><line x1="12" x2="12" y1="21" y2="12"/><line x1="12" x2="12" y1="8" y2="3"/><line x1="20" x2="20" y1="21" y2="16"/><line x1="20" x2="20" y1="12" y2="3"/><line x1="2" x2="6" y1="14" y2="14"/><line x1="10" x2="14" y1="8" y2="8"/><line x1="18" x2="22" y1="16" y2="16"/></svg>',
  upload:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>',
  trash:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>',
  plus:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>',
  download:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" x2="12" y1="15" y2="3"/></svg>',
  rotate:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>',
  refresh:
    '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/></svg>'
};

const CATEGORY_LABELS = {
  theme: '主题',
  ui: '界面',
  lyric: '歌词',
  source: '音源',
  utility: '工具'
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== 'string') return '';
  const trimmed = rawUrl.trim();
  if (/^http:\/\/[^/]*126\.net\//i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, 'https://');
  }
  return trimmed;
}

function hexToRgbArray(hex) {
  if (!hex || typeof hex !== 'string') return [180, 190, 254];
  const clean = hex.trim().replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-f]{6}$/i.test(full)) return [180, 190, 254];
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16)
  ];
}

function hexToRgbTuple(hex) {
  return hexToRgbArray(hex).join(', ');
}

function rgbToHex(r, g, b) {
  const clamp = (n) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((n) => n.toString(16).padStart(2, '0'))
      .join('')
  );
}

function rgbToHsl(r, g, b) {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h, s, l) {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p, q, t) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255)
  ];
}

function clampColorLuminance(hex, minL, maxL, maxS = 0.72) {
  const [r, g, b] = hexToRgbArray(hex);
  const [h, s, l] = rgbToHsl(r, g, b);
  const nextS = Math.min(maxS, s);
  const nextL = Math.max(minL, Math.min(maxL, l));
  const [nr, ng, nb] = hslToRgb(h, nextS, nextL);
  return rgbToHex(nr, ng, nb);
}

function shiftHueHex(hex, deltaDeg, targetL = 0.2, targetS = 0.36) {
  const [r, g, b] = hexToRgbArray(hex);
  const [h, s] = rgbToHsl(r, g, b);
  const nextH = (h + deltaDeg / 360 + 1) % 1;
  const [nr, ng, nb] = hslToRgb(nextH, Math.min(targetS, Math.max(0.14, s)), targetL);
  return rgbToHex(nr, ng, nb);
}

function inferThemeCategory(theme) {
  if (theme?.category === 'light' || theme?.config?.colorMode === 'light') return 'light';
  return 'dark';
}

function showToast(text) {
  const prev = document.querySelector('.gt-toast');
  if (prev) prev.remove();
  const el = document.createElement('div');
  el.className = 'gt-toast';
  el.textContent = text;
  document.body.appendChild(el);
  setTimeout(() => {
    if (el.isConnected) el.remove();
  }, 2100);
}

function ensureBgStage() {
  let stage = document.getElementById('webncm-bg-stage');
  if (stage) return stage;
  stage = document.createElement('div');
  stage.id = 'webncm-bg-stage';
  stage.setAttribute('aria-hidden', 'true');
  stage.innerHTML = `
    <div class="gt-layer gt-gradient-layer"></div>
    <div class="gt-layer gt-aurora-layer">
      <div class="gt-aurora-orb gt-aurora-orb--1"></div>
      <div class="gt-aurora-orb gt-aurora-orb--2"></div>
      <div class="gt-aurora-orb gt-aurora-orb--3"></div>
    </div>
    <div class="gt-layer gt-scrim-layer"></div>
    <div class="gt-layer gt-noise-layer"></div>
  `;
  document.body.prepend(stage);
  return stage;
}

async function extractCoverColors(rawUrl, webncm) {
  const cleanUrl = normalizeImageUrl(rawUrl);
  if (!cleanUrl || !webncm?.api?.proxyImageUrl) return null;
  const proxyUrl = webncm.api.proxyImageUrl(cleanUrl);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 40;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const buckets = new Map();
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;
          const max = Math.max(r, g, b);
          const min = Math.min(r, g, b);
          const sat = max === 0 ? 0 : (max - min) / max;
          const luma = 0.299 * r + 0.587 * g + 0.114 * b;
          if (luma < 18 || luma > 242) continue;
          const key = `${Math.round(r / 28)},${Math.round(g / 28)},${Math.round(b / 28)}`;
          const prev = buckets.get(key) || { r: 0, g: 0, b: 0, w: 0 };
          const weight = 1 + sat * 2.4;
          prev.r += r * weight;
          prev.g += g * weight;
          prev.b += b * weight;
          prev.w += weight;
          buckets.set(key, prev);
        }
        const sorted = [...buckets.values()]
          .sort((a, b) => b.w - a.w)
          .slice(0, 3)
          .map((item) => rgbToHex(item.r / item.w, item.g / item.w, item.b / item.w));
        if (!sorted.length) {
          resolve(null);
          return;
        }
        const base = sorted[0];
        while (sorted.length < 3) {
          sorted.push(shiftHueHex(base, sorted.length === 1 ? 28 : -32, 0.45, 0.5));
        }
        resolve(sorted);
      } catch {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = proxyUrl;
  });
}

function buildCoverPalette(rawColors, colorMode) {
  if (!Array.isArray(rawColors) || rawColors.length < 3) return null;
  if (colorMode === 'light') {
    return {
      grad: [
        clampColorLuminance(rawColors[0], 0.92, 0.96, 0.26),
        clampColorLuminance(rawColors[1], 0.89, 0.94, 0.28),
        clampColorLuminance(rawColors[2], 0.86, 0.92, 0.34)
      ],
      aurora: [
        clampColorLuminance(rawColors[0], 0.74, 0.85, 0.56),
        clampColorLuminance(rawColors[1], 0.76, 0.86, 0.52),
        clampColorLuminance(rawColors[2], 0.78, 0.88, 0.48)
      ]
    };
  }
  return {
    grad: [
      clampColorLuminance(rawColors[0], 0.06, 0.12, 0.34),
      clampColorLuminance(rawColors[1], 0.09, 0.16, 0.38),
      clampColorLuminance(rawColors[2], 0.12, 0.2, 0.42)
    ],
    aurora: [
      clampColorLuminance(rawColors[0], 0.34, 0.58, 0.62),
      clampColorLuminance(rawColors[1], 0.38, 0.62, 0.58),
      clampColorLuminance(rawColors[2], 0.26, 0.46, 0.52)
    ]
  };
}

function sliderHtml(id, label, value, min, max, step, unit = '') {
  return `
    <label class="gt-field">
      <div class="gt-field-row">
        <span>${label}</span>
        <span class="gt-val" data-val-for="${id}">${value}${unit}</span>
      </div>
      <input type="range" data-key="${id}" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}" />
    </label>
  `;
}

function toggleHtml(attr, label, checked) {
  return `
    <label class="gt-toggle">
      <span>${label}</span>
      <span class="gt-switch">
        <input type="checkbox" ${attr} ${checked ? 'checked' : ''} />
        <span class="gt-switch-track"></span>
      </span>
    </label>
  `;
}

function normalizeOverrides(res) {
  if (!res || typeof res !== 'object') return {};
  if (res.overrides && typeof res.overrides === 'object' && !Array.isArray(res.overrides)) {
    return { ...res.overrides };
  }
  const out = {};
  for (const [k, v] of Object.entries(res)) {
    if (k === 'ok' || k === 'mtime' || k === 'error') continue;
    if (typeof v === 'string') out[k] = v;
  }
  return out;
}

function mergeConfigWithDefaults(raw) {
  const mode = raw?.colorMode === 'light' ? 'light' : 'dark';
  const modeDefaults = mode === 'light' ? LIGHT_DEFAULTS : DARK_DEFAULTS;
  const next = {
    ...DEFAULT_CONFIG,
    ...modeDefaults,
    ...(raw || {}),
    colorMode: mode,
    gradientStops: Array.isArray(raw?.gradientStops)
      ? [...raw.gradientStops]
      : [...DEFAULT_CONFIG.gradientStops],
    auroraColors: Array.isArray(raw?.auroraColors)
      ? [...raw.auroraColors]
      : [...DEFAULT_CONFIG.auroraColors]
  };
  if (next.bgMode === 'image') {
    next.bgMode = 'aurora';
  }
  return next;
}

export async function activate(webncm) {
  const root = document.documentElement;
  root.classList.add('webncm-glass-active');

  const stage = ensureBgStage();
  const [savedCfg, themesRes, savedFuriganaCfg] = await Promise.all([
    webncm.api.getPluginConfig(PLUGIN_ID).catch(() => ({})),
    webncm.api.getThemes().catch(() => ({ themes: [] })),
    webncm.api.getPluginConfig(FURIGANA_PLUGIN_ID).catch(() => ({}))
  ]);

  let themes = Array.isArray(themesRes?.themes) ? themesRes.themes : [];
  let config = mergeConfigWithDefaults(savedCfg);
  let furiganaCfg = { ...DEFAULT_FURIGANA_CONFIG, ...(savedFuriganaCfg || {}) };

  let activeTab = 'bg';
  let presetFilter = 'all';
  let pluginSubTab = 'installed';
  let isOpen = false;
  let saveTimer = null;
  let furiganaSaveTimer = null;
  let lastCoverUrl = '';
  let lastCoverRawColors = null;
  let coverReqSeq = 0;
  let nestedDisposers = [];

  function cleanupNestedSections() {
    for (const dispose of nestedDisposers) {
      try {
        dispose();
      } catch {
        // ignore plugin disposer error
      }
    }
    nestedDisposers = [];
  }

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      webncm.api.savePluginConfig(PLUGIN_ID, config).catch(() => {});
    }, 220);
  }

  function scheduleFuriganaSave() {
    clearTimeout(furiganaSaveTimer);
    furiganaSaveTimer = setTimeout(() => {
      webncm.api.savePluginConfig(FURIGANA_PLUGIN_ID, furiganaCfg).catch(() => {});
    }, 220);
  }

  function emitFuriganaStyle() {
    window.dispatchEvent(
      new CustomEvent('webncm:furigana-style', {
        detail: {
          rubyScale: furiganaCfg.rubyScale,
          rubyOpacity: furiganaCfg.rubyOpacity,
          rubyColorMode: furiganaCfg.rubyColorMode
        }
      })
    );
  }

  function applyConfig() {
    const s = root.style;
    const mode = config.colorMode === 'light' ? 'light' : 'dark';
    const modeDefaults = mode === 'light' ? LIGHT_DEFAULTS : DARK_DEFAULTS;
    const grad = Array.isArray(config.gradientStops) ? config.gradientStops : DEFAULT_CONFIG.gradientStops;
    const aurora = Array.isArray(config.auroraColors) ? config.auroraColors : DEFAULT_CONFIG.auroraColors;
    const coverPalette =
      config.bgMode === 'cover' && lastCoverRawColors
        ? buildCoverPalette(lastCoverRawColors, mode)
        : null;
    const blur = Math.max(0, Number(config.glassBlur) || 0);
    const scale = Math.max(0.5, Math.min(1.6, Number(config.radiusScale) || 1.15));

    // Dual-mode semantic palette
    root.setAttribute('data-color-mode', mode);
    s.setProperty('--surface-rgb', String(config.surfaceRgb || modeDefaults.surfaceRgb));
    s.setProperty('--surface-lowest-rgb', String(config.surfaceLowestRgb || modeDefaults.surfaceLowestRgb));
    s.setProperty('--surface-high-rgb', String(config.surfaceHighRgb || modeDefaults.surfaceHighRgb));
    s.setProperty('--border-rgb', String(config.borderRgb || modeDefaults.borderRgb));
    s.setProperty('--hover-rgb', String(config.hoverRgb || modeDefaults.hoverRgb));
    s.setProperty('--highlight-rgb', String(config.highlightRgb || modeDefaults.highlightRgb));
    s.setProperty('--highlight-alpha', String(config.highlightAlpha ?? modeDefaults.highlightAlpha));
    s.setProperty('--shadow-color', String(config.shadowColor || modeDefaults.shadowColor));
    s.setProperty('--on-accent', String(config.onAccent || modeDefaults.onAccent));
    s.setProperty('--scrim-rgb', String(config.scrimRgb || modeDefaults.scrimRgb));
    s.setProperty('--text-primary', String(config.textPrimary || modeDefaults.textPrimary));
    s.setProperty('--text-muted', String(config.textMuted || modeDefaults.textMuted));
    s.setProperty('--accent', String(config.accentColor || DEFAULT_CONFIG.accentColor));
    s.setProperty('--accent-rgb', hexToRgbTuple(config.accentColor || DEFAULT_CONFIG.accentColor));

    // Background tokens
    s.setProperty('--bg-angle', `${Number(config.gradientAngle) || 135}deg`);
    if (coverPalette) {
      s.setProperty('--grad-1', coverPalette.grad[0]);
      s.setProperty('--grad-2', coverPalette.grad[1]);
      s.setProperty('--grad-3', coverPalette.grad[2]);
      s.setProperty('--aurora-1', coverPalette.aurora[0]);
      s.setProperty('--aurora-2', coverPalette.aurora[1]);
      s.setProperty('--aurora-3', coverPalette.aurora[2]);
    } else {
      s.setProperty('--grad-1', grad[0] || DEFAULT_CONFIG.gradientStops[0]);
      s.setProperty('--grad-2', grad[1] || DEFAULT_CONFIG.gradientStops[1]);
      s.setProperty('--grad-3', grad[2] || DEFAULT_CONFIG.gradientStops[2]);
      s.setProperty('--aurora-1', aurora[0] || DEFAULT_CONFIG.auroraColors[0]);
      s.setProperty('--aurora-2', aurora[1] || DEFAULT_CONFIG.auroraColors[1]);
      s.setProperty('--aurora-3', aurora[2] || DEFAULT_CONFIG.auroraColors[2]);
    }
    s.setProperty('--aurora-speed', `${Number(config.auroraSpeed) || 18}s`);
    s.setProperty('--bg-blur', `${Number(config.bgBlur) || 0}px`);
    s.setProperty('--bg-brightness', String(config.bgBrightness ?? DEFAULT_CONFIG.bgBrightness));
    s.setProperty('--bg-scrim', String(config.bgScrim ?? DEFAULT_CONFIG.bgScrim));

    // 6-region opacity + master multiplier
    s.setProperty('--glass-alpha-master', String(config.glassAlphaMaster ?? DEFAULT_CONFIG.glassAlphaMaster));
    s.setProperty('--glass-alpha-sidebar', String(config.glassAlphaSidebar ?? DEFAULT_CONFIG.glassAlphaSidebar));
    s.setProperty('--glass-alpha-header', String(config.glassAlphaHeader ?? DEFAULT_CONFIG.glassAlphaHeader));
    s.setProperty('--glass-alpha-content', String(config.glassAlphaContent ?? DEFAULT_CONFIG.glassAlphaContent));
    s.setProperty('--glass-alpha-card', String(config.glassAlphaCard ?? DEFAULT_CONFIG.glassAlphaCard));
    s.setProperty('--glass-alpha-playbar', String(config.glassAlphaPlaybar ?? DEFAULT_CONFIG.glassAlphaPlaybar));
    s.setProperty('--glass-alpha-modal', String(config.glassAlphaModal ?? DEFAULT_CONFIG.glassAlphaModal));

    // Glass texture
    s.setProperty('--glass-blur', `${blur}px`);
    s.setProperty('--glass-blur-soft', `${Math.max(4, Math.round(blur * 0.68))}px`);
    s.setProperty('--glass-blur-strong', `${Math.round(blur * 1.44)}px`);
    s.setProperty('--glass-saturate', String(config.glassSaturate ?? DEFAULT_CONFIG.glassSaturate));
    s.setProperty('--glass-noise', String(config.glassNoiseOpacity ?? DEFAULT_CONFIG.glassNoiseOpacity));
    s.setProperty('--glass-border-alpha', String(config.glassBorderAlpha ?? DEFAULT_CONFIG.glassBorderAlpha));

    // Radius scale tokens
    s.setProperty('--radius-scale', String(scale));
    s.setProperty('--radius-xs', `${(8 * scale).toFixed(1)}px`);
    s.setProperty('--radius-sm', `${(12 * scale).toFixed(1)}px`);
    s.setProperty('--radius-md', `${(16 * scale).toFixed(1)}px`);
    s.setProperty('--radius-lg', `${(22 * scale).toFixed(1)}px`);
    s.setProperty('--radius-xl', `${(28 * scale).toFixed(1)}px`);

    // Root classes & perf tier
    root.setAttribute('data-gt-perf', config.perfMode || 'balanced');
    root.classList.toggle('gt-floating-playbar', Boolean(config.floatingPlaybar));
    root.classList.toggle('gt-round-icons', Boolean(config.roundIcons));
    root.classList.toggle('gt-spring-motion', Boolean(config.springMotion));

    stage.setAttribute('data-bg-mode', config.bgMode || 'aurora');
    stage.setAttribute('data-aurora-animate', config.auroraEnabled ? 'true' : 'false');

    webncm.events?.emit?.('themeChange', { ...config });
  }

  async function refreshCoverPalette(picUrl, force = false) {
    const clean = normalizeImageUrl(picUrl);
    if (!clean) return;
    if (!force && clean === lastCoverUrl && lastCoverRawColors) {
      if (config.bgMode === 'cover') applyConfig();
      return;
    }
    lastCoverUrl = clean;
    const seq = ++coverReqSeq;
    const colors = await extractCoverColors(clean, webncm);
    if (seq !== coverReqSeq || !colors) return;
    lastCoverRawColors = colors;
    if (config.bgMode === 'cover') {
      applyConfig();
    }
  }

  const onTrackChange = (track) => {
    const picUrl =
      track?.album?.picUrl || track?.picUrl || track?.al?.picUrl || track?.song?.album?.picUrl || '';
    if (picUrl) refreshCoverPalette(picUrl);
  };
  webncm.events?.on?.('trackChange', onTrackChange);

  // Foreground quick-patch listener (used by nested custom-backdrop plugin)
  const onGlassPatch = (ev) => {
    const detail = ev?.detail;
    if (!detail || typeof detail !== 'object') return;
    let changed = false;
    if (Number.isFinite(Number(detail.glassBlur))) {
      config.glassBlur = Math.max(0, Math.min(36, Number(detail.glassBlur)));
      changed = true;
    }
    if (Number.isFinite(Number(detail.glassAlphaMaster))) {
      config.glassAlphaMaster = Math.max(0, Math.min(1.4, Number(detail.glassAlphaMaster)));
      changed = true;
    }
    if (Number.isFinite(Number(detail.glassNoiseOpacity))) {
      config.glassNoiseOpacity = Math.max(0, Math.min(0.08, Number(detail.glassNoiseOpacity)));
      changed = true;
    }
    if (!changed) return;
    applyConfig();
    scheduleSave();
    // Sync matching sliders if Tab 2 is currently open
    for (const key of ['glassBlur', 'glassAlphaMaster', 'glassNoiseOpacity']) {
      if (detail[key] === undefined) continue;
      const inp = panel.querySelector(`input[type="range"][data-key="${key}"]`);
      const badge = panel.querySelector(`[data-val-for="${key}"]`);
      if (inp) inp.value = String(config[key]);
      if (badge) {
        const unit = inp?.getAttribute('data-unit') || '';
        badge.textContent = `${config[key]}${unit}`;
      }
    }
  };
  window.addEventListener('webncm:glass-patch', onGlassPatch);

  // ---------- Studio Control Center Drawer (NO floating FAB) ----------
  const backdrop = document.createElement('div');
  backdrop.id = 'webncm-studio-backdrop';

  const panel = document.createElement('aside');
  panel.id = 'webncm-studio-panel';
  panel.setAttribute('role', 'dialog');
  panel.setAttribute('aria-modal', 'false');
  panel.setAttribute('aria-label', 'WebNCM 外观与插件控制中心');

  function togglePanel(force) {
    isOpen = typeof force === 'boolean' ? force : !isOpen;
    panel.classList.toggle('is-open', isOpen);
    backdrop.classList.toggle('is-open', isOpen);
    if (isOpen) {
      renderPanel();
    } else {
      cleanupNestedSections();
    }
  }

  backdrop.addEventListener('click', () => togglePanel(false));

  const onToggleEvent = (ev) => {
    const next = ev?.detail?.open;
    togglePanel(typeof next === 'boolean' ? next : undefined);
  };
  window.addEventListener('webncm:toggle-studio', onToggleEvent);

  const onKeyDown = (e) => {
    if (e.ctrlKey && e.shiftKey && e.key.toLowerCase() === 'm') {
      e.preventDefault();
      togglePanel();
    } else if (e.key === 'Escape' && isOpen) {
      e.stopPropagation();
      togglePanel(false);
    }
  };
  window.addEventListener('keydown', onKeyDown, true);

  function mountNestedSections() {
    cleanupNestedSections();
    const slot = panel.querySelector('#gt-nested-sections');
    if (!slot || typeof webncm.getStudioSections !== 'function') return;
    slot.innerHTML = '';
    const sections = webncm.getStudioSections(activeTab) || [];
    for (const sec of sections) {
      if (!sec || typeof sec.mount !== 'function') continue;
      const card = document.createElement('section');
      card.className = 'gt-section gt-nested-section';
      card.setAttribute('data-studio-section', sec.id || '');
      card.innerHTML = `<div class="gt-section-title">${escapeHtml(sec.title || sec.id || '扩展模块')}</div><div class="gt-nested-body"></div>`;
      slot.appendChild(card);
      const bodyEl = card.querySelector('.gt-nested-body');
      try {
        const dispose = sec.mount(bodyEl, {
          tab: activeTab,
          config: { ...config },
          webncm
        });
        if (typeof dispose === 'function') {
          nestedDisposers.push(dispose);
        }
      } catch (err) {
        console.warn(`[glass-theme] nested section "${sec.id}" mount failed:`, err);
        bodyEl.innerHTML = `<div class="gt-section-hint">模块加载失败：${escapeHtml(err?.message || '')}</div>`;
      }
    }
  }

  const onStudioSectionsChanged = () => {
    if (isOpen) mountNestedSections();
  };
  webncm.events?.on?.('studioSectionsChanged', onStudioSectionsChanged);

  async function renderInstalledSubTab(container) {
    container.innerHTML = '<div class="gt-section"><div class="gt-section-hint">正在加载已安装插件...</div></div>';
    const pluginsRes = await webncm.api.getPlugins().catch(() => ({ plugins: [] }));
    if (activeTab !== 'plugins' || pluginSubTab !== 'installed' || !isOpen) return;

    const plugins = Array.isArray(pluginsRes?.plugins) ? pluginsRes.plugins : [];
    container.innerHTML = '';

    const sec = document.createElement('div');
    sec.className = 'gt-section';
    sec.innerHTML = '<div class="gt-section-title">已安装插件（plugins/）</div>';

    if (!plugins.length) {
      sec.innerHTML += '<div class="gt-dict-empty">未检测到插件</div>';
      container.appendChild(sec);
      return;
    }

    for (const p of plugins) {
      const isBuiltin = Boolean(p.builtin) || BUILTIN_PLUGINS.has(p.id);
      const card = document.createElement('div');
      card.className = 'gt-plugin-card';
      card.innerHTML = `
        <div class="gt-plugin-top">
          <span class="gt-plugin-name">
            <span>${escapeHtml(p.name)}</span>
            <span class="gt-val">v${escapeHtml(p.version || '1.0')}</span>
            ${isBuiltin ? '<span class="gt-chip gt-chip--accent">内置</span>' : ''}
          </span>
          <label class="gt-switch">
            <input type="checkbox" data-plugin-toggle="${escapeHtml(p.id)}" ${p.enabled ? 'checked' : ''} />
            <span class="gt-switch-track"></span>
          </label>
        </div>
        <div class="gt-plugin-desc">${escapeHtml(p.description || '')}</div>
        ${
          !isBuiltin && typeof webncm.api.uninstallPlugin === 'function'
            ? `<div class="gt-plugin-actions"><span class="gt-section-hint">id: ${escapeHtml(p.id)}</span><button type="button" class="gt-btn gt-btn--sm gt-btn--danger" data-uninstall-id="${escapeHtml(p.id)}">${ICONS.trash}<span>卸载</span></button></div>`
            : ''
        }
      `;
      sec.appendChild(card);
    }

    sec.querySelectorAll('[data-plugin-toggle]').forEach((input) => {
      input.addEventListener('change', async () => {
        const pid = input.getAttribute('data-plugin-toggle');
        try {
          await webncm.api.saveState({ enabledPlugins: { [pid]: input.checked } });
          if (pid === FURIGANA_PLUGIN_ID) {
            furiganaCfg.enabled = input.checked;
            window.dispatchEvent(
              new CustomEvent('webncm:furigana-toggle', { detail: { enabled: input.checked } })
            );
          }
          showToast(`${pid} 已${input.checked ? '启用' : '禁用'}`);
        } catch {
          input.checked = !input.checked;
          showToast('保存插件状态失败');
        }
      });
    });

    sec.querySelectorAll('[data-uninstall-id]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-uninstall-id');
        btn.disabled = true;
        try {
          await webncm.api.uninstallPlugin(pid);
          showToast(`已卸载 ${pid}`);
          renderInstalledSubTab(container);
        } catch (err) {
          btn.disabled = false;
          showToast(err?.message || `卸载 ${pid} 失败`);
        }
      });
    });

    container.appendChild(sec);
  }

  async function renderMarketSubTab(container, forceRefresh = false) {
    container.innerHTML = '<div class="gt-section"><div class="gt-section-hint">正在读取审核插件索引...</div></div>';
    if (typeof webncm.api.getPluginMarket !== 'function') {
      container.innerHTML =
        '<div class="gt-section"><div class="gt-dict-empty">当前宿主尚未提供社区插件商店接口</div></div>';
      return;
    }

    let market = null;
    let loadErr = '';
    try {
      market = await webncm.api.getPluginMarket(forceRefresh);
    } catch (err) {
      loadErr = err?.message || '读取插件商店失败';
    }
    if (activeTab !== 'plugins' || pluginSubTab !== 'market' || !isOpen) return;

    container.innerHTML = '';
    const sec = document.createElement('div');
    sec.className = 'gt-section';
    const plugins = Array.isArray(market?.plugins) ? market.plugins : [];
    const srcLabel = market?.source === 'remote' ? '远程源' : '本地审核索引';

    sec.innerHTML = `
      <div class="gt-section-head">
        <div>
          <div class="gt-section-title">社区审核插件商店</div>
          <div class="gt-section-hint">${escapeHtml(srcLabel)}${market?.updatedAt ? ` · 更新于 ${escapeHtml(String(market.updatedAt).slice(0, 10))}` : ''}</div>
        </div>
        <button type="button" class="gt-btn gt-btn--sm" id="gt-market-refresh">${ICONS.refresh}<span>刷新</span></button>
      </div>
      ${loadErr ? `<div class="gt-dict-empty">${escapeHtml(loadErr)}</div>` : ''}
      <div id="gt-market-list" style="display:flex;flex-direction:column;gap:8px;"></div>
      <div class="gt-section-hint" style="margin-top:2px;">
        仅展示经固定 Tag / Commit SHA 审核白名单收录的插件。
        ${
          market?.submissionUrl
            ? `<a class="gt-store-link" href="${escapeHtml(market.submissionUrl)}" target="_blank" rel="noopener">提交新插件 PR ↗</a>`
            : '可通过仓库 <code>registry/plugins/</code> 提交 Pull Request。'
        }
      </div>
    `;
    container.appendChild(sec);

    sec.querySelector('#gt-market-refresh').addEventListener('click', () => {
      renderMarketSubTab(container, true);
    });

    const listEl = sec.querySelector('#gt-market-list');
    if (!plugins.length && !loadErr) {
      listEl.innerHTML = '<div class="gt-dict-empty">暂无已收录插件</div>';
      return;
    }

    for (const p of plugins) {
      const isBuiltin = Boolean(p.builtin) || BUILTIN_PLUGINS.has(p.id);
      const isInstalled = Boolean(p.installed) || isBuiltin;
      const catText = CATEGORY_LABELS[p.category] || p.category || '扩展';
      const perms = Array.isArray(p.permissions) ? p.permissions : [];
      const refShort = p.ref ? (p.ref.length > 12 ? p.ref.slice(0, 8) : p.ref) : '';

      const card = document.createElement('div');
      card.className = 'gt-plugin-card';
      card.innerHTML = `
        <div class="gt-plugin-top">
          <span class="gt-plugin-name">
            <span>${escapeHtml(p.name)}</span>
            <span class="gt-val">v${escapeHtml(p.version || '1.0.0')}</span>
          </span>
          <span class="gt-chip gt-chip--accent">${escapeHtml(catText)}</span>
        </div>
        <div class="gt-plugin-desc">${escapeHtml(p.description || '')}</div>
        <div class="gt-chip-row">
          ${p.author ? `<span class="gt-chip">作者: ${escapeHtml(p.author)}</span>` : ''}
          ${refShort ? `<span class="gt-chip">ref: ${escapeHtml(refShort)}</span>` : ''}
          ${perms.map((perm) => `<span class="gt-chip">${escapeHtml(perm)}</span>`).join('')}
        </div>
        <div class="gt-plugin-actions">
          <span class="gt-section-hint">${escapeHtml(p.repo || '')}</span>
          ${
            isBuiltin
              ? '<button type="button" class="gt-btn gt-btn--sm" disabled>内置插件</button>'
              : isInstalled
                ? `<div style="display:flex;gap:6px;"><button type="button" class="gt-btn gt-btn--sm" disabled>已安装</button><button type="button" class="gt-btn gt-btn--sm gt-btn--danger" data-market-uninstall="${escapeHtml(p.id)}">卸载</button></div>`
                : `<button type="button" class="gt-btn gt-btn--sm gt-btn--primary" data-market-install="${escapeHtml(p.id)}">一键安装</button>`
          }
        </div>
      `;
      listEl.appendChild(card);
    }

    listEl.querySelectorAll('[data-market-install]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-market-install');
        btn.disabled = true;
        btn.textContent = '安装中...';
        try {
          await webncm.api.installPlugin(pid);
          showToast(`已安装 ${pid}`);
          renderMarketSubTab(container, false);
        } catch (err) {
          btn.disabled = false;
          btn.textContent = '一键安装';
          showToast(err?.message || `安装 ${pid} 失败`);
        }
      });
    });

    listEl.querySelectorAll('[data-market-uninstall]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const pid = btn.getAttribute('data-market-uninstall');
        btn.disabled = true;
        try {
          await webncm.api.uninstallPlugin(pid);
          showToast(`已卸载 ${pid}`);
          renderMarketSubTab(container, false);
        } catch (err) {
          btn.disabled = false;
          showToast(err?.message || `卸载 ${pid} 失败`);
        }
      });
    });
  }

  async function renderCssDictSubTab(container) {
    container.innerHTML = '<div class="gt-section"><div class="gt-section-hint">正在加载 CSS 与读音词典...</div></div>';
    let state = {};
    let overrides = {};
    let overridesError = '';

    const [stateRes, overridesRes] = await Promise.all([
      webncm.api.getState().catch(() => ({ state: {} })),
      typeof webncm.api.getFuriganaOverrides === 'function'
        ? webncm.api.getFuriganaOverrides().catch((err) => {
            overridesError = err?.message || '词典接口暂不可用';
            return null;
          })
        : Promise.resolve(null)
    ]);

    state = stateRes?.state || {};
    if (overridesRes) {
      overrides = normalizeOverrides(overridesRes);
    } else if (!overridesError && typeof webncm.api.getFuriganaOverrides !== 'function') {
      overridesError = '当前宿主尚未提供词典接口';
    }

    if (activeTab !== 'plugins' || pluginSubTab !== 'css' || !isOpen) return;
    container.innerHTML = '';

    // Custom CSS editor
    const cssSec = document.createElement('div');
    cssSec.className = 'gt-section';
    cssSec.innerHTML = `
      <div class="gt-section-head">
        <span class="gt-section-title">全局自定义 CSS</span>
        <span class="gt-section-hint">实时热生效</span>
      </div>
      <textarea id="gt-custom-css" placeholder="/* 例：微调歌词字号或卡片圆角 */"></textarea>
      <div style="display:flex;gap:8px;">
        <button type="button" class="gt-btn gt-btn--primary" id="gt-save-css">应用并保存 CSS</button>
        <button type="button" class="gt-btn gt-btn--sm" id="gt-clear-css">清空</button>
      </div>
    `;
    const ta = cssSec.querySelector('#gt-custom-css');
    ta.value = state?.customCss || '';
    cssSec.querySelector('#gt-save-css').addEventListener('click', async () => {
      webncm.applyCustomCss?.(ta.value);
      try {
        await webncm.api.saveState({ customCss: ta.value });
        showToast('自定义 CSS 已应用并保存');
      } catch {
        showToast('保存自定义 CSS 失败');
      }
    });
    cssSec.querySelector('#gt-clear-css').addEventListener('click', async () => {
      ta.value = '';
      webncm.applyCustomCss?.('');
      await webncm.api.saveState({ customCss: '' }).catch(() => {});
      showToast('已清空自定义 CSS');
    });
    container.appendChild(cssSec);

    // Japanese furigana overrides dictionary editor
    const dictSec = document.createElement('div');
    dictSec.className = 'gt-section';
    dictSec.innerHTML = `
      <div class="gt-section-head">
        <span class="gt-section-title">日语自定义读音词典</span>
        <span class="gt-val" id="gt-dict-count">${Object.keys(overrides).length} 条</span>
      </div>
      <div class="gt-section-hint">针对歌词中易误读的汉字手动指定假名读音，保存后自动重刷注音。</div>
      <div class="gt-dict-form">
        <input type="text" id="gt-dict-kanji" placeholder="汉字 / 词组" />
        <input type="text" id="gt-dict-reading" placeholder="假名 (例: あおぞら)" />
        <button type="button" class="gt-btn gt-btn--primary gt-btn--sm" id="gt-dict-add">${ICONS.plus}<span>添加</span></button>
      </div>
      <div class="gt-dict-list" id="gt-dict-list"></div>
      ${overridesError ? `<div class="gt-section-hint">提示：${escapeHtml(overridesError)}</div>` : ''}
    `;
    container.appendChild(dictSec);

    const listEl = dictSec.querySelector('#gt-dict-list');
    const countEl = dictSec.querySelector('#gt-dict-count');
    const kanjiInput = dictSec.querySelector('#gt-dict-kanji');
    const readingInput = dictSec.querySelector('#gt-dict-reading');

    async function persistOverrides(nextOverrides, msg) {
      if (typeof webncm.api.saveFuriganaOverrides !== 'function') {
        showToast('当前宿主尚未提供词典保存接口');
        return false;
      }
      try {
        await webncm.api.saveFuriganaOverrides(nextOverrides);
        overrides = { ...nextOverrides };
        window.dispatchEvent(
          new CustomEvent('webncm:furigana-overrides-updated', {
            detail: { overrides: { ...overrides } }
          })
        );
        renderDictRows();
        showToast(msg);
        return true;
      } catch {
        showToast('保存自定义读音失败');
        return false;
      }
    }

    function renderDictRows() {
      const entries = Object.entries(overrides);
      countEl.textContent = `${entries.length} 条`;
      if (!entries.length) {
        listEl.innerHTML = '<div class="gt-dict-empty">暂无自定义读音条目</div>';
        return;
      }
      listEl.innerHTML = '';
      for (const [kanji, reading] of entries) {
        const row = document.createElement('div');
        row.className = 'gt-dict-item';
        row.innerHTML = `
          <div class="gt-dict-pair">
            <span class="gt-dict-kanji">${escapeHtml(kanji)}</span>
            <span class="gt-dict-arrow">→</span>
            <span class="gt-dict-reading">${escapeHtml(reading)}</span>
          </div>
          <button type="button" class="gt-icon-btn" title="删除词条" aria-label="删除 ${escapeHtml(kanji)}">${ICONS.trash}</button>
        `;
        row.querySelector('button').addEventListener('click', () => {
          const next = { ...overrides };
          delete next[kanji];
          persistOverrides(next, `已删除「${kanji}」`);
        });
        listEl.appendChild(row);
      }
    }

    const handleAdd = async () => {
      const kanji = kanjiInput.value.trim();
      const reading = readingInput.value.trim();
      if (!kanji || !reading) {
        showToast('请同时填写汉字与假名读音');
        return;
      }
      const next = { ...overrides, [kanji]: reading };
      const ok = await persistOverrides(next, `已保存「${kanji} → ${reading}」`);
      if (ok) {
        kanjiInput.value = '';
        readingInput.value = '';
        kanjiInput.focus();
      }
    };

    dictSec.querySelector('#gt-dict-add').addEventListener('click', handleAdd);
    readingInput.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter') {
        ev.preventDefault();
        handleAdd();
      }
    });
    renderDictRows();
  }

  function renderPluginsTab(contentEl) {
    contentEl.innerHTML = `
      <div class="gt-seg gt-seg--3">
        <button type="button" class="gt-seg-btn ${pluginSubTab === 'installed' ? 'is-active' : ''}" data-psub="installed">已安装</button>
        <button type="button" class="gt-seg-btn ${pluginSubTab === 'market' ? 'is-active' : ''}" data-psub="market">社区商店</button>
        <button type="button" class="gt-seg-btn ${pluginSubTab === 'css' ? 'is-active' : ''}" data-psub="css">CSS / 读音</button>
      </div>
      <div id="gt-plugin-sub-body" style="display:flex;flex-direction:column;gap:12px;"></div>
    `;
    const subBody = contentEl.querySelector('#gt-plugin-sub-body');

    contentEl.querySelectorAll('[data-psub]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pluginSubTab = btn.getAttribute('data-psub');
        renderPluginsTab(contentEl);
      });
    });

    if (pluginSubTab === 'market') {
      renderMarketSubTab(subBody, false);
    } else if (pluginSubTab === 'css') {
      renderCssDictSubTab(subBody);
    } else {
      renderInstalledSubTab(subBody);
    }
  }

  function renderBgTab(contentEl) {
    const darkCount = themes.filter((t) => inferThemeCategory(t) === 'dark').length;
    const lightCount = themes.filter((t) => inferThemeCategory(t) === 'light').length;
    const filteredThemes = themes.filter((t) => {
      if (presetFilter === 'all') return true;
      return inferThemeCategory(t) === presetFilter;
    });

    const presetSec = document.createElement('div');
    presetSec.className = 'gt-section';
    presetSec.innerHTML = `
      <div class="gt-section-head">
        <span class="gt-section-title">双模亚克力预设</span>
        <span class="gt-val">${config.colorMode === 'light' ? 'Light' : 'Dark'}</span>
      </div>
      <div class="gt-seg gt-seg--3">
        <button type="button" class="gt-seg-btn ${presetFilter === 'all' ? 'is-active' : ''}" data-preset-filter="all">全部 (${themes.length})</button>
        <button type="button" class="gt-seg-btn ${presetFilter === 'dark' ? 'is-active' : ''}" data-preset-filter="dark">暗色调 (${darkCount})</button>
        <button type="button" class="gt-seg-btn ${presetFilter === 'light' ? 'is-active' : ''}" data-preset-filter="light">亮色调 (${lightCount})</button>
      </div>
      <div class="gt-preset-grid"></div>
    `;

    presetSec.querySelectorAll('[data-preset-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        presetFilter = btn.getAttribute('data-preset-filter');
        renderPanel();
      });
    });

    const grid = presetSec.querySelector('.gt-preset-grid');
    for (const t of filteredThemes) {
      const cat = inferThemeCategory(t);
      const tc = t.config || {};
      const stops = Array.isArray(tc.gradientStops) ? tc.gradientStops : DEFAULT_CONFIG.gradientStops;
      const aurora = Array.isArray(tc.auroraColors) ? tc.auroraColors : [];
      const accent = tc.accentColor || '#b4befe';
      const surfRgb = tc.surfaceRgb || (cat === 'light' ? '255, 255, 255' : '24, 24, 37');
      const txtCol = tc.textPrimary || (cat === 'light' ? '#334155' : '#e6eaf8');
      const isCurrent = config.presetId === t.id;
      const thumbBg = [
        aurora[0] ? `radial-gradient(circle at 18% 20%, ${escapeHtml(aurora[0])}88, transparent 58%)` : '',
        aurora[1] ? `radial-gradient(circle at 86% 82%, ${escapeHtml(aurora[1])}77, transparent 56%)` : '',
        `linear-gradient(135deg, ${stops.map((c) => escapeHtml(c)).join(',')})`
      ]
        .filter(Boolean)
        .join(', ');

      const card = document.createElement('button');
      card.type = 'button';
      card.className = `gt-preset-card ${isCurrent ? 'is-active' : ''}`;
      card.title = t.description || t.name;
      card.innerHTML = `
        <div class="gt-preset-thumb" style="background:${thumbBg}">
          <span class="gt-mini-rail" style="background:rgba(${escapeHtml(surfRgb)}, ${cat === 'light' ? 0.62 : 0.48})"></span>
          <span class="gt-mini-main" style="background:rgba(${escapeHtml(surfRgb)}, ${cat === 'light' ? 0.56 : 0.36})">
            <span class="gt-mini-dot" style="background:${escapeHtml(accent)}"></span>
            <span class="gt-mini-lines">
              <span class="gt-mini-line" style="background:${escapeHtml(txtCol)};width:78%"></span>
              <span class="gt-mini-line" style="background:${escapeHtml(txtCol)};width:52%;opacity:0.45"></span>
            </span>
          </span>
          <span class="gt-mini-playbar" style="background:rgba(${escapeHtml(surfRgb)}, ${cat === 'light' ? 0.72 : 0.58})">
            <span class="gt-mini-progress" style="background:${escapeHtml(accent)}"></span>
          </span>
          <span class="gt-mode-badge ${cat === 'light' ? 'is-light' : 'is-dark'}">${cat === 'light' ? 'Light' : 'Dark'}</span>
        </div>
        <div class="gt-preset-meta">
          <span class="gt-preset-name">${escapeHtml(t.name)}</span>
          <span class="gt-preset-accent-dot" style="background:${escapeHtml(accent)}"></span>
        </div>
      `;
      card.addEventListener('click', () => {
        config = mergeConfigWithDefaults({
          ...tc,
          presetId: t.id,
          colorMode: tc.colorMode || cat
        });
        applyConfig();
        scheduleSave();
        renderPanel();
        showToast(`已切换：${t.name}`);
      });
      grid.appendChild(card);
    }
    contentEl.appendChild(presetSec);

    const modeSec = document.createElement('div');
    modeSec.className = 'gt-section';
    modeSec.innerHTML = `
      <div class="gt-section-title">底色氛围模式</div>
      <div class="gt-seg gt-seg--3">
        ${[
          ['aurora', '极光渐变'],
          ['gradient', '静态渐变'],
          ['cover', '封面流光']
        ]
          .map(
            ([k, label]) =>
              `<button type="button" class="gt-seg-btn ${config.bgMode === k ? 'is-active' : ''}" data-bg-mode-btn="${k}">${label}</button>`
          )
          .join('')}
      </div>
      ${toggleHtml('data-bool="auroraEnabled"', '启用动态极光流动', config.auroraEnabled)}
      ${sliderHtml('gradientAngle', '渐变角度', config.gradientAngle, 0, 360, 1, '°')}
      ${sliderHtml('auroraSpeed', '极光漂移周期', config.auroraSpeed, 6, 40, 1, 's')}
      ${sliderHtml('bgScrim', '氛围遮罩强度', config.bgScrim, 0, 0.85, 0.02)}
      <div class="gt-field">
        <span>渐变色锚点</span>
        <div class="gt-color-row">
          ${[0, 1, 2]
            .map(
              (i) =>
                `<label class="gt-color-chip"><input type="color" data-grad="${i}" value="${escapeHtml(config.gradientStops[i] || '#1e1e2e')}" /><span>色${i + 1}</span></label>`
            )
            .join('')}
        </div>
      </div>
      <div class="gt-field">
        <span>极光光斑色</span>
        <div class="gt-color-row">
          ${[0, 1, 2]
            .map(
              (i) =>
                `<label class="gt-color-chip"><input type="color" data-aurora="${i}" value="${escapeHtml(config.auroraColors[i] || '#7c6bf0')}" /><span>光${i + 1}</span></label>`
            )
            .join('')}
        </div>
      </div>
      <label class="gt-color-chip" style="justify-content:space-between;padding:7px 10px;">
        <span>全局强调色</span>
        <span style="display:inline-flex;align-items:center;gap:8px;">
          <span class="gt-val" id="gt-accent-hex">${escapeHtml(config.accentColor)}</span>
          <input type="color" id="gt-accent-color" value="${escapeHtml(config.accentColor)}" />
        </span>
      </label>
    `;
    contentEl.appendChild(modeSec);

    modeSec.querySelectorAll('[data-bg-mode-btn]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.bgMode = btn.getAttribute('data-bg-mode-btn');
        applyConfig();
        scheduleSave();
        if (config.bgMode === 'cover') {
          const currentPic =
            lastCoverUrl ||
            webncm.player?.currentTrack?.album?.picUrl ||
            webncm.player?.currentTrack?.picUrl ||
            '';
          if (currentPic) refreshCoverPalette(currentPic, true);
        }
        renderPanel();
      });
    });

    modeSec.querySelectorAll('[data-grad]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.getAttribute('data-grad'));
        config.presetId = '';
        config.gradientStops = [...config.gradientStops];
        config.gradientStops[i] = inp.value;
        applyConfig();
        scheduleSave();
      });
    });

    modeSec.querySelectorAll('[data-aurora]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const i = Number(inp.getAttribute('data-aurora'));
        config.presetId = '';
        config.auroraColors = [...config.auroraColors];
        config.auroraColors[i] = inp.value;
        applyConfig();
        scheduleSave();
      });
    });

    modeSec.querySelector('#gt-accent-color').addEventListener('input', (e) => {
      config.presetId = '';
      config.accentColor = e.target.value;
      const hexBadge = modeSec.querySelector('#gt-accent-hex');
      if (hexBadge) hexBadge.textContent = e.target.value;
      applyConfig();
      scheduleSave();
    });
  }

  function renderPanel() {
    cleanupNestedSections();

    panel.innerHTML = `
      <div class="gt-studio-header">
        <div class="gt-studio-title">
          <span class="gt-studio-title-icon">${ICONS.palette}</span>
          <span>外观与插件中心</span>
          <span class="gt-studio-kbd">Ctrl+Shift+M</span>
        </div>
        <button type="button" class="gt-studio-close" id="gt-close-btn" title="关闭 (Esc)" aria-label="关闭">${ICONS.close}</button>
      </div>
      <div class="gt-studio-tabs" role="tablist">
        <button type="button" role="tab" class="gt-studio-tab ${activeTab === 'bg' ? 'is-active' : ''}" data-tab="bg">${ICONS.sparkles}<span>背景渐变</span></button>
        <button type="button" role="tab" class="gt-studio-tab ${activeTab === 'glass' ? 'is-active' : ''}" data-tab="glass">${ICONS.layers}<span>透明磨砂</span></button>
        <button type="button" role="tab" class="gt-studio-tab ${activeTab === 'shape' ? 'is-active' : ''}" data-tab="shape">${ICONS.shapes}<span>圆角图标</span></button>
        <button type="button" role="tab" class="gt-studio-tab ${activeTab === 'plugins' ? 'is-active' : ''}" data-tab="plugins">${ICONS.sliders}<span>插件/CSS</span></button>
      </div>
      <div class="gt-studio-body" id="gt-studio-body">
        <div id="gt-tab-content"></div>
        <div id="gt-nested-sections"></div>
      </div>
      <div class="gt-studio-footer">
        <button type="button" class="gt-btn" id="gt-export-btn">${ICONS.download}<span>导出 JSON</span></button>
        <button type="button" class="gt-btn" id="gt-import-btn">${ICONS.upload}<span>导入 JSON</span></button>
        <button type="button" class="gt-btn" id="gt-reset-btn">${ICONS.rotate}<span>恢复默认</span></button>
      </div>
    `;

    panel.querySelector('#gt-close-btn').addEventListener('click', () => togglePanel(false));
    panel.querySelectorAll('[data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.getAttribute('data-tab');
        renderPanel();
      });
    });

    const contentEl = panel.querySelector('#gt-tab-content');

    if (activeTab === 'bg') {
      renderBgTab(contentEl);
    } else if (activeTab === 'glass') {
      const perfSec = document.createElement('div');
      perfSec.className = 'gt-section';
      const perfHints = {
        smooth: '减少重度模糊与噪点，核显 / 低功耗设备更顺滑。',
        balanced: '核心区域保留真实磨砂与细微噪点，观感与性能均衡。',
        high: '全区域高饱和强磨砂与颗粒质感，视觉层次最丰富。'
      };
      perfSec.innerHTML = `
        <div class="gt-section-title">磨砂性能档位</div>
        <div class="gt-seg gt-seg--3">
          ${[
            ['smooth', '流畅优先'],
            ['balanced', '平衡'],
            ['high', '高画质']
          ]
            .map(
              ([k, label]) =>
                `<button type="button" class="gt-seg-btn ${config.perfMode === k ? 'is-active' : ''}" data-perf-btn="${k}">${label}</button>`
            )
            .join('')}
        </div>
        <div class="gt-section-hint">${perfHints[config.perfMode] || perfHints.balanced}</div>
        ${sliderHtml('glassBlur', '磨砂模糊半径', config.glassBlur, 0, 36, 1, 'px')}
        ${sliderHtml('glassSaturate', '模糊色彩饱和度', config.glassSaturate, 1, 2, 0.02)}
        ${sliderHtml('glassNoiseOpacity', '磨砂颗粒质感', config.glassNoiseOpacity, 0, 0.08, 0.002)}
        ${sliderHtml('glassBorderAlpha', '高光描边透明度', config.glassBorderAlpha, 0, 0.35, 0.01)}
      `;
      contentEl.appendChild(perfSec);

      perfSec.querySelectorAll('[data-perf-btn]').forEach((btn) => {
        btn.addEventListener('click', () => {
          config.perfMode = btn.getAttribute('data-perf-btn');
          applyConfig();
          scheduleSave();
          renderPanel();
        });
      });

      const alphaSec = document.createElement('div');
      alphaSec.className = 'gt-section';
      alphaSec.innerHTML = `
        <div class="gt-section-head">
          <span class="gt-section-title">6 区域独立透明度</span>
          <span class="gt-section-hint">0 = 完全通透</span>
        </div>
        ${sliderHtml('glassAlphaMaster', '全局透明联动倍率', config.glassAlphaMaster, 0, 1.4, 0.02, '×')}
        ${sliderHtml('glassAlphaSidebar', '左侧图标栏', config.glassAlphaSidebar, 0, 0.95, 0.02)}
        ${sliderHtml('glassAlphaHeader', '顶栏', config.glassAlphaHeader, 0, 0.95, 0.02)}
        ${sliderHtml('glassAlphaContent', '主内容底板', config.glassAlphaContent, 0, 0.95, 0.02)}
        ${sliderHtml('glassAlphaCard', '卡片与列表悬停', config.glassAlphaCard, 0, 0.95, 0.02)}
        ${sliderHtml('glassAlphaPlaybar', '底部悬浮播放栏', config.glassAlphaPlaybar, 0, 0.95, 0.02)}
        ${sliderHtml('glassAlphaModal', '弹窗与抽屉', config.glassAlphaModal, 0, 0.95, 0.02)}
      `;
      contentEl.appendChild(alphaSec);
    } else if (activeTab === 'shape') {
      const shapeSec = document.createElement('div');
      shapeSec.className = 'gt-section';
      shapeSec.innerHTML = `
        <div class="gt-section-title">圆角与图标软化</div>
        ${sliderHtml('radiusScale', '全局圆角缩放倍率', config.radiusScale, 0.5, 1.6, 0.02, '×')}
        ${toggleHtml('data-bool="floatingPlaybar"', '底部悬浮胶囊播放栏', config.floatingPlaybar)}
        ${toggleHtml('data-bool="roundIcons"', '圆润化 SVG 图标端点', config.roundIcons)}
        ${toggleHtml('data-bool="springMotion"', '启用弹簧微动效', config.springMotion)}
      `;
      contentEl.appendChild(shapeSec);

      const rubySec = document.createElement('div');
      rubySec.className = 'gt-section';
      rubySec.innerHTML = `
        <div class="gt-section-head">
          <span class="gt-section-title">日语振假名样式联动</span>
          <span class="gt-section-hint">同步至 jp-furigana</span>
        </div>
        <div class="gt-ruby-preview">
          <ruby>夜<rt>よる</rt></ruby>の<ruby>風<rt>かぜ</rt></ruby>に<ruby>星<rt>ほし</rt></ruby>が<ruby>溶<rt>と</rt></ruby>ける
        </div>
        <label class="gt-field">
          <div class="gt-field-row">
            <span>假名字号倍率</span>
            <span class="gt-val" data-furi-val="rubyScale">${Number(furiganaCfg.rubyScale).toFixed(2)}×</span>
          </div>
          <input type="range" data-furi-key="rubyScale" min="0.40" max="0.75" step="0.01" value="${furiganaCfg.rubyScale}" data-unit="×" />
        </label>
        <label class="gt-field">
          <div class="gt-field-row">
            <span>假名透明度</span>
            <span class="gt-val" data-furi-val="rubyOpacity">${Number(furiganaCfg.rubyOpacity).toFixed(2)}</span>
          </div>
          <input type="range" data-furi-key="rubyOpacity" min="0.35" max="1.00" step="0.01" value="${furiganaCfg.rubyOpacity}" data-unit="" />
        </label>
        <div class="gt-field">
          <span>假名配色模式</span>
          <div class="gt-seg gt-seg--2">
            <button type="button" class="gt-seg-btn ${furiganaCfg.rubyColorMode === 'accent' ? 'is-active' : ''}" data-furi-color="accent">跟随强调色</button>
            <button type="button" class="gt-seg-btn ${furiganaCfg.rubyColorMode === 'soft-white' ? 'is-active' : ''}" data-furi-color="soft-white">柔和白</button>
          </div>
        </div>
      `;
      contentEl.appendChild(rubySec);

      rubySec.querySelectorAll('input[type="range"][data-furi-key]').forEach((inp) => {
        inp.addEventListener('input', () => {
          const key = inp.getAttribute('data-furi-key');
          const unit = inp.getAttribute('data-unit') || '';
          const val = Number(inp.value);
          furiganaCfg[key] = val;
          const badge = rubySec.querySelector(`[data-furi-val="${key}"]`);
          if (badge) badge.textContent = `${val.toFixed(2)}${unit}`;
          root.style.setProperty(key === 'rubyScale' ? '--ncm-ruby-scale' : '--ncm-ruby-opacity', String(val));
          emitFuriganaStyle();
          scheduleFuriganaSave();
        });
      });

      rubySec.querySelectorAll('[data-furi-color]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const mode = btn.getAttribute('data-furi-color');
          furiganaCfg.rubyColorMode = mode;
          root.style.setProperty(
            '--ncm-ruby-color',
            mode === 'soft-white' ? 'rgba(230, 234, 248, 0.88)' : 'var(--accent)'
          );
          rubySec.querySelectorAll('[data-furi-color]').forEach((b) => {
            b.classList.toggle('is-active', b.getAttribute('data-furi-color') === mode);
          });
          emitFuriganaStyle();
          scheduleFuriganaSave();
        });
      });
    } else if (activeTab === 'plugins') {
      renderPluginsTab(contentEl);
    }

    // Bind sliders & toggles belonging to glass-theme content
    contentEl.querySelectorAll('input[type="range"][data-key]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.getAttribute('data-key');
        const unit = inp.getAttribute('data-unit') || '';
        const val = Number(inp.value);
        config[key] = val;
        const badge = contentEl.querySelector(`[data-val-for="${key}"]`);
        if (badge) badge.textContent = `${val}${unit}`;
        applyConfig();
        scheduleSave();
      });
    });

    contentEl.querySelectorAll('input[type="checkbox"][data-bool]').forEach((inp) => {
      inp.addEventListener('change', () => {
        config[inp.getAttribute('data-bool')] = inp.checked;
        applyConfig();
        scheduleSave();
      });
    });

    // Mount nested sections registered by independent plugins (e.g. custom-backdrop)
    mountNestedSections();

    panel.querySelector('#gt-export-btn').addEventListener('click', () => {
      const payload = {
        id: config.presetId || 'custom',
        category: config.colorMode || 'dark',
        config
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'webncm-acrylic-theme.json';
      a.click();
      URL.revokeObjectURL(url);
      showToast('主题配置已导出 JSON');
    });

    panel.querySelector('#gt-import-btn').addEventListener('click', () => {
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = 'application/json,.json';
      picker.onchange = async () => {
        const file = picker.files?.[0];
        if (!file) return;
        try {
          const parsed = JSON.parse(await file.text());
          const incoming = parsed?.config && typeof parsed.config === 'object' ? parsed.config : parsed;
          config = mergeConfigWithDefaults(incoming);
          applyConfig();
          scheduleSave();
          renderPanel();
          showToast('主题配置已导入');
        } catch {
          showToast('JSON 格式无效');
        }
      };
      picker.click();
    });

    panel.querySelector('#gt-reset-btn').addEventListener('click', () => {
      config = mergeConfigWithDefaults(DEFAULT_CONFIG);
      applyConfig();
      scheduleSave();
      renderPanel();
      showToast('已恢复默认 Catppuccin Mocha Lavender 预设');
    });
  }

  document.body.appendChild(backdrop);
  document.body.appendChild(panel);
  applyConfig();

  const initialPic =
    webncm.player?.currentTrack?.album?.picUrl || webncm.player?.currentTrack?.picUrl || '';
  if (initialPic) {
    refreshCoverPalette(initialPic);
  }

  return () => {
    clearTimeout(saveTimer);
    clearTimeout(furiganaSaveTimer);
    cleanupNestedSections();
    webncm.events?.off?.('trackChange', onTrackChange);
    webncm.events?.off?.('studioSectionsChanged', onStudioSectionsChanged);
    window.removeEventListener('webncm:toggle-studio', onToggleEvent);
    window.removeEventListener('webncm:glass-patch', onGlassPatch);
    window.removeEventListener('keydown', onKeyDown, true);
    backdrop.remove();
    panel.remove();
    stage.remove();
    root.removeAttribute('data-gt-perf');
    root.removeAttribute('data-color-mode');
    root.classList.remove(
      'webncm-glass-active',
      'gt-floating-playbar',
      'gt-round-icons',
      'gt-spring-motion'
    );
    for (const prop of MANAGED_CSS_VARS) {
      root.style.removeProperty(prop);
    }
  };
}
