import { fileURLToPath } from 'node:url'
import { defineConfig } from 'vite'

// Only the hosted demo runs in one tab. Local classrooms keep the two HTTP listeners.
export default defineConfig({
  base: '/wanan/',
  build: { outDir: 'output/public-demo' },
  resolve: {
    alias: [{
      find: /^\.{1,2}\/useClassroom$/,
      replacement: fileURLToPath(new URL('./src/useClassroom.public.mjs', import.meta.url)),
    }],
  },
})
