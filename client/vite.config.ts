import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// `npm run build` -> normal build in dist/ (deploy to Vercel/Netlify/Cloudflare Pages).
// `npm run build:preview` -> one self-contained HTML in dist-preview/ (offline, NPCs only).
export default defineConfig(({ mode }) => ({
  plugins: mode === 'preview' ? [viteSingleFile()] : [],
  publicDir: mode === 'preview' ? false : 'public',
  server: { fs: { allow: ['..'] } },
  build: { outDir: mode === 'preview' ? 'dist-preview' : 'dist' },
}));
