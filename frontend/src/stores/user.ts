import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import { normalizeCoverUrl, normalizeTrack } from '@/utils/format';
import type { Track } from '@/stores/player';

export interface UserProfile {
  userId: number;
  nickname: string;
  avatarUrl: string;
  signature?: string;
}

export interface PlaylistSummary {
  id: number;
  name: string;
  coverImgUrl: string;
  trackCount: number;
  playCount: number;
  specialType?: number;
  creatorId?: number;
  creatorName?: string;
  description?: string;
  updateFrequency?: string;
  subscribed?: boolean;
}

export const useUserStore = defineStore('user', () => {
  const profile = ref<UserProfile | null>(null);
  const createdPlaylists = ref<PlaylistSummary[]>([]);
  const subscribedPlaylists = ref<PlaylistSummary[]>([]);
  const likedIds = ref<Set<number>>(new Set());
  const likedRevision = ref(0);
  const dailySongs = ref<Track[]>([]);
  const cloudSongs = ref<Track[]>([]);
  const loginModalOpen = ref(false);
  const loading = ref(false);
  const syncing = ref(false);
  const lastSyncAt = ref(0);

  const isLoggedIn = computed(() => Boolean(profile.value?.userId));
  const playlists = computed<PlaylistSummary[]>(() => [
    ...createdPlaylists.value,
    ...subscribedPlaylists.value
  ]);
  const likedPlaylist = computed<PlaylistSummary | null>(
    () =>
      createdPlaylists.value.find((p) => p.specialType === 5) ||
      createdPlaylists.value[0] ||
      null
  );
  const likedPlaylistId = computed<number>(() => likedPlaylist.value?.id || 0);

  function openLoginModal() {
    loginModalOpen.value = true;
  }

  function closeLoginModal() {
    loginModalOpen.value = false;
  }

  function clearUserState() {
    profile.value = null;
    createdPlaylists.value = [];
    subscribedPlaylists.value = [];
    likedIds.value = new Set();
    dailySongs.value = [];
    cloudSongs.value = [];
    lastSyncAt.value = 0;
  }

  function mapPlaylist(p: any): PlaylistSummary {
    return {
      id: Number(p.id),
      name: String(p.name || '未命名歌单'),
      coverImgUrl: normalizeCoverUrl(p.coverImgUrl, 360),
      trackCount: Number(p.trackCount || 0),
      playCount: Number(p.playCount || 0),
      specialType: Number(p.specialType || 0),
      creatorId: Number(p.creator?.userId || 0),
      creatorName: p.creator?.nickname || '',
      description: p.description || '',
      subscribed: Boolean(p.subscribed)
    };
  }

  function setProfileFromRaw(rawProfile: any) {
    profile.value = {
      userId: Number(rawProfile.userId),
      nickname: String(rawProfile.nickname || '用户'),
      avatarUrl: normalizeCoverUrl(rawProfile.avatarUrl, 160),
      signature: rawProfile.signature || ''
    };
  }

  async function fetchLoginStatus() {
    try {
      const res = await fetch(`/api/ncm/login/status?timestamp=${Date.now()}`, {
        credentials: 'include'
      });
      if (!res.ok) return false;
      const json = await res.json();
      const rawProfile = json?.data?.profile;
      if (rawProfile && rawProfile.userId) {
        setProfileFromRaw(rawProfile);
        await syncAll();
        return true;
      }
      clearUserState();
      return false;
    } catch {
      return false;
    }
  }

  async function fetchPlaylists() {
    if (!profile.value?.userId) return;
    loading.value = true;
    try {
      const uid = profile.value.userId;
      const res = await fetch(
        `/api/ncm/user/playlist?uid=${uid}&limit=100&timestamp=${Date.now()}`,
        { credentials: 'include' }
      );
      if (!res.ok) return;
      const json = await res.json();
      const list = Array.isArray(json?.playlist) ? json.playlist : [];
      const created: PlaylistSummary[] = [];
      const subscribed: PlaylistSummary[] = [];
      for (const raw of list) {
        const mapped = mapPlaylist(raw);
        if (mapped.creatorId === uid) {
          created.push(mapped);
        } else {
          subscribed.push(mapped);
        }
      }
      createdPlaylists.value = created;
      subscribedPlaylists.value = subscribed;
    } catch {
      // ignore
    } finally {
      loading.value = false;
    }
  }

  async function fetchLikedIds() {
    if (!profile.value?.userId) return;
    try {
      const res = await fetch(
        `/api/ncm/likelist?uid=${profile.value.userId}&timestamp=${Date.now()}`,
        { credentials: 'include' }
      );
      if (!res.ok) return;
      const json = await res.json();
      if (Array.isArray(json?.ids)) {
        likedIds.value = new Set(json.ids.map((id: any) => Number(id)));
      }
    } catch {
      // ignore
    }
  }

  async function fetchDailySongs() {
    if (!profile.value?.userId) return;
    try {
      const res = await fetch(`/api/ncm/recommend/songs?timestamp=${Date.now()}`, {
        credentials: 'include'
      });
      if (!res.ok) return;
      const json = await res.json();
      const list = json?.data?.dailySongs;
      if (Array.isArray(list)) {
        dailySongs.value = list.map((item: any) => normalizeTrack(item)).filter((t) => t.id > 0);
      }
    } catch {
      // ignore
    }
  }

  async function fetchCloudSongs() {
    if (!profile.value?.userId) return;
    try {
      const res = await fetch(`/api/ncm/user/cloud?limit=100&timestamp=${Date.now()}`, {
        credentials: 'include'
      });
      if (!res.ok) return;
      const json = await res.json();
      const list = json?.data;
      if (Array.isArray(list)) {
        cloudSongs.value = list.map((item: any) => normalizeTrack(item)).filter((t) => t.id > 0);
      }
    } catch {
      // ignore
    }
  }

  async function syncAll() {
    if (!profile.value?.userId) {
      const ok = await fetchLoginStatus();
      if (!ok) return;
      return;
    }
    if (syncing.value) return;
    syncing.value = true;
    try {
      await Promise.all([
        fetchPlaylists(),
        fetchLikedIds(),
        fetchDailySongs(),
        fetchCloudSongs()
      ]);
      lastSyncAt.value = Date.now();
    } finally {
      syncing.value = false;
    }
  }

  function isLiked(id?: number): boolean {
    if (!id) return false;
    return likedIds.value.has(Number(id));
  }

  function isSubscribedPlaylist(playlistId?: number): boolean {
    if (!playlistId) return false;
    return subscribedPlaylists.value.some((p) => p.id === Number(playlistId));
  }

  async function toggleLike(id: number) {
    if (!isLoggedIn.value) {
      openLoginModal();
      return;
    }
    const nextLike = !isLiked(id);
    const updated = new Set(likedIds.value);
    if (nextLike) updated.add(id);
    else updated.delete(id);
    likedIds.value = updated;

    try {
      const res = await fetch(
        `/api/ncm/like?id=${id}&like=${nextLike}&timestamp=${Date.now()}`,
        { credentials: 'include' }
      );
      if (!res.ok) throw new Error('like failed');
      likedRevision.value += 1;
      fetchPlaylists().catch(() => {});
    } catch {
      const rollback = new Set(likedIds.value);
      if (nextLike) rollback.delete(id);
      else rollback.add(id);
      likedIds.value = rollback;
    }
  }

  async function logout() {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include'
      });
    } catch {
      // ignore
    }
    clearUserState();
  }

  return {
    profile,
    playlists,
    createdPlaylists,
    subscribedPlaylists,
    likedPlaylist,
    likedPlaylistId,
    likedIds,
    likedRevision,
    dailySongs,
    cloudSongs,
    loginModalOpen,
    loading,
    syncing,
    lastSyncAt,
    isLoggedIn,
    openLoginModal,
    closeLoginModal,
    setProfileFromRaw,
    fetchLoginStatus,
    fetchPlaylists,
    fetchLikedIds,
    fetchDailySongs,
    fetchCloudSongs,
    syncAll,
    isLiked,
    isSubscribedPlaylist,
    toggleLike,
    logout
  };
});
