// Flower Island multiplayer relay (WORK-182). Dependency-free: plain Node
// http. One process relays between the players in a room:
//
//   POST /room                 -> { code }                create a room
//   GET  /check?code=ABCD      -> { exists, players }    validate before join
//   GET  /stream?code=ABCD&name=Foe  (SSE)               receive events
//   POST /send { code, from, secret, data } -> relay to the room (fire and forget)
//
// SSE events: welcome { t, id, secret, players[] }, join { t, id, name },
// leave { t, id }, msg { t, from, data }. Clients keep their own state; the
// relay only moves bytes between participants. Each participant gets a
// private secret with its welcome; /send requires it, so the public ids in
// the roster cannot be used to forge someone else's sends. The same handler is mounted
// by scripts/multiplayer-server.mjs (standalone, cross-origin) and by the
// Vite dev middleware at /api/mp (same-origin in dev). connect strips the
// mount prefix, so req.url always starts at / here.

import { randomInt, randomBytes, randomUUID, timingSafeEqual } from 'node:crypto';
import { clientIp } from './clientIp.mjs';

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

// Constant-time compare so /send cannot be probed byte by byte.
function secretOk(expected, given) {
  const a = Buffer.from(String(expected ?? ''));
  const b = Buffer.from(String(given ?? ''));
  return a.length === b.length && a.length > 0 && timingSafeEqual(a, b);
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
 * Returns handle(req, res). Rooms hold active SSE participants.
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

  function logConnection(event, room, p) {
    console.log(JSON.stringify({
      event,
      clientIp: p.ip,
      playerName: p.name,
      roomId: room.logId,
      playerId: p.id,
    }));
  }

  function dropParticipant(room, p) {
    if (!room.players.has(p.id)) return; // already gone
    room.players.delete(p.id);
    logConnection('player.disconnected', room, p);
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
      rooms.set(code, { code, logId: randomUUID(), players: new Map(), emptyAt: Date.now() });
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
      const id = randomBytes(6).toString('hex'); // public, broadcast to the room
      const secret = randomBytes(16).toString('hex'); // private send credential
      const p = {
        id, secret, name: cleanName(url.searchParams.get('name')),
        ip: clientIp(req), res, sent: [],
      };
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
        secret, // only ever sent to this participant, never in a broadcast
        players: [...room.players.values()]
          .filter(other => other.id !== id)
          .map(other => ({ id: other.id, name: other.name })),
      });
      broadcast(room, { t: 'join', id, name: p.name }, id);
      logConnection('player.connected', room, p);
      res.on('close', () => dropParticipant(room, p));
      return;
    }

    if (path === '/send' && req.method === 'POST') {
      readBody(req).then(raw => {
        const body = JSON.parse(raw);
        const room = roomOf(body.code);
        if (!room) throw new Error('no game with that code');
        // Identify the sender by the participant id the stream registered and
        // require that participant's private secret, so knowing a public id
        // is not enough to send as someone else.
        const p = room.players.get(String(body.from ?? ''));
        if (!p) throw new Error('not in that game');
        if (!secretOk(p.secret, body.secret)) throw new Error('bad secret');
        const now = Date.now();
        p.sent = p.sent.filter(t => now - t < 1000);
        if (p.sent.length >= MSG_RATE) {
          // End the response, not just the message: an open response per
          // flood send would pile up pending connections.
          sendJson(res, 429, { error: 'too many sends' });
          return;
        }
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