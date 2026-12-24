<script setup lang="ts">
import { ref, onMounted, computed } from 'vue';
import { useRouter } from 'vue-router';
import { Sparkles, ChevronRight, Play } from 'lucide-vue-next';
import { usePlayerStore, type Track } from '@/stores/player';
import { useUserStore } from '@/stores/user';
import { normalizeCoverUrl, normalizeTrack, formatPlayCount, artistNames } from '@/utils/format';
import CoverArt from '@/components/CoverArt.vue';
import { watch } from 'vue';

interface PlaylistCard {
  id: number;
  name: string;
  picUrl: string;
  playCount: number;
  updateFrequency?: string;
}

const router = useRouter();
const player = usePlayerStore();
const user = useUserStore();

const playlists = ref<PlaylistCard[]>([]);
const newSongs = ref<Track[]>([]);
const charts = ref<PlaylistCard[]>([]);
const loading = ref(true);

const todayDay = computed(() => String(new Date().getDate()).padStart(2, '0'));
const todayWeekday = computed(() =>
  new Date().toLocaleDateString('zh-CN', { weekday: 'long' })
);

const hasPersonalizedDaily = computed(() => user.isLoggedIn && user.dailySongs.length > 0);

const heroCover = computed(() =>
  hasPersonalizedDaily.value
    ? user.dailySongs[0]?.album?.picUrl || newSongs.value[0]?.album?.picUrl || ''
    : newSongs.value[0]?.album?.picUrl || playlists.value[0]?.picUrl || ''
);

async function loadRecommendedPlaylists() {
  let merged: PlaylistCard[] = [];
  if (user.isLoggedIn) {
    const recRes = await fetch(`/api/ncm/recommend/resource?timestamp=${Date.now()}`, {
      credentials: 'include'
    }).then((r) => r.json()).catch(() => null);
    if (Array.isArray(recRes?.recommend)) {
      merged = recRes.recommend.map((p: any) => ({
        id: Number(p.id),
        name: String(p.name || '每日精选'),
        picUrl: normalizeCoverUrl(p.picUrl, 400),
        playCount: Number(p.playcount ?? p.playCount ?? 0)
      }));
    }
  }
  const plRes = await fetch('/api/ncm/personalized?limit=12', { credentials: 'include' })
    .then((r) => r.json())
    .catch(() => null);
  if (Array.isArray(plRes?.result)) {
    const seen = new Set(merged.map((p) => p.id));
    for (const p of plRes.result) {
      const id = Number(p.id);
      if (seen.has(id)) continue;
      merged.push({
        id,
        name: String(p.name || '精选歌单'),
        picUrl: normalizeCoverUrl(p.picUrl, 400),
        playCount: Number(p.playCount || 0)
      });
    }
  }
  if (merged.length) {
    playlists.value = merged.slice(0, 12);
  }
}

async function loadDiscover() {
  loading.value = true;
  try {
    const [, nsRes, chartRes] = await Promise.all([
      loadRecommendedPlaylists(),
      fetch('/api/ncm/personalized/newsong?limit=10', { credentials: 'include' }).then((r) => r.json()).catch(() => null),
      fetch('/api/ncm/toplist', { credentials: 'include' }).then((r) => r.json()).catch(() => null)
    ]);

    if (Array.isArray(nsRes?.result)) {
      newSongs.value = nsRes.result.slice(0, 10).map((item: any) => normalizeTrack(item));
    }

    if (Array.isArray(chartRes?.list)) {
      charts.value = chartRes.list.slice(0, 5).map((c: any) => ({
        id: Number(c.id),
        name: String(c.name || '排行榜'),
        picUrl: normalizeCoverUrl(c.coverImgUrl, 360),
        playCount: Number(c.playCount || 0),
        updateFrequency: c.updateFrequency || ''
      }));
    }
  } finally {
    loading.value = false;
  }
}

function playDailyPick() {
  if (hasPersonalizedDaily.value) {
    player.playTrack(user.dailySongs[0], user.dailySongs);
  } else if (newSongs.value.length) {
    player.playTrack(newSongs.value[0], newSongs.value);
  } else if (playlists.value.length) {
    router.push(`/playlist/${playlists.value[0].id}`);
  }
}

