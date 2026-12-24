<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount } from 'vue';
import {
  SkipBack,
  SkipForward,
  Repeat,
  Repeat1,
  Shuffle,
  ListMusic,
  Volume2,
  Volume1,
  VolumeX,
  Maximize2
} from 'lucide-vue-next';
import { usePlayerStore } from '@/stores/player';
import { useUserStore } from '@/stores/user';
import { artistNames, formatDuration } from '@/utils/format';
import CoverArt from './CoverArt.vue';

const player = usePlayerStore();
const user = useUserStore();

const furiganaEnabled = ref(true);

const progressPercent = computed(() => {
  if (!player.duration || player.duration <= 0) return 0;
  return Math.min(100, Math.max(0, (player.currentTime / player.duration) * 100));
});

const liked = computed(() => user.isLiked(player.currentTrack?.id));

const playModeLabel = computed(() => {
  if (player.playMode === 'shuffle') return '随机播放';
  if (player.playMode === 'repeat') return '单曲循环';
  return '顺序播放';
});

function onSeekInput(e: Event) {
  const val = Number((e.target as HTMLInputElement).value);
  player.seek(val);
}

function onVolumeInput(e: Event) {
  const val = Number((e.target as HTMLInputElement).value);
  player.setVolume(val);
}

function toggleFurigana() {
  furiganaEnabled.value = !furiganaEnabled.value;
  window.dispatchEvent(
    new CustomEvent('webncm:furigana-toggle', {
      detail: { enabled: furiganaEnabled.value }
    })
  );
}

function syncFuriganaFromEvent(ev: Event) {
  const detail = (ev as CustomEvent)?.detail;
  if (typeof detail?.enabled === 'boolean') {
    furiganaEnabled.value = detail.enabled;
  } else {
    furiganaEnabled.value = document.documentElement.classList.contains('ncm-furigana-enabled');
  }
}

onMounted(() => {
  if (document.documentElement.classList.contains('ncm-furigana-enabled')) {
    furiganaEnabled.value = true;
  }
  window.addEventListener('webncm:furigana-toggle', syncFuriganaFromEvent);
});

onBeforeUnmount(() => {
  window.removeEventListener('webncm:furigana-toggle', syncFuriganaFromEvent);
});
</script>

