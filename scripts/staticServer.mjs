// Dependency-free static file server for the production build (WORK-205).
// Serves dist/ with Node built-ins only, so the Docker runtime image needs no
// packages. Binds to GAME_BIND_ADDRESS (default 0.0.0.0) on port 5176.

import { createServer } from 'node:http';
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createMpRelay } from './mpRelay.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const PORT = 5176;
const BIND = process.env.GAME_BIND_ADDRESS || '0.0.0.0';
const MULTIPLAYER_PREFIX = '/api/mp';
const multiplayer = createMpRelay();

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.glb': 'model/gltf-binary',
  '.gltf': 'model/gltf+json',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.wasm': 'application/wasm',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
  '.txt': 'text/plain; charset=utf-8',
};

// Map a URL pathname to a file inside ROOT, or null for anything that escapes
// ROOT (path traversal) or cannot be decoded.
function resolveFile(pathname) {
  try {
    const root = path.resolve(ROOT);
    const file = path.resolve(root, '.' + decodeURIComponent(pathname));
    return file === root || file.startsWith(root + path.sep) ? file : null;
  } catch {
    return null;
  }
}

const server = createServer(async (req, res) => {
  let requestUrl;
  const text = (code, message) => {
    res.writeHead(code, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(req.method === 'HEAD' ? undefined : message);
    console.log(`${req.method} ${requestUrl?.pathname ?? "(invalid URL)"} -> ${code}`);
  };
  try {
    requestUrl = new URL(req.url, 'http://localhost');
  } catch {
    return text(400, 'Bad request\n');
  }
  if (requestUrl.pathname === MULTIPLAYER_PREFIX || requestUrl.pathname.startsWith(MULTIPLAYER_PREFIX + '/')) {
    requestUrl.pathname = requestUrl.pathname.slice(MULTIPLAYER_PREFIX.length) || '/';
    req.url = requestUrl.pathname + requestUrl.search;
    try {
      new URL(req.url, 'http://relay.local');
    } catch {
      return text(400, 'Bad request\n');
    }
    multiplayer(req, res);
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8', Allow: 'GET, HEAD' });
    res.end(req.method === 'HEAD' ? undefined : 'Method not allowed\n');
    console.log(`${req.method} ${requestUrl.pathname} -> 405`);
    return;
  }
  try {
    const { pathname } = requestUrl;
    let file = resolveFile(pathname);
    if (!file) return text(404, 'Not found\n');
    let info = await stat(file);
    if (info.isDirectory()) {
      if (pathname !== '/') return text(404, 'Not found\n');
      file = path.join(file, 'index.html');
      info = await stat(file);
    }
    res.writeHead(200, {
      'Content-Type': TYPES[path.extname(file).toLowerCase()] || 'application/octet-stream',
      'Content-Length': info.size,
    });
    console.log(`${req.method} ${pathname} -> 200`);
    if (req.method === 'HEAD') return res.end();
    const stream = createReadStream(file);
    stream.on('error', () => res.destroy());
    // A client that disconnects mid-download closes the response; destroy the
    // source stream too, or its file descriptor stays open until GC
    // (Codex review of WORK-205).
    res.on('close', () => stream.destroy());
    stream.pipe(res);
  } catch {
    text(404, 'Not found\n');
  }
});

server.on('error', err => {
  console.error(`Static server failed: ${err.message}`);
  process.exit(1);
});

server.listen(PORT, BIND, () => {
  console.log(`Flower Island static server on http://${BIND}:${PORT} serving ${path.resolve(ROOT)}`);
});
