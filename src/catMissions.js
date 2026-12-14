import * as THREE from 'three';
import { createClanCat } from './cat.js';
import { makeBox, townSign } from './flowerTown.js';
import { expansionHeight } from './islandExpansion.js';

function detail(group, geometry, color, x, y, z) {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ color }));
  mesh.position.set(x, y, z);
  group.add(mesh);
  return mesh;
}

function storyStop(group, x, z, label, decorate) {
  const y = expansionHeight(x, z);
  const prop = new THREE.Group();
  decorate(prop);
  const sign = townSign(label, 2.4);
  sign.position.y = 0.95;
  prop.position.set(x, y, z);
  prop.add(sign);
  group.add(prop);
  return { prop, near: player => Math.hypot(player.x - x, player.z - z) < 2.5 };
}

function mailBox(prop) {
  makeBox(prop, 0, 0.19, 0, 0.13, 0.38, 0.13, 0x775138);
  makeBox(prop, 0, 0.46, 0, 0.52, 0.37, 0.39, 0xb65551);
  makeBox(prop, 0, 0.66, 0, 0.6, 0.095, 0.45, 0xefecdf);
  makeBox(prop, 0, 0.52, 0.202, 0.29, 0.06, 0.025, 0x493834);
  makeBox(prop, 0, 0.421, 0.205, 0.19, 0.078, 0.026, 0xe9bd81);
}

function shopBoard(color) {
  return prop => {
    for (const x of [-0.24, 0.24]) makeBox(prop, x, 0.3, 0, 0.075, 0.6, 0.16, 0x805941);
    makeBox(prop, 0, 0.41, 0.09, 0.56, 0.33, 0.09, color);
    makeBox(prop, 0, 0.42, 0.143, 0.44, 0.23, 0.027, 0xf4deaa);
  };
}

function basket(prop) {
  detail(prop, new THREE.CylinderGeometry(0.47, 0.34, 0.25, 14), 0xb17c45, 0, 0.14, 0);
  for (const y of [0.07, 0.15, 0.23]) {
    detail(prop, new THREE.TorusGeometry(0.34 + y * 0.45, 0.029, 6, 14), 0xe4b576, 0, y, 0).rotation.x = Math.PI / 2;
  }
  detail(prop, new THREE.SphereGeometry(1, 10, 6).scale(0.38, 0.05, 0.36), 0x8ba9b5, 0, 0.267, 0);
}

export function createMailRun({ group, quests, reward }) {
  const id = 'midnight-mail';
  const stops = [
    storyStop(group, 7, -30, "Cloudtail's meadow", mailBox),
    storyStop(group, 34, -42, "Greystripe's wood", mailBox),
    storyStop(group, 15, -85, "Thistlepaw's town", mailBox),
  ];
  let night = false;
  return {
    options(name) {
      if (!['Grandma', 'Cloudtail'].includes(name) || quests.status(id) === 'complete') return [];
      return [{ questId: id, label: 'Midnight mail run', reply() {
        quests.discover(id);
        return night
          ? 'Drop letters at Cloudtail’s meadow, Greystripe’s wood and Thistlepaw’s town before dawn.'
          : 'The cats have three letters to deliver. Come out after sunset to help with the post!';
      } }];
    },
    update(_player, _time, hours) {
      const nowNight = hours >= 18 || hours < 6;
      if (night && !nowNight && quests.status(id) === 'active') quests.clearSteps(id);
      night = nowNight;
      stops.forEach(({ prop }, index) => {
        prop.visible = night && quests.status(id) === 'active' && !quests.hasStep(id, index);
      });
    },
    interact(player) {
      const index = stops.findIndex(({ prop, near }) => prop.visible && near(player));
      if (index < 0) return null;
      quests.step(id, index);
      if (quests.count(id) === stops.length) {
        quests.complete(id);
        reward(100, id, 'All three letters made it before dawn!');
      }
      return 'Letter delivered!';
    },
  };
}

