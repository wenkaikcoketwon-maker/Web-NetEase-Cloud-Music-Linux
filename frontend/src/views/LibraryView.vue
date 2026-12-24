<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { useRouter } from 'vue-router';
import { ListMusic, Heart, Sparkles, Cloud, LogIn, Play, RefreshCw } from 'lucide-vue-next';
import { useUserStore } from '@/stores/user';
import { usePlayerStore, type Track } from '@/stores/player';
import { normalizeTrack } from '@/utils/format';
import CoverArt from '@/components/CoverArt.vue';
import TrackList from '@/components/TrackList.vue';

type LibTab = 'playlists' | 'likes' | 'daily' | 'cloud';

const props = defineProps<{
  tab: 'playlists' | 'likes';
}>();

const router = useRouter();
const user = useUserStore();
const player = usePlayerStore();

const activeTab = ref<LibTab>(props.tab);
const likedTracks = ref<Track[]>([]);
const likedLoadedCount = ref(0);
const loadingLikes = ref(false);
const loadingMoreLikes = ref(false);
const CHUNK_SIZE = 100;

const allLikedIds = computed(() => Array.from(user.likedIds));
const likedTotalCount = computed(
  () => user.likedPlaylist?.trackCount || allLikedIds.value.length
);
const hasMoreLikes = computed(() =>
  user.likedPlaylistId
    ? likedTracks.value.length < likedTotalCount.value
    : likedLoadedCount.value < allLikedIds.value.length
);

const lastSyncLabel = computed(() => {
  if (!user.lastSyncAt) return '';
  const d = new Date(user.lastSyncAt);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `上次同步 ${hh}:${mm}`;
});

async function fetchLikedBatch(reset = false) {
  if (!user.isLoggedIn || !user.profile?.userId) {
    likedTracks.value = [];
    likedLoadedCount.value = 0;
    return;
  }
  if (reset) {
    loadingLikes.value = true;
    likedTracks.value = [];
    likedLoadedCount.value = 0;
  } else {
    loadingMoreLikes.value = true;
  }

  try {
    if (reset && !user.likedPlaylistId) {
      await user.fetchPlaylists();
    }

    // Prefer official Liked playlist (specialType === 5) so order & count match PlaylistView 100%
    if (user.likedPlaylistId) {
      const offset = reset ? 0 : likedLoadedCount.value;
      const res = await fetch(
        `/api/ncm/playlist/track/all?id=${user.likedPlaylistId}&limit=${CHUNK_SIZE}&offset=${offset}&timestamp=${Date.now()}`,
        { credentials: 'include' }
      );
      const json = await res.json();
      const rawSongs = Array.isArray(json?.songs) ? json.songs : [];
      const mapped = rawSongs
        .map((s: any) => normalizeTrack(s))
        .filter((t: Track) => t.id > 0);
      if (reset) {
        const seen = new Set<number>();
        likedTracks.value = mapped.filter((t: Track) => {
          if (seen.has(t.id)) return false;
          seen.add(t.id);
          return true;
        });
        likedLoadedCount.value = rawSongs.length;
      } else {
        const seen = new Set(likedTracks.value.map((t) => t.id));
        const additions = mapped.filter((t: Track) => !seen.has(t.id));
        likedTracks.value = [...likedTracks.value, ...additions];
        likedLoadedCount.value = offset + rawSongs.length;
      }
      return;
    }

    // Fallback when user has no liked playlist ID
    if (reset) {
      await user.fetchLikedIds();
    }
    const start = likedLoadedCount.value;
    const chunk = allLikedIds.value.slice(start, start + CHUNK_SIZE);
    if (!chunk.length) return;

    const res = await fetch(
      `/api/ncm/song/detail?ids=${chunk.join(',')}&timestamp=${Date.now()}`,
      { credentials: 'include' }
    );
    const json = await res.json();
    const mapped = Array.isArray(json?.songs)
      ? json.songs.map((s: any) => normalizeTrack(s)).filter((t: Track) => t.id > 0)
      : [];
    likedTracks.value = reset ? mapped : [...likedTracks.value, ...mapped];
    likedLoadedCount.value = start + chunk.length;
  } catch {
    if (reset) likedTracks.value = [];
  } finally {
    loadingLikes.value = false;
    loadingMoreLikes.value = false;
  }
}

