// Optional multiplayer for Flower Island (WORK-182). One player hosts and
// gets a 4-letter code to share; friends join with that code and see each
// other as cats with name tags. There is no world editing to sync - the game
// is presence only: positions, names, join/leave.
//
// Transport is a small dependency-free HTTP relay (scripts/mpRelay.mjs):
// SSE downlink for events, POST uplink for positions. In dev the relay is
// mounted by Vite at /api/mp (same origin); for a built game run
// `npm run multiplayer` and put its address in the Server address field.
// The relay address is a setting, never hard-coded, so multiplayer can move
// to a hosted server later.

import * as THREE from 'three';
import { createPlayerCat } from './cat.js';

const SERVER_URL_KEY = 'flower-island-mp-server';
const NAME_KEY = 'flower-island-mp-name';
const SEND_EVERY = 1 / 8;        // position updates per second
const STALE_MS = 60 * 1000;      // drop a friend nobody has heard from

export function defaultServerUrl() {
  // Dev uses Vite middleware; the Docker production server mounts the same
  // relay on this origin, so both hosts and LAN guests use the game URL.
  return `${location.origin}/api/mp/`;
}

export function getServerUrl() {
  const saved = localStorage.getItem(SERVER_URL_KEY);
  // The old production default pointed at a relay that Docker did not run.
  // Treat it as unset so existing browsers migrate to the same-origin relay.
  if (!saved || saved.replace(/\/+$/, '') === 'http://127.0.0.1:8790') return defaultServerUrl();
  return saved;
}

export function setServerUrl(url) {
  const clean = String(url ?? '').trim().replace(/\/+$/, '');
  if (!/^https?:\/\//i.test(clean)) throw new Error('Server address must start with http:// or https://');
  localStorage.setItem(SERVER_URL_KEY, clean + '/');
}

export function getSavedName() {
  return localStorage.getItem(NAME_KEY) || '';
}

export function saveName(name) {
  localStorage.setItem(NAME_KEY, String(name ?? '').trim().slice(0, 24));
}

// A stable coat colour per name, so a friend's cat looks the same every time.
function paletteFor(name) {
  let hash = 0;
  for (const ch of String(name)) hash = (hash * 31 + ch.codePointAt(0)) >>> 0;
  const hue = (hash % 360) / 360;
  const fur = new THREE.Color().setHSL(hue, 0.45, 0.52).getHex();
  const belly = new THREE.Color().setHSL(hue, 0.3, 0.85).getHex();
  const eye = new THREE.Color().setHSL((hue + 0.35) % 1, 0.5, 0.4).getHex();
  return { fur, belly, eye };
}

function nameSprite(name) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20, 30, 40, 0.9)';
  ctx.strokeText(name, 128, 32);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(name, 128, 32);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({
    map: texture, transparent: true, depthWrite: false,
  }));
  sprite.scale.set(1.7, 0.425, 1);
  sprite.position.set(0, 1.75, 0);
  return sprite;
}

/**
 * createMultiplayer({ scene, onStatus, onEvent })
 *
 * onStatus(text, info) - UI status line; info carries { active, role, code,
 * connected, players } for the HUD chip.
 * onEvent(text) - join/leave lines to show in the game.
 *
 * update(dt, local) runs every frame from the main loop with
 * { x, y, z, yaw, run, grounded, world }; it sends our position at 8 Hz and
 * animates everyone else's cat.
 */
