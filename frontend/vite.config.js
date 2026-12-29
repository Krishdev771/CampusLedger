import react from '@vitejs/plugin-react';
import basicSsl from '@vitejs/plugin-basic-ssl';
import { defineConfig } from 'vite';

// The browser only talks to this origin. Vite forwards /api to Express, so the
// login cookie works without any cross-origin configuration.
//
// "npm run dev:phone" adds HTTPS with a self-signed certificate, because
// phones allow the camera only on a secure address.
export default defineConfig(({ mode }) => ({
  plugins: [react(), mode === 'phone' && basicSsl()],
  server: {
    port: 5173,
    strictPort: true,
    proxy: { '/api': process.env.API_URL || 'http://localhost:4000' },
  },
}));