function selectTab(next: LibTab) {
  activeTab.value = next;
  if (next === 'playlists') router.replace('/playlists');
  else if (next === 'likes') router.replace('/likes');

  if (user.isLoggedIn) {
    if (next === 'likes' && !likedTracks.value.length) fetchLikedBatch(true);
    else if (next === 'daily' && !user.dailySongs.length) user.fetchDailySongs();
    else if (next === 'cloud' && !user.cloudSongs.length) user.fetchCloudSongs();
  }
}

async function handleSync() {
  await user.syncAll();
  if (activeTab.value === 'likes' && user.isLoggedIn) {
    await fetchLikedBatch(true);
  }
}

function playCurrentList() {
  if (activeTab.value === 'likes' && likedTracks.value.length) {
    player.playTrack(likedTracks.value[0], likedTracks.value);
  } else if (activeTab.value === 'daily' && user.dailySongs.length) {
    player.playTrack(user.dailySongs[0], user.dailySongs);
  } else if (activeTab.value === 'cloud' && user.cloudSongs.length) {
    player.playTrack(user.cloudSongs[0], user.cloudSongs);
  }
}

watch(
  () => props.tab,
  (t) => {
    activeTab.value = t;
  }
);

watch(
  [activeTab, () => user.profile?.userId],
  ([tab]) => {
    if (!user.isLoggedIn) return;
    if (tab === 'likes') {
      fetchLikedBatch(true);
    } else if (tab === 'playlists' && !user.playlists.length) {
      user.fetchPlaylists();
    } else if (tab === 'daily' && !user.dailySongs.length) {
      user.fetchDailySongs();
    } else if (tab === 'cloud' && !user.cloudSongs.length) {
      user.fetchCloudSongs();
    }
  },
  { immediate: true }
);

watch(
  [() => user.likedPlaylistId, () => user.likedRevision],
  ([nextId], [prevId]) => {
    if (activeTab.value === 'likes' && user.isLoggedIn && (nextId !== prevId || prevId !== undefined)) {
      fetchLikedBatch(true);
    }
  }
);
</script>

