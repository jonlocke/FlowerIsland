import * as T from 'three';
import { createPlayerCat } from './cat.js';

const WAVES = [
  { name: 'West Meadow', banner: [11.5, 13.5], spawns: [[5.5, 12.5], [6.5, 13.5], [7.5, 14.5]], ally: 'Brambleclaw' },
  { name: 'North Trail', banner: [16.5, 10.5], spawns: [[14.5, 4.5], [16.5, 4.5], [19.5, 5.5], [18.5, 6.5]], ally: 'Greystripe' },
  { name: 'Market Path', banner: [16.5, 23.5], spawns: [[12.5, 25.5], [19.5, 25.5], [15.5, 19.5], [20.5, 21.5], [19.5, 19.5]], ally: 'Squirrelpaw' },
];
const REWARD = 180;
const lengthXZ = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export const DEFENSE_GUIDANCE = 'Click to swipe, F to pounce, E at the banner to rally your ally.';
export const DEFENSE_SCENE_DURATION = { briefing: 8.4, victory: 8.5, defeat: 4.6 };

export function createIslandDefense({ ground, friends, announce, reward }) {
  const group = new T.Group();
  group.name = 'island-defense';
  group.visible = false;
  const banner = new T.Group();
  banner.name = 'defense-banner';
  const poleGeo = new T.BoxGeometry(0.07, 1.65, 0.07);
  const clothGeo = new T.BoxGeometry(0.52, 0.35, 0.055);
  const pole = new T.Mesh(poleGeo, new T.MeshLambertMaterial({ color: 0x966638 }));
  pole.position.y = 0.83;
  const cloth = new T.Mesh(clothGeo, new T.MeshStandardMaterial({ color: 0xf7c843, emissive: 0xce8b20, emissiveIntensity: 0.5 }));
  cloth.position.set(0.24, 1.43, 0);
  const ring = new T.Mesh(new T.RingGeometry(1.33, 1.52, 32), new T.MeshBasicMaterial({
    color: 0xffd95d, transparent: true, opacity: 0.78, side: T.DoubleSide,
  }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.04;
  banner.add(pole, ring, cloth);
  group.add(banner);

  const rivals = Array.from({ length: 5 }, (_, i) => {
    const cat = createPlayerCat({ fur: [0x3f263c, 0x51414f, 0x5d3043, 0x543548, 0x432136][i], belly: 0xad8299, eye: 0xffb84f });
    cat.group.name = 'briar-clan-' + i;
    cat.group.visible = false;
    const badge = new T.Mesh(new T.BoxGeometry(0.17, 0.11, 0.17), new T.MeshBasicMaterial({ color: 0xe8709b }));
    badge.name = 'briar-rival-marker';
    badge.position.y = 1.17;
    cat.group.add(badge);
    group.add(cat.group);
    return { cat, badge, spawn: new T.Vector3(), life: 0, delay: 0, retreat: 0, stun: 0 };
  });

  let phase = 'idle';
  let time = 0;
  let wave = 0;
  let strength = 100;
  let rallied = false;
  let allyCharges = 0;
  let allyCooldown = 0;
  let ally = null;
  let completed = false;
  const friendSpots = new Map();
  const paw = (friend) => friend?.group.userData.parts.legFR;

  function position(x, z, target = new T.Vector3()) {
    return target.set(x, ground(x, z) ?? 3, z);
  }

  function prepare(index) {
    if (paw(ally)) paw(ally).rotation.x = 0;
    wave = index;
    const route = WAVES[wave];
    position(...route.banner, banner.position);
    ally = friends.find(friend => friend.name === route.ally);
    const p = position(route.banner[0] + 0.74, route.banner[1] - 0.56);
    if (ally) ally.group.position.copy(p);
    for (const [i, rival] of rivals.entries()) {
      const start = route.spawns[i];
      rival.cat.group.visible = false;
      rival.badge.visible = !!start;
      rival.cat.group.userData.parts.head.rotation.x = 0;
      rival.life = start ? 2 + wave + (i === 0 && wave === 2 ? 1 : 0) : 0;
      rival.delay = start ? i * 1.55 : Infinity;
      rival.retreat = rival.stun = 0;
      if (start) position(...start, rival.spawn);
    }
    rallied = false;
    allyCharges = 0;
    allyCooldown = 0;
    cloth.material.color.setHex(0xf7c843);
    cloth.rotation.z = 0;
    ring.material.color.setHex(0xffd95d);
  }

  function stop() {
    group.visible = false;
    for (const [friend, pose] of friendSpots) {
      friend.group.position.copy(pose.position);
      friend.group.rotation.y = pose.yaw;
      paw(friend).rotation.x = 0;
    }
    friendSpots.clear();
    for (const rival of rivals) rival.cat.group.visible = false;
    phase = 'idle';
    time = 0;
  }

  function start() {
    if (phase !== 'idle' || completed) return false;
    for (const friend of friends) {
      friendSpots.set(friend, { position: friend.group.position.clone(), yaw: friend.group.rotation.y });
    }
    strength = 100;
    prepare(0);
    // Keep Brambleclaw at Firestar's side for the opening conversation.
    const bramble = friends.find(friend => friend.name === 'Brambleclaw');
    if (bramble) bramble.group.position.copy(friendSpots.get(bramble).position);
    phase = 'briefing';
    time = 0;
    group.visible = true;
    return true;
  }

  function damage(rival, amount) {
    rival.life = Math.max(0, rival.life - amount);
    if (rival.life === 0) {
      rival.badge.visible = false;
      rival.retreat = 1.05;
    }
    else rival.stun = 0.48;
  }

  function strike(player, yaw, pounce) {
    if (phase !== 'wave') return false;
    const reach = pounce ? 1.9 : 2.25;
    let nearest = null;
    let gap = reach;
    for (const rival of rivals) {
      const p = rival.cat.group.position;
      if (!rival.cat.group.visible || !rival.life || Math.abs(player.y - p.y) > 1.4) continue;
      const dx = p.x - player.x;
      const dz = p.z - player.z;
      const dist = Math.hypot(dx, dz);
      if (dist > gap || (!pounce && dist > 0.65 && dx * Math.sin(yaw) + dz * Math.cos(yaw) < dist * 0.24)) continue;
      nearest = rival;
      gap = dist;
    }
    if (!nearest) return false;
    damage(nearest, pounce ? 2 : 1);
    return true;
  }

  function rally(player) {
    if (!['regroup', 'wave'].includes(phase) || rallied || lengthXZ(player, banner.position) > 2.25) return false;
    rallied = true;
    allyCharges = 4;
    allyCooldown = 0;
    cloth.material.color.setHex(0xa5e679);
    announce(`${WAVES[wave].ally} is defending the banner with you!`, 3);
    return true;
  }

  function moveRival(rival, target, dt, speed) {
    const group = rival.cat.group;
    const old = group.position;
    const dist = lengthXZ(old, target);
    const step = Math.min(dist, dt * speed);
    const dx = target.x - old.x;
    const dz = target.z - old.z;
    const yaw = dist > 0.05 ? Math.atan2(dx, dz) : group.rotation.y;
    const x = dist > 0.05 ? old.x + dx / dist * step : old.x;
    const z = dist > 0.05 ? old.z + dz / dist * step : old.z;
    rival.cat.update(dt, {
      x, z, feetY: ground(x, z) ?? old.y, yaw, speed: step > 0.001 ? speed : 0, onGround: true,
    });
  }

  function update(dt) {
    if (phase === 'idle') return;
    time += dt;
    if (phase === 'briefing') {
      if (time >= DEFENSE_SCENE_DURATION.briefing) {
        prepare(0);
        phase = 'regroup';
        time = 0;
        announce('To the West Meadow banner. Rally Brambleclaw with E.', 4);
      }
      return;
    }
    if (phase === 'victory') {
      if (time >= DEFENSE_SCENE_DURATION.victory) {
        completed = true;
        stop();
        reward(REWARD);
      }
      return;
    }
    if (phase === 'defeat') {
      if (time >= DEFENSE_SCENE_DURATION.defeat) {
        stop();
        announce('The banner fell. Speak to Brambleclaw to try again.', 6);
      }
      return;
    }
    if (phase === 'regroup') {
      if (time >= (wave === 0 ? 15 : 14)) {
        time = 0;
        phase = 'wave';
        announce(`Briar Clan is attacking ${WAVES[wave].name}!`, 3);
      }
      return;
    }

    let pressure = 0;
    let threats = 0;
    let nearest = null;
    let nearestDist = 2.65;
    for (const rival of rivals) {
      const mesh = rival.cat.group;
      if (!rival.life) {
        if (mesh.visible && rival.retreat > 0) {
          rival.retreat -= dt;
          moveRival(rival, rival.spawn, dt, 3.9);
          if (rival.retreat <= 0) mesh.visible = false;
        }
        continue;
      }
      threats++;
      if (time < rival.delay) continue;
      if (!mesh.visible) {
        mesh.position.copy(rival.spawn);
        mesh.visible = true;
      }
      rival.stun = Math.max(0, rival.stun - dt);
      const gap = lengthXZ(mesh.position, banner.position);
      if (rival.stun <= 0) {
        if (gap > 1.08) moveRival(rival, banner.position, dt, 1.35 + 0.17 * wave);
        else {
          pressure++;
          moveRival(rival, banner.position, dt, 0);
        }
      }
      if (gap < nearestDist) {
        nearest = rival;
        nearestDist = gap;
      }
    }
    allyCooldown -= dt;
    if (paw(ally)) paw(ally).rotation.x = -1.06 * Math.max(0, (allyCooldown - 1.25) / 0.3);
    if (allyCharges > 0 && nearest && allyCooldown <= 0) {
      allyCharges--;
      allyCooldown = 1.55;
      damage(nearest, 1);
      if (ally) {
        const p = ally.group.position;
        const target = nearest.cat.group.position;
        ally.group.rotation.y = Math.atan2(target.x - p.x, target.z - p.z);
      }
    }
    strength = Math.max(0, strength - pressure * dt * (3.5 + wave * 0.55));
    ring.material.color.setHex(pressure ? 0xee7466 : 0xffd95d);
    ring.material.opacity = pressure ? 0.65 + 0.22 * Math.sin(time * 12) : 0.78;
    if (strength === 0) {
      for (const rival of rivals) rival.cat.group.visible = false;
      const scout = rivals[0].cat.group;
      position(banner.position.x + 0.65, banner.position.z - 0.35, scout.position);
      scout.visible = true;
      cloth.rotation.z = -0.55;
      phase = 'defeat';
      time = 0;
    } else if (!threats) {
      if (wave === WAVES.length - 1) {
        cloth.material.color.setHex(0xffdf76);
        ring.material.color.setHex(0xede981);
        for (const rival of rivals) rival.cat.group.visible = false;
        for (const [i, friend] of friends.entries()) {
          const a = Math.PI * (0.05 + 0.16 * i);
          const p = position(banner.position.x + 1.5 * Math.cos(a), banner.position.z - 1.5 * Math.sin(a));
          friend.group.position.copy(p);
          friend.group.rotation.y = Math.atan2(banner.position.x - p.x, banner.position.z - p.z);
        }
        phase = 'victory';
        time = 0;
      } else {
        strength = Math.min(100, strength + 10);
        prepare(wave + 1);
        phase = 'regroup';
        time = 0;
        announce(`Next attack: ${WAVES[wave].name}. Rally ${WAVES[wave].ally} at the banner.`, 5);
      }
    }
  }

  return {
    group, banner, rivals, friends, start, stop, update, strike, rally,
    get active() { return phase !== 'idle'; },
    get cinematic() { return Object.hasOwn(DEFENSE_SCENE_DURATION, phase); },
    get completed() { return completed; },
    set completed(value) { completed = value; },
    get state() {
      return { phase, time, wave: wave + 1, site: WAVES[wave].name, ally: WAVES[wave].ally,
        strength: Math.ceil(strength), rallied, allyCharges,
        threats: rivals.filter(rival => rival.life > 0).length };
    },
  };
}
