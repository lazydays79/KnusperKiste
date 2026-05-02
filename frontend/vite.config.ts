import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

// web-frontend.md §API-Anbindung: dev proxy '/api' -> backend at fixed port 3000.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': {
        target: 'http://localhost:3000',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
    target: 'es2022',
  },
});
