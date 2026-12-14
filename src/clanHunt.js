import * as THREE from 'three';
import { befriend, feedClan, mood, roster } from './clan.js';

export const prey = {
  mouse: { name: 'Mouse', plural: 'mice', food: 64, game: 'mouse', colour: 0xa28a78 },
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
  return roster.filter(cat => cat.rank !== 'Kit')
    .sort((a, b) => priority(a.name) - priority(b.name)).slice(0, 3);
}

export function startPatrol(clan, cats) {
  if (clan.patrol) return false;
  clan.patrol = { cats, remaining: 24 };
  return true;
}

export function updatePatrol(clan, dt) {
  if (!clan.patrol) return '';
  clan.patrol.remaining -= dt;
  if (clan.patrol.remaining > 0) return '';
  const { cats } = clan.patrol;
  clan.patrol = null;
  for (const { name } of cats) befriend(clan.cats[name], 4);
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
        const feeling = mood(clan.cats[cat.name]);
        marker.visible = feeling === 'Hungry' || feeling === 'Thirsty';
      }
    },
  };
}
