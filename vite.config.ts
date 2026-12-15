import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/phaser')) return 'vendor-phaser'
          if (id.includes('/explore/') || id.includes('\\explore\\') || id.includes('ExploreVillageScreen')) {
            return 'explore-village'
          }
          return undefined
        },
      },
    },
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      devOptions: { enabled: false },
      includeAssets: ['favicon.png', 'pwa-192x192.png', 'pwa-512x512.png'],
      manifest: {
        name: '吉伊卡哇英文討伐',
        short_name: '吉伊討伐',
        description: '吉伊卡哇討伐風・日常討伐與除草檢定英文學習 App',
        theme_color: '#FFFDF7',
        background_color: '#FFFDF7',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '.',
        icons: [
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,jpg}'],
        // Exclude lazy-loaded 2.5D exploration engine & exploration sprite sheets from initial precache
        globIgnores: [
          '**/vendor-phaser*.js',
          '**/explore-village*.js',
          '**/assets/explore/**',
          '**/assets/characters/explore/**',
          '**/assets/village/buildings/**',
          '**/assets/village/environment/**',
        ],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
        skipWaiting: true,
        runtimeCaching: [
          {
            // On-demand cache for 2.5D village engine chunks & exploration assets only (never caches auth/API/transactions or dev overview PNGs)
            urlPattern: ({ url }) =>
              /\/assets\/(vendor-phaser|explore-village)-.*\.js$/.test(url.pathname) ||
              url.pathname.startsWith('/assets/explore/') ||
              url.pathname.startsWith('/assets/characters/explore/') ||
              url.pathname.startsWith('/assets/village/buildings/') ||
              url.pathname.startsWith('/assets/village/environment/trees/') ||
              url.pathname.startsWith('/assets/village/environment/props/') ||
              url.pathname.startsWith('/assets/village/environment/paths/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'engquest-explore-runtime-v3',
              expiration: {
                maxEntries: 90,
                maxAgeSeconds: 14 * 24 * 60 * 60,
              },
              cacheableResponse: {
                statuses: [0, 200],
              },
            },
          },
        ],
      },
    }),
  ],
})
