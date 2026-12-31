import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    // the C# plug-in build locks files under plugins/, which crashes the watcher
    watch: { ignored: ['**/plugins/**'] },
  },
  build: {
    outDir: 'dist',
  },
})
