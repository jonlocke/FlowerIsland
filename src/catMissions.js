import * as THREE from 'three';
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
