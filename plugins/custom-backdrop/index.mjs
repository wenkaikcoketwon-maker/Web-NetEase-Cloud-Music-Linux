const PLUGIN_ID = 'custom-backdrop';
const SECTION_ID = 'custom-backdrop';

const DEFAULT_CONFIG = {
  enabled: false,
  sourceUrl: '',
  activeFilename: '',
  rotateOnTrack: false,
  opacity: 0.72,
  blur: 14,
  themeTint: 0.36,
  brightness: 0.92,
  saturation: 1.05,
  scrim: 0.28,
  fit: 'cover',
  focusX: 50,
  focusY: 50
};

const ICONS = {
  upload:
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" x2="12" y1="3" y2="15"/></svg>',
  trash:
    '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>'
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function escapeCssUrl(url) {
  return String(url ?? '').replace(/["\\()\r\n]/g, (ch) => `\\${ch}`);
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
  }, 2000);
}

function ensureBackdropElement() {
  let rootEl = document.getElementById('webncm-custom-backdrop');
  if (!rootEl) {
    rootEl = document.createElement('div');
    rootEl.id = 'webncm-custom-backdrop';
    rootEl.setAttribute('aria-hidden', 'true');
    rootEl.innerHTML = `
      <div class="cb-layer cb-image"></div>
      <div class="cb-layer cb-tint"></div>
      <div class="cb-layer cb-scrim"></div>
    `;
  }
  const stage = document.getElementById('webncm-bg-stage');
  if (stage) {
    rootEl.classList.remove('is-standalone');
    if (rootEl.parentElement !== stage) {
      const scrim = stage.querySelector('.gt-scrim-layer');
      if (scrim) stage.insertBefore(rootEl, scrim);
      else stage.appendChild(rootEl);
    }
  } else if (!rootEl.isConnected) {
    rootEl.classList.add('is-standalone');
    document.body.prepend(rootEl);
  }
  return rootEl;
}

function sliderHtml(id, label, value, min, max, step, unit = '') {
  return `
    <label class="gt-field">
      <div class="gt-field-row">
        <span>${label}</span>
        <span class="gt-val" data-cb-val="${id}">${value}${unit}</span>
      </div>
      <input type="range" data-cb-key="${id}" min="${min}" max="${max}" step="${step}" value="${value}" data-unit="${unit}" />
    </label>
  `;
}

export async function activate(webncm) {
  const saved = await webncm.api.getPluginConfig(PLUGIN_ID).catch(() => ({}));
  let config = { ...DEFAULT_CONFIG, ...(saved || {}) };
  let backgrounds = [];
  let saveTimer = null;
  let lastTrackId = '';

  const layerEl = ensureBackdropElement();
  const imgEl = layerEl.querySelector('.cb-image');
  const tintEl = layerEl.querySelector('.cb-tint');
  const scrimEl = layerEl.querySelector('.cb-scrim');

  function scheduleSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      webncm.api.savePluginConfig(PLUGIN_ID, config).catch(() => {});
    }, 220);
  }

  function applyBackdrop() {
    ensureBackdropElement();
    const active = Boolean(config.enabled && config.sourceUrl);
    layerEl.classList.toggle('is-active', active);

    if (imgEl) {
      imgEl.style.backgroundImage = config.sourceUrl
        ? `url("${escapeCssUrl(config.sourceUrl)}")`
        : 'none';
      imgEl.style.backgroundSize = config.fit === 'contain' ? 'contain' : 'cover';
      imgEl.style.backgroundPosition = `${Number(config.focusX) || 50}% ${Number(config.focusY) || 50}%`;
      imgEl.style.opacity = active ? String(config.opacity) : '0';
      imgEl.style.filter = `blur(${Number(config.blur) || 0}px) brightness(${Number(config.brightness) || 1}) saturate(${Number(config.saturation) || 1})`;
    }
    if (tintEl) {
      tintEl.style.opacity = active ? String(config.themeTint) : '0';
    }
    if (scrimEl) {
      scrimEl.style.background = `rgba(var(--scrim-rgb, 14, 14, 24), ${Number(config.scrim) || 0})`;
      scrimEl.style.opacity = active ? '1' : '0';
    }
  }

  async function refreshGallery() {
    if (typeof webncm.api.listBackgrounds !== 'function') return [];
    try {
      const res = await webncm.api.listBackgrounds();
      backgrounds = Array.isArray(res?.backgrounds) ? res.backgrounds : [];
    } catch {
      backgrounds = [];
    }
    return backgrounds;
  }

  const onThemeChange = () => {
    // Re-ensure proper z-order inside #webncm-bg-stage without altering any theme token
    applyBackdrop();
  };
  webncm.events?.on?.('themeChange', onThemeChange);

  const onTrackChange = (track) => {
    if (!config.enabled || !config.rotateOnTrack || backgrounds.length < 2) return;
    const tid = String(track?.id || '');
    if (tid && tid === lastTrackId) return;
    lastTrackId = tid;
    const idx = backgrounds.findIndex((b) => b.url === config.sourceUrl || b.filename === config.activeFilename);
    const next = backgrounds[(idx + 1) % backgrounds.length];
    if (next) {
      config.sourceUrl = next.url;
      config.activeFilename = next.filename;
      applyBackdrop();
      scheduleSave();
    }
  };
  webncm.events?.on?.('trackChange', onTrackChange);

  // Initial load of gallery list (silent, for rotation support)
  refreshGallery().then(() => {
    if (config.enabled && !config.sourceUrl && backgrounds.length) {
      config.sourceUrl = backgrounds[0].url;
      config.activeFilename = backgrounds[0].filename;
      applyBackdrop();
    }
  });
  applyBackdrop();

  function mountStudioUI(container, ctx) {
    let alive = true;
    const currentBlur =
      ctx?.config?.glassBlur ??
      (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--glass-blur')) || 18);
    const currentMaster =
      ctx?.config?.glassAlphaMaster ??
      (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--glass-alpha-master')) || 1);

    container.innerHTML = `
      <div class="cb-wrap">
        <label class="gt-toggle">
          <span>启用自定义壁纸层</span>
          <span class="gt-switch">
            <input type="checkbox" id="cb-enabled" ${config.enabled ? 'checked' : ''} />
            <span class="gt-switch-track"></span>
          </span>
        </label>
        <div class="gt-section-hint">仅叠加壁纸并自动融合当前主题色，不改变文字、强调色、圆角与磨砂风格。</div>

        <div class="cb-dropzone" id="cb-dropzone" role="button" tabindex="0">
          <span class="cb-dropzone-icon">${ICONS.upload}</span>
          <span>点击或拖拽图片上传（自动持久化至本地）</span>
          <span style="font-size:10px;opacity:0.75;">JPG / PNG / WebP / GIF · 最大 10MB</span>
        </div>

        <div class="cb-url-row">
          <input type="url" id="cb-url-input" placeholder="或输入远程图片 URL (https://...)" value="${config.sourceUrl && /^https?:\/\//i.test(config.sourceUrl) ? escapeHtml(config.sourceUrl) : ''}" />
          <button type="button" class="gt-btn gt-btn--sm gt-btn--primary" id="cb-url-apply">应用</button>
        </div>

        <div class="gt-field">
          <div class="gt-field-row">
            <span class="cb-sub-title">本地壁纸画廊</span>
            <span class="gt-val" id="cb-gallery-count">${backgrounds.length} 张</span>
          </div>
          <div class="cb-gallery" id="cb-gallery"></div>
        </div>

        <label class="gt-toggle">
          <span>切歌自动轮换画廊壁纸</span>
          <span class="gt-switch">
            <input type="checkbox" id="cb-rotate" ${config.rotateOnTrack ? 'checked' : ''} />
            <span class="gt-switch-track"></span>
          </span>
        </label>

        <div class="cb-divider"></div>
        <div class="cb-sub-title">背景层参数（独立于主题）</div>

        <div class="gt-field">
          <span>铺满方式</span>
          <div class="gt-seg gt-seg--2">
            <button type="button" class="gt-seg-btn ${config.fit !== 'contain' ? 'is-active' : ''}" data-cb-fit="cover">填满裁剪 (Cover)</button>
            <button type="button" class="gt-seg-btn ${config.fit === 'contain' ? 'is-active' : ''}" data-cb-fit="contain">完整显示 (Contain)</button>
          </div>
        </div>

        ${sliderHtml('opacity', '背景透明度', Math.round(config.opacity * 100), 0, 100, 1, '%')}
        ${sliderHtml('blur', '背景模糊', config.blur, 0, 50, 1, 'px')}
        ${sliderHtml('themeTint', '主题氛围融合', Math.round(config.themeTint * 100), 0, 80, 1, '%')}
        ${sliderHtml('brightness', '亮度', config.brightness, 0.4, 1.3, 0.02)}
        ${sliderHtml('saturation', '饱和度', config.saturation, 0.4, 1.6, 0.02)}
        ${sliderHtml('scrim', '护眼遮罩', config.scrim, 0, 0.85, 0.02)}
        <div class="cb-grid-2">
          ${sliderHtml('focusX', '焦点 X', config.focusX, 0, 100, 1, '%')}
          ${sliderHtml('focusY', '焦点 Y', config.focusY, 0, 100, 1, '%')}
        </div>

        <div class="cb-divider"></div>
        <div class="cb-sub-title">前景面板联动微调</div>
        <label class="gt-field">
          <div class="gt-field-row">
            <span>前景磨砂模糊</span>
            <span class="gt-val" id="cb-fg-blur-val">${Math.round(currentBlur)}px</span>
          </div>
          <input type="range" id="cb-fg-blur" min="0" max="36" step="1" value="${Math.round(currentBlur)}" />
        </label>
        <label class="gt-field">
          <div class="gt-field-row">
            <span>前景全局透明倍率</span>
            <span class="gt-val" id="cb-fg-alpha-val">${Number(currentMaster).toFixed(2)}×</span>
          </div>
          <input type="range" id="cb-fg-alpha" min="0" max="1.4" step="0.02" value="${Number(currentMaster)}" />
        </label>
      </div>
    `;

    const galleryEl = container.querySelector('#cb-gallery');
    const countEl = container.querySelector('#cb-gallery-count');
    const enabledEl = container.querySelector('#cb-enabled');
    const rotateEl = container.querySelector('#cb-rotate');
    const dropzone = container.querySelector('#cb-dropzone');
    const urlInput = container.querySelector('#cb-url-input');

    function renderGallery() {
      if (!alive) return;
      countEl.textContent = `${backgrounds.length} 张`;
      if (!backgrounds.length) {
        galleryEl.innerHTML =
          '<div class="gt-dict-empty" style="grid-column:1/-1;padding:8px;">暂无已上传壁纸</div>';
        return;
      }
      galleryEl.innerHTML = '';
      for (const bg of backgrounds) {
        const isCurrent = config.sourceUrl === bg.url || config.activeFilename === bg.filename;
        const item = document.createElement('div');
        item.className = `cb-gallery-item ${isCurrent ? 'is-active' : ''}`;
        item.title = bg.filename;
        item.innerHTML = `
          <img src="${escapeHtml(bg.url)}" alt="${escapeHtml(bg.filename)}" loading="lazy" />
          <button type="button" class="cb-gallery-del" title="删除壁纸" aria-label="删除">${ICONS.trash}</button>
        `;
        item.addEventListener('click', (ev) => {
          if (ev.target.closest('.cb-gallery-del')) return;
          config.sourceUrl = bg.url;
          config.activeFilename = bg.filename;
          config.enabled = true;
          enabledEl.checked = true;
          applyBackdrop();
          scheduleSave();
          renderGallery();
        });
        item.querySelector('.cb-gallery-del').addEventListener('click', async (ev) => {
          ev.stopPropagation();
          try {
            await webncm.api.deleteBackground(bg.filename);
            backgrounds = backgrounds.filter((b) => b.filename !== bg.filename);
            if (config.activeFilename === bg.filename || config.sourceUrl === bg.url) {
              config.activeFilename = backgrounds[0]?.filename || '';
              config.sourceUrl = backgrounds[0]?.url || '';
              if (!config.sourceUrl) {
                config.enabled = false;
                enabledEl.checked = false;
              }
              applyBackdrop();
              scheduleSave();
            }
            renderGallery();
            showToast('壁纸已删除');
          } catch {
            showToast('删除壁纸失败');
          }
        });
        galleryEl.appendChild(item);
      }
    }

    async function handleFileUpload(file) {
      if (!file) return;
      if (!file.type.startsWith('image/')) {
        showToast('请选择图片文件');
        return;
      }
      if (typeof webncm.api.uploadBackground !== 'function') {
        showToast('当前宿主尚未提供壁纸上传接口');
        return;
      }
      try {
        showToast('正在上传壁纸...');
        const res = await webncm.api.uploadBackground(file);
        const bg = res?.background;
        if (!bg?.url) throw new Error(res?.error || '上传失败');
        backgrounds = [bg, ...backgrounds.filter((b) => b.filename !== bg.filename)];
        config.sourceUrl = bg.url;
        config.activeFilename = bg.filename;
        config.enabled = true;
        enabledEl.checked = true;
        applyBackdrop();
        scheduleSave();
        renderGallery();
        showToast('壁纸已上传并启用');
      } catch (err) {
        showToast(err?.message || '上传壁纸失败');
      }
    }

    enabledEl.addEventListener('change', () => {
      config.enabled = enabledEl.checked;
      applyBackdrop();
      scheduleSave();
    });

    rotateEl.addEventListener('change', () => {
      config.rotateOnTrack = rotateEl.checked;
      scheduleSave();
    });

    dropzone.addEventListener('click', () => {
      const picker = document.createElement('input');
      picker.type = 'file';
      picker.accept = 'image/jpeg,image/png,image/webp,image/gif';
      picker.onchange = () => handleFileUpload(picker.files?.[0]);
      picker.click();
    });
    dropzone.addEventListener('keydown', (ev) => {
      if (ev.key === 'Enter' || ev.key === ' ') {
        ev.preventDefault();
        dropzone.click();
      }
    });
    dropzone.addEventListener('dragover', (ev) => {
      ev.preventDefault();
      dropzone.classList.add('is-dragover');
    });
    dropzone.addEventListener('dragleave', () => {
      dropzone.classList.remove('is-dragover');
    });
    dropzone.addEventListener('drop', (ev) => {
      ev.preventDefault();
      dropzone.classList.remove('is-dragover');
      handleFileUpload(ev.dataTransfer?.files?.[0]);
    });

    container.querySelector('#cb-url-apply').addEventListener('click', () => {
      const val = urlInput.value.trim();
      if (!val) {
        showToast('请输入有效的图片 URL');
        return;
      }
      config.sourceUrl = val;
      config.activeFilename = '';
      config.enabled = true;
      enabledEl.checked = true;
      applyBackdrop();
      scheduleSave();
      renderGallery();
      showToast('已应用远程壁纸');
    });

    container.querySelectorAll('[data-cb-fit]').forEach((btn) => {
      btn.addEventListener('click', () => {
        config.fit = btn.getAttribute('data-cb-fit');
        container.querySelectorAll('[data-cb-fit]').forEach((b) => {
          b.classList.toggle('is-active', b.getAttribute('data-cb-fit') === config.fit);
        });
        applyBackdrop();
        scheduleSave();
      });
    });

    container.querySelectorAll('input[type="range"][data-cb-key]').forEach((inp) => {
      inp.addEventListener('input', () => {
        const key = inp.getAttribute('data-cb-key');
        const unit = inp.getAttribute('data-unit') || '';
        const raw = Number(inp.value);
        if (key === 'opacity' || key === 'themeTint') {
          config[key] = raw / 100;
        } else {
          config[key] = raw;
        }
        const badge = container.querySelector(`[data-cb-val="${key}"]`);
        if (badge) badge.textContent = `${raw}${unit}`;
        applyBackdrop();
        scheduleSave();
      });
    });

    const fgBlurEl = container.querySelector('#cb-fg-blur');
    const fgBlurVal = container.querySelector('#cb-fg-blur-val');
    fgBlurEl.addEventListener('input', () => {
      const val = Number(fgBlurEl.value);
      fgBlurVal.textContent = `${val}px`;
      window.dispatchEvent(new CustomEvent('webncm:glass-patch', { detail: { glassBlur: val } }));
    });

    const fgAlphaEl = container.querySelector('#cb-fg-alpha');
    const fgAlphaVal = container.querySelector('#cb-fg-alpha-val');
    fgAlphaEl.addEventListener('input', () => {
      const val = Number(fgAlphaEl.value);
      fgAlphaVal.textContent = `${val.toFixed(2)}×`;
      window.dispatchEvent(
        new CustomEvent('webncm:glass-patch', { detail: { glassAlphaMaster: val } })
      );
    });

    renderGallery();
    refreshGallery().then(() => renderGallery());

    return () => {
      alive = false;
    };
  }

  webncm.registerStudioSection?.({
    id: SECTION_ID,
    tab: 'bg',
    title: '自定义背景（保持主题风格）',
    order: 20,
    mount: mountStudioUI
  });

  return () => {
    clearTimeout(saveTimer);
    webncm.unregisterStudioSection?.(SECTION_ID);
    webncm.events?.off?.('themeChange', onThemeChange);
    webncm.events?.off?.('trackChange', onTrackChange);
    layerEl.remove();
  };
}