watch(
  () => user.isLoggedIn,
  () => {
    loadRecommendedPlaylists();
  }
);

function openPlaylist(id: number) {
  router.push(`/playlist/${id}`);
}

onMounted(loadDiscover);
</script>

<template>
  <div class="discover-view">
    <!-- Hero Banner -->
    <section class="hero-card">
      <div class="hero-bg-art" v-if="heroCover" :style="{ backgroundImage: `url(${heroCover})` }" />
      <div class="hero-overlay" />
      <div class="hero-content">
        <div class="hero-badge">
          <Sparkles :size="14" :stroke-width="2" />
          <span>{{ hasPersonalizedDaily ? `专属日推 · ${todayWeekday}` : `今日推荐 · ${todayWeekday}` }}</span>
        </div>
        <h1 class="hero-title" v-if="hasPersonalizedDaily">
          今日每日推荐（<span>{{ user.dailySongs.length }}</span> 首）
        </h1>
        <h1 class="hero-title" v-else>
          沉浸在暗色磨砂里的
          <span>{{ todayDay }}</span>
          日精选旋律
        </h1>
        <p class="hero-subtitle">
          {{
            hasPersonalizedDaily
              ? `根据 ${user.profile?.nickname || '你'} 的听歌口味实时同步，轻点即刻播放个性化推荐与原生振假名歌词。`
              : '从最新发行的日系与流行新歌，到全网实时热榜，轻点即刻开启纯净听感与原生振假名歌词。'
          }}
        </p>
        <div class="hero-actions">
          <button class="hero-play-btn" @click="playDailyPick">
            <Play :size="16" :stroke-width="2.2" fill="currentColor" />
            <span>{{ hasPersonalizedDaily ? '播放每日推荐' : '立即播放精选' }}</span>
          </button>
          <button class="hero-ghost-btn" @click="router.push('/charts')">
            浏览排行榜
          </button>
        </div>
      </div>
      <div v-if="heroCover" class="hero-cover-float">
        <CoverArt
          :src="heroCover"
          alt="今日推荐封面"
          :size="400"
          seed="hero"
          radius="var(--radius-xl)"
          :icon-size="36"
        />
      </div>
    </section>

    <!-- Recommended Playlists -->
    <section class="content-section">
      <div class="section-header">
        <h2 class="section-title">推荐歌单</h2>
        <button class="section-link" @click="router.push('/charts')">
          <span>更多</span>
          <ChevronRight :size="15" :stroke-width="1.9" />
        </button>
      </div>

      <div v-if="loading" class="pl-grid">
        <div v-for="i in 6" :key="i" class="pl-skeleton">
          <div class="skeleton-box sq" />
          <div class="skeleton-box line" />
        </div>
      </div>

      <div v-else class="pl-grid">
        <button
          v-for="pl in playlists"
          :key="pl.id"
          class="pl-card"
          @click="openPlaylist(pl.id)"
        >
          <div class="pl-cover-wrap">
            <CoverArt
              :src="pl.picUrl"
              :alt="pl.name"
              :size="360"
              :seed="pl.id"
              radius="var(--radius-md)"
              :icon-size="28"
            />
            <span v-if="pl.playCount" class="play-badge">
              {{ formatPlayCount(pl.playCount) }}
            </span>
            <span class="hover-play-orb" aria-hidden="true">
              <Play :size="16" fill="currentColor" :stroke-width="1.8" />
            </span>
          </div>
          <div class="pl-name">{{ pl.name }}</div>
        </button>
      </div>
    </section>

    <!-- New Songs -->
    <section class="content-section" v-if="newSongs.length">
      <div class="section-header">
        <h2 class="section-title">最新发行</h2>
        <button class="section-link" @click="router.push('/search')">
          <span>去搜索</span>
          <ChevronRight :size="15" :stroke-width="1.9" />
        </button>
      </div>

      <div class="newsong-grid">
        <button
          v-for="song in newSongs"
          :key="song.id"
          class="newsong-card"
          :class="{ active: player.currentTrack?.id === song.id }"
          @click="player.playTrack(song, newSongs)"
        >
          <div class="ns-cover">
            <CoverArt
              :src="song.album?.picUrl"
              :alt="song.name"
              :size="160"
              :seed="song.id"
              radius="var(--radius-sm)"
              :icon-size="18"
            />
          </div>
          <div class="ns-info">
            <div class="ns-title text-ellipsis">{{ song.name }}</div>
            <div class="ns-artist text-ellipsis">{{ artistNames(song) }}</div>
          </div>
          <span class="ns-play-chip" aria-hidden="true">
            <Play :size="14" fill="currentColor" />
          </span>
        </button>
      </div>
    </section>

    <!-- Featured Charts -->
    <section class="content-section" v-if="charts.length">
      <div class="section-header">
        <h2 class="section-title">热门榜单</h2>
        <button class="section-link" @click="router.push('/charts')">
          <span>全部榜单</span>
          <ChevronRight :size="15" :stroke-width="1.9" />
        </button>
      </div>

      <div class="chart-strip">
        <button
          v-for="c in charts"
          :key="c.id"
          class="chart-card"
          @click="openPlaylist(c.id)"
        >
          <CoverArt
            :src="c.picUrl"
            :alt="c.name"
            :size="320"
            :seed="c.id"
            radius="var(--radius-md)"
            :icon-size="24"
          />
          <div class="chart-meta">
            <div class="chart-name text-ellipsis">{{ c.name }}</div>
            <div v-if="c.updateFrequency" class="chart-freq">{{ c.updateFrequency }}</div>
          </div>
        </button>
      </div>
    </section>
  </div>
