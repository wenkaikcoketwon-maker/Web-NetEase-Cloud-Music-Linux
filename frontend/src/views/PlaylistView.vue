<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import { Play, ListPlus, Bookmark, BookmarkCheck, RefreshCw } from 'lucide-vue-next';
import { usePlayerStore, type Track } from '@/stores/player';
import { useUserStore } from '@/stores/user';
import { normalizeCoverUrl, normalizeTrack, formatPlayCount } from '@/utils/format';
import CoverArt from '@/components/CoverArt.vue';
import TrackList from '@/components/TrackList.vue';

interface PlaylistDetail {
  id: number;
  name: string;
  description: string;
  coverImgUrl: string;
  creatorId: number;
  creatorName: string;
  playCount: number;
  trackCount: number;
  subscribed: boolean;
}

const PAGE_SIZE = 100;

const route = useRoute();
const player = usePlayerStore();
const user = useUserStore();

const detail = ref<PlaylistDetail | null>(null);
const tracks = ref<Track[]>([]);
const loading = ref(true);
const loadingMore = ref(false);
const togglingSub = ref(false);

const canSubscribe = computed(() =>
  Boolean(user.isLoggedIn && detail.value && detail.value.creatorId !== user.profile?.userId)
);

const isSubscribed = computed(() => {
  if (!detail.value) return false;
  return detail.value.subscribed || user.isSubscribedPlaylist(detail.value.id);
});

const hasMoreTracks = computed(() =>
  Boolean(detail.value && tracks.value.length < detail.value.trackCount)
);

async function loadPlaylist(id: string) {
  if (!id) return;
  loading.value = true;
  detail.value = null;
  tracks.value = [];

  try {
    const ts = Date.now();
    const [detailRes, tracksRes] = await Promise.all([
      fetch(`/api/ncm/playlist/detail?id=${encodeURIComponent(id)}&timestamp=${ts}`, {
        credentials: 'include'
      }).then((r) => r.json()).catch(() => null),
      fetch(
        `/api/ncm/playlist/track/all?id=${encodeURIComponent(id)}&limit=${PAGE_SIZE}&offset=0&timestamp=${ts}`,
        { credentials: 'include' }
      ).then((r) => r.json()).catch(() => null)
    ]);

    const pl = detailRes?.playlist;
    if (pl) {
      detail.value = {
        id: Number(pl.id),
        name: String(pl.name || '歌单'),
        description: String(pl.description || ''),
        coverImgUrl: normalizeCoverUrl(pl.coverImgUrl, 500),
        creatorId: Number(pl.creator?.userId || 0),
        creatorName: String(pl.creator?.nickname || ''),
        playCount: Number(pl.playCount || 0),
        trackCount: Number(pl.trackCount || 0),
        subscribed: Boolean(pl.subscribed)
      };
    }

    const rawSongs = tracksRes?.songs;
    if (Array.isArray(rawSongs)) {
      tracks.value = rawSongs.map((s: any) => normalizeTrack(s)).filter((t) => t.id > 0);
    } else if (Array.isArray(pl?.tracks)) {
      tracks.value = pl.tracks.map((s: any) => normalizeTrack(s)).filter((t: Track) => t.id > 0);
    }
  } finally {
    loading.value = false;
  }
}

async function loadMoreTracks() {
  if (!detail.value || loadingMore.value || !hasMoreTracks.value) return;
  loadingMore.value = true;
  try {
    const offset = tracks.value.length;
    const res = await fetch(
      `/api/ncm/playlist/track/all?id=${detail.value.id}&limit=${PAGE_SIZE}&offset=${offset}&timestamp=${Date.now()}`,
      { credentials: 'include' }
    );
    const json = await res.json();
    const rawSongs = Array.isArray(json?.songs) ? json.songs : [];
    const seen = new Set(tracks.value.map((t) => t.id));
    const additions = rawSongs
      .map((s: any) => normalizeTrack(s))
      .filter((t: Track) => t.id > 0 && !seen.has(t.id));
    if (additions.length) {
      tracks.value = [...tracks.value, ...additions];
    } else if (detail.value) {
      detail.value.trackCount = tracks.value.length;
    }
  } finally {
    loadingMore.value = false;
  }
}

async function toggleSubscribe() {
  if (!detail.value || togglingSub.value) return;
  if (!user.isLoggedIn) {
    user.openLoginModal();
    return;
  }
  togglingSub.value = true;
  const nextSub = !isSubscribed.value;
  try {
    const t = nextSub ? 1 : 2;
    const res = await fetch(
      `/api/ncm/playlist/subscribe?t=${t}&id=${detail.value.id}&timestamp=${Date.now()}`,
      { credentials: 'include' }
    );
    if (res.ok) {
      detail.value.subscribed = nextSub;
      await user.fetchPlaylists();
    }
  } finally {
    togglingSub.value = false;
  }
}

function playAll() {
  if (tracks.value.length) {
    player.playTrack(tracks.value[0], tracks.value);
  }
}

function appendAll() {
  if (!tracks.value.length) return;
  const existingIds = new Set(player.queue.map((t) => t.id));
  for (const t of tracks.value) {
    if (!existingIds.has(t.id)) {
      player.queue.push(t);
    }
  }
}

watch(
  () => String(route.params.id || ''),
  (id) => loadPlaylist(id),
  { immediate: true }
);
</script>