export function createFlowerThief({ group, quests, reward }) {
  const id = 'flower-thief';
  const clues = [
    storyStop(group, 9, -34, 'Dropped petals', prop => {
      for (let i = 0; i < 7; i++) {
        const angle = i * 2.39996;
        detail(prop, new THREE.SphereGeometry(1, 7, 4).scale(0.12, 0.028, 0.065), 0xd35460,
          Math.sin(angle) * 0.31, 0.045, Math.cos(angle) * 0.31).rotation.y = angle;
      }
    }),
    storyStop(group, 22, -54, 'Little paw prints', prop => {
      for (const side of [-1, 1]) {
        detail(prop, new THREE.SphereGeometry(1, 7, 4).scale(0.092, 0.015, 0.083), 0x635141,
          side * 0.16, 0.03, side * 0.16);
        for (const toe of [-1, 0, 1]) detail(prop, new THREE.SphereGeometry(0.033, 6, 4).scale(1, 0.4, 1),
          0x635141, side * 0.16 + toe * 0.065, 0.03, side * 0.16 - 0.092 - (1 - Math.abs(toe)) * 0.024);
      }
    }),
    storyStop(group, 34, -67, 'Scout droids', prop => {
      for (const x of [-0.55, 0.55]) {
        detail(prop, new THREE.SphereGeometry(1, 8, 5).scale(0.27, 0.23, 0.26), 0x8297aa, x, 0.36, 0);
        detail(prop, new THREE.SphereGeometry(0.078, 8, 5), 0xbce5fa, x, 0.4, 0.245);
        makeBox(prop, x - 0.15, 0.14, 0.01, 0.09, 0.26, 0.13, 0x5f6870);
        makeBox(prop, x + 0.15, 0.14, 0.01, 0.09, 0.26, 0.13, 0x5f6870);
      }
    }),
  ];
  return {
    options(name) {
      if (name !== 'Greystripe' || quests.status(id) === 'complete') return [];
      return [{ questId: id, label: 'Find the missing flowers', reply() {
        quests.discover(id);
        return 'Blooms vanished overnight! Start in Poppy Meadow and follow the petals and prints.';
      } }];
    },
    update() {
      const count = quests.count(id);
      clues.forEach(({ prop }, index) => { prop.visible = quests.status(id) === 'active' && index === count; });
    },
    interact(player) {
      const index = clues.findIndex(({ prop, near }) => prop.visible && near(player));
      if (index < 0 || !quests.step(id, index)) return null;
      if (index === 2) {
        quests.complete(id);
        quests.discover('death-star');
        reward(150, id, 'Scout droids! They were taking flowers to power the giant station.');
        return 'Tell the pilots that the station is gathering power!';
      }
      return index === 0 ? 'The petals trail south toward the road.' : 'The tracks lead toward Daisy Lawn.';
    },
  };
}

