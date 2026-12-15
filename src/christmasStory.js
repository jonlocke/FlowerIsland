import * as THREE from 'three';
import { createMailRun, createFlowerThief, createLostKitten, createFlowerShow } from './catMissions.js';
import { POST_COUNTER, townSign } from './flowerTown.js';
import { expansionHeight } from './islandExpansion.js';
import { createTownPerson } from './fisherman.js';
import { createClanCat } from './cat.js';
import { createClanNursery } from './clanNursery.js';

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

export function questMarkerFactory() {
  const curve = new THREE.CatmullRomCurve3([
    [-0.16, 0.18], [-0.11, 0.29], [0.04, 0.31], [0.16, 0.22],
    [0.15, 0.11], [0.03, 0.015], [0, -0.085],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  const hook = new THREE.TubeGeometry(curve, 20, 0.054, 8);
  const dot = new THREE.SphereGeometry(0.061, 10, 8).translate(0, -0.235, 0);
  const material = new THREE.MeshBasicMaterial({ color: 0xffdb8a, transparent: true, opacity: 0.76, depthWrite: false });
  return () => {
    const marker = new THREE.Group();
    marker.name = 'Quest available';
    marker.position.y = 2.02;
    marker.visible = false;
    marker.add(new THREE.Mesh(hook, material), new THREE.Mesh(dot, material));
    return marker;
  };
}

export function createChristmasStory({ quests, reward, clanCats, unlockLore }) {
  const grandma = createTownPerson('grandma');
  grandma.group.position.set(POST_COUNTER.x, POST_COUNTER.y, POST_COUNTER.z);
  const group = new THREE.Group();
  const home = new THREE.Group();
  const sandstorm = createClanCat({
    name: 'Sandstorm', fur: 0xecc295, belly: 0xffebcc, eye: 0x729f59, stripe: 0xc68658, sitting: true,
  });
  const nursery = createClanNursery();
  const squirrelpaw = clanCats.find(cat => cat.name === 'Squirrelpaw');
  const siblingHome = new THREE.Vector3();
  let siblingYaw = 0;
  let siblingVisiting = false;
  home.add(sandstorm.group, nursery.group);
  const garden = plantMessage();
  const lookout = townSign('Look at your Christmas garden', 4.5, 1.2);
  lookout.position.set(SECRET_GARDEN.x, expansionHeight(SECRET_GARDEN.x, SECRET_GARDEN.z - 8) + 1.2,
    SECRET_GARDEN.z - 8);
  group.add(grandma.group, garden, lookout);
  let timeNow = 0;
  let lookUntil = 0;

  const kitten = createLostKitten({ group: home, quests, reward, nursery });
  const missions = [createFlowerShow({ group, quests, reward }), createFlowerThief({ group, quests, reward }), createMailRun({ group, quests, reward })];
  const townUnlocked = () => quests.status('lost-kitten') === 'complete';

  const createQuestMarker = questMarkerFactory();
  const markers = clanCats.map(cat => {
    const marker = createQuestMarker();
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
      { label: 'Ask about the nursery', reply: () => 'Queens look after the kits here. There is always a soft bed and room for one more.' },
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
    const clanTopics = [];
    if (name === 'Squirrelpaw') {
      clanTopics.push({ label: 'Ask about your sister', reply: () => townUnlocked()
        ? 'Hi, Dad! I brought Leafkit my softest feather. Mum says she can keep it by her bed.'
        : 'Leafkit was playing near the shore. Thistlepaw saw her ribbon!' });
      clanTopics.push({ label: 'How is apprentice training?', reply: () =>
        'Cloudtail is teaching me to listen quietly. Today I heard a finch before I saw it!' });
    } else if (name === 'Thistlepaw') {
      clanTopics.push({ label: 'Who is your mentor?', reply: () =>
        'Greystripe! He shows me how to spot tracks and always waits when I need another try.' });
    } else if (name === 'Brambleclaw') {
      clanTopics.push({ label: 'Ask about being deputy', reply: () =>
        'I help you look after the Clan, Firestar. A deputy becomes leader when the Clan needs a new one.' });
    }
    if (!townUnlocked()) return [...kitten.options(name), ...clanTopics];
    const list = [...clanTopics];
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
    const missionOptions = missions.flatMap(mission => mission.options?.(name) ?? []);
    return [...list, ...missionOptions];
  }

  function endReunion() {
    if (!siblingVisiting) return;
    squirrelpaw.group.position.copy(siblingHome);
    squirrelpaw.group.rotation.y = siblingYaw;
    siblingVisiting = false;
  }

  function update(player, time, hours, boatSeat, { night = 0, reunion = true } = {}) {
    kitten.update(player, time, boatSeat);
    sandstorm.update(0.035, player);
    nursery.update(night, player);
    const distance = Math.hypot(player.x - nursery.sister.x, player.z - nursery.sister.z);
    if (!reunion || kitten.exploring || distance > 9) endReunion();
    else if (squirrelpaw && !siblingVisiting && distance < 4.8 && townUnlocked()) {
      siblingHome.copy(squirrelpaw.group.position);
      siblingYaw = squirrelpaw.group.rotation.y;
      squirrelpaw.group.position.copy(nursery.sister);
      squirrelpaw.group.rotation.y = -0.65;
      siblingVisiting = true;
    }
    for (const [cat, marker] of markers) {
      marker.visible = options(cat.name).some(({ questId }) => questId && !quests.status(questId));
      if (marker.visible) marker.rotation.y = time * 1.75 - cat.group.rotation.y;
    }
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
    group, home, grandma, sandstorm, options, update, interact, townUnlocked, endReunion,
    placeHomeClues(ground, terrain) {
      kitten.place(ground);
      nursery.place(terrain);
      sandstorm.group.position.copy(nursery.queen);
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
