import { defineConfig } from 'vite'

export default defineConfig({
  build: { rollupOptions: { input: ['index.html', 'demo/index.html', 'builder-day/index.html', 'demo-me/index.html'] } }
})