<template>
  <div class="playlist-view">
    <div v-if="loading" class="loading-wrap">
      <div class="skeleton-box head-skel" />
      <div v-for="i in 8" :key="i" class="skeleton-box row-skel" />
    </div>

    <template v-else-if="detail">
      <section class="pl-hero">
        <div class="hero-cover">
          <CoverArt
            :src="detail.coverImgUrl"
            :alt="detail.name"
            :size="500"
            :seed="detail.id"
            radius="var(--radius-xl)"
            :icon-size="40"
          />
        </div>
        <div class="hero-info">
          <span class="type-badge">歌单</span>
          <h1 class="pl-name">{{ detail.name }}</h1>
          <div class="pl-meta">
            <span v-if="detail.creatorName">{{ detail.creatorName }}</span>
            <span v-if="detail.trackCount || tracks.length">
              · {{ detail.trackCount || tracks.length }} 首歌曲
            </span>
            <span v-if="detail.playCount">· {{ formatPlayCount(detail.playCount) }} 次播放</span>
          </div>
          <p v-if="detail.description" class="pl-desc">{{ detail.description }}</p>
          <div class="hero-actions">
            <button class="play-all-btn" :disabled="!tracks.length" @click="playAll">
              <Play :size="16" fill="currentColor" />
              <span>播放全部</span>
            </button>
            <button class="ghost-btn" :disabled="!tracks.length" @click="appendAll">
              <ListPlus :size="16" :stroke-width="1.9" />
              <span>加入队列</span>
            </button>
            <button
              v-if="canSubscribe"
              class="ghost-btn"
              :class="{ subscribed: isSubscribed }"
              :disabled="togglingSub"
              @click="toggleSubscribe"
            >
              <BookmarkCheck v-if="isSubscribed" :size="16" :stroke-width="1.9" />
              <Bookmark v-else :size="16" :stroke-width="1.9" />
              <span>{{ isSubscribed ? '已收藏歌单' : '收藏歌单' }}</span>
            </button>
          </div>
        </div>
      </section>

      <section class="tracks-panel">
        <TrackList v-if="tracks.length" :tracks="tracks" />
        <div v-else class="empty-msg">该歌单暂无可显示的曲目</div>

        <div v-if="hasMoreTracks" class="load-more-wrap">
          <button class="load-more-btn" :disabled="loadingMore" @click="loadMoreTracks">
            <RefreshCw v-if="loadingMore" :size="14" class="spin" />
            <span>
              {{
                loadingMore
                  ? '正在加载...'
                  : `加载更多曲目（已显示 ${tracks.length} / ${detail.trackCount}）`
              }}
            </span>
          </button>
        </div>
      </section>
    </template>

    <div v-else class="empty-msg">未找到该歌单信息</div>
  </div>
</template>

<style scoped>
.playlist-view {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding-bottom: 24px;
}

.loading-wrap {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.head-skel {
  height: 200px;
  margin-bottom: 10px;
}

.row-skel {
  height: 54px;
}

.pl-hero {
  display: flex;
  align-items: flex-end;
  gap: 26px;
  padding: 24px;
  border-radius: var(--radius-xl);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) + 0.08)
  );
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  border: 1px solid rgba(var(--border-rgb), 0.1);
}

.hero-cover {
  width: 176px;
  height: 176px;
  flex-shrink: 0;
  border-radius: var(--radius-xl);
  box-shadow: 0 18px 40px var(--shadow-color);
}

.hero-info {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.type-badge {
  align-self: flex-start;
  padding: 3px 10px;
  border-radius: var(--radius-pill);
  font-size: 11.5px;
  font-weight: 600;
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.14);
  border: 1px solid rgba(var(--accent-rgb), 0.28);
}

.pl-name {
  font-size: clamp(22px, 2.8vw, 30px);
  font-weight: 700;
  letter-spacing: -0.02em;
  color: var(--text-primary);
  line-height: 1.25;
}

.pl-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 13px;
  color: var(--text-muted);
}

.pl-desc {
  font-size: 12.5px;
  line-height: 1.6;
  color: var(--text-muted);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  max-width: 640px;
}

.hero-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
  margin-top: 4px;
}

.play-all-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 10px 22px;
  border-radius: var(--radius-pill);
  font-size: 13.5px;
  font-weight: 650;
  color: var(--on-accent);
  background: var(--accent);
  transition: transform 0.24s var(--ease-spring);
}

.play-all-btn:hover {
  transform: scale(1.03);
}

.ghost-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 10px 18px;
  border-radius: var(--radius-pill);
  font-size: 13.5px;
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.08);
  border: 1px solid rgba(var(--border-rgb), 0.14);
  transition: all 0.2s var(--ease-smooth);
}

.ghost-btn:hover {
  background: rgba(var(--hover-rgb), 0.14);
}

.ghost-btn.subscribed {
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.16);
  border-color: rgba(var(--accent-rgb), 0.34);
}

.tracks-panel {
  padding: 10px;
  border-radius: var(--radius-xl);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.72)
  );
  border: 1px solid rgba(var(--border-rgb), 0.08);
}

.load-more-wrap {
  display: flex;
  justify-content: center;
  padding: 14px 0 6px;
}

.load-more-btn {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 22px;
  border-radius: var(--radius-pill);
  font-size: 13px;
  font-weight: 550;
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.08);
  border: 1px solid rgba(var(--border-rgb), 0.14);
  transition: all 0.2s var(--ease-smooth);
}

.load-more-btn:not(:disabled):hover {
  background: rgba(var(--accent-rgb), 0.16);
  border-color: rgba(var(--accent-rgb), 0.34);
}

.empty-msg {
  padding: 56px 20px;
  text-align: center;
  color: var(--text-muted);
}

.spin {
  animation: ncm-spin 0.9s linear infinite;
}

@keyframes ncm-spin {
  to {
    transform: rotate(360deg);
  }
}

@media (max-width: 720px) {
  .pl-hero {
    flex-direction: column;
    align-items: flex-start;
  }
  .hero-cover {
    width: 132px;
    height: 132px;
  }
}
</style>
