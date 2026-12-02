import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: './',
  plugins: [react()],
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
