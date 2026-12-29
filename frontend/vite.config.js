import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// The browser only talks to this origin. Vite forwards /api to Express, so the
// login cookie works without any cross-origin configuration.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': process.env.API_URL || 'http://localhost:4000' },
  },
});
