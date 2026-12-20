/// <reference types="vitest" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

/** Seitentitel in index.html schon vor dem Laden je Ausgabe setzen (wie APP_NAME in src/lib/edition.ts) */
const appName = (mode: string): Plugin => ({
  name: 'app-name',
  transformIndexHtml: html => html.replace('%APP_NAME%', (loadEnv(mode, process.cwd()).VITE_APP ?? process.env.VITE_APP) === 'dienstplan' ? 'Dienstplan' : 'Tilia')
});

export default defineConfig(({ mode }) => ({
  plugins: [react(), appName(mode)],
  // nur die App scannen (nicht den archivierten Prototyp)
  optimizeDeps: { entries: ['index.html'] },
  build: { sourcemap: true, chunkSizeWarningLimit: 900 },
  test: { include: ['src/**/*.test.ts', 'api/**/*.test.js'], environment: 'node' }
}));
