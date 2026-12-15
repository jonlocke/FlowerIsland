// Flower Island multiplayer relay (WORK-182). Dependency-free: plain Node
// http. One process relays between the players in a room:
//
//   POST /room                 -> { code }                create a room
//   GET  /check?code=ABCD      -> { exists, players }    validate before join
//   GET  /stream?code=ABCD&name=Foe  (SSE)               receive events
//   POST /send { code, data }  -> relay data to the room (fire and forget)
//
// SSE events: welcome { t, id, players[] }, join { t, id, name },
// leave { t, id }, msg { t, from, data }. Clients keep their own state; the
// relay only moves bytes between participants. The same handler is mounted
// by scripts/multiplayer-server.mjs (standalone, cross-origin) and by the
// Vite dev middleware at /api/mp (same-origin in dev). connect strips the
// mount prefix, so req.url always starts at / here.

import { randomInt, randomBytes } from 'node:crypto';

// Unambiguous join codes (no O/0, I/1, L...): easy to read out to a friend.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LEN = 4;
const MAX_PLAYERS = 8;          // per room
const MAX_ROOMS = 512;          // relay-wide; oldest empty rooms go first
const ROOM_TTL_MS = 10 * 60 * 1000; // empty rooms die after this
const MAX_BODY = 4096;          // JSON bodies
const MSG_RATE = 40;            // messages per participant per second
const NAME_MAX = 24;
const PING_MS = 20 * 1000;      // SSE comment so proxies keep the socket open

function makeCode(rooms) {
  for (let tries = 0; tries < 64; tries++) {
    let code = '';
    for (let i = 0; i < CODE_LEN; i++) {
      code += CODE_ALPHABET[randomInt(CODE_ALPHABET.length)];
    }
    if (!rooms.has(code)) return code;
  }
  return null; // astronomically unlikely; caller treats as busy
}

function cleanName(value, fallback = 'Friend') {
  const name = String(value ?? '').replace(/[\u0000-\u001f\u007f]/g, '').trim();
  return name.slice(0, NAME_MAX) || fallback;
}

function sendJson(res, status, obj) {
  const body = JSON.stringify(obj);
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(body);
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(new Error('body too large'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

/**
 * Returns handle(req, res). A room is { code, players: Map<id, participant> }
 * where a participant is { id, name, res (SSE response), sent: number[] }.
 */
export function createMpRelay() {
  const rooms = new Map();

  function sseWrite(res, obj) {
    res.write(`data: ${JSON.stringify(obj)}\n\n`);
  }

  function roomOf(code) {
    const key = String(code ?? '').trim().toUpperCase();
    return /^[A-Z0-9]+$/.test(key) && key.length === CODE_LEN ? rooms.get(key) : undefined;
  }

  function broadcast(room, obj, exceptId) {
    for (const p of room.players.values()) {
      if (p.id !== exceptId) sseWrite(p.res, obj);
    }
  }

  function dropParticipant(room, p) {
    if (!room.players.has(p.id)) return; // already gone
    room.players.delete(p.id);
    clearInterval(p.ping);
    broadcast(room, { t: 'leave', id: p.id }, p.id);
    if (room.players.size === 0) room.emptyAt = room.emptyAt ?? Date.now();
  }

  // Empty rooms expire; if the relay is full, evict the oldest empty rooms.
  const sweeper = setInterval(() => {
    const now = Date.now();
    for (const [code, room] of rooms) {
      if (room.players.size === 0 && now - (room.emptyAt ?? now) > ROOM_TTL_MS) {
        rooms.delete(code);
      }
    }
    if (rooms.size > MAX_ROOMS) {
      const empties = [...rooms.entries()]
        .filter(([, r]) => r.players.size === 0)
        .sort((a, b) => (a[1].emptyAt ?? 0) - (b[1].emptyAt ?? 0));
      for (const [code] of empties.slice(0, rooms.size - MAX_ROOMS + 1)) rooms.delete(code);
    }
  }, 60 * 1000);
  sweeper.unref?.();

  return function handle(req, res) {
    const url = new URL(req.url, 'http://relay.local');
    const path = url.pathname;

    if (req.method === 'OPTIONS') { // CORS preflight for the standalone server
      res.writeHead(204);
      res.end();
      return;
    }

    if (path === '/health') {
      sendJson(res, 200, { ok: true, rooms: rooms.size });
      return;
    }

    if (path === '/room' && req.method === 'POST') {
      const code = makeCode(rooms);
      if (!code) {
        sendJson(res, 503, { error: 'relay busy, try again' });
        return;
      }
      rooms.set(code, { code, players: new Map(), emptyAt: Date.now() });
      sendJson(res, 201, { code });
      return;
    }

    if (path === '/check' && req.method === 'GET') {
      const room = roomOf(url.searchParams.get('code'));
      sendJson(res, 200, { exists: !!room, players: room ? room.players.size : 0 });
      return;
    }

    if (path === '/stream' && req.method === 'GET') {
      const room = roomOf(url.searchParams.get('code'));
      if (!room) {
        sendJson(res, 404, { error: 'no game with that code' });
        return;
      }
      if (room.players.size >= MAX_PLAYERS) {
        sendJson(res, 409, { error: 'that game is full' });
        return;
      }
      const id = randomBytes(6).toString('hex'); // unguessable: /send trusts `from`
      const p = { id, name: cleanName(url.searchParams.get('name')), res, sent: [] };
      room.players.set(id, p);
      room.emptyAt = null;
      res.writeHead(200, {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
        'X-Accel-Buffering': 'no',
      });
      p.ping = setInterval(() => res.write(': ping\n\n'), PING_MS);
      p.ping.unref?.();
      sseWrite(res, {
        t: 'welcome',
        id,
        players: [...room.players.values()]
          .filter(other => other.id !== id)
          .map(other => ({ id: other.id, name: other.name })),
      });
      broadcast(room, { t: 'join', id, name: p.name }, id);
      req.on('close', () => dropParticipant(room, p));
      return;
    }

    if (path === '/send' && req.method === 'POST') {
      readBody(req).then(raw => {
        const body = JSON.parse(raw);
        const room = roomOf(body.code);
        if (!room) throw new Error('no game with that code');
        // Identify the sender by the participant id the stream registered;
        // clients include it on every send.
        const p = room.players.get(String(body.from ?? ''));
        if (!p) throw new Error('not in that game');
        const now = Date.now();
        p.sent = p.sent.filter(t => now - t < 1000);
        if (p.sent.length >= MSG_RATE) return; // silently drop floods
        p.sent.push(now);
        const data = body.data;
        if (!data || typeof data !== 'object' || !data.t || typeof data.t !== 'string') {
          throw new Error('bad data');
        }
        broadcast(room, { t: 'msg', from: p.id, data }, p.id);
        sendJson(res, 200, { ok: true });
      }).catch(err => sendJson(res, 400, { error: err.message }));
      return;
    }

    sendJson(res, 404, { error: 'unknown endpoint' });
  };
}