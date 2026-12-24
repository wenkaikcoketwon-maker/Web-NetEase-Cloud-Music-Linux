import type { Track } from '@/stores/player';

export function formatDuration(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00';
  const total = Math.floor(seconds);
  const mins = Math.floor(total / 60);
  const secs = total % 60;
  return `${mins}:${secs.toString().padStart(2, '0')}`;
}

export function formatPlayCount(count?: number): string {
  if (!count || !Number.isFinite(count)) return '';
  if (count >= 100_000_000) return `${(count / 100_000_000).toFixed(1)}亿`;
  if (count >= 10_000) return `${Math.floor(count / 10_000)}万`;
  return String(count);
}

export function normalizeCoverUrl(raw?: string | null, size = 300): string {
  if (!raw || typeof raw !== 'string') return '';
  let url = raw.trim();
  if (!url) return '';
  if (url.startsWith('//')) {
    url = `https:${url}`;
  } else if (url.startsWith('http://') && /(126\.net|127\.nl)/i.test(url)) {
    url = url.replace(/^http:\/\//i, 'https://');
  }
  if (/(126\.net|music\.126\.net)/i.test(url)) {
    const clean = url.split('?')[0];
    return `${clean}?param=${size}y${size}`;
  }
  return url;
}

export function normalizeTrack(raw: any): Track {
  const song = raw?.simpleSong || raw?.song || raw || {};
  const rawArtists = song.ar || song.artists || raw?.artists || [];
  const artists = Array.isArray(rawArtists) && rawArtists.length
    ? rawArtists.map((a: any) => ({
        id: Number(a?.id || 0),
        name: String(a?.name || '未知歌手')
      }))
    : raw?.artist
      ? [{ id: 0, name: String(raw.artist) }]
      : [];
  const rawAlbum = song.al || song.album || (typeof raw?.album === 'object' ? raw.album : {}) || {};
  const picUrl =
    rawAlbum.picUrl ||
    raw?.picUrl ||
    song.picUrl ||
    raw?.al?.picUrl ||
    raw?.song?.album?.picUrl ||
    '';
  const durationMs = Number(song.dt ?? song.duration ?? raw?.duration ?? 0);
  return {
    id: Number(song.id ?? raw?.songId ?? raw?.id ?? 0),
    name: String(song.name ?? raw?.songName ?? raw?.name ?? '未知曲目'),
    artists: artists.length ? artists : [{ id: 0, name: '未知歌手' }],
    album: {
      id: Number(rawAlbum.id || 0),
      name: String(rawAlbum.name || (typeof raw?.album === 'string' ? raw.album : '') || ''),
      picUrl: picUrl ? normalizeCoverUrl(picUrl, 500) : ''
    },
    duration: durationMs > 1000 ? Math.round(durationMs / 1000) : durationMs
  };
}

export function artistNames(track?: Track | null): string {
  if (!track || !track.artists?.length) return '未知歌手';
  return track.artists.map((a) => a.name).join(' / ');
}

const FALLBACK_GRADIENTS = [
  'linear-gradient(135deg, #2b274f 0%, #4d4587 50%, #1d1c2f 100%)',
  'linear-gradient(135deg, #1f2b48 0%, #3d4f82 55%, #181a2c 100%)',
  'linear-gradient(135deg, #32243e 0%, #5c3d6e 50%, #1d1829 100%)',
  'linear-gradient(135deg, #1f2f3f 0%, #385874 52%, #171a26 100%)',
  'linear-gradient(135deg, #2c2542 0%, #645394 50%, #1b1929 100%)',
  'linear-gradient(135deg, #23233a 0%, #454a78 52%, #161623 100%)'
];

export function gradientForSeed(seed?: string | number): string {
  const s = String(seed ?? '0');
  let hash = 0;
  for (let i = 0; i < s.length; i++) {
    hash = (hash * 31 + s.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_GRADIENTS[hash % FALLBACK_GRADIENTS.length];
}
