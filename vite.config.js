import { defineConfig } from 'vite';

const host = '127.0.0.1';
const allowedHosts = ['.ts.net'];

export default defineConfig({
  server: {
    host, // Local by default. Pass --host for LAN access.
    allowedHosts,
    port: 5173,
    strictPort: true,
  },
  preview: { host, allowedHosts },
});
