import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { basePath } from './scripts/site-url.js';

export default defineConfig({
  base: basePath,
  plugins: [react()],
  build: { target: 'es2022', manifest: true, assetsInlineLimit: 0 },
});