export function createLostKitten({ group, quests, reward, nursery }) {
  const id = 'lost-kitten';
  const stops = [
    storyStop(group, 10, 21, 'Dropped ribbon', shopBoard(0xd59964)),
    storyStop(group, 24, 23, 'Little paw prints', shopBoard(0x83a7bb)),
    storyStop(group, 13, 9, 'Look in the basket', basket),
  ];
  const kitten = createClanCat({ name: 'Leafkit', fur: 0xd7985f, belly: 0xf6d9af });
  kitten.group.scale.setScalar(0.46);
  kitten.group.position.copy(stops[2].prop.position).add(new THREE.Vector3(0, 0.29, -0.08));
  group.add(kitten.group);
  let lastTime;
  let exploring = false;
  return {
    invite() { exploring = true; },
    stay() { exploring = false; },
    get exploring() { return exploring; },
    place(ground) {
      for (const { prop } of stops) prop.position.y = ground(prop.position.x, prop.position.z) ?? 3;
      kitten.group.position.copy(stops[2].prop.position).add(new THREE.Vector3(0, 0.29, -0.08));
    },
    options(name) {
      if (name !== 'Thistlepaw' || quests.status(id) === 'complete') return [];
      return [{ questId: id, label: 'Look for Leafkit', reply() {
        quests.discover(id);
        return 'Leafkit is missing! Look for her ribbon west of the jetty.';
      } }];
    },
    update(player, time, boatSeat) {
      const dt = THREE.MathUtils.clamp(time - (lastTime ?? time), 0, 0.05);
      lastTime = time;
      const done = quests.status(id) === 'complete';
      stops.forEach(({ prop }, index) => { prop.visible = quests.status(id) === 'active' && quests.count(id) === index; });
      kitten.group.visible = done || stops[2].prop.visible;
      if (!done) return;
      const pos = kitten.group.position;
      if (!exploring) {
        if (kitten.group.parent !== group) group.add(kitten.group);
        pos.copy(nursery.kitBed);
        kitten.group.rotation.y = 0;
        kitten.update(dt, player);
        return;
      }
      if (boatSeat) {
        if (kitten.group.parent !== boatSeat) boatSeat.add(kitten.group);
        pos.set(0.1, 0.38, 0.66);
        kitten.group.rotation.y = Math.PI;
        return;
      }
      if (kitten.group.parent !== group) {
        group.add(kitten.group);
        pos.copy(player);
        pos.x -= 0.27;
        return;
      }
      const dx = player.x - pos.x;
      const dz = player.z - pos.z;
      const dist = Math.hypot(dx, dz);
      if (dist > 10) pos.set(player.x - 0.9, player.y, player.z + 0.9);
      else if (dist > 1.4) {
        pos.x += dx / dist * dt * 4.2;
        pos.z += dz / dist * dt * 4.2;
        pos.y += (player.y - pos.y) * Math.min(1, dt * 10);
        kitten.group.rotation.y = Math.atan2(dx, dz);
      }
    },
    interact(player) {
      const index = stops.findIndex(({ prop, near }) => prop.visible && near(player));
      if (index < 0 || !quests.step(id, index)) return null;
      if (index === 2) {
        quests.complete(id);
        reward(110, id, 'You found Leafkit! A bridge to Flower Town has appeared.');
        return 'Leafkit is safe with Sandstorm in the nursery.';
      }
      return index === 0 ? 'The ribbon is hers! Look for prints east of the jetty.'
        : 'The prints lead to a basket on the north side of the island.';
    },
  };
}

export function createFlowerShow({ group, quests, reward }) {
  const id = 'flower-show';
  const display = storyStop(group, 19, -98, 'Flower Show', prop => {
    makeBox(prop, 0, 0.36, 0, 0.76, 0.1, 0.43, 0x9a6a45);
    for (const x of [-0.29, 0.29]) makeBox(prop, x, 0.17, 0, 0.09, 0.34, 0.38, 0x845739);
    for (const [i, color] of [0xcf4559, 0x7461b6, 0xf3bc43].entries()) {
      const x = (i - 1) * 0.23;
      detail(prop, new THREE.CylinderGeometry(0.077, 0.063, 0.13, 8), 0xd177a1, x, 0.46, 0);
      detail(prop, new THREE.SphereGeometry(0.083, 8, 6), color, x, 0.65 + i % 2 * 0.07, 0);
    }
  });
  return {
    options(name) {
      if (name === 'Squirrelpaw' && quests.status(id) !== 'complete') return [{ questId: id, label: 'Enter the flower show', reply() {
        quests.discover(id);
        return 'Grandma is judging! Pick a poppy, bluebell, sunflower, daisy and golden rose from the meadows.';
      } }];
      if (name === 'Grandma' && quests.status(id) === 'active') return [{ label: 'Show Grandma your flowers', reply() {
        if (quests.count(id) !== 5) return 'Five meadow blooms make a lovely display. Keep looking, love!';
        quests.complete(id);
        reward(200, id, 'Grandma pinned a ribbon on your winning display!');
        return 'What beautiful colours! First prize is yours.';
      } }];
      return [];
    },
    update() { display.prop.visible = !!quests.status(id); },
    picked(bloom) {
      if (bloom.position.z < -15) quests.step(id, bloom.userData.species, { beforeDiscovery: true });
    },
  };
}