export function createMultiplayer({ scene, onStatus = () => {}, onEvent = () => {} }) {
  const avatarRoot = new THREE.Group();
  avatarRoot.name = 'mp-avatars';
  scene.add(avatarRoot);

  let active = false;
  let role = null;            // 'host' | 'join'
  let code = '';
  let myId = '';
  let mySecret = '';          // send credential from welcome; never broadcast
  let myName = '';
  let sessionBase = '';       // relay URL pinned for this session (see connect)
  let es = null;
  let connected = false;
  let sendAccum = 0;
  let lastLocal = null;
  const avatars = new Map();  // id -> { name, cat, target, run, grounded, world, idle, lastSeen }
  const names = new Map();    // id -> name, kept for friends we stale-drop then see again

  function status(text, extra = {}) {
    onStatus(text, {
      active, role, code, connected,
      players: avatars.size + (active ? 1 : 0),
      ...extra,
    });
  }

  function spawnAvatar(id, name) {
    names.set(id, name);
    if (avatars.has(id)) return avatars.get(id);
    const cat = createPlayerCat(paletteFor(name));
    const sprite = nameSprite(name);
    cat.group.add(sprite);
    const spawn = lastLocal
      ? { x: lastLocal.x + (Math.random() - 0.5) * 2.4, y: lastLocal.y, z: lastLocal.z + (Math.random() - 0.5) * 2.4 }
      : { x: 16, y: 3, z: 16 };
    cat.group.position.set(spawn.x, spawn.y, spawn.z);
    avatarRoot.add(cat.group);
    const avatar = {
      name, cat,
      target: new THREE.Vector3(spawn.x, spawn.y, spawn.z),
      yaw: 0, run: false, grounded: true, world: lastLocal?.world ?? 'blender',
      idle: 0, lastSeen: Date.now(),
    };
    avatars.set(id, avatar);
    return avatar;
  }

  function removeAvatar(id) {
    const avatar = avatars.get(id);
    if (!avatar) return;
    avatars.delete(id);
    avatarRoot.remove(avatar.cat.group);
    avatar.cat.group.traverse(obj => {
      if (obj.material && obj.material !== undefined) obj.material.dispose?.();
    });
  }

  function clearAll() {
    for (const id of [...avatars.keys()]) removeAvatar(id);
  }

  function stop(quiet = false) {
    es?.close();
    es = null;
    active = false;
    role = null;
    code = '';
    myId = '';
    mySecret = '';
    sessionBase = '';
    connected = false;
    clearAll();
    names.clear();
    if (!quiet) status('Multiplayer is off.');
  }

  function connect(newCode, name, newRole, base) {
    stop(true);
    active = true;
    role = newRole;
    code = newCode;
    myName = name;
    saveName(name);
    // Pin the relay URL host()/join() captured for this session and use it
    // for the stream and every outgoing message, so saving a different
    // server address mid-game cannot split the two between relays. The new
    // address takes effect on the next host/join, as the Save button says.
    sessionBase = base;
    es = new EventSource(
      `${sessionBase}stream?code=${encodeURIComponent(code)}&name=${encodeURIComponent(name)}`,
    );
    es.onopen = () => {
      connected = true;
      status(role === 'host'
        ? `Hosting. Share code ${code} with your friend.`
        : `Joined game ${code}.`, { connected: true });
    };
    es.onerror = () => {
      connected = false;
      status('Connection lost - reconnecting…', { connected: false });
    };
    es.onmessage = event => {
      let msg;
      try { msg = JSON.parse(event.data); } catch { return; }
      if (msg.t === 'welcome') {
        myId = msg.id;
        mySecret = msg.secret ?? '';
        const seen = new Set();
        for (const p of msg.players ?? []) {
          seen.add(p.id);
          spawnAvatar(p.id, p.name);
        }
        for (const id of [...avatars.keys()]) if (!seen.has(id)) removeAvatar(id);
        status(role === 'host'
          ? `Hosting. Share code ${code} with your friend.`
          : `Joined game ${code}.`, { connected });
      } else if (msg.t === 'join') {
        spawnAvatar(msg.id, msg.name);
        onEvent(`${msg.name} joined the island!`);
      } else if (msg.t === 'leave') {
        const avatar = avatars.get(msg.id);
        removeAvatar(msg.id);
        if (avatar) onEvent(`${avatar.name} left the island.`);
      } else if (msg.t === 'msg' && msg.data?.t === 'pos') {
        const d = msg.data;
        let avatar = avatars.get(msg.from);
        if (!avatar && names.has(msg.from)) {
          // Friend we dropped as stale but are still connected: bring them back.
          avatar = spawnAvatar(msg.from, names.get(msg.from));
        }
        if (!avatar) return; // never seen this friend; wait for the roster
        avatar.target.set(d.x, d.y, d.z);
        avatar.yaw = d.yaw ?? avatar.yaw;
        avatar.run = !!d.run;
        avatar.grounded = d.g !== false;
        avatar.world = d.w ?? avatar.world;
        avatar.lastSeen = Date.now();
      }
    };
  }

  async function post(path, body, base = sessionBase) {
    const res = await fetch(`${base}${path}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      keepalive: true,
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(json.error || `relay said ${res.status}`);
    return json;
  }

  async function host(name) {
    const base = getServerUrl(); // captured once; the session stays on it
    status('Creating a game…');
    const json = await post('room', {}, base);
    connect(json.code, name, 'host', base);
  }

  async function join(codeInput, name) {
    const clean = String(codeInput ?? '').trim().toUpperCase();
    if (!/^[A-Z0-9]{4}$/.test(clean)) throw new Error('Codes are 4 characters, like K7PQ');
    const base = getServerUrl(); // captured once; the session stays on it
    status('Looking for that game…');
    const check = await fetch(`${base}check?code=${encodeURIComponent(clean)}`)
      .then(r => r.json()).catch(() => ({ exists: false }));
    if (!check.exists) throw new Error(`No game with code ${clean} - ask your friend for a fresh one`);
    connect(clean, name, 'join', base);
  }

  function sendPos(local) {
    if (!active || !connected || !myId) return;
    post('send', {
      code,
      from: myId,
      secret: mySecret,
      data: {
        t: 'pos',
        x: +local.x.toFixed(2), y: +local.y.toFixed(2), z: +local.z.toFixed(2),
        yaw: +local.yaw.toFixed(2), run: !!local.run, g: local.grounded !== false,
        w: local.world,
      },
    }).catch(() => { /* the relay blip will show up as onerror */ });
  }

  function update(dt, local) {
    lastLocal = local;
    if (!active) return;
    sendAccum += dt;
    if (sendAccum >= SEND_EVERY) {
      sendAccum = 0;
      sendPos(local);
    }
    const now = Date.now();
    for (const [id, avatar] of avatars) {
      if (now - avatar.lastSeen > STALE_MS) {
        removeAvatar(id);
        continue;
      }
      const pos = avatar.cat.group.position;
      pos.x = THREE.MathUtils.damp(pos.x, avatar.target.x, 8, dt);
      pos.y = THREE.MathUtils.damp(pos.y, avatar.target.y, 10, dt);
      pos.z = THREE.MathUtils.damp(pos.z, avatar.target.z, 8, dt);
      const moved = pos.distanceTo(avatar.target);
      const speed = moved > 0.004 ? Math.min(6, moved / Math.max(dt, 0.001)) : 0;
      avatar.idle = speed > 0.1 ? 0 : avatar.idle + dt;
      // Yaw takes the short way round.
      let dyaw = (avatar.yaw - avatar.cat.group.rotation.y) % (Math.PI * 2);
      if (dyaw > Math.PI) dyaw -= Math.PI * 2;
      if (dyaw < -Math.PI) dyaw += Math.PI * 2;
      avatar.cat.group.rotation.y += dyaw * Math.min(1, dt * 10);
      avatar.cat.group.visible = avatar.world === local.world;
      avatar.cat.update(dt, {
        x: pos.x, z: pos.z, feetY: pos.y, yaw: avatar.cat.group.rotation.y,
        speed, running: avatar.run, onGround: avatar.grounded,
        idleTime: avatar.idle,
      });
    }
  }

  return {
    host, join, stop, update,
    get active() { return active; },
    get role() { return role; },
    get code() { return code; },
    get connected() { return connected; },
    get playerCount() { return avatars.size + (active ? 1 : 0); },
  };
}
