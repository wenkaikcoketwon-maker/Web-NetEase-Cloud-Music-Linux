<script setup lang="ts">
import { ref, computed, onMounted, onBeforeUnmount, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { ChevronLeft, ChevronRight, Search, Palette, UserRound, X } from 'lucide-vue-next';
import { useUserStore } from '@/stores/user';
import { normalizeCoverUrl } from '@/utils/format';

const router = useRouter();
const route = useRoute();
const userStore = useUserStore();

const keyword = ref(typeof route.query.q === 'string' ? route.query.q : '');
const placeholder = ref('搜索歌曲、歌手或专辑...');
const suggestions = ref<string[]>([]);
const focused = ref(false);
const avatarFailed = ref(false);
const searchWrapRef = ref<HTMLElement | null>(null);
let suggestTimer: number | null = null;

const avatarUrl = computed(() => normalizeCoverUrl(userStore.profile?.avatarUrl, 96));

watch(
  () => route.query.q,
  (val) => {
    if (typeof val === 'string' && route.path === '/search') {
      keyword.value = val;
    }
  }
);

async function fetchDefaultHint() {
  try {
    const res = await fetch('/api/ncm/search/default', { credentials: 'include' });
    if (!res.ok) return;
    const json = await res.json();
    const showKeyword = json?.data?.showKeyword;
    if (typeof showKeyword === 'string' && showKeyword.trim()) {
      placeholder.value = showKeyword.trim();
    }
  } catch {
    // null-safe ignore
  }
}

function onInput() {
  if (suggestTimer) window.clearTimeout(suggestTimer);
  const q = keyword.value.trim();
  if (!q) {
    suggestions.value = [];
    return;
  }
  suggestTimer = window.setTimeout(async () => {
    try {
      const res = await fetch(
        `/api/ncm/search/suggest?keywords=${encodeURIComponent(q)}&type=mobile`,
        { credentials: 'include' }
      );
      if (!res.ok) return;
      const json = await res.json();
      const allMatch = json?.result?.allMatch;
      suggestions.value = Array.isArray(allMatch)
        ? allMatch.slice(0, 6).map((item: any) => String(item?.keyword || '')).filter(Boolean)
        : [];
    } catch {
      suggestions.value = [];
    }
  }, 220);
}

function submitSearch(override?: string) {
  const q = (override ?? keyword.value).trim();
  focused.value = false;
  suggestions.value = [];
  if (!q) {
    router.push('/search');
    return;
  }
  keyword.value = q;
  router.push({ path: '/search', query: { q } });
}

function clearSearch() {
  keyword.value = '';
  suggestions.value = [];
}

function openStudio() {
  window.dispatchEvent(new CustomEvent('webncm:toggle-studio'));
}

function handleProfileClick() {
  if (userStore.isLoggedIn) {
    router.push('/playlists');
  } else {
    userStore.openLoginModal();
  }
}

function handleClickOutside(e: MouseEvent) {
  if (searchWrapRef.value && !searchWrapRef.value.contains(e.target as Node)) {
    focused.value = false;
  }
}

onMounted(() => {
  fetchDefaultHint();
  document.addEventListener('click', handleClickOutside);
});

onBeforeUnmount(() => {
  if (suggestTimer) window.clearTimeout(suggestTimer);
  document.removeEventListener('click', handleClickOutside);
});
</script>

<template>
  <header class="top-bar" data-ncm-region="header">
    <div class="top-left">
      <div class="nav-history">
        <button class="icon-circle-btn" aria-label="后退" title="后退" @click="router.back()">
          <ChevronLeft :size="18" :stroke-width="1.9" />
        </button>
        <button class="icon-circle-btn" aria-label="前进" title="前进" @click="router.forward()">
          <ChevronRight :size="18" :stroke-width="1.9" />
        </button>
      </div>

      <div ref="searchWrapRef" class="search-wrap">
        <form class="search-capsule" :class="{ focused }" @submit.prevent="submitSearch()">
          <Search :size="16" :stroke-width="1.9" class="search-icon" />
          <input
            v-model="keyword"
            type="text"
            :placeholder="placeholder"
            aria-label="搜索音乐"
            @focus="focused = true"
            @input="onInput"
          />
          <button
            v-if="keyword"
            type="button"
            class="search-clear"
            aria-label="清空搜索"
            @click="clearSearch"
          >
            <X :size="14" :stroke-width="2" />
          </button>
        </form>

        <div v-if="focused && suggestions.length" class="suggest-dropdown">
          <button
            v-for="s in suggestions"
            :key="s"
            type="button"
            class="suggest-item"
            @mousedown.prevent="submitSearch(s)"
          >
            <Search :size="14" :stroke-width="1.9" />
            <span class="text-ellipsis">{{ s }}</span>
          </button>
        </div>
      </div>
    </div>

    <div class="top-right">
      <button
        class="icon-circle-btn studio-trigger"
        aria-label="外观与插件控制中心"
        title="外观与插件 (Ctrl+Shift+M)"
        @click="openStudio"
      >
        <Palette :size="18" :stroke-width="1.9" />
      </button>

      <button
        class="user-pill"
        :aria-label="userStore.isLoggedIn ? userStore.profile?.nickname : '登录'"
        @click="handleProfileClick"
      >
        <span class="user-pill-avatar">
          <img
            v-if="userStore.isLoggedIn && avatarUrl && !avatarFailed"
            :src="avatarUrl"
            :alt="userStore.profile?.nickname"
            referrerpolicy="no-referrer"
            @error="avatarFailed = true"
          />
          <UserRound v-else :size="15" :stroke-width="1.9" />
        </span>
        <span class="user-pill-label text-ellipsis">
          {{ userStore.isLoggedIn ? userStore.profile?.nickname : '登录' }}
        </span>
      </button>
    </div>
  </header>
</template>

<style scoped>
.top-bar {
  position: relative;
  z-index: 30;
  height: var(--header-height);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 0 18px;
  border-radius: var(--radius-lg);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-header) * var(--glass-alpha-master))
  );
  backdrop-filter: blur(var(--glass-blur-soft)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur-soft)) saturate(var(--glass-saturate));
  border: 1px solid rgba(var(--border-rgb), var(--glass-border-alpha));
  box-shadow: inset 0 1px 0 rgba(var(--highlight-rgb), var(--highlight-alpha));
}

