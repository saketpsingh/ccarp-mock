import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 127.0.0.1 (not "localhost") so we never resolve to an IPv6 listener of some other app.
  // Override with API_URL if the server runs on another port.
  server: { port: 5173, proxy: { '/api': process.env.API_URL || 'http://127.0.0.1:4000' } },
});
