const PLUGIN_ID = 'example-plugin';

const DEFAULT_CONFIG = {
  enabled: true,
  prefix: '♪ '
};

export async function activate(webncm) {
  const saved = await webncm.api.getPluginConfig(PLUGIN_ID).catch(() => ({}));
  const config = {
    enabled: typeof saved?.enabled === 'boolean' ? saved.enabled : DEFAULT_CONFIG.enabled,
    prefix: typeof saved?.prefix === 'string' ? saved.prefix : DEFAULT_CONFIG.prefix
  };

  let lastTrackName = '暂无播放歌曲';

  function persist() {
    webncm.api.savePluginConfig(PLUGIN_ID, { ...config }).catch(() => {});
  }

  // 1) 监听切歌事件
  const onTrackChange = (track) => {
    lastTrackName = track?.name ? String(track.name) : '暂无播放歌曲';
  };
  webncm.events.on('trackChange', onTrackChange);

  // 2) 注册歌词变换钩子（仅修改展示副本，不修改原始翻译行）
  webncm.registerLyricTransform(PLUGIN_ID, ({ lines }) => {
    if (!config.enabled || !Array.isArray(lines)) return lines;
    return lines.map((line) => ({
      ...line,
      text: `${config.prefix}${String(line?.text || '')}`
    }));
  });

  // 3) 嵌套注册到 Studio 控制中心（tab: 'bg' | 'glass' | 'shape' | 'plugins'）
  const sectionId = `${PLUGIN_ID}-panel`;
  if (typeof webncm.registerStudioSection === 'function') {
    webncm.registerStudioSection({
      id: sectionId,
      tab: 'plugins',
      title: '示例扩展设置',
      order: 80,
      mount(container) {
        container.classList.add('ex-plugin-panel');

        const toggleRow = document.createElement('label');
        toggleRow.className = 'ex-plugin-row';

        const toggleText = document.createElement('span');
        toggleText.textContent = '启用歌词前缀示例';

        const toggleInput = document.createElement('input');
        toggleInput.type = 'checkbox';
        toggleInput.checked = config.enabled;

        const onChange = () => {
          config.enabled = toggleInput.checked;
          persist();
          webncm.events.emit('lyricTransformsChanged', { source: PLUGIN_ID });
        };
        toggleInput.addEventListener('change', onChange);

        toggleRow.append(toggleText, toggleInput);

        const trackInfo = document.createElement('p');
        trackInfo.className = 'ex-plugin-meta';
        trackInfo.textContent = `当前歌曲：${lastTrackName}`;

        container.replaceChildren(toggleRow, trackInfo);

        return () => {
          toggleInput.removeEventListener('change', onChange);
          container.replaceChildren();
        };
      }
    });
  }

  // 4) 返回清理函数：停用或热重载时完整移除监听器、歌词钩子与面板
  return () => {
    webncm.events.off('trackChange', onTrackChange);
    webncm.unregisterLyricTransform(PLUGIN_ID);
    webncm.unregisterStudioSection?.(sectionId);
  };
}
