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
