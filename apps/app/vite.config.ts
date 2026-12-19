import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const crossOriginHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
}

export default defineConfig({
  plugins: [react()],
  clearScreen: false,
  envPrefix: ['VITE_', 'TAURI_ENV_'],
  server: {
    port: 1420,
    strictPort: true,
    headers: crossOriginHeaders,
  },
  preview: {
    port: 1420,
    strictPort: true,
    headers: crossOriginHeaders,
  },
  build: {
    target: ['es2022', 'chrome105', 'safari15'],
    outDir: 'dist',
  },
})
