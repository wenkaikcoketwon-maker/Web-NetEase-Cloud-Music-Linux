<script setup lang="ts">
import { X, Trash2 } from 'lucide-vue-next';
import { usePlayerStore } from '@/stores/player';
import { artistNames, formatDuration } from '@/utils/format';
import CoverArt from './CoverArt.vue';

const player = usePlayerStore();
</script>

<template>
  <Transition name="queue-fade">
    <div v-if="player.queueOpen" class="queue-backdrop" @click="player.toggleQueue()">
      <aside class="queue-drawer" aria-label="播放队列" @click.stop>
        <div class="queue-head">
          <div>
            <h3>播放队列</h3>
            <span class="queue-count">共 {{ player.queue.length }} 首</span>
          </div>
          <div class="queue-head-actions">
            <button
              v-if="player.queue.length"
              class="head-btn"
              title="清空队列"
              @click="player.clearQueue()"
            >
              <Trash2 :size="15" :stroke-width="1.9" />
              <span>清空</span>
            </button>
            <button class="close-btn" aria-label="关闭队列" @click="player.toggleQueue()">
              <X :size="18" :stroke-width="1.9" />
            </button>
          </div>
        </div>

        <div v-if="!player.queue.length" class="queue-empty">
          <p>队列暂时为空</p>
          <span>去发现音乐或搜索页点播喜欢的歌曲</span>
        </div>

        <div v-else class="queue-body">
          <div
            v-for="(track, idx) in player.queue"
            :key="`${track.id}-${idx}`"
            class="queue-item"
            :class="{ active: idx === player.currentIndex }"
            @click="player.playTrack(track)"
          >
            <div class="q-cover">
              <CoverArt
                :src="track.album?.picUrl"
                :alt="track.name"
                :size="96"
                :seed="track.id"
                radius="var(--radius-xs)"
                :icon-size="14"
              />
            </div>
            <div class="q-meta">
              <div class="q-title text-ellipsis">{{ track.name }}</div>
              <div class="q-artist text-ellipsis">{{ artistNames(track) }}</div>
            </div>
            <span class="q-dur">{{ formatDuration(track.duration) }}</span>
            <button
              class="q-rm"
              aria-label="移出队列"
              @click.stop="player.removeFromQueue(idx)"
            >
              <X :size="14" :stroke-width="2" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  </Transition>
</template>

<style scoped>
.queue-backdrop {
  position: fixed;
  inset: 0;
  z-index: 120;
  background: rgba(var(--scrim-rgb), 0.34);
  display: flex;
  justify-content: flex-end;
  padding: 12px;
}

.queue-drawer {
  width: min(360px, 92vw);
  height: calc(100% - var(--playbar-height) - 12px);
  border-radius: var(--radius-xl);
  display: flex;
  flex-direction: column;
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-modal) * var(--glass-alpha-master))
  );
  backdrop-filter: blur(var(--glass-blur-strong)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur-strong)) saturate(var(--glass-saturate));
  border: 1px solid rgba(var(--border-rgb), 0.14);
  box-shadow: -12px 16px 48px var(--shadow-color);
  overflow: hidden;
}

.queue-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 18px 20px 14px;
  border-bottom: 1px solid rgba(var(--border-rgb), 0.08);
}

.queue-head h3 {
  font-size: 16px;
  font-weight: 650;
}

.queue-count {
  font-size: 12px;
  color: var(--text-muted);
}

.queue-head-actions {
  display: flex;
  align-items: center;
  gap: 8px;
}

.head-btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  color: var(--text-muted);
  background: rgba(var(--hover-rgb), 0.06);
  transition: all 0.18s var(--ease-smooth);
}

.head-btn:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.12);
}

.close-btn {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text-muted);
  background: rgba(var(--hover-rgb), 0.06);
}

.close-btn:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.14);
}

.queue-body {
  flex: 1;
  overflow-y: auto;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.queue-item {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 7px 10px;
  border-radius: var(--radius-md);
  cursor: pointer;
  transition: background 0.18s var(--ease-smooth);
}

.queue-item:hover {
  background: rgba(var(--hover-rgb), 0.08);
}

.queue-item.active {
  background: rgba(var(--accent-rgb), 0.16);
}

.q-cover {
  width: 38px;
  height: 38px;
  flex-shrink: 0;
}

.q-meta {
  flex: 1;
  min-width: 0;
}

.q-title {
  font-size: 13px;
  font-weight: 550;
  color: var(--text-primary);
}

.queue-item.active .q-title {
  color: var(--accent);
}

.q-artist {
  font-size: 11.5px;
  color: var(--text-muted);
}

.q-dur {
  font-size: 11.5px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}

.q-rm {
  width: 24px;
  height: 24px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text-muted);
  opacity: 0;
  transition: opacity 0.15s, background 0.15s;
}

.queue-item:hover .q-rm {
  opacity: 1;
}

.q-rm:hover {
  background: rgba(var(--hover-rgb), 0.12);
  color: var(--text-primary);
}

.queue-empty {
  flex: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 6px;
  color: var(--text-muted);
  font-size: 13px;
  padding: 24px;
  text-align: center;
}

.queue-empty p {
  font-size: 15px;
  font-weight: 600;
  color: var(--text-primary);
}

.queue-fade-enter-active,
.queue-fade-leave-active {
  transition: opacity 0.22s var(--ease-smooth);
}

.queue-fade-enter-active .queue-drawer,
.queue-fade-leave-active .queue-drawer {
  transition: transform 0.28s var(--ease-spring);
}

.queue-fade-enter-from,
.queue-fade-leave-to {
  opacity: 0;
}

.queue-fade-enter-from .queue-drawer,
.queue-fade-leave-to .queue-drawer {
  transform: translateX(30px);
}
</style>
