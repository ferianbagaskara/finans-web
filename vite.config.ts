import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

const buildId =
  (globalThis as { process?: { env?: Record<string, string | undefined> } }).process
    ?.env?.FINANS_BUILD_ID ?? Date.now().toString(36);

export default defineConfig({
  base: '/finans-web/',
  define: {
    __FINANS_BUILD_ID__: JSON.stringify(buildId),
  },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: [
        'boot-fallback.js',
        'favicon.svg',
        'apple-touch-icon.png',
        'pwa-192x192.png',
        'pwa-512x512.png',
        'pwa-maskable-512x512.png',
      ],
      manifest: {
        name: 'FINANS',
        short_name: 'FINANS',
        description: 'Local-first personal wealth and self-debt tracker.',
        start_url: '/finans-web/',
        scope: '/finans-web/',
        display: 'standalone',
        background_color: '#F6F7F9',
        theme_color: '#1F2937',
        icons: [
          {
            src: '/finans-web/pwa-192x192.png',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/finans-web/pwa-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any',
          },
          {
            src: '/finans-web/pwa-maskable-512x512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
          {
            src: '/finans-web/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        cacheId: 'finans-web',
        globPatterns: ['**/*.{js,css,html,svg,png,woff,woff2}'],
        cleanupOutdatedCaches: true,
        skipWaiting: true,
        clientsClaim: true,
        navigateFallback: '/finans-web/index.html',
        navigateFallbackAllowlist: [/^\/finans-web(\/|$)/],
      },
    }),
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normalized = id.replace(/\\/g, '/');
          if (!normalized.includes('/node_modules/')) return undefined;
          if (
            normalized.includes('/recharts/') ||
            normalized.includes('/d3-') ||
            normalized.includes('/victory-vendor/') ||
            normalized.includes('/react-redux/') ||
            normalized.includes('/@reduxjs/toolkit/') ||
            normalized.includes('/immer/')
          ) {
            return 'charts-vendor';
          }
          if (normalized.includes('/@radix-ui/')) {
            return 'radix-vendor';
          }
          if (normalized.includes('/lucide-react/')) {
            return 'icons-vendor';
          }
          if (
            normalized.includes('/node_modules/react/') ||
            normalized.includes('/node_modules/react-dom/') ||
            normalized.includes('/node_modules/scheduler/')
          ) {
            return 'react-vendor';
          }
          if (
            normalized.includes('/zod/') ||
            normalized.includes('/zustand/') ||
            normalized.includes('/idb-keyval/')
          ) {
            return 'schema-vendor';
          }
          return undefined;
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