<template>
  <div class="library-view">
    <div class="lib-head">
      <div class="tab-pills">
        <button
          class="tab-pill"
          :class="{ active: activeTab === 'playlists' }"
          @click="selectTab('playlists')"
        >
          <ListMusic :size="15" :stroke-width="1.9" />
          <span>我的歌单</span>
        </button>
        <button
          class="tab-pill"
          :class="{ active: activeTab === 'likes' }"
          @click="selectTab('likes')"
        >
          <Heart :size="15" :stroke-width="1.9" />
          <span>我喜欢的</span>
          <em v-if="user.isLoggedIn && likedTotalCount" class="pill-count">
            {{ likedTotalCount }}
          </em>
        </button>
        <button
          class="tab-pill"
          :class="{ active: activeTab === 'daily' }"
          @click="selectTab('daily')"
        >
          <Sparkles :size="15" :stroke-width="1.9" />
          <span>每日推荐</span>
        </button>
        <button
          class="tab-pill"
          :class="{ active: activeTab === 'cloud' }"
          @click="selectTab('cloud')"
        >
          <Cloud :size="15" :stroke-width="1.9" />
          <span>音乐云盘</span>
        </button>
      </div>

      <div class="head-right" v-if="user.isLoggedIn">
        <span v-if="lastSyncLabel" class="sync-time">{{ lastSyncLabel }}</span>
        <button class="sync-pill-btn" :disabled="user.syncing" @click="handleSync">
          <RefreshCw :size="14" :stroke-width="1.9" :class="{ spin: user.syncing }" />
          <span>{{ user.syncing ? '同步中' : '立即同步' }}</span>
        </button>
        <button
          v-if="
            (activeTab === 'likes' && likedTracks.length) ||
            (activeTab === 'daily' && user.dailySongs.length) ||
            (activeTab === 'cloud' && user.cloudSongs.length)
          "
          class="play-all-btn"
          @click="playCurrentList"
        >
          <Play :size="14" fill="currentColor" />
          <span>播放全部</span>
        </button>
      </div>
    </div>

    <div v-if="!user.isLoggedIn" class="login-cta">
      <div class="cta-icon">
        <Heart v-if="activeTab === 'likes'" :size="28" :stroke-width="1.8" />
        <Sparkles v-else-if="activeTab === 'daily'" :size="28" :stroke-width="1.8" />
        <Cloud v-else-if="activeTab === 'cloud'" :size="28" :stroke-width="1.8" />
        <ListMusic v-else :size="28" :stroke-width="1.8" />
      </div>
      <h2>登录后同步个人音乐资产</h2>
      <p>支持 App 扫码或 Cookie (MUSIC_U) 直连，仅存储在本地网关会话中</p>
      <button class="cta-btn" @click="user.openLoginModal()">
        <LogIn :size="16" :stroke-width="1.9" />
        <span>立即登录</span>
      </button>
    </div>

    <!-- Playlists Tab -->
    <template v-else-if="activeTab === 'playlists'">
      <div v-if="user.loading && !user.playlists.length" class="pl-grid">
        <div v-for="i in 6" :key="i" class="skeleton-box skel-card" />
      </div>
      <div v-else-if="!user.playlists.length" class="empty-box">暂无歌单</div>
      <div v-else class="pl-sections">
        <section v-if="user.createdPlaylists.length" class="pl-section">
          <div class="sub-head">
            <h3>自建歌单</h3>
            <span>{{ user.createdPlaylists.length }} 个</span>
          </div>
          <div class="pl-grid">
            <button
              v-for="pl in user.createdPlaylists"
              :key="pl.id"
              class="pl-card"
              @click="router.push(`/playlist/${pl.id}`)"
            >
              <CoverArt
                :src="pl.coverImgUrl"
                :alt="pl.name"
                :size="360"
                :seed="pl.id"
                radius="var(--radius-md)"
                :icon-size="26"
              />
              <div class="pl-title text-ellipsis">{{ pl.name }}</div>
              <div class="pl-count">{{ pl.trackCount }} 首</div>
            </button>
          </div>
        </section>

        <section v-if="user.subscribedPlaylists.length" class="pl-section">
          <div class="sub-head">
            <h3>收藏歌单</h3>
            <span>{{ user.subscribedPlaylists.length }} 个</span>
          </div>
          <div class="pl-grid">
            <button
              v-for="pl in user.subscribedPlaylists"
              :key="pl.id"
              class="pl-card"
              @click="router.push(`/playlist/${pl.id}`)"
            >
              <CoverArt
                :src="pl.coverImgUrl"
                :alt="pl.name"
                :size="360"
                :seed="pl.id"
                radius="var(--radius-md)"
                :icon-size="26"
              />
              <div class="pl-title text-ellipsis">{{ pl.name }}</div>
              <div class="pl-count">{{ pl.trackCount }} 首 · {{ pl.creatorName || '精选' }}</div>
            </button>
          </div>
        </section>
      </div>
    </template>

    <!-- Liked Songs Tab -->
    <template v-else-if="activeTab === 'likes'">
      <div v-if="loadingLikes" class="loading-rows">
        <div v-for="i in 8" :key="i" class="skeleton-box skel-row" />
      </div>
      <div v-else-if="!likedTracks.length" class="empty-box">还没有喜欢的歌曲</div>
      <div v-else class="tracks-panel">
        <TrackList :tracks="likedTracks" />
        <div v-if="hasMoreLikes" class="load-more-wrap">
          <button
            class="load-more-btn"
            :disabled="loadingMoreLikes"
            @click="fetchLikedBatch(false)"
          >
            <RefreshCw v-if="loadingMoreLikes" :size="14" class="spin" />
            <span>
              {{
                loadingMoreLikes
                  ? '正在加载...'
                  : `加载更多（已显示 ${likedTracks.length} / ${likedTotalCount}）`
              }}
            </span>
          </button>
        </div>
      </div>
    </template>

    <!-- Daily Recommend Tab -->
    <template v-else-if="activeTab === 'daily'">
      <div v-if="!user.dailySongs.length" class="empty-box">
        {{ user.syncing ? '正在同步每日推荐...' : '暂无每日推荐曲目' }}
      </div>
      <div v-else class="tracks-panel">
        <TrackList :tracks="user.dailySongs" />
      </div>
    </template>

    <!-- Cloud Drive Tab -->
    <template v-else>
      <div v-if="!user.cloudSongs.length" class="empty-box">
        {{ user.syncing ? '正在同步音乐云盘...' : '音乐云盘暂无上传曲目' }}
      </div>
      <div v-else class="tracks-panel">
        <TrackList :tracks="user.cloudSongs" />
      </div>
    </template>
  </div>
