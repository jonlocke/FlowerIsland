import * as THREE from 'three';
import { townSign } from './buildingKit.js';
import { createClanCat } from './cat.js';
import { befriend, drinkIfVeryThirsty, LIKES, roster } from './clan.js';
import { prey } from './clanHunt.js';
import { expansionSurfaceHeight as ground } from './islandExpansion.js';
import { createPatrolGuide, createPatrolStops, movePatrolCats, walkPatrol } from './clanPatrolRoute.js';
import { createClanStranger } from './clanStranger.js';

export const trailhead = { x: 45, y: ground(45, -100), z: -100 };
const sites = [
  ['mouse', 50, -102], ['bird', 54, -98], ['fish', 57, -111],
  ['sun', 52, -102], ['sun', 54, -103],
  ['rabbit', 47, -108], ['squirrel', 60, -99], ['vole', 51, -113],
  ['frog', 59, -110], ['shrew', 61, -115],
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
    } else if (id === 'bird' || id === 'squirrel') {
      mesh(root, cube, 0x74533d, 0, 1.75, 0, 0.32, 3.5, 0.36);
      mesh(root, cube, 0x74533d, 0.48, 1.7, 0, 1.25, 0.14, 0.18);
      mesh(root, rock, moss, 0.25, 3.1, 0, 1.3, 0.85, 1.2);
    } else if (id === 'vole' || id === 'rabbit') {
      mesh(root, rock, ochre, -0.24, 0.06, 0, 0.75, 0.26, 0.52);
      mesh(root, rock, 0x41392f, 0.05, 0.12, 0.36, 0.34, 0.18, 0.23);
    } else if (id === 'frog') {
      mesh(root, rock, 0x3e7776, 0, 0.08, 0, 0.98, 0.16, 0.77);
      mesh(root, rock, moss, 0.27, 0.22, 0.25, 0.27, 0.04, 0.21);
    } else if (id === 'shrew') {
      for (let i = 0; i < 9; i++) {
        const blade = mesh(root, cube, i % 2 ? moss : 0x849554,
          (i % 3 - 1) * 0.23, 0.23, (Math.floor(i / 3) - 1) * 0.19, 0.06, 0.54, 0.045);
        blade.rotation.z = (i - 4) * 0.12;
      }
    } else {
      mesh(root, rock, moss, -0.3, 0.35, 0, 0.67, 0.52, 0.62);
      mesh(root, rock, 0x78954f, 0.35, 0.23, 0.1, 0.47, 0.39, 0.47);
    }
    let animal;
    if (id !== 'sun') {
      animal = new THREE.Group();
      const inTree = id === 'bird' || id === 'squirrel';
      animal.position.set(inTree ? 0.66 : 0.3, inTree ? 1.88 : 0.34, 0.32);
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

  const patrolModels = new Map();
  const patrolPack = new THREE.Group();
  const patrolMotion = [];
  let activePatrol;
  group.add(patrolPack);
  const patrolStops = createPatrolStops(spots, trailhead);
  const border = patrolStops.find(stop => stop.id === 'shrew');
  const stranger = createClanStranger(group);
  const showGuide = createPatrolGuide(group, patrolStops);
  const route = [trailhead, ...patrolStops].map(({ x, z }) => [x, z]);
  const campRoute = [[14.3, 12.5], [15.4, 10], [16, 6.7], [16, 4], [16, 1.3]];
  let lastTime = 0;

  function updatePatrol(clan, time, camp, campGround, player, dt) {
    const trip = clan.forestTrip;
    showGuide(trip, player);
    stranger.update(trip?.meeting, border, patrolStops[trip?.stop] === border, player, dt);
    const members = trip?.cats ?? clan.patrol?.cats;
    patrolPack.visible = !!members;
    const patrol = trip ?? clan.patrol;
    if (activePatrol !== patrol) {
      activePatrol = patrol;
      patrolMotion.length = 0;
    }
    if (!members) return;
    for (const model of patrolModels.values()) model.group.visible = false;
    const phase = clan.patrol ? (performance.now() - clan.patrol.started) / 1000 : 0;
    const nearCamp = !trip && (phase < 5 || phase > 20);
    const parent = nearCamp ? camp : group;
    if (patrolPack.parent !== parent) {
      parent.add(patrolPack);
      patrolMotion.length = 0;
    }
    const path = nearCamp ? campRoute : route;
    const stop = patrolStops[trip?.stop];
    const walking = trip ? walkPatrol(trip, stop, dt) : true;
    const forward = !nearCamp || phase < 5;
    const step = nearCamp ? (forward ? phase : 24 - phase) : (phase - 5) / 3;
    const progress = THREE.MathUtils.clamp(step, 0, path.length - 1);
    const leg = Math.min(path.length - 2, Math.floor(progress));
    const fraction = progress - leg;
    const [ax, az] = path[leg];
    const [bx, bz] = path[leg + 1];
    const heading = trip?.heading ?? (Math.atan2(bx - ax, bz - az) + (forward ? 0 : Math.PI));
    const x = trip ? trip.lead.x : THREE.MathUtils.lerp(ax, bx, fraction);
    const z = trip ? trip.lead.y : THREE.MathUtils.lerp(az, bz, fraction);
    const atPond = trip ? stop.id === 'fish' && !walking : !nearCamp && patrolStops[leg - 1]?.id === 'fish';
    movePatrolCats(patrolMotion, members.length, x, z, heading, time, dt, walking);
    for (let index = 0; index < members.length; index++) {
      const member = members[index];
      if (!patrolModels.has(member.name)) {
        const model = createClanCat(member);
        model.group.traverse(object => {
          if (object.isMesh) { object.raycast = () => {}; object.castShadow = false; }
        });
        patrolPack.add(model.group);
        patrolModels.set(member.name, model);
      }
      const { group: actor } = patrolModels.get(member.name);
      actor.visible = true;
      if (atPond) drinkIfVeryThirsty(clan.cats[member.name]);
      const { x, z, heading, speed, gait, paused } = patrolMotion[index];
      const height = nearCamp ? (campGround(x, z) ?? 3.2) : ground(x, z);
      const stride = Math.min(1, speed / 2.5);
      actor.position.set(x, height + Math.abs(Math.sin(gait)) * stride * 0.045, z);
      actor.rotation.y = heading;
      const { parts } = actor.userData;
      const swing = Math.sin(gait) * stride * 0.42;
      parts.head.rotation.x = THREE.MathUtils.lerp(parts.head.rotation.x, paused && index % 2 === 0 ? 0.38 : 0, dt * 10);
      parts.head.rotation.y = THREE.MathUtils.lerp(parts.head.rotation.y, paused && index % 2 === 1 ? Math.sin(time * 8) * 0.42 : 0, dt * 10);
      parts.legFL.rotation.x = parts.legBR.rotation.x = swing;
      parts.legFR.rotation.x = parts.legBL.rotation.x = -swing;
    }
  }

  const motes = new THREE.Group();
  motes.visible = false;
  for (let i = 0; i < 3; i++) mesh(motes, cube, 0xffdf90, 0, 0, 0, 0.045, 0.045, 0.045);
  group.add(motes);

  return {
    group, spots, patrolStops,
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
    update(clan, time, camp, campGround, player) {
      companion.group.visible = !!clan.sunbathing;
      updatePatrol(clan, time, camp, campGround, player, Math.min(0.1, time - lastTime));
      lastTime = time;
      motes.visible = !!clan.sunbathing;
      if (clan.sunbathing) {
        const { spot } = clan.sunbathing;
        motes.position.set(spot.x, spot.y + 0.8, spot.z);
        motes.children.forEach((mote, i) => {
          const angle = time * 0.8 + i * 2.09;
          mote.position.set(Math.cos(angle) * 0.4, 0.32 + Math.sin(angle * 2) * 0.16, Math.sin(angle) * 0.4);
          mote.rotation.y = angle;
        });
      }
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
  befriend(clan.cats.Squirrelpaw, LIKES.sunbathing);
  clan.sunbathing = { spot, position: position.clone() };
  position.set(spot.x, spot.y + 0.45, spot.z);
}

export function endSunbathe(clan, position) {
  position.copy(clan.sunbathing.position);
  clan.sunbathing = null;
}
