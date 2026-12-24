<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue';
import QRCode from 'qrcode';
import { X, RefreshCw, QrCode, KeyRound, LogOut, ShieldCheck, ListMusic, Heart } from 'lucide-vue-next';
import { useUserStore } from '@/stores/user';
import { normalizeCoverUrl } from '@/utils/format';

type LoginTab = 'qr' | 'cookie';

const user = useUserStore();

const activeTab = ref<LoginTab>('qr');
const qrImg = ref('');
const statusText = ref('正在生成二维码...');
const expired = ref(false);
const avatarFailed = ref(false);

const cookieInput = ref('');
const cookieSubmitting = ref(false);
const cookieError = ref('');
const cookieSuccess = ref('');

let pollTimer: number | null = null;
let currentKey = '';

function stopPoll() {
  if (pollTimer !== null) {
    window.clearInterval(pollTimer);
    pollTimer = null;
  }
}

async function persistCookieAndSync(rawCookie: string) {
  const res = await fetch('/api/auth/cookie', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ cookie: rawCookie })
  });
  const json = await res.json().catch(() => null);
  if (!res.ok || !json?.ok) {
    throw new Error(json?.message || 'Cookie 无效或已过期');
  }
  if (json.profile?.userId) {
    user.setProfileFromRaw(json.profile);
    await user.syncAll();
  } else {
    await user.fetchLoginStatus();
  }
}

async function initQrLogin() {
  stopPoll();
  expired.value = false;
  qrImg.value = '';
  statusText.value = '正在生成二维码...';

  try {
    const keyRes = await fetch(`/api/ncm/login/qr/key?timestamp=${Date.now()}`, {
      credentials: 'include'
    });
    const keyJson = await keyRes.json();
    const unikey = keyJson?.data?.unikey;
    if (!unikey) throw new Error('no unikey');
    currentKey = unikey;

    const createRes = await fetch(
      `/api/ncm/login/qr/create?key=${encodeURIComponent(unikey)}&timestamp=${Date.now()}`,
      { credentials: 'include' }
    );
    const createJson = await createRes.json();
    const qrurl = typeof createJson?.data?.qrurl === 'string' ? createJson.data.qrurl.trim() : '';
    const fallbackImg =
      typeof createJson?.data?.qrimg === 'string' && !createJson.data.qrimg.startsWith('data:image/svg+xml')
        ? createJson.data.qrimg
        : '';

    if (qrurl) {
      qrImg.value = await QRCode.toDataURL(qrurl, {
        width: 320,
        margin: 2,
        errorCorrectionLevel: 'M',
        color: {
          dark: '#11111b',
          light: '#ffffff'
        }
      });
    } else if (fallbackImg) {
      qrImg.value = fallbackImg;
    } else {
      throw new Error('no qrurl');
    }
    statusText.value = '请使用网易云音乐 App 扫码登录';

    pollTimer = window.setInterval(async () => {
      try {
        const chkRes = await fetch(
          `/api/ncm/login/qr/check?key=${encodeURIComponent(currentKey)}&timestamp=${Date.now()}`,
          { credentials: 'include' }
        );
        const chkJson = await chkRes.json();
        const code = Number(chkJson?.code);
        if (code === 800) {
          expired.value = true;
          statusText.value = '二维码已过期，请点击刷新';
          stopPoll();
        } else if (code === 801) {
          statusText.value = '请使用网易云音乐 App 扫码登录';
        } else if (code === 802) {
          statusText.value = '已扫码，请在手机上确认登录';
        } else if (code === 803) {
          statusText.value = '登录成功，正在保存会话并同步数据...';
          stopPoll();
          if (typeof chkJson?.cookie === 'string' && chkJson.cookie.trim()) {
            await persistCookieAndSync(chkJson.cookie).catch(async () => {
              await user.fetchLoginStatus();
            });
          } else {
            await user.fetchLoginStatus();
          }
          user.closeLoginModal();
        }
      } catch {
        // ignore transient polling error
      }
    }, 2200);
  } catch {
    statusText.value = '二维码获取失败，请检查本地网关状态';
    expired.value = true;
  }
}

