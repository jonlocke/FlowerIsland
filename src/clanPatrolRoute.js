import * as THREE from 'three';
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
    { ...trailhead, id: 'return', label: 'Camp trail', goal: 'Follow the trail back to camp' },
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
