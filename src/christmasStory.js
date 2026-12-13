import * as THREE from 'three';
import { createMailRun, createFlowerThief, createLostKitten, createFlowerShow } from './catMissions.js';
import { POST_COUNTER, townSign } from './flowerTown.js';
import { expansionHeight } from './islandExpansion.js';
import { createTownPerson } from './fisherman.js';
import { createClanCat } from './cat.js';

export const SECRET_GARDEN = { x: -26, z: -94 };

function plantMessage() {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 30;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  ctx.font = 'bold 14px sans-serif';
  ctx.fillText('HAPPY CHRISTMAS', 48, 12, 92);
  ctx.fillText('AVA', 48, 28);
  const pixels = ctx.getImageData(0, 0, 96, 30).data;
  const points = [];
  for (let z = 0; z < 30; z++) {
    for (let x = 0; x < 96; x++) {
      if (pixels[(z * 96 + x) * 4 + 3] > 150) points.push([x, z]);
    }
  }
  const mesh = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 7, 4).scale(0.15, 0.085, 0.123),
    new THREE.MeshLambertMaterial({ color: 0xffffff }), points.length);
  const pose = new THREE.Object3D();
  const color = new THREE.Color();
  points.forEach(([x, z], index) => {
    const px = SECRET_GARDEN.x + (x - 48) * 0.235;
    const pz = SECRET_GARDEN.z + (z - 15) * 0.235;
    pose.position.set(px, expansionHeight(px, pz) + 0.16, pz);
    pose.rotation.y = index * 2.39996;
    pose.updateMatrix();
    mesh.setMatrixAt(index, pose.matrix);
    mesh.setColorAt(index, color.setHex(z > 15 ? 0xf5c247 : (index % 3 ? 0xdf547b : 0xf9d4df)));
  });
  return mesh;
}

