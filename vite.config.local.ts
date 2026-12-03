import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import { localBlastRadiusApiPlugin } from './src/local/viteApiPlugin.ts';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  root: path.resolve(rootDir, 'src/frontend'),
  define: {
    'import.meta.env.VITE_LOCAL_PREVIEW': JSON.stringify('1'),
  },
  plugins: [react(), tailwind(), localBlastRadiusApiPlugin(rootDir)],
  server: {
    port: 5180,
    strictPort: true,
    open: false,
  },
});
