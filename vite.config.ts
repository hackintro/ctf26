import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import { defineConfig } from 'vite';

// Served from https://hackintro.github.io/ctf26/, so every asset and route is
// nested under /ctf26/. `base` makes Vite emit that prefix for bundled assets,
// and the app reads `import.meta.env.BASE_URL` for runtime fetches + routing.
const BASE = '/ctf26/';

export default defineConfig({
  base: BASE,
  plugins: [
    react(),
    // GitHub Pages has no SPA rewrite, so a hard refresh on /ctf26/leaderboard
    // would 404. Serving the same markup as 404.html lets the static host fall
    // back to the app, and react-router takes over client-side from there.
    {
      name: 'spa-404-fallback',
      closeBundle() {
        const dist = path.resolve(__dirname, 'dist');
        const index = path.join(dist, 'index.html');
        if (fs.existsSync(index)) {
          fs.copyFileSync(index, path.join(dist, '404.html'));
        }
      },
    },
  ],
  define: {
    // plotly.js bundles deps that reference Node's `global`. Vite 8 no
    // longer polyfills it for the browser, so we alias it to `globalThis`
    // (which is the same thing and exists in every modern browser/Node).
    global: 'globalThis',
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
