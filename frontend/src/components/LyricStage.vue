<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import {
  ChevronDown,
  LoaderCircle,
  Music2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume1,
  Volume2,
  VolumeX
} from 'lucide-vue-next';
import { usePlayerStore } from '@/stores/player';
import { webNCM } from '@/webncm/host';
import {
  findActiveLyricIndex,
  formatLyricTime,
  parseLyrics,
  type LyricLine
} from '@/utils/lyricParser';

const STORAGE_SHOW_TR = 'webncm.lyric.showTranslation';
const STORAGE_SOFT_FOCUS = 'webncm.lyric.softFocus';
const STORAGE_OFFSETS = 'webncm.lyric.offsets';

const playerStore = usePlayerStore();

const lyricLines = ref<LyricLine[]>([]);
const loadingLyrics = ref(false);
const coverFailed = ref(false);
const furiganaEnabled = ref(true);
const showTranslation = ref(readBoolStorage(STORAGE_SHOW_TR, true));
const softFocus = ref(readBoolStorage(STORAGE_SOFT_FOCUS, true));
const offsetMap = ref<Record<string, number>>(readOffsetMap());

const scrollContainer = ref<HTMLElement | null>(null);
const lineEls = ref<Array<HTMLElement | null>>([]);
const userScrolling = ref(false);
const progressHover = ref(false);
const isSeeking = ref(false);
const seekPreviewSec = ref(0);
const lastNonZeroVolume = ref(0.75);

let fetchSeq = 0;
let transformSeq = 0;
let userScrollTimer: number | null = null;
let htmlClassObserver: MutationObserver | null = null;

function readBoolStorage(key: string, fallback: boolean): boolean {
  try {
    const raw = localStorage.getItem(key);
    if (raw === 'true') return true;
    if (raw === 'false') return false;
  } catch {
    // ignore storage errors
  }
  return fallback;
}

function readOffsetMap(): Record<string, number> {
  try {
    const raw = localStorage.getItem(STORAGE_OFFSETS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') return parsed;
    }
  } catch {
    // ignore
  }
  return {};
}

function saveOffsetMap(next: Record<string, number>) {
  try {
    localStorage.setItem(STORAGE_OFFSETS, JSON.stringify(next));
  } catch {
    // ignore
  }
}

