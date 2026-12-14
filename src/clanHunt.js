import * as THREE from 'three';
import { befriend, canHunt, feedClan, LIKES, NEEDS, roster } from './clan.js';

export const prey = {
  mouse: { name: 'Mouse', plural: 'mice', food: 64, game: 'mouse', colour: 0xa28a78, model: [
    [0xa28a78, 0, 0, 0, 0.27, 0.14, 0.16], [0xc0a592, 0.16, 0.04, 0, 0.13, 0.12, 0.13],
    [0xd49489, 0.14, 0.13, 0.06, 0.06, 0.07, 0.05], [0x9d716b, -0.22, -0.03, 0, 0.25, 0.035, 0.04],
  ] },
  bird: { name: 'Bird', plural: 'birds', food: 72, game: 'bird', colour: 0xa87645, model: [
    [0xa87645, 0, 0, 0, 0.24, 0.17, 0.15], [0x683c36, 0.10, 0.10, 0, 0.12, 0.12, 0.12],
    [0xe9b555, 0.19, 0.09, 0, 0.07, 0.045, 0.05], [0x6e5245, -0.16, 0.03, 0, 0.15, 0.06, 0.1],
  ] },
  fish: { name: 'Fish', plural: 'fish', food: 67, game: 'fish', colour: 0x8ebdc8, model: [
    [0x8ebdc8, 0, 0, 0, 0.28, 0.11, 0.095], [0x47788b, -0.17, 0, 0, 0.09, 0.15, 0.045],
    [0x233c41, 0.09, 0.024, 0.05, 0.035, 0.035, 0.02],
  ] },
  rabbit: { name: 'Rabbit', plural: 'rabbits', food: 80, game: 'rabbit', colour: 0xab9b7a, model: [
    [0xab9b7a, -0.13, 0, 0, 0.30, 0.22, 0.18], [0xb6a783, 0.13, 0.07, 0, 0.18, 0.18, 0.15],
    [0xc7b39a, 0.09, 0.23, 0.04, 0.06, 0.23, 0.06], [0xf0e6cc, -0.28, 0.07, 0, 0.085, 0.10, 0.10],
  ] },
  squirrel: { name: 'Squirrel', plural: 'squirrels', food: 70, game: 'squirrel', colour: 0xaf673d, model: [
    [0xa95832, 0, 0, 0, 0.25, 0.16, 0.15], [0xc58251, 0.14, 0.10, 0, 0.14, 0.13, 0.13],
    [0x99502e, -0.23, 0.13, 0, 0.13, 0.35, 0.13], [0x7c412c, 0.14, 0.19, 0, 0.06, 0.07, 0.07],
  ] },
  vole: { name: 'Vole', plural: 'voles', food: 62, game: 'vole', colour: 0x775847, model: [
    [0x775847, -0.045, 0, 0, 0.30, 0.16, 0.19], [0x967662, 0.13, 0.04, 0, 0.14, 0.13, 0.14],
    [0x503d32, 0.13, 0.115, 0.05, 0.055, 0.05, 0.045], [0x463933, 0.2, 0.025, 0.04, 0.04, 0.04, 0.08],
  ] },
  frog: { name: 'Frog', plural: 'frogs', food: 65, game: 'frog', colour: 0x749e4c, model: [
    [0x749e4c, -0.03, 0, 0, 0.28, 0.14, 0.19], [0x9eb05d, 0.1, 0.04, 0, 0.19, 0.11, 0.19],
    [0xc1bb68, 0.15, 0.12, 0.06, 0.07, 0.06, 0.07], [0x446f40, -0.11, -0.02, 0.12, 0.16, 0.07, 0.1],
  ] },
  shrew: { name: 'Shrew', plural: 'shrews', food: 60, game: 'shrew', colour: 0x685a52, model: [
    [0x685a52, -0.04, 0, 0, 0.27, 0.12, 0.14], [0x876e60, 0.12, 0.015, 0, 0.12, 0.10, 0.09],
    [0xac8879, 0.20, 0.003, 0, 0.08, 0.04, 0.05], [0x67524a, -0.24, -0.03, 0, 0.15, 0.03, 0.03],
  ] },
};

export function addCatch(clan, caught) {
  const names = [];
  for (const [id, count] of Object.entries(caught)) {
    if (!Object.hasOwn(prey, id) || count <= 0) continue;
    clan.food[id] = Math.min(99, (clan.food[id] ?? 0) + count);
    names.push(`${count} ${count === 1 ? prey[id].name.toLowerCase() : prey[id].plural}`);
  }
  feedClan(clan, prey);
  return names.join(', ');
}

export function patrolCats(clan, preferred) {
  const priority = name => name === preferred ? -101 : clan.cats[name].hunger;
  return roster.filter(canHunt)
    .sort((a, b) => priority(a.name) - priority(b.name)).slice(0, 3);
}

export function startPatrol(clan, cats) {
  if (clan.patrol) return false;
  const started = performance.now();
  clan.patrol = { cats, started, deadline: started + 24000 };
  return true;
}

export function updatePatrol(clan, now = performance.now()) {
  if (!clan.patrol || now < clan.patrol.deadline) return '';
  const { cats } = clan.patrol;
  clan.patrol = null;
  for (const { name } of cats) befriend(clan.cats[name], LIKES.sentPatrol);
  return `${cats[0].name} is back with ${addCatch(clan, { mouse: 4 })} for the fresh-kill pile!`;
}

export function createClanProps(cats, nursery) {
  const geometry = new THREE.BoxGeometry();
  const pile = new THREE.Group();
  const material = new THREE.MeshLambertMaterial({ color: prey.mouse.colour });
  const leaf = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color: 0x73643b }));
  leaf.scale.set(0.88, 0.06, 0.64);
  leaf.raycast = () => {};
  pile.add(leaf);
  const pieces = Array.from({ length: 8 }, (_, i) => {
    const piece = new THREE.Mesh(geometry, material);
    piece.scale.set(0.22, 0.13, 0.13);
    piece.position.set((i % 3 - 1) * 0.23, 0.09 + Math.floor(i / 6) * 0.13, Math.floor(i / 3) % 2 * 0.22 - 0.1);
    piece.rotation.y = i * 0.4;
    piece.raycast = leaf.raycast;
    pile.add(piece);
    return piece;
  });
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 64;
  const paint = canvas.getContext('2d');
  paint.fillStyle = '#61432c';
  paint.beginPath();
  paint.arc(32, 32, 27, 0, Math.PI * 2);
  paint.fill();
  paint.font = 'bold 44px sans-serif';
  paint.textAlign = 'center';
  paint.fillStyle = '#ffda86';
  paint.fillText('!', 32, 48);
  const warning = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(canvas), depthWrite: false });
  const markers = cats.map(cat => {
    const marker = new THREE.Sprite(warning);
    marker.position.y = 1.12;
    marker.scale.setScalar(0.27);
    marker.visible = false;
    marker.raycast = () => {};
    cat.group.add(marker);
    return { cat, marker };
  });
  return {
    update(clan, ground) {
      if (nursery && !pile.parent) {
        nursery.parent.add(pile);
        const { x, y, z } = nursery.position;
        pile.position.set(x + 2, ground(x + 2, z + 1.4) ?? y, z + 1.4);
      }
      const count = Object.values(clan.food).reduce((sum, value) => sum + value, 0);
      pieces.forEach((piece, i) => { piece.visible = i < count; });
      for (const { cat, marker } of markers) {
        const { hunger, thirst } = clan.cats[cat.name];
        marker.visible = hunger <= NEEDS.low || thirst <= NEEDS.low;
      }
    },
  };
}