async function submitCookie() {
  cookieError.value = '';
  cookieSuccess.value = '';
  const trimmed = cookieInput.value.trim();
  if (!trimmed) {
    cookieError.value = '请先粘贴 MUSIC_U 或完整 Cookie 字符串';
    return;
  }

  cookieSubmitting.value = true;
  try {
    await persistCookieAndSync(trimmed);
    cookieSuccess.value = '登录成功，歌单与喜欢已同步';
    cookieInput.value = '';
    setTimeout(() => {
      user.closeLoginModal();
      cookieSuccess.value = '';
    }, 500);
  } catch (err: any) {
    cookieError.value = err?.message || '验证失败，请确认 Cookie 是否有效';
  } finally {
    cookieSubmitting.value = false;
  }
}

function switchTab(tab: LoginTab) {
  activeTab.value = tab;
  cookieError.value = '';
  cookieSuccess.value = '';
  if (tab === 'qr' && !user.isLoggedIn) {
    initQrLogin();
  } else {
    stopPoll();
  }
}

async function handleResync() {
  await user.syncAll();
}

async function handleLogout() {
  await user.logout();
  avatarFailed.value = false;
  user.closeLoginModal();
}

function onKeyDown(e: KeyboardEvent) {
  if (e.key === 'Escape' && user.loginModalOpen) {
    user.closeLoginModal();
  }
}

watch(
  () => user.loginModalOpen,
  (open) => {
    if (open) {
      window.addEventListener('keydown', onKeyDown);
      if (!user.isLoggedIn) {
        activeTab.value = 'qr';
        cookieError.value = '';
        cookieSuccess.value = '';
        initQrLogin();
      }
    } else {
      window.removeEventListener('keydown', onKeyDown);
      stopPoll();
    }
  }
);

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onKeyDown);
  stopPoll();
});
</script>

<template>
  <Transition name="modal-fade">
    <div v-if="user.loginModalOpen" class="modal-backdrop" @click="user.closeLoginModal()">
      <div class="modal-card" role="dialog" aria-modal="true" aria-label="登录网易云音乐" @click.stop>
        <button class="modal-close" aria-label="关闭" @click="user.closeLoginModal()">
          <X :size="18" :stroke-width="1.9" />
        </button>

        <!-- Logged-in Account Panel -->
        <template v-if="user.isLoggedIn && user.profile">
          <div class="profile-avatar">
            <img
              v-if="user.profile.avatarUrl && !avatarFailed"
              :src="normalizeCoverUrl(user.profile.avatarUrl, 160)"
              :alt="user.profile.nickname"
              referrerpolicy="no-referrer"
              @error="avatarFailed = true"
            />
            <span v-else>{{ user.profile.nickname.slice(0, 1) }}</span>
          </div>

          <div class="modal-head">
            <h3>{{ user.profile.nickname }}</h3>
            <p class="session-tag">
              <ShieldCheck :size="14" :stroke-width="1.9" />
              <span>本地会话已安全连接</span>
            </p>
          </div>

          <div class="stats-grid">
            <div class="stat-box">
              <ListMusic :size="16" :stroke-width="1.9" />
              <strong>{{ user.playlists.length }}</strong>
              <span>歌单总数</span>
            </div>
            <div class="stat-box">
              <Heart :size="16" :stroke-width="1.9" />
              <strong>{{ user.likedIds.size }}</strong>
              <span>红心喜欢</span>
            </div>
          </div>

          <div class="account-actions">
            <button class="sync-btn" :disabled="user.syncing" @click="handleResync">
              <RefreshCw :size="15" :stroke-width="1.9" :class="{ spin: user.syncing }" />
              <span>{{ user.syncing ? '正在同步...' : '立即重新同步' }}</span>
            </button>
            <button class="logout-btn" @click="handleLogout">
              <LogOut :size="15" :stroke-width="1.9" />
              <span>退出登录</span>
            </button>
          </div>
        </template>

        <!-- Dual Login Mode Panel -->
        <template v-else>
          <div class="login-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'qr'"
              class="login-tab"
              :class="{ active: activeTab === 'qr' }"
              @click="switchTab('qr')"
            >
              <QrCode :size="15" :stroke-width="1.9" />
              <span>App 扫码登录</span>
            </button>
            <button
              type="button"
              role="tab"
              :aria-selected="activeTab === 'cookie'"
              class="login-tab"
              :class="{ active: activeTab === 'cookie' }"
              @click="switchTab('cookie')"
            >
              <KeyRound :size="15" :stroke-width="1.9" />
              <span>Cookie 直连</span>
            </button>
          </div>

          <!-- QR Tab -->
          <template v-if="activeTab === 'qr'">
            <div class="modal-head">
              <h3>扫码登录网易云音乐</h3>
              <p>{{ statusText }}</p>
            </div>

            <div class="qr-frame" :class="{ expired }">
              <img v-if="qrImg" :src="qrImg" alt="登录二维码" />
              <div v-else class="qr-placeholder skeleton-box" />
              <button v-if="expired" type="button" class="qr-refresh-overlay" @click="initQrLogin">
                <RefreshCw :size="22" :stroke-width="1.9" />
                <span>刷新二维码</span>
              </button>
            </div>

            <button type="button" class="qr-manual-refresh" @click="initQrLogin">
              <RefreshCw :size="13" :stroke-width="1.9" />
              <span>刷新二维码</span>
            </button>
          </template>

          <!-- Cookie Tab -->
          <form v-else class="cookie-form" @submit.prevent="submitCookie">
            <div class="modal-head">
              <h3>Cookie (MUSIC_U) 直连</h3>
              <p>支持完整 Cookie 字符串或单独的 MUSIC_U 值</p>
            </div>

            <textarea
              v-model="cookieInput"
              class="cookie-textarea"
              rows="4"
              placeholder="粘贴 MUSIC_U=... 或完整 Cookie 请求头内容"
              :disabled="cookieSubmitting"
              spellcheck="false"
            />

            <div class="local-hint">
              <ShieldCheck :size="14" :stroke-width="1.9" />
              <span>仅保存在本地 127.0.0.1 网关 (0600 权限)，不会上传任何第三方服务器</span>
            </div>

            <p v-if="cookieError" class="feedback feedback-error">{{ cookieError }}</p>
            <p v-if="cookieSuccess" class="feedback feedback-ok">{{ cookieSuccess }}</p>

            <button type="submit" class="submit-cookie-btn" :disabled="cookieSubmitting">
              <RefreshCw v-if="cookieSubmitting" :size="15" class="spin" />
              <span>{{ cookieSubmitting ? '正在验证并同步...' : '验证并连接账号' }}</span>
            </button>
          </form>
        </template>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.modal-backdrop {
  position: fixed;
  inset: 0;
  z-index: 250;
  display: grid;
  place-items: center;
  padding: 20px;
  background: rgba(var(--scrim-rgb), 0.58);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
}

