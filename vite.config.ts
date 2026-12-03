import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  base: './',
  root: path.resolve(rootDir, 'src/frontend'),
  plugins: [react(), tailwind()],
  build: {
    outDir: path.resolve(rootDir, 'dist/frontend'),
    emptyOutDir: true,
    sourcemap: false,
  },
});
