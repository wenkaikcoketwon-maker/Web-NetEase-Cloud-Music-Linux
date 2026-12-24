<script setup lang="ts">
import { ref, watch, onMounted } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Search as SearchIcon, Sparkles } from 'lucide-vue-next';
import { type Track } from '@/stores/player';
import { normalizeTrack } from '@/utils/format';
import TrackList from '@/components/TrackList.vue';

const route = useRoute();
const router = useRouter();

const query = ref('');
const results = ref<Track[]>([]);
const loading = ref(false);
const searched = ref(false);
const hotKeyword = ref('');
const suggests = ref<string[]>([]);

const QUICK_CHIPS = [
  'YOASOBI 夜に駆ける',
  '米津玄師 Lemon',
  'Aimer',
  'ずっと真夜中でいいのに。',
  'RADWIMPS',
  'Official髭男dism'
];

async function fetchDefaultSearch() {
  try {
    const res = await fetch('/api/ncm/search/default', { credentials: 'include' });
    if (!res.ok) return;
    const json = await res.json();
    const real = json?.data?.realkeyword || json?.data?.showKeyword;
    if (typeof real === 'string' && real.trim()) {
      hotKeyword.value = real.trim();
    }
  } catch {
    // null-safe ignore
  }
}

async function runSearch(kw: string) {
  const clean = kw.trim();
  if (!clean) {
    results.value = [];
    searched.value = false;
    return;
  }
  query.value = clean;
  loading.value = true;
  searched.value = true;

  try {
    const [searchRes, suggestRes] = await Promise.all([
      fetch(`/api/ncm/cloudsearch?keywords=${encodeURIComponent(clean)}&type=1&limit=30`, {
        credentials: 'include'
      }).then((r) => r.json()).catch(() => null),
      fetch(`/api/ncm/search/suggest?keywords=${encodeURIComponent(clean)}&type=mobile`, {
        credentials: 'include'
      }).then((r) => r.json()).catch(() => null)
    ]);

    const rawSongs = searchRes?.result?.songs;
    results.value = Array.isArray(rawSongs) ? rawSongs.map((s: any) => normalizeTrack(s)) : [];

    const allMatch = suggestRes?.result?.allMatch;
    suggests.value = Array.isArray(allMatch)
      ? allMatch.slice(0, 6).map((item: any) => String(item?.keyword || '')).filter(Boolean)
      : [];
  } finally {
    loading.value = false;
  }
}

function chooseChip(chip: string) {
  router.push({ path: '/search', query: { q: chip } });
}

watch(
  () => route.query.q,
  (val) => {
    const kw = typeof val === 'string' ? val : '';
    if (kw) {
      runSearch(kw);
    } else {
      query.value = '';
      results.value = [];
      searched.value = false;
    }
  },
  { immediate: true }
);

onMounted(fetchDefaultSearch);
</script>

<template>
  <div class="search-view">
    <div class="search-header">
      <div class="title-row">
        <h1>
          <SearchIcon :size="22" :stroke-width="1.9" />
          <span>{{ searched ? `“${query}” 的搜索结果` : '搜索音乐' }}</span>
        </h1>
        <span v-if="searched && !loading" class="result-count">{{ results.length }} 首单曲</span>
      </div>

      <div class="chips-row">
        <button
          v-if="hotKeyword"
          class="chip chip-accent"
          @click="chooseChip(hotKeyword)"
        >
          <Sparkles :size="13" :stroke-width="2" />
          <span>{{ hotKeyword }}</span>
        </button>
        <button
          v-for="chip in suggests.length ? suggests : QUICK_CHIPS"
          :key="chip"
          class="chip"
          @click="chooseChip(chip)"
        >
          {{ chip }}
        </button>
      </div>
    </div>

    <div v-if="loading" class="loading-list">
      <div v-for="i in 8" :key="i" class="skeleton-box row-skel" />
    </div>

    <div v-else-if="searched && results.length" class="results-card">
      <TrackList :tracks="results" />
    </div>

    <div v-else-if="searched && !results.length" class="empty-state">
      <p>没有找到与 “{{ query }}” 相关的歌曲</p>
      <span>试试换个关键词，或点击上方推荐标签</span>
    </div>

    <div v-else class="empty-state">
      <p>探索你的下一首循环单曲</p>
      <span>在顶部搜索框输入歌名、歌手，或点击推荐日语热词体验原生振假名歌词</span>
    </div>
  </div>
</template>

<style scoped>
.search-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-bottom: 24px;
}

.search-header {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.title-row h1 {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.result-count {
  font-size: 13px;
  color: var(--text-muted);
}

.chips-row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 14px;
  border-radius: var(--radius-pill);
  font-size: 12.5px;
  color: var(--text-muted);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) + 0.14)
  );
  border: 1px solid rgba(var(--border-rgb), 0.09);
  transition: all 0.2s var(--ease-smooth);
}

.chip:hover {
  color: var(--text-primary);
  background: rgba(var(--accent-rgb), 0.16);
  border-color: rgba(var(--accent-rgb), 0.34);
}

.chip-accent {
  color: var(--accent);
  border-color: rgba(var(--accent-rgb), 0.28);
  background: rgba(var(--accent-rgb), 0.12);
}

.results-card {
  padding: 10px;
  border-radius: var(--radius-xl);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.72)
  );
  backdrop-filter: blur(var(--glass-blur-soft)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur-soft)) saturate(var(--glass-saturate));
  border: 1px solid rgba(var(--border-rgb), 0.08);
}

.loading-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.row-skel {
  height: 56px;
}

.empty-state {
  padding: 72px 24px;
  text-align: center;
  border-radius: var(--radius-xl);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.5)
  );
  border: 1px dashed rgba(var(--border-rgb), 0.12);
  color: var(--text-muted);
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.empty-state p {
  font-size: 16px;
  font-weight: 600;
  color: var(--text-primary);
}
</style>
