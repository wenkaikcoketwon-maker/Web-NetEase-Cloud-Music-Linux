const PLUGIN_ID = 'jp-furigana';

const DEFAULT_CONFIG = {
  enabled: true,
  rubyScale: 0.52,
  rubyOpacity: 0.84,
  rubyColorMode: 'accent'
};

const SOFT_WHITE_RUBY = 'rgba(230, 234, 248, 0.88)';

function clampNumber(value, min, max, fallback) {
  const num = Number(value);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num * 100) / 100));
}

function normalizeColorMode(mode) {
  return mode === 'soft-white' ? 'soft-white' : 'accent';
}

function resolveRubyColor(mode) {
  return normalizeColorMode(mode) === 'soft-white' ? SOFT_WHITE_RUBY : 'var(--accent)';
}

function normalizeConfig(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    enabled: typeof src.enabled === 'boolean' ? src.enabled : DEFAULT_CONFIG.enabled,
    rubyScale: clampNumber(src.rubyScale, 0.4, 0.75, DEFAULT_CONFIG.rubyScale),
    rubyOpacity: clampNumber(src.rubyOpacity, 0.35, 1.0, DEFAULT_CONFIG.rubyOpacity),
    rubyColorMode: normalizeColorMode(src.rubyColorMode)
  };
}

function hashText(str) {
  // Fast FNV-1a 32-bit hash for stable text signatures without storing large keys
  let hash = 0x811c9dc5;
  for (let i = 0; i < str.length; i += 1) {
    hash ^= str.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export async function activate(webncm) {
  const saved = await webncm.api.getPluginConfig(PLUGIN_ID).catch(() => ({}));
  let config = normalizeConfig(saved);
  const memCache = new Map();

  function applyStyle() {
    const root = document.documentElement;
    root.style.setProperty('--ncm-ruby-scale', String(config.rubyScale));
    root.style.setProperty('--ncm-ruby-opacity', String(config.rubyOpacity));
    root.style.setProperty('--ncm-ruby-color', resolveRubyColor(config.rubyColorMode));
    root.classList.toggle('ncm-furigana-enabled', Boolean(config.enabled));
  }

  function persistConfig() {
    webncm.api.savePluginConfig(PLUGIN_ID, { ...config }).catch(() => {});
  }

  function notifyTransformsChanged() {
    try {
      webncm.events?.emit?.('lyricTransformsChanged', { source: PLUGIN_ID });
    } catch {
      // Ignore host event emitter issues
    }
  }

  applyStyle();

  const onToggle = (ev) => {
    const next = ev?.detail?.enabled;
    const prevEnabled = config.enabled;
    config.enabled = typeof next === 'boolean' ? next : !config.enabled;
    applyStyle();
    persistConfig();
    if (!prevEnabled && config.enabled) {
      notifyTransformsChanged();
    }
  };

  const onStyle = (ev) => {
    const detail = ev?.detail;
    if (!detail || typeof detail !== 'object') return;
    if (detail.rubyScale !== undefined) {
      config.rubyScale = clampNumber(detail.rubyScale, 0.4, 0.75, config.rubyScale);
    }
    if (detail.rubyOpacity !== undefined) {
      config.rubyOpacity = clampNumber(detail.rubyOpacity, 0.35, 1.0, config.rubyOpacity);
    }
    if (detail.rubyColorMode !== undefined) {
      config.rubyColorMode = normalizeColorMode(detail.rubyColorMode);
    }
    applyStyle();
    persistConfig();
  };

  const onOverridesUpdated = () => {
    memCache.clear();
    notifyTransformsChanged();
  };

  window.addEventListener('webncm:furigana-toggle', onToggle);
  window.addEventListener('webncm:furigana-style', onStyle);
  window.addEventListener('webncm:furigana-overrides-updated', onOverridesUpdated);

  webncm.registerLyricTransform(PLUGIN_ID, async ({ songId, lines }) => {
    if (!config.enabled || !Array.isArray(lines) || lines.length === 0) {
      return lines;
    }

    // 仅读取原文 text，绝不将翻译 trText 发送到注音服务
    const texts = lines.map((line) => String(line?.text || ''));
    const joined = texts.join('\n');
    // 仅对包含假名的歌词请求后端注音，避免纯中文/纯英文歌产生额外请求
    if (!/[\u3040-\u30ff]/.test(joined)) {
      return lines;
    }

    const cacheKey = `${songId || 'unknown'}:${texts.length}:${hashText(joined)}`;
    let data = memCache.get(cacheKey);
    if (!data) {
      try {
        data = await webncm.api.furigana(String(songId || ''), texts);
        if (data && Array.isArray(data.results)) {
          memCache.set(cacheKey, data);
        }
      } catch (err) {
        console.warn('[jp-furigana] 分词服务请求失败:', err);
        return lines;
      }
    }

    if (!data?.isJapanese || !Array.isArray(data.results)) {
      return lines;
    }

    return lines.map((line, idx) => {
      const tokens = data.results[idx];
      if (!Array.isArray(tokens) || tokens.length === 0) {
        return line;
      }
      const hasRuby = tokens.some((tok) => Boolean(tok?.ruby));
      if (!hasRuby) {
        return line;
      }
      return {
        ...line,
        rubyTokens: tokens
      };
    });
  });

  return () => {
    webncm.unregisterLyricTransform(PLUGIN_ID);
    window.removeEventListener('webncm:furigana-toggle', onToggle);
    window.removeEventListener('webncm:furigana-style', onStyle);
    window.removeEventListener('webncm:furigana-overrides-updated', onOverridesUpdated);
    memCache.clear();
    document.documentElement.classList.remove('ncm-furigana-enabled');
  };
}
