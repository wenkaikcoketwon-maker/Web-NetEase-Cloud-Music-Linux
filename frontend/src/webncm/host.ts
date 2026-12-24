import type { Track } from '@/stores/player';

export type EventHandler = (payload?: any) => void;

export interface LyricLineInput {
  time: number;
  text: string;
  trText?: string;
  rubyTokens?: Array<{ text: string; ruby?: string }>;
  [key: string]: any;
}

export interface LyricTransformContext {
  songId: string;
  lines: LyricLineInput[];
}

export type LyricTransformFn = (
  ctx: LyricTransformContext
) => Promise<LyricLineInput[]> | LyricLineInput[];

export type StudioTab = 'bg' | 'glass' | 'shape' | 'plugins';

export interface StudioSectionDef {
  id: string;
  tab: StudioTab;
  title: string;
  order?: number;
  mount: (container: HTMLElement, ctx: any) => void | (() => void);
}

export interface PluginManifest {
  id: string;
  name: string;
  version?: string;
  description?: string;
  author?: string;
  dir: string;
  entry?: string;
  style?: string;
  defaultEnabled?: boolean;
  enabled: boolean;
  builtin?: boolean;
}

export interface BackgroundItem {
  filename: string;
  url: string;
  size: number;
  createdAt: number;
}

export interface MarketPluginEntry {
  id: string;
  name: string;
  version: string;
  author: string;
  description: string;
  category: string;
  repo: string;
  ref: string;
  subpath?: string;
  entry: string;
  style?: string;
  preview?: string;
  permissions?: string[];
  license?: string;
  builtin?: boolean;
  installed?: boolean;
}

export interface WebNCMState {
  enabledPlugins: Record<string, boolean>;
  pluginOrder: string[];
  activeTheme: string;
  customCss: string;
  [key: string]: any;
}

class EventBus {
  private listeners = new Map<string, Set<EventHandler>>();

  on(event: string, handler: EventHandler) {
    if (!this.listeners.has(event)) {
      this.listeners.set(event, new Set());
    }
    this.listeners.get(event)!.add(handler);
  }

  off(event: string, handler: EventHandler) {
    this.listeners.get(event)?.delete(handler);
  }

  emit(event: string, payload?: any) {
    const set = this.listeners.get(event);
    if (!set) return;
    for (const handler of [...set]) {
      try {
        handler(payload);
      } catch (err) {
        console.warn(`[WebNCM] event listener error (${event}):`, err);
      }
    }
  }
}

const bus = new EventBus();
const lyricTransforms = new Map<string, LyricTransformFn>();
const studioSections = new Map<string, StudioSectionDef>();
const loadedPlugins = new Map<string, { dispose?: () => void; styleEl?: HTMLLinkElement }>();
let pluginCacheSnapshot: PluginManifest[] = [];
let booted = false;

async function jsonFetch<T = any>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    credentials: 'include',
    ...init,
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers || {})
    }
  });
  if (!res.ok) {
    let errMsg = `HTTP ${res.status} for ${url}`;
    try {
      const data = await res.json();
      if (data?.error || data?.message) errMsg = data.error || data.message;
    } catch {
      // ignore non-json error body
    }
    throw new Error(errMsg);
  }
  return res.json();
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('读取图片文件失败'));
    reader.readAsDataURL(file);
  });
}