</template>

<style scoped>
.discover-view {
  display: flex;
  flex-direction: column;
  gap: 30px;
  padding-bottom: 24px;
}

.hero-card {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 28px;
  padding: 28px 32px;
  border-radius: var(--radius-xl);
  overflow: hidden;
  border: 1px solid rgba(var(--border-rgb), 0.12);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) + 0.14)
  );
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  box-shadow:
    inset 0 1px 0 rgba(var(--highlight-rgb), var(--highlight-alpha)),
    0 20px 50px var(--shadow-color);
}

.hero-bg-art {
  position: absolute;
  inset: -24px;
  background-size: cover;
  background-position: center;
  filter: blur(42px) saturate(1.4);
  opacity: 0.26;
  pointer-events: none;
}

.hero-overlay {
  position: absolute;
  inset: 0;
  background: linear-gradient(
    115deg,
    rgba(var(--scrim-rgb), 0.62) 0%,
    rgba(var(--surface-rgb), 0.36) 60%,
    rgba(var(--accent-rgb), 0.12) 100%
  );
  pointer-events: none;
}

.hero-content {
  position: relative;
  z-index: 2;
  max-width: 560px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.hero-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  align-self: flex-start;
  padding: 5px 12px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  font-weight: 550;
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.14);
  border: 1px solid rgba(var(--accent-rgb), 0.28);
}

.hero-title {
  font-size: clamp(24px, 3vw, 32px);
  font-weight: 700;
  letter-spacing: -0.025em;
  line-height: 1.24;
  color: var(--text-primary);
}

.hero-title span {
  color: var(--accent);
  font-variant-numeric: tabular-nums;
}

.hero-subtitle {
  font-size: 13.5px;
  line-height: 1.6;
  color: var(--text-muted);
}

.hero-actions {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 6px;
}

.hero-play-btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 10px 22px;
  border-radius: var(--radius-pill);
  font-size: 13.5px;
  font-weight: 650;
  color: var(--on-accent);
  background: var(--accent);
  box-shadow: 0 8px 24px rgba(var(--accent-rgb), 0.36);
  transition: transform 0.25s var(--ease-spring), filter 0.2s;
}

.hero-play-btn:hover {
  transform: translateY(-1px) scale(1.03);
  filter: brightness(1.06);
}

.hero-ghost-btn {
  padding: 10px 20px;
  border-radius: var(--radius-pill);
  font-size: 13.5px;
  font-weight: 550;
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.08);
  border: 1px solid rgba(var(--border-rgb), 0.14);
  transition: background 0.2s var(--ease-smooth), border-color 0.2s;
}

