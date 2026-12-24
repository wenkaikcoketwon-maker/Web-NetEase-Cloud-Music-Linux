<script setup lang="ts">
import { onMounted } from 'vue';
import { RouterView } from 'vue-router';
import { usePlayerStore } from '@/stores/player';
import { useUserStore } from '@/stores/user';
import { bootWebNCM } from '@/webncm/host';
import SideRail from '@/components/SideRail.vue';
import TopBar from '@/components/TopBar.vue';
import PlayBar from '@/components/PlayBar.vue';
import QueueDrawer from '@/components/QueueDrawer.vue';
import LoginModal from '@/components/LoginModal.vue';
import LyricStage from '@/components/LyricStage.vue';

const player = usePlayerStore();
const user = useUserStore();

onMounted(() => {
  bootWebNCM(player);
  user.fetchLoginStatus();
});
</script>

<template>
  <div class="app-shell">
    <div class="app-upper">
      <SideRail />
      <div class="app-main-col">
        <TopBar />
        <main class="content-scroll" data-ncm-region="content">
          <RouterView v-slot="{ Component }">
            <Transition name="fade-slide" mode="out-in">
              <component :is="Component" />
            </Transition>
          </RouterView>
        </main>
      </div>
    </div>

    <PlayBar />
    <QueueDrawer />
    <LoginModal />
    <LyricStage />
  </div>
</template>

<style scoped>
.app-shell {
  height: 100%;
  width: 100%;
  padding: var(--shell-gap);
  display: flex;
  flex-direction: column;
  gap: var(--shell-gap);
  background: transparent;
}

.app-upper {
  flex: 1;
  min-height: 0;
  display: flex;
  gap: var(--shell-gap);
}

.app-main-col {
  flex: 1;
  min-width: 0;
  min-height: 0;
  display: flex;
  flex-direction: column;
  gap: var(--shell-gap);
}

.content-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
  padding: 6px 6px 14px 2px;
  border-radius: var(--radius-lg);
  background: rgba(
    var(--surface-rgb),
    calc(var(--glass-alpha-content) * var(--glass-alpha-master))
  );
}
</style>