export const webNCM = {
  version: '2.1.0',

  events: {
    on: (event: string, handler: EventHandler) => bus.on(event, handler),
    off: (event: string, handler: EventHandler) => bus.off(event, handler),
    emit: (event: string, payload?: any) => bus.emit(event, payload)
  },

  api: {
    async getPlugins(): Promise<{ ok: boolean; plugins: PluginManifest[] }> {
      const data = await jsonFetch('/api/plugins');
      if (Array.isArray(data?.plugins)) {
        pluginCacheSnapshot = data.plugins;
      }
      return data;
    },

    async getPluginMarket(refresh = false): Promise<{
      ok: boolean;
      source: 'remote' | 'local';
      updatedAt: string;
      submissionUrl: string;
      plugins: MarketPluginEntry[];
    }> {
      return jsonFetch(`/api/plugins/market${refresh ? '?refresh=1' : ''}`);
    },

    async installPlugin(id: string): Promise<{ ok: boolean; plugin: PluginManifest }> {
      const res = await jsonFetch('/api/plugins/install', {
        method: 'POST',
        body: JSON.stringify({ id })
      });
      await webNCM.api.getPlugins().catch(() => null);
      if (res?.plugin?.id && !loadedPlugins.has(res.plugin.id)) {
        await activatePlugin(res.plugin);
      }
      bus.emit('pluginsChanged', { id, action: 'install' });
      return res;
    },

    async uninstallPlugin(id: string): Promise<{ ok: boolean }> {
      deactivatePlugin(id);
      const res = await jsonFetch(`/api/plugins/${encodeURIComponent(id)}`, {
        method: 'DELETE'
      });
      pluginCacheSnapshot = pluginCacheSnapshot.filter((p) => p.id !== id);
      bus.emit('pluginsChanged', { id, action: 'uninstall' });
      return res;
    },

    async getState(): Promise<{ ok: boolean; state: WebNCMState }> {
      return jsonFetch('/api/state');
    },

    async saveState(patch: Partial<WebNCMState>): Promise<{ ok: boolean; state: WebNCMState }> {
      const res = await jsonFetch('/api/state', {
        method: 'PUT',
        body: JSON.stringify(patch)
      });
      if (patch.enabledPlugins && res?.state?.enabledPlugins) {
        await syncPluginStates(res.state.enabledPlugins);
      }
      bus.emit('stateChange', res?.state);
      return res;
    },

    async getPluginConfig(id: string): Promise<Record<string, any>> {
      const data = await jsonFetch(`/api/plugins/${encodeURIComponent(id)}/config`);
      return data?.config && typeof data.config === 'object' ? data.config : {};
    },

    async savePluginConfig(id: string, config: Record<string, any>): Promise<Record<string, any>> {
      const data = await jsonFetch(`/api/plugins/${encodeURIComponent(id)}/config`, {
        method: 'PUT',
        body: JSON.stringify(config || {})
      });
      return data?.config ?? config;
    },

    async getThemes(): Promise<{ ok: boolean; themes: any[] }> {
      return jsonFetch('/api/themes');
    },

    async saveTheme(id: string, payload: Record<string, any>): Promise<any> {
      return jsonFetch(`/api/themes/${encodeURIComponent(id)}`, {
        method: 'PUT',
        body: JSON.stringify(payload || {})
      });
    },

    async listBackgrounds(): Promise<{ ok: boolean; backgrounds: BackgroundItem[] }> {
      return jsonFetch('/api/backgrounds');
    },

    async uploadBackground(file: File): Promise<{ ok: boolean; background: BackgroundItem }> {
      const dataBase64 = await readFileAsDataUrl(file);
      return jsonFetch('/api/backgrounds/upload', {
        method: 'POST',
        body: JSON.stringify({
          filename: file.name,
          mimeType: file.type,
          dataBase64
        })
      });
    },

    async deleteBackground(filename: string): Promise<{ ok: boolean }> {
      return jsonFetch(`/api/backgrounds/${encodeURIComponent(filename)}`, {
        method: 'DELETE'
      });
    },

    proxyImageUrl(rawUrl: string): string {
      if (!rawUrl) return '';
      return `/api/image-proxy?url=${encodeURIComponent(rawUrl)}`;
    },

    async furigana(songId: string, lines: string[]): Promise<any> {
      return jsonFetch('/api/furigana', {
        method: 'POST',
        body: JSON.stringify({ songId: String(songId || ''), lines })
      });
    },

    async getFuriganaOverrides(): Promise<{
      ok: boolean;
      overrides: Record<string, string>;
      mtime?: number;
    }> {
      return jsonFetch('/api/furigana/overrides');
    },

    async saveFuriganaOverrides(
      overrides: Record<string, string> | { overrides: Record<string, string> }
    ): Promise<any> {
      const payload =
        overrides &&
        typeof overrides === 'object' &&
        'overrides' in overrides &&
        typeof (overrides as any).overrides === 'object'
          ? overrides
          : { overrides };
      return jsonFetch('/api/furigana/overrides', {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
    }
  },

  registerStudioSection(def: StudioSectionDef) {
    if (!def || !def.id || !def.tab || typeof def.mount !== 'function') return;
    studioSections.set(def.id, def);
    bus.emit('studioSectionsChanged', { id: def.id, action: 'register', tab: def.tab });
  },

  unregisterStudioSection(id: string) {
    if (!studioSections.delete(id)) return;
    bus.emit('studioSectionsChanged', { id, action: 'unregister' });
  },

  getStudioSections(tab?: StudioTab | string): StudioSectionDef[] {
    const list = Array.from(studioSections.values());
    const filtered = tab ? list.filter((s) => s.tab === tab) : list;
    return filtered.sort((a, b) => (a.order ?? 100) - (b.order ?? 100));
  },

  registerLyricTransform(id: string, fn: LyricTransformFn) {
    if (!id || typeof fn !== 'function') return;
    lyricTransforms.set(id, fn);
    bus.emit('lyricTransformsChanged', { id, action: 'register' });
  },

  unregisterLyricTransform(id: string) {
    if (!lyricTransforms.delete(id)) return;
    bus.emit('lyricTransformsChanged', { id, action: 'unregister' });
  },

  async runLyricTransforms(ctx: LyricTransformContext): Promise<LyricLineInput[]> {
    let lines = Array.isArray(ctx.lines) ? ctx.lines : [];
    for (const [id, fn] of lyricTransforms.entries()) {
      try {
        const next = await fn({ songId: ctx.songId, lines });
        if (Array.isArray(next)) {
          lines = next;
        }
      } catch (err) {
        console.warn(`[WebNCM] lyric transform "${id}" failed:`, err);
      }
    }
    return lines;
  },

  applyCustomCss(css: string) {
    let styleEl = document.getElementById('webncm-custom-css') as HTMLStyleElement | null;
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'webncm-custom-css';
      document.head.appendChild(styleEl);
    }
    styleEl.textContent = typeof css === 'string' ? css : '';
  }
};

export type WebNCMHost = typeof webNCM;

function attachPluginStyle(plugin: PluginManifest): HTMLLinkElement | undefined {
  if (!plugin.style) return undefined;
  const existing = document.querySelector<HTMLLinkElement>(
    `link[data-webncm-plugin-css="${plugin.id}"]`
  );
  if (existing) return existing;
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = `/plugins/${plugin.dir}/${plugin.style}?v=${Date.now()}`;
  link.setAttribute('data-webncm-plugin-css', plugin.id);
  document.head.appendChild(link);
  return link;
}

async function activatePlugin(plugin: PluginManifest) {
  if (loadedPlugins.has(plugin.id)) return;
  const styleEl = attachPluginStyle(plugin);
  let dispose: (() => void) | undefined;
  try {
    if (plugin.entry) {
      const moduleUrl = `/plugins/${plugin.dir}/${plugin.entry}?v=${Date.now()}`;
      const mod = await import(/* @vite-ignore */ moduleUrl);
      if (typeof mod?.activate === 'function') {
        const result = await mod.activate(webNCM);
        if (typeof result === 'function') {
          dispose = result;
        }
      }
    }
    loadedPlugins.set(plugin.id, { dispose, styleEl });
  } catch (err) {
    console.warn(`[WebNCM] Failed to activate plugin "${plugin.id}":`, err);
    styleEl?.remove();
  }
}

function deactivatePlugin(id: string) {
  const rec = loadedPlugins.get(id);
  if (!rec) return;
  try {
    rec.dispose?.();
  } catch (err) {
    console.warn(`[WebNCM] Error disposing plugin "${id}":`, err);
  }
  rec.styleEl?.remove();
  loadedPlugins.delete(id);
}

async function syncPluginStates(enabledMap: Record<string, boolean>) {
  if (!pluginCacheSnapshot.length) {
    await webNCM.api.getPlugins().catch(() => null);
  }
  for (const plugin of pluginCacheSnapshot) {
    const want =
      enabledMap[plugin.id] !== undefined
        ? Boolean(enabledMap[plugin.id])
        : plugin.defaultEnabled !== false;
    if (want && !loadedPlugins.has(plugin.id)) {
      await activatePlugin(plugin);
    } else if (!want && loadedPlugins.has(plugin.id)) {
      deactivatePlugin(plugin.id);
    }
  }
}

export async function bootWebNCM(playerStore: {
  currentTrack: Track | null;
  isPlaying: boolean;
  $subscribe: (cb: () => void) => void;
}) {
  window.WebNCM = webNCM;
  if (booted) return;
  booted = true;

  let lastTrackId = playerStore.currentTrack?.id ?? null;
  let lastPlaying = playerStore.isPlaying;

  playerStore.$subscribe(() => {
    const nextTrack = playerStore.currentTrack;
    const nextId = nextTrack?.id ?? null;
    if (nextId !== lastTrackId) {
      lastTrackId = nextId;
      if (nextTrack) {
        bus.emit('trackChange', {
          id: nextTrack.id,
          name: nextTrack.name,
          picUrl: nextTrack.album?.picUrl || '',
          coverUrl: nextTrack.album?.picUrl || '',
          artists: nextTrack.artists,
          album: nextTrack.album
        });
      }
    }
    if (playerStore.isPlaying !== lastPlaying) {
      lastPlaying = playerStore.isPlaying;
      bus.emit('playStateChange', { playing: lastPlaying });
    }
  });

  try {
    const [pluginsRes, stateRes] = await Promise.all([
      webNCM.api.getPlugins().catch(() => ({ ok: false, plugins: [] as PluginManifest[] })),
      webNCM.api.getState().catch(() => ({ ok: false, state: null as WebNCMState | null }))
    ]);

    if (stateRes?.state?.customCss) {
      webNCM.applyCustomCss(stateRes.state.customCss);
    }

    const plugins = Array.isArray(pluginsRes?.plugins) ? pluginsRes.plugins : [];
    pluginCacheSnapshot = plugins;

    for (const plugin of plugins) {
      if (plugin.enabled) {
        await activatePlugin(plugin);
      }
    }

    if (playerStore.currentTrack) {
      bus.emit('trackChange', {
        id: playerStore.currentTrack.id,
        name: playerStore.currentTrack.name,
        picUrl: playerStore.currentTrack.album?.picUrl || '',
        coverUrl: playerStore.currentTrack.album?.picUrl || ''
      });
    }
  } catch (err) {
    console.warn('[WebNCM] Bootstrap error:', err);
  }
}
