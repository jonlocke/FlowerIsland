import * as THREE from 'three';
import { createClanCat } from './cat.js';
import { makeBox, townSign } from './flowerTown.js';
import { expansionHeight } from './islandExpansion.js';

export function storyStop(group, x, z, label, color) {
  const y = expansionHeight(x, z);
  const prop = new THREE.Group();
  makeBox(prop, 0, 0.19, 0, 0.42, 0.38, 0.35, color);
  const sign = townSign(label, 2.4);
  sign.position.y = 0.95;
  prop.position.set(x, y, z);
  prop.add(sign);
  group.add(prop);
  return { prop, near: player => Math.hypot(player.x - x, player.z - z) < 2.5 };
}

export function createMailRun({ group, quests, reward }) {
  const id = 'midnight-mail';
  const stops = [
    storyStop(group, 7, -30, "Snowpaw's meadow", 0xb65551),
    storyStop(group, 34, -42, "Storm's wood", 0xb65551),
    storyStop(group, 15, -85, "Thistle's town", 0xb65551),
  ];
  let night = false;
  return {
    options(name) {
      if (!['Grandma', 'Snowpaw'].includes(name) || quests.status(id) === 'complete') return [];
      return [{ label: 'Midnight mail run', reply() {
        quests.discover(id);
        return night
          ? 'Drop letters at Snowpaw’s meadow, Storm’s wood and Thistle’s town before dawn.'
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
    storyStop(group, 9, -34, 'Dropped petals', 0xce5763),
    storyStop(group, 22, -54, 'Little paw prints', 0x84624f),
    storyStop(group, 34, -67, 'Scout droids', 0x647686),
  ];
  const droids = clues[2].prop;
  for (const x of [-0.65, 0.65]) {
    makeBox(droids, x, 0.3, 0, 0.37, 0.52, 0.37, 0x8b9aab);
    makeBox(droids, x, 0.43, 0.2, 0.24, 0.07, 0.03, 0xbce5fa);
  }
  return {
    options(name) {
      if (name !== 'Storm' || quests.status(id) === 'complete') return [];
      return [{ label: 'Find the missing flowers', reply() {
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

export function createLostKitten({ group, quests, reward }) {
  const id = 'lost-kitten';
  const stops = [
    storyStop(group, 7, -87.8, 'Ask at the bakery', 0xd59964),
    storyStop(group, 25, -87.8, 'Ask at the toy shop', 0x83a7bb),
    storyStop(group, 17.6, -97.7, 'Look in the basket', 0x9c7049),
  ];
  const kitten = createClanCat({ name: 'Button', fur: 0xd7985f, belly: 0xf6d9af });
  kitten.group.scale.setScalar(0.46);
  kitten.group.position.copy(stops[2].prop.position).add(new THREE.Vector3(0, 0.37, 0));
  group.add(kitten.group);
  let lastTime;
  return {
    options(name) {
      if (name !== 'Thistle' || quests.status(id) === 'complete') return [];
      return [{ label: 'Look for Button', reply() {
        quests.discover(id);
        return 'Button is missing! Could you start by asking at the bakery?';
      } }];
    },
    update(player, time) {
      const dt = Math.min(0.05, time - (lastTime ?? time));
      lastTime = time;
      const done = quests.status(id) === 'complete';
      stops.forEach(({ prop }, index) => { prop.visible = quests.status(id) === 'active' && quests.count(id) === index; });
      kitten.group.visible = done || stops[2].prop.visible;
      if (!done) return;
      const pos = kitten.group.position;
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
        reward(110, id, 'You found Button!');
        return 'Button was fast asleep. Now she wants to follow you!';
      }
      return index === 0 ? 'The baker saw Button at the toy shop.' : 'A little tail went past toward the post office.';
    },
  };
}

export function createFlowerShow({ group, quests, reward }) {
  const id = 'flower-show';
  const display = storyStop(group, 19, -98, 'Flower Show', 0xd177a1);
  return {
    options(name) {
      if (name === 'Ember' && quests.status(id) !== 'complete') return [{ label: 'Enter the flower show', reply() {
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
      if (bloom.position.z < -15) quests.step(id, bloom.userData.species);
    },
  };
}
