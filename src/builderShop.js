import * as THREE from 'three';
import { makeBox } from './flowerTown.js';
import { SAVE_KEYS } from './saveGame.js';

const SHOP = [
  ['lights', 'Runway lights', 150], ['windsock', 'Windsock', 80],
  ['paint', 'Hangar paint colours', 200], ['tower', 'Control tower upgrade', 500],
];
const PAINTS = new Map([['Sky blue', 0x7698b0], ['Sunny yellow', 0xedbf57],
  ['Flower pink', 0xdf91b0], ['Classic red', 0xab4b49]]);

export function createBuilderShop(storage, wallet, root, hangar) {
  let saved = {};
  try { saved = JSON.parse(storage?.getItem(SAVE_KEYS.buildersYard) ?? '{}') ?? {}; }
  catch { /* Optional storage. */ }
  const owned = new Set(Array.isArray(saved.owned) ? saved.owned : []);
  let paint = PAINTS.has(saved.paint) ? saved.paint : 'Sky blue';
  hangar.paint(PAINTS.get(paint));
  const lights = new THREE.Group();
  const windsock = new THREE.Group();
  const tower = new THREE.Group();
  const outerLights = new THREE.Group();
  const lenses = [];
  for (let x = -26; x <= 26; x += 2.6) for (const z of [-1.7, 1.7]) {
    const light = makeBox(Math.abs(x) > 13 ? outerLights : lights, x, 3.23, z, 0.12, 0.13, 0.12, 0xa5ddff);
    light.material.emissive.setHex(0x75b5ed);
    lenses.push(light.material);
  }
  lights.add(outerLights);
  windsock.position.set(-5, 3.03, -3.7);
  makeBox(windsock, 0, 1.53, 0, 0.08, 3.06, 0.08, 0x727276);
  const sock = new THREE.Group();
  sock.position.y = 2.91;
  for (let i = 0; i < 5; i++) {
    makeBox(sock, 0.14 + i * 0.22, -i * 0.046, 0, 0.23, 0.27 - i * 0.037,
      0.3 - i * 0.039, i % 2 ? 0xffefe4 : 0xcd3e42);
  }
  windsock.add(sock);
  tower.position.set(6.6, 10.1, 13.8);
  const glass = makeBox(tower, 0, 0.1, 0, 1.6, 0.73, 1.6, 0x8ad3e8);
  glass.material.transparent = true;
  glass.material.opacity = 0.6;
  makeBox(tower, 0, 0.49, 0, 1.83, 0.12, 1.83, 0x476478);
  makeBox(tower, -0.73, 0.88, 0, 0.04, 0.75, 0.04, 0x454a52);
  makeBox(tower, -0.51, 1.16, 0, 0.43, 0.22, 0.025, 0xe49354);
  const beacon = makeBox(tower, 0, 0.68, 0, 0.27, 0.17, 0.16, 0xffd151);
  beacon.material.emissive.setHex(0xffbb30);

  function persist() {
    try { storage?.setItem(SAVE_KEYS.buildersYard, JSON.stringify({ owned: [...owned], paint })); }
    catch { /* Purchases still apply to this session. */ }
  }

  function options() {
    const result = SHOP.map(([id, name, price]) => ({
      label: `${name} - ${owned.has(id) ? 'Owned' : `${price} credits`}`,
      reply() {
        if (owned.has(id)) return 'You already own that upgrade, pilot.';
        const short = price - wallet.coins;
        if (short > 0) return `You need ${short} more credits for this upgrade.`;
        wallet.coins -= price;
        owned.add(id);
        persist();
        return 'Lovely choice. Your upgrade is ready!';
      },
    }));
    if (owned.has('paint')) for (const [name, color] of PAINTS) result.push({
      label: `Paint - ${name}`,
      reply() {
        paint = name;
        hangar.paint(color);
        persist();
        return `Your hangar is now ${paint.toLowerCase()}.`;
      },
    });
    return result;
  }

  function update(time, night, extended) {
    for (const [id, object] of Object.entries({ lights, windsock, tower })) {
      if (owned.has(id) && object.parent !== root) root.add(object);
    }
    outerLights.visible = extended;
    for (const lens of lenses) lens.emissiveIntensity = night * 1.5;
    sock.rotation.y = Math.sin(time * 0.8) * 0.45;
    sock.rotation.z = Math.sin(time * 2.2) * 0.09;
    beacon.rotation.y = time * 3;
    beacon.material.emissiveIntensity = night * 2;
  }
  return { options, update, get state() { return { owned: [...owned], paint }; } };
}