.hero-ghost-btn:hover {
  background: rgba(var(--hover-rgb), 0.15);
  border-color: rgba(var(--accent-rgb), 0.36);
}

.hero-cover-float {
  position: relative;
  z-index: 2;
  width: 176px;
  flex-shrink: 0;
  box-shadow: 0 20px 44px var(--shadow-color);
  border-radius: var(--radius-xl);
}

.pl-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
  gap: 16px;
}

.pl-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
  padding: 10px;
  border-radius: var(--radius-lg);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.72)
  );
  border: 1px solid rgba(var(--border-rgb), 0.07);
  transition:
    transform 0.26s var(--ease-spring),
    background 0.22s var(--ease-smooth),
    border-color 0.22s var(--ease-smooth);
}

.pl-card:hover {
  transform: translateY(-4px);
  background: rgba(
    var(--surface-high-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) + 0.18)
  );
  border-color: rgba(var(--accent-rgb), 0.26);
}

.pl-card:hover :deep(.cover-art img) {
  transform: scale(1.05);
}

.pl-cover-wrap {
  position: relative;
  width: 100%;
}

.play-badge {
  position: absolute;
  top: 8px;
  right: 8px;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  font-weight: 550;
  color: #f4f6fb;
  background: rgba(17, 17, 27, 0.62);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.hover-play-orb {
  position: absolute;
  right: 10px;
  bottom: 10px;
  width: 36px;
  height: 36px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--on-accent);
  background: var(--accent);
  box-shadow: 0 8px 20px var(--shadow-color);
  opacity: 0;
  transform: translateY(6px) scale(0.9);
  transition: all 0.24s var(--ease-spring);
}

.pl-card:hover .hover-play-orb {
  opacity: 1;
  transform: translateY(0) scale(1);
}

.pl-name {
  font-size: 13px;
  font-weight: 550;
  line-height: 1.4;
  color: var(--text-primary);
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  padding: 0 2px;
}

.pl-skeleton .sq {
  width: 100%;
  aspect-ratio: 1;
}
.pl-skeleton .line {
  height: 14px;
  width: 78%;
  margin-top: 10px;
}

.newsong-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(260px, 1fr));
  gap: 10px;
}

.newsong-card {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px 8px 8px;
  border-radius: var(--radius-md);
  text-align: left;
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.65)
  );
  border: 1px solid rgba(var(--border-rgb), 0.06);
  transition:
    background 0.2s var(--ease-smooth),
    border-color 0.2s var(--ease-smooth),
    transform 0.22s var(--ease-spring);
}

.newsong-card:hover {
  background: rgba(
    var(--surface-high-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) + 0.16)
  );
  border-color: rgba(var(--border-rgb), 0.14);
  transform: translateY(-1px);
}

.newsong-card.active {
  background: rgba(var(--accent-rgb), 0.16);
  border-color: rgba(var(--accent-rgb), 0.34);
}

.ns-cover {
  width: 52px;
  height: 52px;
  flex-shrink: 0;
}

.ns-info {
  flex: 1;
  min-width: 0;
}

.ns-title {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.newsong-card.active .ns-title {
  color: var(--accent);
}

.ns-artist {
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 3px;
}

.ns-play-chip {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text-muted);
  background: rgba(var(--hover-rgb), 0.06);
  opacity: 0;
  transition: all 0.2s var(--ease-smooth);
}

.newsong-card:hover .ns-play-chip,
.newsong-card.active .ns-play-chip {
  opacity: 1;
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.16);
}

.chart-strip {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(176px, 1fr));
  gap: 14px;
}

.chart-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  text-align: left;
  padding: 10px;
  border-radius: var(--radius-lg);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.72)
  );
  border: 1px solid rgba(var(--border-rgb), 0.07);
  transition: transform 0.25s var(--ease-spring), border-color 0.2s;
}

.chart-card:hover {
  transform: translateY(-3px);
  border-color: rgba(var(--accent-rgb), 0.3);
}

.chart-name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.chart-freq {
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 2px;
}

@media (max-width: 820px) {
  .hero-cover-float {
    display: none;
  }
  .hero-card {
    padding: 22px;
  }
}
</style>
