<script setup lang="ts">
import { ref, computed, watch } from 'vue';
import { Music2 } from 'lucide-vue-next';
import { normalizeCoverUrl, gradientForSeed } from '@/utils/format';

const props = withDefaults(
  defineProps<{
    src?: string | null;
    alt?: string;
    size?: number;
    seed?: string | number;
    radius?: string;
    iconSize?: number;
  }>(),
  {
    src: '',
    alt: '',
    size: 300,
    seed: 0,
    radius: 'var(--radius-sm)',
    iconSize: 22
  }
);

const failed = ref(false);

const resolvedSrc = computed(() => normalizeCoverUrl(props.src, props.size));
const showImage = computed(() => Boolean(resolvedSrc.value) && !failed.value);
const fallbackBg = computed(() => gradientForSeed(props.seed || props.alt || props.src || '0'));

watch(
  () => props.src,
  () => {
    failed.value = false;
  }
);
</script>

<template>
  <div
    class="cover-art"
    :style="{
      borderRadius: radius,
      background: fallbackBg
    }"
  >
    <img
      v-if="showImage"
      :src="resolvedSrc"
      :alt="alt"
      loading="lazy"
      decoding="async"
      referrerpolicy="no-referrer"
      @error="failed = true"
    />
    <div v-else class="cover-fallback" aria-hidden="true">
      <Music2 :size="iconSize" :stroke-width="1.9" />
    </div>
    <slot />
  </div>
</template>

<style scoped>
.cover-art {
  position: relative;
  width: 100%;
  aspect-ratio: 1 / 1;
  overflow: hidden;
  flex-shrink: 0;
  border: 1px solid rgba(var(--border-rgb), 0.08);
  box-shadow: inset 0 1px 0 rgba(var(--highlight-rgb), var(--highlight-alpha));
}

.cover-art img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.45s var(--ease-smooth);
}

.cover-fallback {
  width: 100%;
  height: 100%;
  display: grid;
  place-items: center;
  color: rgba(230, 234, 248, 0.56);
}
</style>
