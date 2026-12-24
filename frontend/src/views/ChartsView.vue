<script setup lang="ts">
import { ref, onMounted } from 'vue';
import { useRouter } from 'vue-router';
import { BarChart3, Play } from 'lucide-vue-next';
import { normalizeCoverUrl, formatPlayCount } from '@/utils/format';
import CoverArt from '@/components/CoverArt.vue';

interface ChartItem {
  id: number;
  name: string;
  coverImgUrl: string;
  updateFrequency: string;
  description: string;
  playCount: number;
}

const router = useRouter();
const charts = ref<ChartItem[]>([]);
const loading = ref(true);

async function loadCharts() {
  loading.value = true;
  try {
    const res = await fetch('/api/ncm/toplist', { credentials: 'include' });
    const json = await res.json();
    if (Array.isArray(json?.list)) {
      charts.value = json.list.map((c: any) => ({
        id: Number(c.id),
        name: String(c.name || '榜单'),
        coverImgUrl: normalizeCoverUrl(c.coverImgUrl, 400),
        updateFrequency: String(c.updateFrequency || ''),
        description: String(c.description || ''),
        playCount: Number(c.playCount || 0)
      }));
    }
  } catch {
    charts.value = [];
  } finally {
    loading.value = false;
  }
}

onMounted(loadCharts);
</script>

<template>
  <div class="charts-view">
    <div class="page-head">
      <h1>
        <BarChart3 :size="22" :stroke-width="1.9" />
        <span>排行榜</span>
      </h1>
      <p>实时同步网易云音乐官方与特色榜单</p>
    </div>

    <div v-if="loading" class="charts-grid">
      <div v-for="i in 8" :key="i" class="skeleton-box chart-skel" />
    </div>

    <div v-else class="charts-grid">
      <button
        v-for="chart in charts"
        :key="chart.id"
        class="chart-card"
        @click="router.push(`/playlist/${chart.id}`)"
      >
        <div class="cover-box">
          <CoverArt
            :src="chart.coverImgUrl"
            :alt="chart.name"
            :size="360"
            :seed="chart.id"
            radius="var(--radius-md)"
            :icon-size="26"
          />
          <span v-if="chart.updateFrequency" class="freq-pill">
            {{ chart.updateFrequency }}
          </span>
          <span class="play-orb" aria-hidden="true">
            <Play :size="16" fill="currentColor" />
          </span>
        </div>
        <div class="meta">
          <div class="name text-ellipsis">{{ chart.name }}</div>
          <div class="sub text-ellipsis">
            {{ chart.playCount ? `${formatPlayCount(chart.playCount)} 播放` : chart.description || '点击查看全部曲目' }}
          </div>
        </div>
      </button>
    </div>
  </div>
</template>

<style scoped>
.charts-view {
  display: flex;
  flex-direction: column;
  gap: 20px;
  padding-bottom: 24px;
}

.page-head h1 {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  font-size: 22px;
  font-weight: 700;
  color: var(--text-primary);
}

.page-head p {
  font-size: 13px;
  color: var(--text-muted);
  margin-top: 4px;
}

.charts-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(175px, 1fr));
  gap: 16px;
}

.chart-skel {
  aspect-ratio: 0.85;
}

.chart-card {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 10px;
  border-radius: var(--radius-lg);
  text-align: left;
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) * 0.72)
  );
  border: 1px solid rgba(var(--border-rgb), 0.08);
  transition:
    transform 0.26s var(--ease-spring),
    border-color 0.22s var(--ease-smooth),
    background 0.22s var(--ease-smooth);
}

.chart-card:hover {
  transform: translateY(-4px);
  border-color: rgba(var(--accent-rgb), 0.3);
  background: rgba(
    var(--surface-high-rgb),
    calc(var(--glass-alpha-card) * var(--glass-alpha-master) + 0.16)
  );
}

.cover-box {
  position: relative;
}

.freq-pill {
  position: absolute;
  left: 8px;
  top: 8px;
  padding: 2px 8px;
  border-radius: var(--radius-pill);
  font-size: 11px;
  color: #f4f6fb;
  background: rgba(17, 17, 27, 0.62);
  backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.play-orb {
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
  opacity: 0;
  transform: translateY(6px) scale(0.9);
  transition: all 0.24s var(--ease-spring);
}

.chart-card:hover .play-orb {
  opacity: 1;
  transform: translateY(0) scale(1);
}

.name {
  font-size: 13.5px;
  font-weight: 600;
  color: var(--text-primary);
}

.sub {
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 2px;
}
</style>