.modal-card {
  position: relative;
  width: min(410px, 94vw);
  padding: 26px 26px 24px;
  border-radius: var(--radius-xl);
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-modal) * var(--glass-alpha-master))
  );
  backdrop-filter: blur(var(--glass-blur-strong)) saturate(var(--glass-saturate));
  -webkit-backdrop-filter: blur(var(--glass-blur-strong)) saturate(var(--glass-saturate));
  border: 1px solid rgba(var(--border-rgb), 0.16);
  box-shadow: 0 24px 64px var(--shadow-color);
}

.modal-close {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  color: var(--text-muted);
  background: rgba(var(--hover-rgb), 0.06);
  transition: background 0.18s, color 0.18s;
}

.modal-close:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.14);
}

.login-tabs {
  display: inline-flex;
  padding: 4px;
  gap: 4px;
  border-radius: var(--radius-pill);
  background: rgba(var(--surface-lowest-rgb), 0.6);
  border: 1px solid rgba(var(--border-rgb), 0.1);
  margin-top: 6px;
}

.login-tab {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 7px 14px;
  border-radius: var(--radius-pill);
  font-size: 12.5px;
  font-weight: 550;
  color: var(--text-muted);
  transition: all 0.2s var(--ease-smooth);
}

.login-tab:hover {
  color: var(--text-primary);
}

.login-tab.active {
  color: var(--on-accent);
  background: var(--accent);
}

.modal-head h3 {
  font-size: 18px;
  font-weight: 650;
  color: var(--text-primary);
}

.modal-head p {
  font-size: 12.5px;
  color: var(--text-muted);
  margin-top: 5px;
}

.qr-frame {
  position: relative;
  width: 196px;
  height: 196px;
  padding: 10px;
  border-radius: var(--radius-lg);
  background: #ffffff;
  overflow: hidden;
  display: grid;
  place-items: center;
  box-shadow: 0 12px 28px var(--shadow-color);
}

.qr-frame img {
  width: 100%;
  height: 100%;
  display: block;
  border-radius: var(--radius-sm);
}

.qr-placeholder {
  width: 100%;
  height: 100%;
  background: rgba(var(--surface-lowest-rgb), 0.2);
}

.qr-refresh-overlay {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 8px;
  font-size: 13px;
  font-weight: 600;
  color: var(--text-primary);
  background: rgba(var(--scrim-rgb), 0.84);
  backdrop-filter: blur(6px);
}