</template>

<style scoped>
.library-view {
  display: flex;
  flex-direction: column;
  gap: 22px;
  padding-bottom: 24px;
}

.lib-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  flex-wrap: wrap;
}

.tab-pills {
  display: inline-flex;
  flex-wrap: wrap;
  gap: 4px;
  padding: 5px;
  border-radius: var(--radius-pill);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) + 0.1)
  );
  border: 1px solid rgba(var(--border-rgb), 0.09);
}

.tab-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 15px;
  border-radius: var(--radius-pill);
  font-size: 13px;
  font-weight: 550;
  color: var(--text-muted);
  transition: all 0.2s var(--ease-smooth);
}

.tab-pill:hover {
  color: var(--text-primary);
}

.tab-pill.active {
  color: var(--text-primary);
  background: rgba(var(--accent-rgb), 0.22);
  box-shadow: 0 4px 14px rgba(var(--accent-rgb), 0.18);
}

.pill-count {
  font-style: normal;
  font-size: 11px;
  padding: 1px 6px;
  border-radius: var(--radius-pill);
  background: rgba(var(--accent-rgb), 0.2);
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.head-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.sync-time {
  font-size: 12px;
  color: var(--text-muted);
}

.sync-pill-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 14px;
  border-radius: var(--radius-pill);
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.08);
  border: 1px solid rgba(var(--border-rgb), 0.12);
  transition: all 0.2s var(--ease-smooth);
}

.sync-pill-btn:not(:disabled):hover {
  background: rgba(var(--accent-rgb), 0.16);
  border-color: rgba(var(--accent-rgb), 0.34);
}

.play-all-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: var(--radius-pill);
  font-size: 12.5px;
  font-weight: 650;
  color: var(--on-accent);
  background: var(--accent);
}

.login-cta {
  padding: 68px 24px;
  border-radius: var(--radius-xl);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  text-align: center;
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.72)
  );
  backdrop-filter: blur(var(--glass-blur-soft));
  -webkit-backdrop-filter: blur(var(--glass-blur-soft));
  border: 1px solid rgba(var(--border-rgb), 0.1);
}

.cta-icon {
  width: 60px;
  height: 60px;
  border-radius: var(--radius-lg);
  display: grid;
  place-items: center;
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.14);
  border: 1px solid rgba(var(--accent-rgb), 0.26);
}

.login-cta h2 {
  font-size: 20px;
  font-weight: 650;
  color: var(--text-primary);
}

.login-cta p {
  font-size: 13px;
  color: var(--text-muted);
}

.cta-btn {
  margin-top: 6px;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 24px;
  border-radius: var(--radius-pill);
  font-size: 14px;
  font-weight: 650;
  color: var(--on-accent);
  background: var(--accent);
  transition: transform 0.24s var(--ease-spring);
}

.cta-btn:hover {
  transform: scale(1.04);
}

.pl-sections {
  display: flex;
  flex-direction: column;
  gap: 28px;
}

.sub-head {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin-bottom: 12px;
}

.sub-head h3 {
  font-size: 16px;
  font-weight: 650;
  color: var(--text-primary);
}

.sub-head span {
  font-size: 12px;
  color: var(--text-muted);
}

.pl-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(168px, 1fr));
  gap: 16px;
}

.pl-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 10px;
  border-radius: var(--radius-lg);
  text-align: left;
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.72)
  );
  border: 1px solid rgba(var(--border-rgb), 0.08);
  transition: transform 0.24s var(--ease-spring), border-color 0.2s;
}

.pl-card:hover {
  transform: translateY(-4px);
  border-color: rgba(var(--accent-rgb), 0.3);
}

.pl-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.pl-count {
  font-size: 11.5px;
  color: var(--text-muted);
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

.skel-card {
  aspect-ratio: 0.85;
}

.loading-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.skel-row {
  height: 54px;
}

.empty-box {
  padding: 64px 20px;
  text-align: center;
  color: var(--text-muted);
  border-radius: var(--radius-xl);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.45)
  );
  border: 1px dashed rgba(var(--border-rgb), 0.1);
}

.spin {
  animation: ncm-spin 0.9s linear infinite;
}

@keyframes ncm-spin {
  to {
    transform: rotate(360deg);
  }
}
</style>