function normalizeCoverUrl(url?: string, size = 500): string {
  if (!url) return '';
  let normalized = url.trim();
  if (!normalized) return '';
  if (normalized.startsWith('//')) {
    normalized = `https:${normalized}`;
  } else if (normalized.startsWith('http://') && /126\.net/i.test(normalized)) {
    normalized = normalized.replace(/^http:\/\//i, 'https://');
  }
  if (/126\.net/i.test(normalized) && !/[?&]param=/.test(normalized)) {
    normalized += (normalized.includes('?') ? '&' : '?') + `param=${size}y${size}`;
  }
  return normalized;
}

const track = computed(() => playerStore.currentTrack);
const coverUrl = computed(() => normalizeCoverUrl(track.value?.album?.picUrl, 500));
const ambientCoverUrl = computed(() => normalizeCoverUrl(track.value?.album?.picUrl, 300));
const hasCover = computed(() => Boolean(coverUrl.value) && !coverFailed.value);

const artistLabel = computed(() => {
  const list = track.value?.artists || [];
  return list.map((a) => a.name).filter(Boolean).join(' / ') || '未知歌手';
});

const albumLabel = computed(() => track.value?.album?.name || '');

const hasAnyTranslation = computed(() => lyricLines.value.some((line) => Boolean(line.trText)));

const currentOffset = computed(() => {
  const id = track.value?.id;
  if (!id) return 0;
  return Number(offsetMap.value[String(id)] || 0);
});

const offsetBadge = computed(() => {
  const v = currentOffset.value;
  if (Math.abs(v) < 0.01) return '0.0s';
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}s`;
});

const effectiveDuration = computed(() => {
  if (Number.isFinite(playerStore.duration) && playerStore.duration > 0) {
    return playerStore.duration;
  }
  const trackDur = Number(track.value?.duration || 0);
  return trackDur > 1000 ? trackDur / 1000 : trackDur;
});

const displayTime = computed(() => (isSeeking.value ? seekPreviewSec.value : playerStore.currentTime));

const progressPercent = computed(() => {
  const dur = effectiveDuration.value;
  if (dur <= 0) return 0;
  return Math.min(100, Math.max(0, (displayTime.value / dur) * 100));
});

const volumePercent = computed(() => Math.min(100, Math.max(0, playerStore.volume * 100)));

const activeLineIndex = computed(() => {
  const adjusted = playerStore.currentTime - currentOffset.value;
  return findActiveLyricIndex(lyricLines.value, adjusted);
});

function setLineRef(el: unknown, idx: number) {
  lineEls.value[idx] = el instanceof HTMLElement ? el : null;
}

function lineHasRuby(line: LyricLine): boolean {
  return Boolean(line.rubyTokens?.some((tok) => Boolean(tok.ruby)));
}

function getLineVisualStyle(idx: number): Record<string, string> {
  const active = activeLineIndex.value;
  if (active === -1) {
    return {
      opacity: idx === 0 ? '0.88' : '0.46',
      filter: softFocus.value && idx > 2 ? 'blur(1.4px)' : 'none'
    };
  }
  const dist = Math.abs(idx - active);
  if (dist === 0) {
    return { opacity: '1', filter: 'none' };
  }
  if (dist === 1) {
    return {
      opacity: '0.62',
      filter: softFocus.value ? 'blur(0.7px)' : 'none'
    };
  }
  if (dist === 2) {
    return {
      opacity: '0.42',
      filter: softFocus.value ? 'blur(1.6px)' : 'none'
    };
  }
  if (dist === 3) {
    return {
      opacity: '0.30',
      filter: softFocus.value ? 'blur(2.4px)' : 'none'
    };
  }
  return {
    opacity: '0.22',
    filter: softFocus.value ? 'blur(3px)' : 'none'
  };
}

function syncFuriganaFromDom() {
  furiganaEnabled.value = document.documentElement.classList.contains('ncm-furigana-enabled');
}

function toggleFurigana() {
  const next = !furiganaEnabled.value;
  furiganaEnabled.value = next;
  window.dispatchEvent(new CustomEvent('webncm:furigana-toggle', { detail: { enabled: next } }));
}

function toggleTranslation() {
  showTranslation.value = !showTranslation.value;
  try {
    localStorage.setItem(STORAGE_SHOW_TR, String(showTranslation.value));
  } catch {
    // ignore
  }
}

function toggleSoftFocus() {
  softFocus.value = !softFocus.value;
  try {
    localStorage.setItem(STORAGE_SOFT_FOCUS, String(softFocus.value));
  } catch {
    // ignore
  }
}

function adjustOffset(delta: number) {
  const id = track.value?.id;
  if (!id) return;
  const key = String(id);
  const nextVal = Math.round(((offsetMap.value[key] || 0) + delta) * 10) / 10;
  const clamped = Math.max(-30, Math.min(30, nextVal));
  const nextMap = { ...offsetMap.value };
  if (Math.abs(clamped) < 0.01) {
    delete nextMap[key];
  } else {
    nextMap[key] = clamped;
  }
  offsetMap.value = nextMap;
  saveOffsetMap(nextMap);
}

function resetOffset() {
  const id = track.value?.id;
  if (!id) return;
  const key = String(id);
  if (!(key in offsetMap.value)) return;
  const nextMap = { ...offsetMap.value };
  delete nextMap[key];
  offsetMap.value = nextMap;
  saveOffsetMap(nextMap);
}

function handleLineClick(line: LyricLine) {
  const target = Math.max(0, line.time + currentOffset.value);
  playerStore.seek(target);
  userScrolling.value = false;
}

function scrollToActive(behavior: ScrollBehavior = 'smooth') {
  if (!playerStore.lyricOpen || userScrolling.value) return;
  const container = scrollContainer.value;
  const active = activeLineIndex.value;
  if (!container || active < 0) return;
  const el = lineEls.value[active];
  if (!el) return;
  const targetTop = el.offsetTop - container.clientHeight * 0.36 + el.clientHeight * 0.5;
  container.scrollTo({ top: Math.max(0, targetTop), behavior });
}

function handleUserScrollIntent() {
  userScrolling.value = true;
  if (userScrollTimer !== null) {
    window.clearTimeout(userScrollTimer);
  }
  userScrollTimer = window.setTimeout(() => {
    userScrolling.value = false;
    scrollToActive('smooth');
  }, 3500);
}

async function applyTransforms(songId: string, baseLines: LyricLine[]) {
  if (!baseLines.length) return;
  const mySeq = ++transformSeq;
  try {
    // 传递纯净的原文行（绝不包含 trText，防止翻译行被误标假名）
    const cleanInput = baseLines.map(({ id, time, text }) => ({ id, time, text }));
    const transformed = await webNCM.runLyricTransforms({
      songId,
      lines: cleanInput
    });
    if (mySeq !== transformSeq) return;
    if (String(track.value?.id || '') !== songId) return;
    if (!Array.isArray(transformed) || transformed.length !== baseLines.length) return;

    lyricLines.value = baseLines.map((line, idx) => {
      const next = transformed[idx];
      if (next && Array.isArray(next.rubyTokens) && next.rubyTokens.length > 0) {
        return { ...line, rubyTokens: next.rubyTokens };
      }
      return { ...line, rubyTokens: undefined };
    });
  } catch (err) {
    console.warn('[LyricStage] runLyricTransforms failed:', err);
  }
}

async function loadLyricsForTrack(trackId?: number) {
  const myFetch = ++fetchSeq;
  ++transformSeq;
  lineEls.value = [];

  if (!trackId) {
    lyricLines.value = [];
    loadingLyrics.value = false;
    return;
  }

  loadingLyrics.value = true;
  try {
    const res = await fetch(`/api/ncm/lyric?id=${encodeURIComponent(String(trackId))}`, {
      credentials: 'include'
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    if (myFetch !== fetchSeq) return;

    const lrcRaw = data?.lrc?.lyric || '';
    const tlyricRaw = data?.tlyric?.lyric || '';
    const parsed = parseLyrics(lrcRaw, tlyricRaw);

    // 立即渲染原文与翻译，不阻塞等待注音
    lyricLines.value = parsed;
    loadingLyrics.value = false;

    await nextTick();
    if (scrollContainer.value) {
      scrollContainer.value.scrollTo({ top: 0, behavior: 'auto' });
    }
    scrollToActive('auto');

    // 异步注入振假名
    if (parsed.length > 0) {
      void applyTransforms(String(trackId), parsed);
    }
  } catch (err) {
    if (myFetch !== fetchSeq) return;
    console.warn('[LyricStage] 歌词加载失败:', err);
    lyricLines.value = [];
    loadingLyrics.value = false;
  }
}

function handleTransformsChanged() {
  const id = track.value?.id;
  if (!id || lyricLines.value.length === 0) return;
  const baseLines = lyricLines.value.map(({ id: lid, time, text, trText }) => ({
    id: lid,
    time,
    text,
    trText
  }));
  void applyTransforms(String(id), baseLines);
}

function onFuriganaToggleEvent(ev: Event) {
  const detail = (ev as CustomEvent<{ enabled?: boolean }>).detail;
  if (typeof detail?.enabled === 'boolean') {
    furiganaEnabled.value = detail.enabled;
  } else {
    syncFuriganaFromDom();
  }
}

function onOverridesUpdatedEvent() {
  handleTransformsChanged();
}

function onKeyDown(ev: KeyboardEvent) {
  if (!playerStore.lyricOpen) return;
  if (ev.key === 'Escape') {
    ev.preventDefault();
    playerStore.closeLyric();
  }
}

function onSeekInput(ev: Event) {
  const val = Number((ev.target as HTMLInputElement).value);
  isSeeking.value = true;
  seekPreviewSec.value = val;
}

function onSeekCommit(ev: Event) {
  const val = Number((ev.target as HTMLInputElement).value);
  isSeeking.value = false;
  playerStore.seek(val);
}

function onVolumeInput(ev: Event) {
  const val = Number((ev.target as HTMLInputElement).value);
  if (val > 0) lastNonZeroVolume.value = val;
  playerStore.setVolume(val);
}

function toggleMute() {
  if (playerStore.volume > 0.001) {
    lastNonZeroVolume.value = playerStore.volume;
    playerStore.setVolume(0);
  } else {
    playerStore.setVolume(lastNonZeroVolume.value || 0.75);
  }
}

watch(
  () => track.value?.id,
  (newId) => {
    coverFailed.value = false;
    void loadLyricsForTrack(newId);
  },
  { immediate: true }
);

watch(
  () => playerStore.lyricOpen,
  async (open) => {
    if (open) {
      syncFuriganaFromDom();
      userScrolling.value = false;
      if (track.value?.id && lyricLines.value.length === 0 && !loadingLyrics.value) {
        void loadLyricsForTrack(track.value.id);
      } else {
        await nextTick();
        scrollToActive('auto');
      }
    }
  }
);

watch(activeLineIndex, async () => {
  await nextTick();
  scrollToActive('smooth');
});

onMounted(() => {
  syncFuriganaFromDom();
  htmlClassObserver = new MutationObserver(() => syncFuriganaFromDom());
  htmlClassObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class']
  });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('webncm:furigana-toggle', onFuriganaToggleEvent);
  window.addEventListener('webncm:furigana-overrides-updated', onOverridesUpdatedEvent);
  webNCM.events.on('lyricTransformsChanged', handleTransformsChanged);
});

onBeforeUnmount(() => {
  htmlClassObserver?.disconnect();
  htmlClassObserver = null;
  if (userScrollTimer !== null) {
    window.clearTimeout(userScrollTimer);
  }
  window.removeEventListener('keydown', onKeyDown);
  window.removeEventListener('webncm:furigana-toggle', onFuriganaToggleEvent);
  window.removeEventListener('webncm:furigana-overrides-updated', onOverridesUpdatedEvent);
  webNCM.events.off('lyricTransformsChanged', handleTransformsChanged);
});
</script>

<template>
  <Transition name="lyric-stage-fade">
    <section
      v-if="playerStore.lyricOpen"
      class="lyric-stage-overlay"
      data-ncm-region="lyric-full"
      role="dialog"
      aria-modal="true"
      aria-label="沉浸歌词"
    >
      <!-- Ambient blurred cover backdrop -->
      <div class="lyric-stage-backdrop" aria-hidden="true">
        <div
          v-if="ambientCoverUrl && !coverFailed"
          class="lyric-stage-ambient-img"
          :style="{ backgroundImage: `url(${ambientCoverUrl})` }"
        />
        <div class="lyric-stage-ambient-glow" />
        <div class="lyric-stage-scrim" />
      </div>

      <!-- Top action bar -->
      <header class="lyric-stage-topbar">
        <button
          type="button"
          class="ls-icon-btn ls-close-btn"
          aria-label="收起歌词"
          title="收起歌词 (Esc)"
          @click="playerStore.closeLyric()"
        >
          <ChevronDown :size="20" :stroke-width="1.9" />
        </button>

        <div class="ls-toolbar-pills">
          <button
            type="button"
            class="ls-pill-btn"
            :class="{ 'is-active': furiganaEnabled }"
            title="切换日语振假名"
            @click="toggleFurigana"
          >
            振
          </button>
          <button
            type="button"
            class="ls-pill-btn"
            :class="{ 'is-active': showTranslation, 'is-dim': !hasAnyTranslation }"
            title="显示或隐藏翻译"
            @click="toggleTranslation"
          >
            译
          </button>
          <button
            type="button"
            class="ls-pill-btn"
            :class="{ 'is-active': softFocus }"
            title="非当前行柔焦模糊"
            @click="toggleSoftFocus"
          >
            柔焦
          </button>
          <div class="ls-offset-pill" role="group" aria-label="歌词时间偏移">
            <button
              type="button"
              class="ls-offset-step"
              title="歌词提前 0.5 秒"
              @click="adjustOffset(-0.5)"
            >
              -0.5s
            </button>
            <button
              type="button"
              class="ls-offset-badge"
              :class="{ 'has-offset': Math.abs(currentOffset) >= 0.01 }"
              title="点击重置时间偏移"
              @click="resetOffset"
            >
              {{ offsetBadge }}
            </button>
            <button
              type="button"
              class="ls-offset-step"
              title="歌词延后 0.5 秒"
              @click="adjustOffset(0.5)"
            >
              +0.5s
            </button>
          </div>
        </div>
      </header>

      <!-- Two-column expressive layout -->
      <div class="lyric-stage-body">
        <!-- Left column: album cover & playback controls -->
        <aside class="lyric-stage-left">
          <div class="ls-cover-shell" :class="{ 'is-playing': playerStore.isPlaying }">
            <div v-if="hasCover" class="ls-cover-glow" :style="{ backgroundImage: `url(${coverUrl})` }" />
            <img
              v-if="hasCover"
              :src="coverUrl"
              :alt="track?.name || '专辑封面'"
              class="ls-cover-img"
              decoding="async"
              @error="coverFailed = true"
            />
            <div v-else class="ls-cover-fallback">
              <Music2 :size="72" :stroke-width="1.5" />
            </div>
          </div>

          <div class="ls-track-meta">
            <h1 class="ls-track-title" :title="track?.name">
              {{ track?.name || '暂未播放歌曲' }}
            </h1>
            <p class="ls-track-sub">
              <span>{{ artistLabel }}</span>
              <span v-if="albumLabel" class="ls-dot">·</span>
              <span v-if="albumLabel" class="ls-album-name">{{ albumLabel }}</span>
            </p>
          </div>

          <!-- Progress slider -->
          <div
            class="ls-progress-wrap"
            @mouseenter="progressHover = true"
            @mouseleave="progressHover = false"
          >
            <div class="ls-slider-track">
              <div class="ls-slider-fill" :style="{ width: `${progressPercent}%` }" />
              <div
                class="ls-slider-thumb"
                :class="{ 'is-visible': progressHover || isSeeking }"
                :style="{ left: `${progressPercent}%` }"
              />
              <input
                type="range"
                class="ls-range-input"
                min="0"
                :max="effectiveDuration || 1"
                step="0.1"
                :value="displayTime"
                :disabled="!track || effectiveDuration <= 0"
                aria-label="播放进度"
                @input="onSeekInput"
                @change="onSeekCommit"
              />
            </div>
            <div class="ls-time-row">
              <span>{{ formatLyricTime(displayTime) }}</span>
              <span>{{ formatLyricTime(effectiveDuration) }}</span>
            </div>
          </div>

          <!-- Transport controls -->
          <div class="ls-controls-row">
            <button
              type="button"
              class="ls-ctrl-btn"
              :title="
                playerStore.playMode === 'repeat'
                  ? '单曲循环'
                  : playerStore.playMode === 'shuffle'
                    ? '随机播放'
                    : '顺序播放'
              "
              @click="playerStore.cyclePlayMode()"
            >
              <Repeat1 v-if="playerStore.playMode === 'repeat'" :size="18" :stroke-width="1.9" />
              <Shuffle v-else-if="playerStore.playMode === 'shuffle'" :size="18" :stroke-width="1.9" />
              <Repeat v-else :size="18" :stroke-width="1.9" />
            </button>

            <button
              type="button"
              class="ls-ctrl-btn ls-ctrl-nav"
              aria-label="上一首"
              @click="playerStore.prev()"
            >
              <SkipBack :size="22" :stroke-width="1.9" />
            </button>

            <button
              type="button"
              class="ls-play-btn"
              :aria-label="playerStore.isPlaying ? '暂停' : '播放'"
              @click="playerStore.togglePlay()"
            >
              <LoaderCircle
                v-if="playerStore.audioLoading"
                :size="24"
                :stroke-width="2"
                class="ls-spin"
              />
              <Pause v-else-if="playerStore.isPlaying" :size="24" :stroke-width="2" />
              <Play v-else :size="24" :stroke-width="2" class="ls-play-nudge" />
            </button>

            <button
              type="button"
              class="ls-ctrl-btn ls-ctrl-nav"
              aria-label="下一首"
              @click="playerStore.next()"
            >
              <SkipForward :size="22" :stroke-width="1.9" />
            </button>

            <div class="ls-volume-group">
              <button
                type="button"
                class="ls-ctrl-btn ls-vol-btn"
                :aria-label="playerStore.volume === 0 ? '取消静音' : '静音'"
                @click="toggleMute"
              >
                <VolumeX v-if="playerStore.volume <= 0.001" :size="18" :stroke-width="1.9" />
                <Volume1 v-else-if="playerStore.volume < 0.5" :size="18" :stroke-width="1.9" />
                <Volume2 v-else :size="18" :stroke-width="1.9" />
              </button>
              <div class="ls-vol-slider-track">
                <div class="ls-vol-fill" :style="{ width: `${volumePercent}%` }" />
                <input
                  type="range"
                  class="ls-range-input"
                  min="0"
                  max="1"
                  step="0.01"
                  :value="playerStore.volume"
                  aria-label="音量"
                  @input="onVolumeInput"
                />
              </div>
            </div>
          </div>
        </aside>

        <!-- Right column: scrolling native <ruby> lyrics -->
        <main
          ref="scrollContainer"
          class="lyric-stage-right"
          @wheel.passive="handleUserScrollIntent"
          @touchmove.passive="handleUserScrollIntent"
        >
          <div v-if="!track" class="ls-empty-state">
            <Music2 :size="40" :stroke-width="1.6" />
            <p>播放一首歌曲以开启沉浸歌词</p>
          </div>

          <div v-else-if="loadingLyrics" class="ls-loading-state">
            <div v-for="n in 6" :key="n" class="ls-skeleton-line" :style="{ width: `${52 + ((n * 17) % 34)}%` }" />
          </div>

          <div v-else-if="lyricLines.length === 0" class="ls-empty-state">
            <Music2 :size="38" :stroke-width="1.6" />
            <p>纯音乐，请欣赏</p>
          </div>

          <div v-else class="lyric-list">
            <button
              v-for="(line, idx) in lyricLines"
              :key="line.id"
              :ref="(el) => setLineRef(el, idx)"
              type="button"
              class="lyric-stage-line"
              :class="{ 'is-active': idx === activeLineIndex }"
              :style="getLineVisualStyle(idx)"
              @click="handleLineClick(line)"
            >
              <span class="lyric-line-orig" :class="{ 'has-ruby': lineHasRuby(line) }">
                <template v-if="line.rubyTokens && line.rubyTokens.length">
                  <template v-for="(tok, tIdx) in line.rubyTokens" :key="tIdx">
                    <ruby v-if="tok.ruby">{{ tok.text }}<rt>{{ tok.ruby }}</rt></ruby>
                    <span v-else>{{ tok.text }}</span>
                  </template>
                </template>
                <template v-else>{{ line.text }}</template>
              </span>
              <span v-if="showTranslation && line.trText" class="lyric-line-tr">
                {{ line.trText }}
              </span>
            </button>
          </div>
        </main>
      </div>
    </section>
  </Transition>
</template>

<style scoped>
.lyric-stage-overlay {
  position: fixed;
  inset: 0;
  z-index: 200;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  color: var(--text-primary);
  background: rgba(var(--scrim-rgb, 14, 14, 24), 0.78);
  backdrop-filter: blur(var(--glass-blur-strong, 26px)) saturate(var(--glass-saturate, 1.38));
  -webkit-backdrop-filter: blur(var(--glass-blur-strong, 26px)) saturate(var(--glass-saturate, 1.38));
}

.lyric-stage-overlay :deep(svg) {
  stroke-linecap: round;
  stroke-linejoin: round;
}

.lyric-stage-backdrop {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
}

.lyric-stage-ambient-img {
  position: absolute;
  inset: -12%;
  background-size: cover;
  background-position: center;
  filter: blur(76px) saturate(1.45) brightness(0.42);
  transform: scale(1.12);
  opacity: 0.72;
  transition:
    background-image 0.9s var(--ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
    filter 0.45s ease,
    opacity 0.45s ease;
}

.lyric-stage-ambient-glow {
  position: absolute;
  inset: 0;
  background:
    radial-gradient(62% 58% at 22% 48%, rgba(var(--accent-rgb, 180, 190, 254), 0.16), transparent 72%),
    radial-gradient(50% 50% at 82% 28%, rgba(var(--accent-rgb, 180, 190, 254), 0.1), transparent 70%);
}

.lyric-stage-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    145deg,
    rgba(var(--scrim-rgb, 14, 14, 24), 0.56) 0%,
    rgba(var(--surface-rgb, 24, 24, 37), 0.64) 52%,
    rgba(var(--scrim-rgb, 14, 14, 24), 0.78) 100%
  );
}

/* Enter / Leave transition */
.lyric-stage-fade-enter-active,
.lyric-stage-fade-leave-active {
  transition:
    opacity 0.36s var(--ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
    transform 0.44s var(--ease-spring, cubic-bezier(0.34, 1.32, 0.26, 1));
}

.lyric-stage-fade-enter-from,
.lyric-stage-fade-leave-to {
  opacity: 0;
  transform: translateY(28px) scale(0.985);
}

/* Top action bar */
.lyric-stage-topbar {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 20px 28px 8px;
  flex-shrink: 0;
}

.ls-icon-btn {
  width: 40px;
  height: 40px;
  border-radius: var(--radius-pill, 9999px);
  border: 1px solid rgba(var(--border-rgb, 255, 255, 255), var(--glass-border-alpha, 0.12));
  background: rgba(var(--surface-rgb, 24, 24, 37), 0.48);
  color: var(--text-primary);
  box-shadow:
    inset 0 1px 0 rgba(var(--highlight-rgb, 255, 255, 255), var(--highlight-alpha, 0.08)),
    0 6px 18px -8px var(--shadow-color, rgba(0, 0, 0, 0.34));
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  backdrop-filter: blur(var(--glass-blur-soft, 12px));
  transition:
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.24s var(--ease-spring, cubic-bezier(0.34, 1.32, 0.26, 1));
}

.ls-icon-btn:hover {
  background: rgba(var(--surface-high-rgb, 45, 46, 66), 0.72);
  border-color: rgba(var(--accent-rgb, 180, 190, 254), 0.4);
  transform: translateY(-1px) scale(1.04);
}

.ls-icon-btn:active {
  transform: scale(0.96);
}

.ls-toolbar-pills {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.ls-pill-btn {
  height: 36px;
  min-width: 38px;
  padding: 0 13px;
  border-radius: var(--radius-pill, 9999px);
  border: 1px solid rgba(var(--border-rgb, 255, 255, 255), var(--glass-border-alpha, 0.12));
  background: rgba(var(--surface-rgb, 24, 24, 37), 0.48);
  color: var(--text-muted);
  box-shadow: inset 0 1px 0 rgba(var(--highlight-rgb, 255, 255, 255), var(--highlight-alpha, 0.08));
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.02em;
  cursor: pointer;
  backdrop-filter: blur(var(--glass-blur-soft, 12px));
  transition:
    color 0.2s ease,
    background 0.2s ease,
    border-color 0.2s ease,
    transform 0.22s var(--ease-spring, cubic-bezier(0.34, 1.32, 0.26, 1));
}

.ls-pill-btn:hover {
  color: var(--text-primary);
  background: rgba(var(--surface-high-rgb, 45, 46, 66), 0.68);
}

.ls-pill-btn.is-active {
  color: var(--accent);
  border-color: rgba(var(--accent-rgb, 180, 190, 254), 0.48);
  background: rgba(var(--accent-rgb, 180, 190, 254), 0.16);
}

.ls-pill-btn.is-dim {
  opacity: 0.52;
}

.ls-offset-pill {
  height: 36px;
  display: inline-flex;
  align-items: center;
  border-radius: var(--radius-pill, 9999px);
  border: 1px solid rgba(var(--border-rgb, 255, 255, 255), var(--glass-border-alpha, 0.12));
  background: rgba(var(--surface-rgb, 24, 24, 37), 0.48);
  box-shadow: inset 0 1px 0 rgba(var(--highlight-rgb, 255, 255, 255), var(--highlight-alpha, 0.08));
  padding: 2px;
  backdrop-filter: blur(var(--glass-blur-soft, 12px));
}

.ls-offset-step,
.ls-offset-badge {
  height: 30px;
  padding: 0 10px;
  border: 0;
  border-radius: var(--radius-pill, 9999px);
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 500;
  font-variant-numeric: tabular-nums;
  cursor: pointer;
  transition: color 0.18s ease, background 0.18s ease;
}

.ls-offset-step:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb, 255, 255, 255), 0.08);
}

.ls-offset-badge {
  color: var(--text-primary);
  opacity: 0.78;
  padding: 0 8px;
}

.ls-offset-badge.has-offset {
  color: var(--accent);
  background: rgba(var(--accent-rgb, 180, 190, 254), 0.14);
  opacity: 1;
}

/* Main two-column grid */
.lyric-stage-body {
  position: relative;
  z-index: 1;
  flex: 1;
  min-height: 0;
  display: grid;
  grid-template-columns: minmax(300px, 42%) minmax(0, 1fr);
  gap: clamp(28px, 4.5vw, 68px);
  align-items: stretch;
  width: min(1320px, 100%);
  margin: 0 auto;
  padding: 12px clamp(24px, 4vw, 56px) 32px;
}

/* Left column */
.lyric-stage-left {
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;
  gap: 22px;
  min-width: 0;
  padding: 8px 4px 18px;
}

.ls-cover-shell {
  position: relative;
  width: min(360px, 31vw, 48vh);
  aspect-ratio: 1 / 1;
  border-radius: var(--radius-xl, 28px);
  transition: transform 0.65s var(--ease-spring, cubic-bezier(0.34, 1.32, 0.26, 1));
  transform: scale(0.95);
}

.ls-cover-shell.is-playing {
  transform: scale(1);
}

.ls-cover-glow {
  position: absolute;
  inset: 14px;
  border-radius: var(--radius-xl, 28px);
  background-size: cover;
  background-position: center;
  filter: blur(34px) saturate(1.5);
  opacity: 0.48;
  transform: translateY(16px);
  z-index: 0;
}

.ls-cover-img,
.ls-cover-fallback {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  border-radius: var(--radius-xl, 28px);
  object-fit: cover;
  border: 1px solid rgba(var(--border-rgb, 255, 255, 255), calc(var(--glass-border-alpha, 0.12) + 0.04));
  box-shadow:
    0 24px 54px -18px var(--shadow-color, rgba(0, 0, 0, 0.34)),
    0 2px 10px var(--shadow-color, rgba(0, 0, 0, 0.22));
}

.ls-cover-fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(var(--accent-rgb, 180, 190, 254), 0.76);
  background: linear-gradient(
    145deg,
    rgba(var(--accent-rgb, 180, 190, 254), 0.2),
    rgba(var(--surface-high-rgb, 45, 46, 66), 0.65) 60%,
    rgba(var(--surface-lowest-rgb, 17, 17, 27), 0.85)
  );
}

.ls-track-meta {
  width: min(380px, 100%);
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ls-track-title {
  margin: 0;
  font-size: clamp(20px, 2vw, 26px);
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: -0.015em;
  color: var(--text-primary);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ls-track-sub {
  margin: 0;
  font-size: 14px;
  color: var(--text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ls-dot {
  margin: 0 6px;
  opacity: 0.55;
}

/* Progress slider */
.ls-progress-wrap {
  width: min(380px, 100%);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.ls-slider-track {
  position: relative;
  height: 5px;
  border-radius: var(--radius-pill, 9999px);
  background: rgba(var(--border-rgb, 255, 255, 255), 0.16);
}

.ls-slider-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: var(--radius-pill, 9999px);
  background: linear-gradient(90deg, rgba(var(--accent-rgb, 180, 190, 254), 0.72), var(--accent));
  box-shadow: 0 0 12px rgba(var(--accent-rgb, 180, 190, 254), 0.36);
  pointer-events: none;
}

.ls-slider-thumb {
  position: absolute;
  top: 50%;
  width: 12px;
  height: 12px;
  border-radius: var(--radius-pill, 9999px);
  background: var(--text-primary);
  box-shadow: 0 2px 8px var(--shadow-color, rgba(0, 0, 0, 0.34));
  transform: translate(-50%, -50%) scale(0.5);
  opacity: 0;
  pointer-events: none;
  transition:
    opacity 0.16s ease,
    transform 0.2s var(--ease-spring, cubic-bezier(0.34, 1.32, 0.26, 1));
}

.ls-slider-thumb.is-visible {
  opacity: 1;
  transform: translate(-50%, -50%) scale(1);
}

.ls-range-input {
  position: absolute;
  inset: -8px 0;
  width: 100%;
  height: calc(100% + 16px);
  margin: 0;
  opacity: 0;
  cursor: pointer;
}

.ls-time-row {
  display: flex;
  justify-content: space-between;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

/* Transport controls */
.ls-controls-row {
  width: min(380px, 100%);
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 12px;
}

.ls-ctrl-btn {
  width: 38px;
  height: 38px;
  border: 0;
  border-radius: var(--radius-pill, 9999px);
  background: transparent;
  color: var(--text-muted);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition:
    color 0.18s ease,
    background 0.18s ease,
    transform 0.2s var(--ease-spring, cubic-bezier(0.34, 1.32, 0.26, 1));
}

.ls-ctrl-btn:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb, 255, 255, 255), 0.08);
  transform: scale(1.06);
}

.ls-ctrl-nav {
  width: 44px;
  height: 44px;
  color: var(--text-primary);
}

.ls-play-btn {
  width: 56px;
  height: 56px;
  border-radius: var(--radius-pill, 9999px);
  border: 1px solid rgba(var(--accent-rgb, 180, 190, 254), 0.38);
  background: rgba(var(--accent-rgb, 180, 190, 254), 0.22);
  color: var(--text-primary);
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  box-shadow:
    inset 0 1px 0 rgba(var(--highlight-rgb, 255, 255, 255), var(--highlight-alpha, 0.08)),
    0 10px 28px -10px rgba(var(--accent-rgb, 180, 190, 254), 0.48);
  transition:
    background 0.2s ease,
    transform 0.24s var(--ease-spring, cubic-bezier(0.34, 1.32, 0.26, 1)),
    box-shadow 0.24s ease;
}

.ls-play-btn:hover {
  background: rgba(var(--accent-rgb, 180, 190, 254), 0.32);
  transform: scale(1.07);
}

.ls-play-btn:active {
  transform: scale(0.95);
}

.ls-play-nudge {
  transform: translateX(1.5px);
}

.ls-spin {
  animation: ls-rotate 0.9s linear infinite;
}

@keyframes ls-rotate {
  to {
    transform: rotate(360deg);
  }
}

.ls-volume-group {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.ls-vol-btn {
  width: 34px;
  height: 34px;
}

.ls-vol-slider-track {
  position: relative;
  width: 68px;
  height: 4px;
  border-radius: var(--radius-pill, 9999px);
  background: rgba(var(--border-rgb, 255, 255, 255), 0.18);
}

.ls-vol-fill {
  position: absolute;
  inset: 0 auto 0 0;
  border-radius: var(--radius-pill, 9999px);
  background: var(--text-primary);
  pointer-events: none;
}

/* Right column: scrolling lyric list */
.lyric-stage-right {
  min-width: 0;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 28vh 16px 38vh 8px;
  scrollbar-width: none;
  mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 86%, transparent 100%);
  -webkit-mask-image: linear-gradient(to bottom, transparent 0%, #000 12%, #000 86%, transparent 100%);
}

.lyric-stage-right::-webkit-scrollbar {
  display: none;
}

.lyric-list {
  display: flex;
  flex-direction: column;
  gap: 18px;
  align-items: flex-start;
}

.lyric-stage-line {
  width: 100%;
  border: 0;
  background: transparent;
  padding: 10px 16px;
  border-radius: var(--radius-lg, 22px);
  text-align: left;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 5px;
  color: var(--text-primary);
  transform-origin: left center;
  transform: scale(0.985);
  transition:
    opacity 0.36s var(--ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
    filter 0.36s var(--ease-smooth, cubic-bezier(0.22, 1, 0.36, 1)),
    transform 0.42s var(--ease-spring, cubic-bezier(0.34, 1.32, 0.26, 1)),
    background 0.22s ease;
}

.lyric-stage-line:hover {
  opacity: 0.94 !important;
  filter: none !important;
  background: rgba(var(--hover-rgb, 255, 255, 255), 0.08);
}

.lyric-stage-line.is-active {
  opacity: 1 !important;
  filter: none !important;
  transform: scale(1.035);
}

.lyric-line-orig {
  display: block;
  font-size: clamp(22px, 2.35vw, 32px);
  font-weight: 600;
  line-height: 1.48;
  letter-spacing: -0.01em;
  word-break: break-word;
}

.lyric-line-orig.has-ruby {
  line-height: 2.15;
}

.lyric-stage-line.is-active .lyric-line-orig {
  font-weight: 700;
  color: var(--text-primary);
  text-shadow: 0 2px 24px rgba(var(--accent-rgb, 180, 190, 254), 0.22);
}

.lyric-line-orig ruby {
  ruby-position: over;
  ruby-align: center;
  display: inline-ruby;
  margin: 0 0.015em;
}

.lyric-line-orig rt {
  font-size: calc(1em * var(--ncm-ruby-scale, 0.52));
  line-height: 1.08;
  font-weight: 500;
  letter-spacing: 0.03em;
  color: var(--ncm-ruby-color, var(--accent));
  opacity: calc(var(--ncm-ruby-opacity, 0.84) * 0.82);
  user-select: none;
  padding-bottom: 0.12em;
}

.lyric-stage-line.is-active .lyric-line-orig rt {
  opacity: var(--ncm-ruby-opacity, 0.84);
}

.lyric-line-tr {
  display: block;
  font-size: clamp(14px, 1.25vw, 17px);
  font-weight: 400;
  line-height: 1.45;
  color: var(--text-muted);
}

.lyric-stage-line.is-active .lyric-line-tr {
  color: var(--text-primary);
  opacity: 0.78;
}

/* Empty & Loading States */
.ls-empty-state {
  min-height: 36vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: var(--text-muted);
  font-size: 16px;
}

.ls-loading-state {
  display: flex;
  flex-direction: column;
  gap: 24px;
  padding: 16px;
}

.ls-skeleton-line {
  height: 28px;
  border-radius: var(--radius-md, 16px);
  background: linear-gradient(
    90deg,
    rgba(var(--hover-rgb, 255, 255, 255), 0.06) 25%,
    rgba(var(--hover-rgb, 255, 255, 255), 0.13) 50%,
    rgba(var(--hover-rgb, 255, 255, 255), 0.06) 75%
  );
  background-size: 200% 100%;
  animation: ls-shimmer 1.5s infinite linear;
}

@keyframes ls-shimmer {
  0% {
    background-position: 200% 0;
  }
  100% {
    background-position: -200% 0;
  }
}

/* Responsive collapse */
@media (max-width: 960px) {
  .lyric-stage-topbar {
    padding: 14px 16px 6px;
  }

  .lyric-stage-body {
    grid-template-columns: 1fr;
    grid-template-rows: auto minmax(0, 1fr);
    gap: 14px;
    padding: 4px 18px 20px;
  }

  .lyric-stage-left {
    gap: 12px;
    padding: 4px 0;
  }

  .ls-cover-shell {
    width: min(190px, 44vw);
    border-radius: var(--radius-lg, 22px);
  }

  .ls-cover-img,
  .ls-cover-fallback,
  .ls-cover-glow {
    border-radius: var(--radius-lg, 22px);
  }

  .ls-volume-group {
    display: none;
  }

  .lyric-stage-right {
    padding: 10vh 4px 18vh;
  }

  .lyric-list {
    align-items: center;
  }

  .lyric-stage-line {
    text-align: center;
    transform-origin: center center;
  }

  .lyric-line-orig {
    font-size: clamp(19px, 4.6vw, 24px);
  }
}
</style>

<style>
/* Light acrylic overrides (unscoped so Vue does not strip selectors after html[data-color-mode]) */
html[data-color-mode='light'] .lyric-stage-overlay[data-ncm-region='lyric-full'] .lyric-stage-ambient-img {
  filter: blur(92px) saturate(1.25) brightness(1.18);
  opacity: 0.38;
}

html[data-color-mode='light'] .lyric-stage-overlay[data-ncm-region='lyric-full'] .lyric-stage-ambient-glow {
  background:
    radial-gradient(62% 58% at 22% 48%, rgba(var(--accent-rgb, 114, 135, 253), 0.14), transparent 72%),
    radial-gradient(50% 50% at 82% 28%, rgba(var(--accent-rgb, 114, 135, 253), 0.1), transparent 70%);
}

html[data-color-mode='light'] .lyric-stage-overlay[data-ncm-region='lyric-full'] .lyric-stage-scrim {
  background: linear-gradient(
    145deg,
    rgba(var(--scrim-rgb, 248, 250, 255), 0.68) 0%,
    rgba(var(--surface-rgb, 242, 244, 252), 0.6) 52%,
    rgba(var(--scrim-rgb, 248, 250, 255), 0.78) 100%
  );
}

html[data-color-mode='light'] .lyric-stage-overlay[data-ncm-region='lyric-full'] .ls-cover-glow {
  opacity: 0.28;
  filter: blur(32px) saturate(1.2);
}

html[data-color-mode='light'] .lyric-stage-overlay[data-ncm-region='lyric-full'] .ls-play-btn {
  background: var(--accent);
  border-color: rgba(var(--accent-rgb, 114, 135, 253), 0.4);
  color: var(--on-accent, #ffffff);
  box-shadow: 0 10px 26px -10px rgba(var(--accent-rgb, 114, 135, 253), 0.55);
}

html[data-color-mode='light'] .lyric-stage-overlay[data-ncm-region='lyric-full'] .ls-play-btn:hover {
  filter: brightness(1.05);
}

html[data-color-mode='light'] .lyric-stage-overlay[data-ncm-region='lyric-full'] .lyric-stage-line.is-active .lyric-line-orig {
  text-shadow: none;
}

html[data-color-mode='light'] .lyric-stage-overlay[data-ncm-region='lyric-full'] .lyric-line-orig rt {
  text-shadow: none;
}
</style>
