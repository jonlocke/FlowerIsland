import { defineConfig } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMpRelay } from './scripts/mpRelay.mjs';

const host = '127.0.0.1';
const allowedHosts = ['.ts.net'];

// [WORK-180] Dev-only feedback endpoint, in the spirit of Demolish's
// /api/feedback server. POSTs are validated and appended as JSON lines to
// feedback/feedback.jsonl next to this file; the folder is gitignored so
// submitted notes are never committed. Read them with `npm run feedback`.
function feedbackApi() {
  const file = fileURLToPath(new URL('feedback/feedback.jsonl', import.meta.url));
  return {
    name: 'flower-island-feedback',
    configureServer(server) {
      server.middlewares.use('/api/feedback', (req, res) => {
        const end = code => { res.statusCode = code; res.end(); };
        if (req.method !== 'POST') return end(404);
        let body = '';
        let tooBig = false;
        req.setEncoding('utf8');
        req.on('data', chunk => {
          if (!tooBig) body += chunk;
          if (body.length > 5000) tooBig = true;
        });
        req.on('end', () => {
          if (tooBig) return end(413);
          try {
            const data = JSON.parse(body);
            const entry = { timestamp: new Date().toISOString() };
            for (const [key, max] of Object.entries({
              name: 32, category: 8, message: 1200, contact: 100,
            })) {
              const value = data[key] ?? '';
              if (typeof value !== 'string' || value.length > max) return end(400);
              entry[key] = value.trim();
            }
            if (!entry.message || !['bug', 'idea', 'praise'].includes(entry.category)) return end(400);
            fs.mkdirSync(path.dirname(file), { recursive: true });
            fs.appendFileSync(file, JSON.stringify(entry) + '\n');
            end(201);
          } catch {
            end(400);
          }
        });
      });
    },
  };
}

// [WORK-182] Multiplayer relay mounted at /api/mp during dev, so the game is
// same-origin and LAN friends (vite --host) need no extra server. The
// standalone scripts/multiplayer-server.mjs runs the same relay for builds.
function multiplayerApi() {
  const relay = createMpRelay();
  return {
    name: 'flower-island-multiplayer',
    configureServer(server) {
      server.middlewares.use('/api/mp', (req, res) => relay(req, res));
    },
  };
}

export default defineConfig({
  plugins: [feedbackApi(), multiplayerApi()],
  server: {
    host, // Local by default. Pass --host for LAN access.
    allowedHosts,
    port: 5173,
    strictPort: true,
  },
  preview: { host, allowedHosts },
});