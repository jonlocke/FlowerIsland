import { townSign } from './buildingKit.js';
import { expansionSurfaceHeight as ground } from './islandExpansion.js';

export function createPatrolStops(spots, trailhead) {
  function stop(id, label, goal, dx, dz) {
    const { x, z } = spots.find(spot => spot.id === id);
    const target = { id, label, goal, x: x + dx, z: z + dz };
    target.y = ground(target.x, target.z);
    return target;
  }
  return [
    stop('mouse', 'Thicket', 'Look in the thicket for mice', -0.4, 1.5),
    stop('sun', 'Sunny Rocks', 'Check the sunny rocks for tracks', 0, 1.4),
    stop('fish', 'Pond', 'Check the pond for fish', -1.4, 1.4),
    stop('shrew', 'Wood edge', 'Check the border by the tall grass', 0, 1.5),
    { ...trailhead, id: 'return', label: 'Camp trail', goal: 'Return to camp' },
  ];
}

export function createPatrolGuide(group, stops) {
  const signs = stops.map(stop => {
    const sign = townSign(stop.label, 1.55, 1.1);
    sign.traverse(object => { object.raycast = () => {}; });
    sign.position.set(stop.x, stop.y + 1.1, stop.z);
    group.add(sign);
    return sign;
  });
  return (trip, player) => {
    signs.forEach((sign, index) => {
      sign.visible = trip?.stop === index;
      if (sign.visible) sign.rotation.y = Math.atan2(player.x - sign.position.x, player.z - sign.position.z);
    });
  };
}

export function atPatrolStop(player, stop) {
  return Math.hypot(player.x - stop.x, player.z - stop.z) < 2.1 && Math.abs(player.y - stop.y) < 2;
}

export function walkPatrol(trip, stop, dt) {
  const dx = stop.x - trip.lead.x;
  const dz = stop.z - trip.lead.y;
  const distance = Math.hypot(dx, dz);
  if (distance < 0.03) return false;
  trip.heading = Math.atan2(dx, dz);
  const step = Math.min(distance, 3 * dt);
  trip.lead.x += dx * step / distance;
  trip.lead.y += dz * step / distance;
  return true;
}

export function movePatrolCats(cats, count, x, z, heading, time, dt, travelling) {
  const forwardX = Math.sin(heading);
  const forwardZ = Math.cos(heading);
  for (let index = 0; index < count; index++) {
    const beat = time * (1 + index * 0.13) + index * 2.4;
    const side = (index - (count - 1) / 2) * 1.45 + Math.sin(beat) * 0.22;
    const stagger = -index * 0.37 + Math.sin(beat * 0.73) * 0.18;
    const targetX = x + forwardZ * side + forwardX * stagger;
    const targetZ = z - forwardX * side + forwardZ * stagger;
    const cat = cats[index] ??= {
      x: targetX, z: targetZ, heading, nextPause: time + 0.75 + index * 0.73,
      pauseUntil: 0, gait: index,
    };
    const dx = targetX - cat.x;
    const dz = targetZ - cat.z;
    const distance = Math.hypot(dx, dz);
    if (travelling && time >= cat.nextPause && distance < 1.4) {
      cat.pauseUntil = time + 0.32 + index * 0.04;
      cat.nextPause = time + 4.1 + index * 0.59;
    }
    cat.paused = travelling && time < cat.pauseUntil;
    const speed = Math.min(6.2, distance * 3.8, 2.8 + index * 0.15 + Math.sin(beat) * 0.25 + distance * 1.4);
    const step = cat.paused ? 0 : Math.min(distance, speed * dt);
    cat.speed = dt > 0 ? step / dt : 0;
    cat.gait += step * 4.4;
    if (step > 0) {
      cat.x += dx * step / distance;
      cat.z += dz * step / distance;
    }
    const facing = cat.speed > 0.65 ? Math.atan2(dx, dz) : heading;
    const turn = facing - cat.heading;
    cat.heading += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 8);
  }

  // Keep clearance even when offsets swing around a corner or the pack regroups.
  for (let pass = 0; pass < count - 1; pass++) {
    for (let i = 0; i < count; i++) {
      for (let j = i + 1; j < count; j++) {
        const a = cats[i];
        const b = cats[j];
        const dx = b.x - a.x;
        const dz = b.z - a.z;
        const distance = Math.hypot(dx, dz);
        if (distance >= 1.05) continue;
        const push = (1.05 - distance) / 2;
        const pushX = push * (distance > 0 ? dx / distance : forwardZ);
        const pushZ = push * (distance > 0 ? dz / distance : -forwardX);
        a.x -= pushX;
        a.z -= pushZ;
        b.x += pushX;
        b.z += pushZ;
      }
    }
  }
}