export function createChristmasStory({ quests, reward, clanCats, unlockLore }) {
  const grandma = createTownPerson('grandma');
  grandma.group.position.set(POST_COUNTER.x, POST_COUNTER.y, POST_COUNTER.z);
  const group = new THREE.Group();
  const home = new THREE.Group();
  const sandstorm = createClanCat({ name: 'Sandstorm', fur: 0xe7b984, belly: 0xfae6c8, eye: 0x6e9b56 });
  const nursery = { kitBed: new THREE.Vector3(10.75, 5, 9.05) };
  sandstorm.group.position.set(10.12, 5, 8.6);
  home.add(sandstorm.group);
  const garden = plantMessage();
  const lookout = townSign('Look at your Christmas garden', 4.5);
  lookout.position.set(SECRET_GARDEN.x, expansionHeight(SECRET_GARDEN.x, SECRET_GARDEN.z - 8) + 1.2,
    SECRET_GARDEN.z - 8);
  group.add(grandma.group, garden, lookout);
  let timeNow = 0;
  let lookUntil = 0;

  const kitten = createLostKitten({ group: home, quests, reward, nursery });
  const missions = [createFlowerShow({ group, quests, reward }), createFlowerThief({ group, quests, reward }), createMailRun({ group, quests, reward })];
  const townUnlocked = () => quests.status('lost-kitten') === 'complete';

  const markers = clanCats.map(cat => {
    const marker = townSign('!', 0.75);
    marker.scale.y = 3;
    marker.position.set(0, 2.1, 0);
    cat.group.add(marker);
    return [cat, marker];
  });

  function options(name) {
    if (name === 'Sandstorm') return [
      { label: 'Ask about Leafkit and Squirrelpaw', reply: () => townUnlocked()
        ? 'Both our girls are safe, Firestar. Leafkit is warm and snug, and Squirrelpaw brought her a feather.'
        : 'Squirrelpaw is out training. Leafkit slipped away from the nursery. I know you will find her, Firestar.' },
      { label: 'Ask how Clan cats get their names', reply() {
        unlockLore('clan-names');
        return 'Leafkit will be Leafpaw when she starts training. Each cat keeps the first part of their name as they grow.';
      } },
      ...(townUnlocked() ? [{
        label: kitten.exploring ? 'Let Leafkit rest here' : 'Can Leafkit come with me?',
        reply() {
          if (kitten.exploring) {
            kitten.stay();
            return 'Of course. I saved her a warm spot.';
          }
          kitten.invite();
          return 'Yes, Firestar. Stay close to Dad, Leafkit!';
        },
      }] : []),
    ];
    if (name === 'Squirrelpaw' && !townUnlocked()) return [{
      label: 'Ask about your sister',
      reply: () => 'Leafkit was playing near the shore. Thistlepaw saw her ribbon!',
    }];
    if (!townUnlocked()) return kitten.options(name);
    const list = [];
    if (name === 'Grandma' && !quests.status('parcel')) {
      list.push({ label: 'Is there any post for me?', reply: () => {
        quests.discover('parcel');
        return 'A parcel for you, love! Inside is a map. Each clan cat has a piece.';
      } });
    }
    if (name === 'Grandma' && quests.status('parcel') === 'active') {
      list.push({ label: 'Ask about the map', reply: () => quests.count('parcel') >= 5
        ? 'The map points west of town. Look for the Secret Meadow beyond the Sunflower Field.'
        : 'Talk to Brambleclaw, Cloudtail, Greystripe, Thistlepaw and Squirrelpaw. They each have a piece.' });
    }
    if (clanCats.some(cat => cat.name === name) && quests.status('parcel') === 'active' && quests.count('parcel') < 5
        && !quests.hasStep('parcel', name)) {
      list.push({ label: 'Ask for a piece of the map', reply: () => {
        quests.step('parcel', name);
        return quests.count('parcel') === 5
          ? 'That is the last piece! The map points to the Secret Meadow, west of town.'
          : 'I kept this map piece safe for you. Here you go!';
      } });
    }
    return [...list, ...missions.flatMap(mission => mission.options?.(name) ?? [])];
  }

  function update(player, time, hours, boatSeat) {
    kitten.update(player, time, boatSeat);
    sandstorm.update(0.035, player);
    for (const [cat, marker] of markers) marker.visible = options(cat.name).length > 0;
    if (!townUnlocked()) return;
    for (const mission of missions) mission.update?.(player, time, hours);
    timeNow = Math.max(timeNow, time);
    grandma.update(time);
    garden.visible = quests.count('parcel') === 5;
    lookout.visible = garden.visible;
    if (garden.visible && quests.status('parcel') === 'active'
        && Math.hypot(player.x - SECRET_GARDEN.x, player.z - SECRET_GARDEN.z) < 12) {
      quests.complete('parcel');
      reward(125, 'parcel', 'Happy Christmas, Ava! The cats planted this garden for you.');
    }
  }

  function interact(player) {
    if (!townUnlocked()) return kitten.interact(player);
    if (lookout.visible && Math.hypot(player.x - lookout.position.x, player.z - lookout.position.z) < 4) {
      lookUntil = timeNow + 5;
      return 'The cats made this just for you!';
    }
    for (const mission of missions) {
      const reply = mission.interact?.(player);
      if (reply) return reply;
    }
    return null;
  }

  return {
    group, home, grandma, sandstorm, options, update, interact, townUnlocked,
    placeHomeClues(ground) {
      kitten.place(ground);
      const sand = sandstorm.group.position;
      sand.y = ground(sand.x, sand.z) ?? sand.y;
      const bed = nursery.kitBed;
      bed.y = ground(bed.x, bed.z) ?? bed.y;
    },
    frame(camera) {
      if (timeNow >= lookUntil) return;
      camera.position.set(SECRET_GARDEN.x, 24, SECRET_GARDEN.z + 1.5);
      camera.up.set(0, 1, 0);
      camera.lookAt(SECRET_GARDEN.x, 5, SECRET_GARDEN.z);
    },
    picked: bloom => missions.forEach(mission => mission.picked?.(bloom)),
  };
}
