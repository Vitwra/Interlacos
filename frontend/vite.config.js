import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';

const local = (path) => fileURLToPath(new URL(path, import.meta.url));
const shim = (name) => local(`./src/demo/shims/${name}.js`);

export default defineConfig(({ mode }) => {
  // `vite build --mode pages`: demonstração no GitHub Pages. O backend (../backend/src) é empacotado
  // junto e roda no navegador; o que é do Node (Express, disco, crypto) troca por versões de navegador.
  const pages = mode === 'pages';
  return {
    plugins: [react()],
    base: pages ? process.env.PAGES_BASE || '/Interlacos/' : '/',
    resolve: {
      alias: pages
        ? {
          'virtual:demo': local('./src/demo/server.js'),
          express: shim('express'),
          cors: shim('cors'),
          'node:crypto': shim('node-crypto'),
          'node:fs': shim('node-fs'),
          'node:path': shim('node-path'),
          'node:os': shim('node-os'),
        }
        : { 'virtual:demo': local('./src/demo/disabled.js') }, // build normal: nada do backend no pacote
    },
    server: {
      // Em desenvolvimento, /api/... vai para o backend (backend/, porta 3001).
      proxy: { '/api': 'http://localhost:3001' },
      fs: { allow: ['..'] }, // o modo pages importa ../backend/src
    },
  };
});
