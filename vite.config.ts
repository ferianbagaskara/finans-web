import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  base: '/finans-web/',
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'logo-dark-dock.svg', 'logo-monochrome.svg'],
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
            src: '/finans-web/favicon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,woff,woff2}'],
      },
    }),
  ],
  test: {
    environment: 'node',
    include: ['src/**/*.test.ts'],
  },
});
