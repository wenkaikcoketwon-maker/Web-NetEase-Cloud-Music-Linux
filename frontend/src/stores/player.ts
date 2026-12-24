import { defineStore } from 'pinia';
import { ref, computed } from 'vue';

export interface Track {
  id: number;
  name: string;
  artists: Array<{ id: number; name: string }>;
  album: { id: number; name: string; picUrl: string };
  duration: number;
}

export type PlayMode = 'sequence' | 'shuffle' | 'repeat';

const STORAGE_VOL_KEY = 'webncm_volume';

function readInitialVolume(): number {
  try {
    const raw = localStorage.getItem(STORAGE_VOL_KEY);
    if (raw !== null) {
      const val = Number(raw);
      if (Number.isFinite(val) && val >= 0 && val <= 1) return val;
    }
  } catch {
    // ignore storage errors
  }
  return 0.78;
}

export const usePlayerStore = defineStore('player', () => {
  const currentTrack = ref<Track | null>(null);
  const queue = ref<Track[]>([]);
  const currentIndex = ref(-1);
  const isPlaying = ref(false);
  const currentTime = ref(0);
  const duration = ref(0);
  const volume = ref(readInitialVolume());
  const playMode = ref<PlayMode>('sequence');
  const lyricOpen = ref(false);
  const queueOpen = ref(false);
  const audioLoading = ref(false);
  const playbackError = ref('');

  const hasTrack = computed(() => Boolean(currentTrack.value));

  let audio: HTMLAudioElement | null = null;
  let lastVolumeBeforeMute = volume.value || 0.78;
  let activeLoadToken = 0;

  function ensureAudio(): HTMLAudioElement {
    if (audio) return audio;
    audio = new Audio();
    audio.preload = 'auto';
    audio.volume = volume.value;

    audio.addEventListener('timeupdate', () => {
      if (audio) currentTime.value = audio.currentTime;
    });

    audio.addEventListener('loadedmetadata', () => {
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
        duration.value = audio.duration;
      }
    });

    audio.addEventListener('durationchange', () => {
      if (audio && Number.isFinite(audio.duration) && audio.duration > 0) {
        duration.value = audio.duration;
      }
    });

    audio.addEventListener('play', () => {
      isPlaying.value = true;
    });

    audio.addEventListener('pause', () => {
      isPlaying.value = false;
    });

    audio.addEventListener('waiting', () => {
      audioLoading.value = true;
    });

    audio.addEventListener('canplay', () => {
      audioLoading.value = false;
    });

    audio.addEventListener('ended', () => {
      if (playMode.value === 'repeat') {
        seek(0);
        audio?.play().catch(() => {});
        return;
      }
      next();
    });

    audio.addEventListener('error', () => {
      audioLoading.value = false;
      isPlaying.value = false;
    });

    return audio;
  }

  async function fetchOfficialUrl(
    id: number,
    level: 'exhigh' | 'standard'
  ): Promise<{ url: string; isTrial: boolean } | null> {
    try {
      const res = await fetch(
        `/api/ncm/song/url/v1?id=${id}&level=${level}&crypto=weapi&timestamp=${Date.now()}`,
        {
          credentials: 'include'
        }
      );
      if (!res.ok) return null;
      const json = await res.json();
      const item = json?.data?.[0];
      const rawUrl = item?.url;
      if (typeof rawUrl === 'string' && rawUrl.length > 0) {
        return {
          url: rawUrl.replace(/^http:\/\//i, 'https://'),
          isTrial: Boolean(item?.freeTrialInfo)
        };
      }
    } catch {
      // ignore
    }
    return null;
  }

  async function resolveTrackUrl(id: number): Promise<{ url: string; isTrial: boolean }> {
    let trialUrl = '';

    const exhigh = await fetchOfficialUrl(id, 'exhigh');
    if (exhigh) {
      if (!exhigh.isTrial) return exhigh;
      trialUrl = exhigh.url;
    }

    const standard = await fetchOfficialUrl(id, 'standard');
    if (standard) {
      if (!standard.isTrial) return standard;
      if (!trialUrl) trialUrl = standard.url;
    }

    try {
      const res = await fetch('/api/unblock', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id })
      });
      if (res.ok) {
        const json = await res.json();
        const url = json?.data?.url;
        if (json?.ok && typeof url === 'string' && url.length > 0) {
          return { url, isTrial: false };
        }
      }
    } catch {
      // ignore
    }

    if (trialUrl) {
      return { url: trialUrl, isTrial: true };
    }

    return { url: '', isTrial: false };
  }

  async function playTrack(track: Track, list?: Track[]) {
    if (!track || !track.id) return;
    if (Array.isArray(list) && list.length > 0) {
      queue.value = [...list];
      const idx = queue.value.findIndex((t) => t.id === track.id);
      currentIndex.value = idx >= 0 ? idx : 0;
    } else {
      const idx = queue.value.findIndex((t) => t.id === track.id);
      if (idx >= 0) {
        currentIndex.value = idx;
      } else {
        queue.value.push(track);
        currentIndex.value = queue.value.length - 1;
      }
    }

    currentTrack.value = track;
    currentTime.value = 0;
    duration.value = track.duration || 0;
    playbackError.value = '';
    audioLoading.value = true;

    const el = ensureAudio();
    const token = ++activeLoadToken;
    const resolved = await resolveTrackUrl(track.id);
    if (token !== activeLoadToken) return;

    if (!resolved.url) {
      audioLoading.value = false;
      isPlaying.value = false;
      playbackError.value = '暂无可用音源，可能受版权限制';
      return;
    }

    if (resolved.isTrial) {
      playbackError.value = '当前为试听片段';
    }

    el.src = resolved.url;
    el.currentTime = 0;
    el.volume = volume.value;
    try {
      await el.play();
      isPlaying.value = true;
    } catch {
      isPlaying.value = false;
    } finally {
      if (token === activeLoadToken) {
        audioLoading.value = false;
      }
    }
  }

  function togglePlay() {
    if (!currentTrack.value) return;
    const el = ensureAudio();
    if (!el.src) {
      playTrack(currentTrack.value);
      return;
    }
    if (el.paused) {
      el.play().catch(() => {});
    } else {
      el.pause();
    }
  }

  function next() {
    if (!queue.value.length) return;
    if (playMode.value === 'shuffle' && queue.value.length > 1) {
      let idx = Math.floor(Math.random() * queue.value.length);
      if (idx === currentIndex.value) {
        idx = (idx + 1) % queue.value.length;
      }
      playTrack(queue.value[idx]);
      return;
    }
    const nextIdx = (currentIndex.value + 1) % queue.value.length;
    playTrack(queue.value[nextIdx]);
  }

  function prev() {
    if (!queue.value.length) return;
    if (currentTime.value > 3 && audio) {
      seek(0);
      return;
    }
    const prevIdx = (currentIndex.value - 1 + queue.value.length) % queue.value.length;
    playTrack(queue.value[prevIdx]);
  }

  function seek(sec: number) {
    const el = ensureAudio();
    const clamped = Math.max(0, Math.min(duration.value || sec, sec));
    currentTime.value = clamped;
    if (Number.isFinite(clamped)) {
      el.currentTime = clamped;
    }
  }

  function setVolume(v: number) {
    const clamped = Math.max(0, Math.min(1, v));
    volume.value = clamped;
    if (clamped > 0.01) lastVolumeBeforeMute = clamped;
    if (audio) audio.volume = clamped;
    try {
      localStorage.setItem(STORAGE_VOL_KEY, String(clamped));
    } catch {
      // ignore
    }
  }

  function toggleMute() {
    if (volume.value > 0.01) {
      lastVolumeBeforeMute = volume.value;
      setVolume(0);
    } else {
      setVolume(lastVolumeBeforeMute || 0.78);
    }
  }

  function cyclePlayMode() {
    const order: PlayMode[] = ['sequence', 'shuffle', 'repeat'];
    const nextIdx = (order.indexOf(playMode.value) + 1) % order.length;
    playMode.value = order[nextIdx];
  }

  function openLyric() {
    lyricOpen.value = true;
  }

  function closeLyric() {
    lyricOpen.value = false;
  }

  function toggleLyric() {
    lyricOpen.value = !lyricOpen.value;
  }

  function toggleQueue() {
    queueOpen.value = !queueOpen.value;
  }

  function removeFromQueue(index: number) {
    if (index < 0 || index >= queue.value.length) return;
    queue.value.splice(index, 1);
    if (index < currentIndex.value) {
      currentIndex.value -= 1;
    } else if (index === currentIndex.value) {
      if (queue.value.length === 0) {
        currentIndex.value = -1;
        currentTrack.value = null;
        isPlaying.value = false;
        if (audio) {
          audio.pause();
          audio.src = '';
        }
      } else {
        const nextIdx = Math.min(index, queue.value.length - 1);
        playTrack(queue.value[nextIdx]);
      }
    }
  }

  function clearQueue() {
    queue.value = [];
    currentIndex.value = -1;
    currentTrack.value = null;
    isPlaying.value = false;
    currentTime.value = 0;
    duration.value = 0;
    if (audio) {
      audio.pause();
      audio.src = '';
    }
  }

  return {
    currentTrack,
    queue,
    currentIndex,
    isPlaying,
    currentTime,
    duration,
    volume,
    playMode,
    lyricOpen,
    queueOpen,
    audioLoading,
    playbackError,
    hasTrack,
    playTrack,
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    cyclePlayMode,
    openLyric,
    closeLyric,
    toggleLyric,
    toggleQueue,
    removeFromQueue,
    clearQueue
  };
});
