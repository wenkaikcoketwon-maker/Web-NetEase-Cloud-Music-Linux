<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Compass, Search, BarChart3, ListMusic, Heart, UserRound } from 'lucide-vue-next';
import { useUserStore } from '@/stores/user';
import { normalizeCoverUrl } from '@/utils/format';

const route = useRoute();
const router = useRouter();
const userStore = useUserStore();
const avatarFailed = ref(false);

const navItems = [
  { name: 'discover', path: '/', label: '发现音乐', icon: Compass },
  { name: 'search', path: '/search', label: '搜索', icon: Search },
  { name: 'charts', path: '/charts', label: '排行榜', icon: BarChart3 },
  { name: 'playlists', path: '/playlists', label: '我的歌单', icon: ListMusic },
  { name: 'likes', path: '/likes', label: '我喜欢的', icon: Heart }
];

const avatarUrl = computed(() => normalizeCoverUrl(userStore.profile?.avatarUrl, 120));

function isActive(itemPath: string, itemName: string): boolean {
  if (itemName === 'discover') return route.path === '/';
  if (itemName === 'playlists' && route.path.startsWith('/playlist/')) return true;
  return route.path === itemPath;
}

function handleUserClick() {
  if (userStore.isLoggedIn) {
    router.push('/playlists');
  } else {
    userStore.openLoginModal();
  }
}
</script>

<template>
  <aside class="side-rail" data-ncm-region="sidebar" aria-label="主导航">
    <button
      class="brand-mark"
      title="WebNCM"
      aria-label="返回发现页"
      @click="router.push('/')"
    >
      <svg viewBox="0 0 28 28" width="22" height="22" fill="none" aria-hidden="true">
        <path
          d="M5.5 18.5C5.5 12.7 9.3 8 14 8C18.7 8 22.5 12.7 22.5 18.5"
          stroke="currentColor"
          stroke-width="2.1"
          stroke-linecap="round"
        />
        <rect x="4" y="15" width="4.5" height="7.5" rx="2.25" fill="currentColor" opacity="0.9" />
        <rect x="19.5" y="15" width="4.5" height="7.5" rx="2.25" fill="currentColor" opacity="0.9" />
        <circle cx="14" cy="18" r="2.2" fill="var(--accent)" />
      </svg>
    </button>

    <nav class="rail-nav">
      <button
        v-for="item in navItems"
        :key="item.name"
        class="rail-btn"
        :class="{ active: isActive(item.path, item.name) }"
        :aria-label="item.label"
        :aria-current="isActive(item.path, item.name) ? 'page' : undefined"
        @click="router.push(item.path)"
      >
        <component :is="item.icon" :size="20" :stroke-width="1.9" />
        <span class="rail-tooltip" role="tooltip">{{ item.label }}</span>
      </button>
    </nav>

    <div class="rail-bottom">
      <button
        class="rail-avatar-btn"
        :aria-label="userStore.isLoggedIn ? userStore.profile?.nickname : '扫码登录'"
        @click="handleUserClick"
      >
        <img
          v-if="userStore.isLoggedIn && avatarUrl && !avatarFailed"
          :src="avatarUrl"
          :alt="userStore.profile?.nickname"
          referrerpolicy="no-referrer"
          @error="avatarFailed = true"
        />
        <UserRound v-else :size="19" :stroke-width="1.9" />
        <span class="rail-tooltip" role="tooltip">
          {{ userStore.isLoggedIn ? userStore.profile?.nickname : '扫码登录' }}
        </span>
      </button>
    </div>
  </aside>
</template>

<style scoped>
.side-rail {
  position: relative;
  z-index: 20;
  width: var(--rail-width);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding: 14px 0;
  border-radius: var(--radius-xl);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-sidebar) * var(--glass-alpha-master))
  );
  backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur)) saturate(var(--glass-saturate));
  border: 1px solid rgba(var(--border-rgb), var(--glass-border-alpha));
  box-shadow:
    inset 0 1px 0 rgba(var(--highlight-rgb), var(--highlight-alpha)),
    0 14px 34px var(--shadow-color);
}

.brand-mark {
  width: 44px;
  height: 44px;
  border-radius: var(--radius-md);
  display: grid;
  place-items: center;
  color: var(--text-primary);
  background: rgba(var(--accent-rgb), 0.14);
  border: 1px solid rgba(var(--accent-rgb), 0.22);
  margin-bottom: 18px;
  transition: transform 0.28s var(--ease-spring), background 0.22s var(--ease-smooth);
}

.brand-mark:hover {
  transform: scale(1.06);
  background: rgba(var(--accent-rgb), 0.24);
}

.rail-nav {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  flex: 1;
}

.rail-btn {
  position: relative;
  width: 46px;
  height: 46px;
  border-radius: var(--radius-md);
  display: grid;
  place-items: center;
  color: var(--text-muted);
  transition:
    color 0.2s var(--ease-smooth),
    background 0.22s var(--ease-smooth),
    transform 0.25s var(--ease-spring),
    box-shadow 0.22s var(--ease-smooth);
}

.rail-btn:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.09);
  transform: translateY(-1px);
}

.rail-btn.active {
  color: var(--text-primary);
  background: rgba(var(--accent-rgb), 0.22);
  border: 1px solid rgba(var(--accent-rgb), 0.34);
  box-shadow: 0 6px 18px rgba(var(--accent-rgb), 0.18);
}

.rail-btn.active::before {
  content: '';
  position: absolute;
  left: -13px;
  width: 4px;
  height: 20px;
  border-radius: var(--radius-pill);
  background: var(--accent);
  box-shadow: 0 0 10px rgba(var(--accent-rgb), 0.7);
}

.rail-bottom {
  margin-top: auto;
  padding-top: 12px;
}

.rail-avatar-btn {
  position: relative;
  width: 42px;
  height: 42px;
  border-radius: var(--radius-pill);
  display: grid;
  place-items: center;
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.08);
  border: 1px solid rgba(var(--border-rgb), 0.14);
  overflow: visible;
  transition: transform 0.25s var(--ease-spring), border-color 0.2s var(--ease-smooth);
}

.rail-avatar-btn img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  border-radius: var(--radius-pill);
}

.rail-avatar-btn:hover {
  transform: scale(1.06);
  border-color: rgba(var(--accent-rgb), 0.45);
}

.rail-tooltip {
  position: absolute;
  left: calc(100% + 14px);
  top: 50%;
  transform: translateY(-50%) translateX(-6px);
  padding: 6px 12px;
  border-radius: var(--radius-pill);
  background: rgba(var(--surface-lowest-rgb), 0.92);
  border: 1px solid rgba(var(--border-rgb), 0.14);
  color: var(--text-primary);
  font-size: 12px;
  font-weight: 500;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow: 0 8px 24px var(--shadow-color);
  transition:
    opacity 0.18s var(--ease-smooth),
    transform 0.22s var(--ease-spring);
  z-index: 60;
}

.rail-btn:hover .rail-tooltip,
.rail-avatar-btn:hover .rail-tooltip {
  opacity: 1;
  transform: translateY(-50%) translateX(0);
}
</style>
