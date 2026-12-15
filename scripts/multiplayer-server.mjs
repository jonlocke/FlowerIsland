// Standalone Flower Island multiplayer relay (WORK-182). Run it on the machine
// that hosts the game (or any machine friends can reach):
//
//   npm run multiplayer                    # 127.0.0.1:8790, this PC only
//   npm run multiplayer -- --host 0.0.0.0  # LAN: friends on the same Wi-Fi
//
// Friends open the game, tick "Play with friends", and put this server's
// address in "Server address" on the splash (the game remembers it). The Vite
// dev server also mounts the same relay at /api/mp for same-origin dev play.

import { createServer } from 'node:http';
import { createMpRelay } from './mpRelay.mjs';

const args = process.argv.slice(2);
const flag = name => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1] : undefined;
};

const port = Number(flag('port') ?? process.env.MP_PORT ?? 8790);
const host = flag('host') ?? process.env.MP_HOST ?? '127.0.0.1';
if (!Number.isInteger(port) || port <= 0 || port > 65535) {
  console.error(`bad port: ${flag('port')}`);
  process.exit(1);
}

const relay = createMpRelay();
const server = createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  relay(req, res);
});

server.listen(port, host, () => {
  console.log(`Flower Island multiplayer relay on http://${host}:${port}`);
  if (host === '127.0.0.1') {
    console.log('Only this PC can join. For LAN friends: npm run multiplayer -- --host 0.0.0.0');
  }
});