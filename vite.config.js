import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '0.0.0.0', // reachable from Windows via http://localhost:5173
    port: 5173,
    strictPort: true,
  },
});
