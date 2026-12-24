<script setup lang="ts">
import { usePlayerStore, type Track } from '@/stores/player';
import { useUserStore } from '@/stores/user';
import { artistNames, formatDuration } from '@/utils/format';
import CoverArt from './CoverArt.vue';

const props = withDefaults(
  defineProps<{
    tracks: Track[];
    showCover?: boolean;
    showAlbum?: boolean;
  }>(),
  {
    showCover: true,
    showAlbum: true
  }
);

const player = usePlayerStore();
const user = useUserStore();

function isCurrent(track: Track): boolean {
  return player.currentTrack?.id === track.id;
}

function play(track: Track) {
  if (isCurrent(track)) {
    player.togglePlay();
  } else {
    player.playTrack(track, props.tracks);
  }
}
</script>

<template>
  <div class="track-list">
    <div
      v-for="(track, index) in tracks"
      :key="track.id"
      class="track-row"
      :class="{ active: isCurrent(track) }"
      role="button"
      tabindex="0"
      @click="play(track)"
      @keydown.enter.prevent="play(track)"
    >
      <div class="col-index">
        <span v-if="isCurrent(track) && player.isPlaying" class="eq-bars" aria-label="正在播放">
          <i /><i /><i />
        </span>
        <span v-else class="idx-num">{{ index + 1 }}</span>
      </div>

      <div class="col-main">
        <div v-if="showCover" class="row-cover">
          <CoverArt
            :src="track.album?.picUrl"
            :alt="track.name"
            :size="120"
            :seed="track.id"
            radius="var(--radius-xs)"
            :icon-size="14"
          />
        </div>
        <div class="row-text">
          <div class="row-title text-ellipsis">{{ track.name }}</div>
          <div class="row-artist text-ellipsis">{{ artistNames(track) }}</div>
        </div>
      </div>

      <div v-if="showAlbum" class="col-album text-ellipsis">
        {{ track.album?.name || '—' }}
      </div>

      <div class="col-actions" @click.stop>
        <button
          class="row-like-btn"
          :class="{ liked: user.isLiked(track.id) }"
          :aria-label="user.isLiked(track.id) ? '取消喜欢' : '喜欢'"
          @click="user.toggleLike(track.id)"
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            :fill="user.isLiked(track.id) ? 'currentColor' : 'none'"
          >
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

      <div class="col-dur">{{ formatDuration(track.duration) }}</div>
    </div>
  </div>
</template>

<style scoped>
.track-list {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.track-row {
  display: grid;
  grid-template-columns: 34px minmax(0, 1.8fr) minmax(0, 1fr) 36px 48px;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: var(--radius-md);
  cursor: pointer;
  border: 1px solid transparent;
  transition:
    background 0.18s var(--ease-smooth),
    border-color 0.18s var(--ease-smooth),
    transform 0.2s var(--ease-smooth);
}

.track-row:hover {
  background: rgba(
    var(--surface-high-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) + 0.12)
  );
  border-color: rgba(var(--border-rgb), 0.08);
}

.track-row.active {
  background: rgba(var(--accent-rgb), 0.14);
  border-color: rgba(var(--accent-rgb), 0.28);
}

.col-index {
  display: grid;
  place-items: center;
  font-size: 12.5px;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
}

.track-row.active .idx-num {
  color: var(--accent);
  font-weight: 600;
}

.col-main {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
}

.row-cover {
  width: 42px;
  height: 42px;
  flex-shrink: 0;
}

.row-text {
  min-width: 0;
}

.row-title {
  font-size: 14px;
  font-weight: 550;
  color: var(--text-primary);
}

.track-row.active .row-title {
  color: var(--accent);
}

.row-artist {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 2px;
}

.col-album {
  font-size: 12.5px;
  color: var(--text-muted);
}

.col-actions {
  display: grid;
  place-items: center;
}

.row-like-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text-muted);
  opacity: 0.45;
  transition: opacity 0.18s var(--ease-smooth), color 0.18s var(--ease-smooth), transform 0.2s var(--ease-spring);
}

.track-row:hover .row-like-btn,
.row-like-btn.liked {
  opacity: 1;
}

.row-like-btn.liked {
  color: #f38ba8;
}

.row-like-btn:hover {
  transform: scale(1.12);
}

.col-dur {
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  color: var(--text-muted);
  text-align: right;
}

.eq-bars {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 12px;
}

.eq-bars i {
  display: block;
  width: 2.5px;
  border-radius: 99px;
  background: var(--accent);
  animation: eq-bounce 0.9s ease-in-out infinite alternate;
}

.eq-bars i:nth-child(1) {
  height: 6px;
  animation-delay: 0s;
}
.eq-bars i:nth-child(2) {
  height: 12px;
  animation-delay: 0.2s;
}
.eq-bars i:nth-child(3) {
  height: 8px;
  animation-delay: 0.4s;
}

@keyframes eq-bounce {
  from {
    transform: scaleY(0.35);
  }
  to {
    transform: scaleY(1);
  }
}

@media (max-width: 820px) {
  .track-row {
    grid-template-columns: 28px minmax(0, 1fr) 34px 44px;
  }
  .col-album {
    display: none;
  }
}
</style>