<template>
  <footer class="playbar" data-ncm-region="playbar">
    <!-- Left: Track Info -->
    <div class="playbar-left">
      <button
        class="track-trigger"
        :disabled="!player.currentTrack"
        title="打开全屏歌词"
        @click="player.currentTrack && player.openLyric()"
      >
        <div class="mini-cover">
          <CoverArt
            :src="player.currentTrack?.album?.picUrl"
            :alt="player.currentTrack?.name || '暂无播放'"
            :size="160"
            :seed="player.currentTrack?.id || 0"
            radius="var(--radius-sm)"
            :icon-size="18"
          />
          <span v-if="player.currentTrack" class="cover-expand" aria-hidden="true">
            <Maximize2 :size="14" :stroke-width="2" />
          </span>
        </div>

        <div class="track-meta">
          <div class="track-title text-ellipsis">
            {{ player.currentTrack?.name || '选择一首歌开始聆听' }}
          </div>
          <div class="track-artist text-ellipsis">
            {{
              player.playbackError ||
              (player.currentTrack ? artistNames(player.currentTrack) : 'WebNCM · 暗色磨砂播放器')
            }}
          </div>
        </div>
      </button>

      <button
        v-if="player.currentTrack"
        class="ctrl-btn heart-btn"
        :class="{ liked }"
        :aria-label="liked ? '取消喜欢' : '喜欢'"
        @click="user.toggleLike(player.currentTrack.id)"
      >
        <svg viewBox="0 0 24 24" width="18" height="18" :fill="liked ? 'currentColor' : 'none'">
          <path
            d="M12 20.2C11.6 20.2 11.2 20.06 10.88 19.8C7.16 16.75 4 13.86 4 9.85C4 7.04 6.18 4.8 8.92 4.8C10.52 4.8 11.53 5.62 12 6.32C12.47 5.62 13.48 4.8 15.08 4.8C17.82 4.8 20 7.04 20 9.85C20 13.86 16.84 16.75 13.12 19.8C12.8 20.06 12.4 20.2 12 20.2Z"
            stroke="currentColor"
            stroke-width="1.9"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
    </div>

    <!-- Center: Transport & Glowing Progress -->
    <div class="playbar-center">
      <div class="transport-row">
        <button
          class="ctrl-btn mode-btn"
          :title="playModeLabel"
          :aria-label="playModeLabel"
          @click="player.cyclePlayMode()"
        >
          <Shuffle v-if="player.playMode === 'shuffle'" :size="16" :stroke-width="1.9" />
          <Repeat1 v-else-if="player.playMode === 'repeat'" :size="16" :stroke-width="1.9" />
          <Repeat v-else :size="16" :stroke-width="1.9" />
        </button>

        <button
          class="ctrl-btn"
          aria-label="上一首"
          title="上一首"
          :disabled="!player.queue.length"
          @click="player.prev()"
        >
          <SkipBack :size="19" :stroke-width="1.9" />
        </button>

        <button
          class="play-btn"
          :class="{ loading: player.audioLoading }"
          :aria-label="player.isPlaying ? '暂停' : '播放'"
          :disabled="!player.currentTrack"
          @click="player.togglePlay()"
        >
          <svg
            v-if="player.isPlaying"
            viewBox="0 0 24 24"
            width="20"
            height="20"
            fill="currentColor"
          >
            <rect x="6.5" y="5" width="4" height="14" rx="2" />
            <rect x="13.5" y="5" width="4" height="14" rx="2" />
          </svg>
          <svg v-else viewBox="0 0 24 24" width="20" height="20" fill="currentColor">
            <path
              d="M8.5 5.65C8.5 4.82 9.42 4.32 10.12 4.77L18.42 10.12C19.06 10.53 19.06 11.47 18.42 11.88L10.12 17.23C9.42 17.68 8.5 17.18 8.5 16.35V5.65Z"
            />
          </svg>
        </button>

        <button
          class="ctrl-btn"
          aria-label="下一首"
          title="下一首"
          :disabled="!player.queue.length"
          @click="player.next()"
        >
          <SkipForward :size="19" :stroke-width="1.9" />
        </button>

        <button
          class="ctrl-btn ruby-btn"
          :class="{ active: furiganaEnabled }"
          title="切换日语振假名注音"
          aria-label="切换日语振假名"
          @click="toggleFurigana"
        >
          振
        </button>
      </div>

      <div class="progress-row">
        <span class="time-text">{{ formatDuration(player.currentTime) }}</span>
        <div class="progress-track-wrap">
          <div class="progress-fill" :style="{ width: `${progressPercent}%` }" />
          <input
            type="range"
            class="progress-input"
            min="0"
            :max="Math.max(1, player.duration)"
            step="0.1"
            :value="player.currentTime"
            aria-label="播放进度"
            @input="onSeekInput"
          />
        </div>
        <span class="time-text">{{ formatDuration(player.duration) }}</span>
      </div>
    </div>

    <!-- Right: Queue & Volume -->
    <div class="playbar-right">
      <button
        class="ctrl-btn"
        :class="{ active: player.queueOpen }"
        title="播放队列"
        aria-label="播放队列"
        @click="player.toggleQueue()"
      >
        <ListMusic :size="18" :stroke-width="1.9" />
      </button>

      <div class="volume-wrap">
        <button class="ctrl-btn" aria-label="静音切换" @click="player.toggleMute()">
          <VolumeX v-if="player.volume <= 0.01" :size="18" :stroke-width="1.9" />
          <Volume1 v-else-if="player.volume < 0.5" :size="18" :stroke-width="1.9" />
          <Volume2 v-else :size="18" :stroke-width="1.9" />
        </button>
        <input
          type="range"
          class="ncm-slider volume-slider"
          min="0"
          max="1"
          step="0.01"
          :value="player.volume"
          aria-label="音量"
          @input="onVolumeInput"
        />
      </div>
    </div>
  </footer>
</template>

<style scoped>
.playbar {
  position: relative;
  z-index: 40;
  height: var(--playbar-height);
  flex-shrink: 0;
  display: grid;
  grid-template-columns: minmax(0, 1fr) minmax(280px, 480px) minmax(0, 1fr);
  align-items: center;
  gap: 16px;
  padding: 0 18px;
  border-radius: var(--radius-lg);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-playbar) * var(--glass-alpha-master))
  );
  backdrop-filter: blur(var(--glass-blur-strong)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur-strong)) saturate(var(--glass-saturate));
  border: 1px solid rgba(var(--border-rgb), calc(var(--glass-border-alpha) + 0.03));
  box-shadow:
    inset 0 1px 0 rgba(var(--highlight-rgb), var(--highlight-alpha)),
    0 18px 46px var(--shadow-color);
}

