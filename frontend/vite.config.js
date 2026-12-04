import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Em desenvolvimento, /api/... vai para o backend (backend/, porta 3001).
    proxy: { '/api': 'http://localhost:3001' },
  },
});