.qr-manual-refresh {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 6px 14px;
  border-radius: var(--radius-pill);
  font-size: 12px;
  color: var(--text-muted);
  background: rgba(var(--hover-rgb), 0.06);
  border: 1px solid rgba(var(--border-rgb), 0.09);
  transition: all 0.2s var(--ease-smooth);
}

.qr-manual-refresh:hover {
  color: var(--text-primary);
  background: rgba(var(--hover-rgb), 0.12);
}

.cookie-form {
  width: 100%;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.cookie-textarea {
  width: 100%;
  resize: none;
  padding: 12px 14px;
  border-radius: var(--radius-md);
  background: rgba(var(--surface-lowest-rgb), 0.68);
  border: 1px solid rgba(var(--border-rgb), 0.12);
  color: var(--text-primary);
  font-size: 12.5px;
  line-height: 1.5;
  outline: none;
  transition: border-color 0.2s;
}

.cookie-textarea::placeholder {
  color: color-mix(in srgb, var(--text-muted) 62%, transparent);
}

.cookie-textarea:focus {
  border-color: rgba(var(--accent-rgb), 0.56);
}

.local-hint {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  font-size: 11.5px;
  line-height: 1.45;
  color: var(--text-muted);
  text-align: left;
  padding: 8px 10px;
  border-radius: var(--radius-sm);
  background: rgba(var(--accent-rgb), 0.08);
  border: 1px solid rgba(var(--accent-rgb), 0.18);
}

.feedback {
  font-size: 12px;
  padding: 7px 10px;
  border-radius: var(--radius-sm);
}

.feedback-error {
  color: #f38ba8;
  background: rgba(243, 139, 168, 0.12);
  border: 1px solid rgba(243, 139, 168, 0.28);
}

.feedback-ok {
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.14);
  border: 1px solid rgba(var(--accent-rgb), 0.3);
}

.submit-cookie-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  padding: 11px 20px;
  border-radius: var(--radius-pill);
  font-size: 13.5px;
  font-weight: 650;
  color: var(--on-accent);
  background: var(--accent);
  transition: transform 0.22s var(--ease-spring), opacity 0.2s;
}

.submit-cookie-btn:not(:disabled):hover {
  transform: scale(1.02);
}

.submit-cookie-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.profile-avatar {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  overflow: hidden;
  display: grid;
  place-items: center;
  font-size: 26px;
  font-weight: 700;
  color: var(--accent);
  background: rgba(var(--accent-rgb), 0.18);
  border: 2px solid rgba(var(--accent-rgb), 0.42);
  margin-top: 4px;
}

.profile-avatar img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.session-tag {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  color: var(--accent) !important;
}

.stats-grid {
  width: 100%;
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 10px;
}

.stat-box {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 14px 10px;
  border-radius: var(--radius-md);
  background: rgba(var(--surface-lowest-rgb), 0.48);
  border: 1px solid rgba(var(--border-rgb), 0.08);
  color: var(--accent);
}

.stat-box strong {
  font-size: 20px;
  font-weight: 700;
  color: var(--text-primary);
  font-variant-numeric: tabular-nums;
}

.stat-box span {
  font-size: 11.5px;
  color: var(--text-muted);
}

.account-actions {
  width: 100%;
  display: flex;
  gap: 10px;
  margin-top: 4px;
}

.sync-btn,
.logout-btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  padding: 10px 14px;
  border-radius: var(--radius-pill);
  font-size: 13px;
  font-weight: 600;
  transition: transform 0.2s var(--ease-spring), background 0.2s;
}

.sync-btn {
  color: var(--on-accent);
  background: var(--accent);
}

.sync-btn:not(:disabled):hover {
  transform: scale(1.02);
}

.logout-btn {
  color: var(--text-primary);
  background: rgba(243, 139, 168, 0.16);
  border: 1px solid rgba(243, 139, 168, 0.34);
}

.logout-btn:hover {
  background: rgba(243, 139, 168, 0.26);
}

.spin {
  animation: ncm-spin 0.9s linear infinite;
}

@keyframes ncm-spin {
  to {
    transform: rotate(360deg);
  }
}

.modal-fade-enter-active,
.modal-fade-leave-active {
  transition: opacity 0.22s var(--ease-smooth);
}

.modal-fade-enter-from,
.modal-fade-leave-to {
  opacity: 0;
}
</style>