.playbar-left {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}

.track-trigger {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  max-width: 100%;
  text-align: left;
  padding: 4px;
  border-radius: var(--radius-md);
  transition: background 0.2s var(--ease-smooth);
}

.track-trigger:not(:disabled):hover {
  background: rgba(var(--hover-rgb), 0.06);
}

.track-trigger:disabled {
  cursor: default;
}

.mini-cover {
  position: relative;
  width: 48px;
  height: 48px;
  flex-shrink: 0;
}

.cover-expand {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: var(--radius-sm);
  background: rgba(17, 17, 27, 0.56);
  color: #f4f6fb;
  opacity: 0;
  transition: opacity 0.2s var(--ease-smooth);
}

.track-trigger:hover .cover-expand {
  opacity: 1;
}

.track-meta {
  min-width: 0;
}

.track-title {
  font-size: 14px;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.3;
}

.track-artist {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.playbar-center {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
}

.transport-row {
  display: flex;
  align-items: center;
  gap: 12px;
}

.ctrl-btn {
  width: 34px;
  height: 34px;
  border-radius: var(--radius-pill);
  display: grid;
  place-items: center;
  color: var(--text-muted);
  transition:
    color 0.2s var(--ease-smooth),
    background 0.2s var(--ease-smooth),
    transform 0.24s var(--ease-spring);
}

.ctrl-btn:not(:disabled):hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.09);
  transform: scale(1.06);
}

.ctrl-btn:disabled {
  opacity: 0.4;
  cursor: default;
}

.ctrl-btn.active {
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.16);
}

.heart-btn.liked {
  color: #f38ba8;
}

.ruby-btn {
  font-size: 13px;
  font-weight: 650;
  border: 1px solid transparent;
}

.ruby-btn.active {
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.16);
  border-color: rgba(var(--accent-rgb), 0.34);
}

.play-btn {
  width: 42px;
  height: 42px;
  border-radius: var(--radius-pill);
  display: grid;
  place-items: center;
  color: var(--on-accent);
  background: var(--accent);
  box-shadow: 0 6px 20px rgba(var(--accent-rgb), 0.38);
  transition:
    transform 0.25s var(--ease-spring),
    filter 0.2s var(--ease-smooth),
    box-shadow 0.22s var(--ease-smooth);
}

.play-btn:not(:disabled):hover {
  transform: scale(1.07);
  filter: brightness(1.07);
  box-shadow: 0 8px 26px rgba(var(--accent-rgb), 0.5);
}

.play-btn:disabled {
  opacity: 0.45;
  cursor: default;
  box-shadow: none;
}

.play-btn.loading {
  opacity: 0.8;
}

.progress-row {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
}

.time-text {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
  width: 34px;
  flex-shrink: 0;
}

.time-text:first-child {
  text-align: right;
}

.progress-track-wrap {
  position: relative;
  flex: 1;
  height: 16px;
  display: flex;
  align-items: center;
}

.progress-track-wrap::before {
  content: '';
  position: absolute;
  left: 0;
  right: 0;
  height: 4px;
  border-radius: var(--radius-pill);
  background: rgba(var(--hover-rgb), 0.14);
}

.progress-fill {
  position: absolute;
  left: 0;
  height: 4px;
  border-radius: var(--radius-pill);
  background: linear-gradient(90deg, rgba(var(--accent-rgb), 0.72), var(--accent));
  box-shadow: 0 0 12px rgba(var(--accent-rgb), 0.58);
  pointer-events: none;
}

.progress-input {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 16px;
  opacity: 0;
  cursor: pointer;
}

.playbar-right {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 8px;
}

.volume-wrap {
  display: flex;
  align-items: center;
  gap: 6px;
}

.volume-slider {
  width: 88px;
}

@media (max-width: 840px) {
  .playbar {
    grid-template-columns: minmax(0, 1fr) auto auto;
    padding: 0 12px;
  }
  .volume-slider,
  .progress-row {
    display: none;
  }
}
</style>
