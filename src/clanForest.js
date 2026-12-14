import * as THREE from 'three';
import { townSign } from './buildingKit.js';
import { createClanCat } from './cat.js';
import { befriend, roster } from './clan.js';
import { prey } from './clanHunt.js';
import { expansionSurfaceHeight as ground } from './islandExpansion.js';

export const trailhead = { x: 45, y: ground(45, -100), z: -100 };
const sites = [
  ['mouse', 50, -102], ['bird', 54, -98], ['fish', 57, -108],
  ['sun', 52, -102], ['sun', 54, -103],
];
const moss = 0x557243;
const ochre = 0x8c7958;

export function createClanForest() {
  const group = new THREE.Group();
  group.name = 'Town Wood hunting grounds';
  const cube = new THREE.BoxGeometry();
  const rock = new THREE.DodecahedronGeometry(1, 0);
  const materials = new Map();
  function mesh(root, shape, colour, x, y, z, sx, sy, sz) {
    if (!materials.has(colour)) materials.set(colour, new THREE.MeshLambertMaterial({ color: colour }));
    const model = new THREE.Mesh(shape, materials.get(colour));
    model.position.set(x, y, z);
    model.scale.set(sx, sy, sz);
    model.raycast = () => {};
    root.add(model);
    return model;
  }
  const entrance = townSign('Town Wood', 2.7, 1.65);
  entrance.position.set(43, ground(43, -98.1), -98.1);
  entrance.rotation.y = -0.8;
  group.add(entrance);

  const spots = sites.filter(([id]) => id === 'sun' || Object.hasOwn(prey, id)).map(([id, x, z]) => {
    const root = new THREE.Group();
    const y = ground(x, z);
    root.position.set(x, y, z);
    group.add(root);
    if (id === 'sun') {
      mesh(root, rock, 0xc2a87c, 0, 0.08, 0, 1.2, 0.48, 0.84);
      mesh(root, rock, ochre, 0.86, 0, 0.2, 0.4, 0.21, 0.36);
    } else if (id === 'fish') {
      const water = mesh(root, rock, 0x387e82, 0, 0.18, 0, 1.95, 0.22, 1.4);
      water.rotation.y = 0.35;
      for (let i = 0; i < 7; i++) {
        const angle = i * Math.PI * 2 / 7;
        mesh(root, rock, ochre, Math.cos(angle) * 1.85, 0.16, Math.sin(angle) * 1.25, 0.38, 0.36, 0.38);
      }
    } else if (id === 'bird') {
      mesh(root, cube, 0x74533d, 0, 1.75, 0, 0.32, 3.5, 0.36);
      mesh(root, cube, 0x74533d, 0.48, 1.7, 0, 1.25, 0.14, 0.18);
      mesh(root, rock, moss, 0.25, 3.1, 0, 1.3, 0.85, 1.2);
    } else {
      mesh(root, rock, moss, -0.3, 0.35, 0, 0.67, 0.52, 0.62);
      mesh(root, rock, 0x78954f, 0.35, 0.23, 0.1, 0.47, 0.39, 0.47);
    }
    let animal;
    if (id !== 'sun') {
      animal = new THREE.Group();
      animal.position.set(id === 'bird' ? 0.66 : 0.3, id === 'bird' ? 1.88 : 0.31, 0.32);
      for (const [colour, ...dimensions] of prey[id].model) mesh(animal, cube, colour, ...dimensions);
      root.add(animal);
    }
    return { id, x, y, z, animal };
  });

  const companion = createClanCat({ ...roster.find(cat => cat.name === 'Squirrelpaw'), sitting: true });
  const companionRock = spots.filter(spot => spot.id === 'sun').at(-1);
  companion.group.position.set(companionRock.x, companionRock.y + 0.45, companionRock.z);
  companion.group.rotation.y = Math.PI / 3;
  companion.group.rotation.z = 0.18;
  group.add(companion.group);
  companion.group.visible = false;
  companion.group.traverse(object => { if (object.isMesh) object.raycast = () => {}; });

  return {
    group, spots,
    near(player) {
      let closest = 2.4 ** 2;
      let match = null;
      for (const spot of spots) {
        const distance = (spot.x - player.x) ** 2 + (spot.z - player.z) ** 2;
        if (distance >= closest || Math.abs(spot.y - player.y) > 2) continue;
        closest = distance;
        match = spot;
      }
      return match;
    },
    update(clan, time) {
      companion.group.visible = !!clan.forestTrip || !!clan.sunbathing;
      companion.group.scale.y = 0.83 + Math.sin(time * 2) * 0.025;
      for (const { id, animal } of spots) {
        if (!animal) continue;
        animal.rotation.y = Math.sin(time * 1.7) * 0.38;
        if (id === 'fish') animal.position.x = Math.sin(time * 1.4) * 0.85;
      }
    },
  };
}

export function beginSunbathe(clan, spot, position) {
  const cat = clan.cats.Squirrelpaw;
  if (cat.happy === 0) befriend(cat, 2);
  cat.happy = 90;
  clan.sunbathing = { spot, position: position.clone() };
  position.set(spot.x, spot.y + 0.45, spot.z);
}

export function endSunbathe(clan, position) {
  position.copy(clan.sunbathing.position);
  clan.sunbathing = null;
}
