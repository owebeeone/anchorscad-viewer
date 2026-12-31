import { defineConfig, mergeConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { fileURLToPath, URL } from 'node:url'
import { viewerConfig } from './vite.viewer'

export default defineConfig(({mode}) => {
  const v2 = mode === 'viewer-v2' || mode === 'anchorscad-debug'
  return mergeConfig({
    base: './',
    plugins: [react()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: v2 ? {} : { fs: { allow: ['..'] } }
  }, v2 ? viewerConfig(mode === 'anchorscad-debug') : {})
})
