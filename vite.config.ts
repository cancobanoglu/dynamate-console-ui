import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    port: 5273,
    strictPort: true,
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    // Vitest empties stylesheets; one that a test imports as text keeps its content.
    css: { include: [/\.css\?raw$/] },
    // Node 25+ defines its own localStorage global (undefined unless started with
    // --localstorage-file), which hides jsdom's. Turn it off so tests get jsdom's.
    poolOptions: {
      forks: { execArgv: ['--no-experimental-webstorage'] },
    },
  },
})
