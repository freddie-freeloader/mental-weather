import { defineConfig } from 'vitest/config'
import elmPlugin from 'vite-plugin-elm'
import { VitePWA } from 'vite-plugin-pwa'

// The service worker precaches the app shell only. Check-ins stay in localStorage
// and are not cached, migrated, or cleared when the shell updates.
// A new worker waits until open tabs close, so a check-in in progress is left alone.
export default defineConfig({
  base: './',
  plugins: [
    elmPlugin({ debug: false }),
    VitePWA({
      disable: Boolean(process.env.VITEST),
      registerType: 'prompt',
      injectRegister: false,
      manifest: false,
      scope: './',
      includeAssets: [
        'favicon.ico',
        'favicon-16.png',
        'favicon-32.png',
        'favicon-48.png',
        'apple-touch-icon.png',
        'pansy-logo.png',
        'pwa-192.png',
        'pwa-512.png',
        'pwa-maskable-192.png',
        'pwa-maskable-512.png',
      ],
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest,woff,woff2}'],
        navigateFallback: 'index.html',
        navigateFallbackAllowlist: [/^\//],
        directoryIndex: 'index.html',
        cleanupOutdatedCaches: true,
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      devOptions: { enabled: false },
    }),
  ],
  test: { include: ['src/**/*.test.ts'] },
  build: {
    chunkSizeWarningLimit: 600,
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter((dep) => !dep.includes('timelock'))
      },
    },
    rollupOptions: {
      output: {
        manualChunks: (id) => {
          if (!id.includes('node_modules')) return undefined
          if (
            id.includes('tlock-js') ||
            id.includes('drand-client') ||
            id.includes('@noble') ||
            id.includes('@kevincharm') ||
            id.includes('@stablelib') ||
            id.includes('/buffer/')
          ) {
            return 'timelock'
          }
          return 'vendor'
        },
      },
    },
  },
})