.top-left {
  display: flex;
  align-items: center;
  gap: 14px;
  min-width: 0;
  flex: 1;
}

.nav-history {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-shrink: 0;
}

.icon-circle-btn {
  width: 36px;
  height: 36px;
  border-radius: var(--radius-pill);
  display: grid;
  place-items: center;
  color: var(--text-muted);
  background: rgba(var(--hover-rgb), 0.06);
  border: 1px solid rgba(var(--border-rgb), 0.09);
  transition:
    color 0.2s var(--ease-smooth),
    background 0.2s var(--ease-smooth),
    border-color 0.2s var(--ease-smooth),
    transform 0.24s var(--ease-spring);
}

.icon-circle-btn:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.13);
  border-color: rgba(var(--border-rgb), 0.18);
  transform: scale(1.05);
}

.studio-trigger:hover {
  color: var(--accent);
  border-color: rgba(var(--accent-rgb), 0.38);
  background: rgba(var(--accent-rgb), 0.14);
}

.search-wrap {
  position: relative;
  flex: 1;
  max-width: 400px;
  min-width: 160px;
}

.search-capsule {
  display: flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 14px;
  border-radius: var(--radius-pill);
  background: rgba(var(--surface-lowest-rgb), 0.44);
  border: 1px solid rgba(var(--border-rgb), 0.1);
  transition:
    background 0.22s var(--ease-smooth),
    border-color 0.22s var(--ease-smooth),
    box-shadow 0.22s var(--ease-smooth);
}

.search-capsule.focused {
  background: rgba(var(--surface-lowest-rgb), 0.72);
  border-color: rgba(var(--accent-rgb), 0.48);
  box-shadow: 0 0 0 3px rgba(var(--accent-rgb), 0.12);
}

.search-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.search-capsule input {
  width: 100%;
  background: transparent;
  border: none;
  outline: none;
  font-size: 13.5px;
  color: var(--text-primary);
}

.search-capsule input::placeholder {
  color: color-mix(in srgb, var(--text-muted) 70%, transparent);
}

.search-clear {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text-muted);
  background: rgba(var(--hover-rgb), 0.08);
  flex-shrink: 0;
}

.search-clear:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.16);
}

.suggest-dropdown {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  right: 0;
  padding: 6px;
  border-radius: var(--radius-md);
  background: rgba(var(--surface-lowest-rgb), 0.92);
  backdrop-filter: blur(var(--glass-blur-strong)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur-strong)) saturate(var(--glass-saturate));
  border: 1px solid rgba(var(--border-rgb), 0.13);
  box-shadow: 0 18px 42px var(--shadow-color);
  z-index: 60;
}

.suggest-item {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: var(--radius-sm);
  font-size: 13px;
  color: var(--text-muted);
  text-align: left;
  transition: background 0.18s var(--ease-smooth), color 0.18s var(--ease-smooth);
}

.suggest-item:hover {
  background: rgba(var(--accent-rgb), 0.14);
  color: var(--text-primary);
}

.top-right {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-shrink: 0;
}

.user-pill {
  height: 36px;
  padding: 0 12px 0 4px;
  border-radius: var(--radius-pill);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background: rgba(var(--hover-rgb), 0.07);
  border: 1px solid rgba(var(--border-rgb), 0.1);
  color: var(--text-primary);
  font-size: 13px;
  font-weight: 500;
  max-width: 156px;
  transition:
    background 0.2s var(--ease-smooth),
    border-color 0.2s var(--ease-smooth),
    transform 0.24s var(--ease-spring);
}

.user-pill:hover {
  background: rgba(var(--hover-rgb), 0.14);
  border-color: rgba(var(--accent-rgb), 0.34);
  transform: translateY(-1px);
}

.user-pill-avatar {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(var(--accent-rgb), 0.2);
  color: var(--accent);
  overflow: hidden;
  flex-shrink: 0;
}

.user-pill-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
</style>
