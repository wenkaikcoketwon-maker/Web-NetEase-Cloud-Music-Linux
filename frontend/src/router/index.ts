import { createRouter, createWebHistory } from 'vue-router';

const router = createRouter({
  history: createWebHistory('/'),
  routes: [
    {
      path: '/',
      name: 'discover',
      component: () => import('@/views/DiscoverView.vue')
    },
    {
      path: '/search',
      name: 'search',
      component: () => import('@/views/SearchView.vue')
    },
    {
      path: '/charts',
      name: 'charts',
      component: () => import('@/views/ChartsView.vue')
    },
    {
      path: '/playlists',
      name: 'playlists',
      component: () => import('@/views/LibraryView.vue'),
      props: { tab: 'playlists' }
    },
    {
      path: '/likes',
      name: 'likes',
      component: () => import('@/views/LibraryView.vue'),
      props: { tab: 'likes' }
    },
    {
      path: '/playlist/:id',
      name: 'playlist',
      component: () => import('@/views/PlaylistView.vue')
    },
    {
      path: '/:pathMatch(.*)*',
      redirect: '/'
    }
  ]
});

export default router;
