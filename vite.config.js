import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '127.0.0.1', // loopback only: no Windows Firewall prompt, not reachable from the LAN
    port: 5173,
    strictPort: true,
  },
});
