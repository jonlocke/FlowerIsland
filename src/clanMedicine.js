import * as THREE from 'three';
import { townSign } from './buildingKit.js';
import { createClanCat } from './cat.js';
import { CINDERS, befriend } from './clan.js';

export function createClanMedicine(nursery) {
  const cat = createClanCat(CINDERS);
  const group = new THREE.Group();
  group.name = 'Cinderpelt’s medicine nook';
  group.visible = false;
  group.add(cat.group);
  const sign = townSign('Herbs', 0.9, 0.66);
  sign.position.set(0.54, 0, -0.45);
  group.add(sign);
  const cube = new THREE.BoxGeometry();
  const soil = new THREE.MeshLambertMaterial({ color: 0x6d503c });
  const leaf = new THREE.MeshLambertMaterial({ color: 0x82904e });
  const flowers = new THREE.MeshLambertMaterial({ color: 0xc9a56d });
  const basket = new THREE.Mesh(cube, soil);
  basket.scale.set(0.45, 0.12, 0.28);
  basket.position.set(0.68, 0.07, 0.19);
  group.add(basket);
  for (let i = 0; i < 4; i++) {
    const stalk = new THREE.Mesh(cube, leaf);
    stalk.scale.set(0.065, 0.22, 0.06);
    stalk.position.set(0.52 + i * 0.1, 0.21, 0.19);
    stalk.rotation.z = (i - 1.5) * 0.2;
    const bud = new THREE.Mesh(cube, flowers);
    bud.scale.set(1.15, 0.34, 1.15);
    bud.position.y = 0.46;
    stalk.add(bud);
    group.add(stalk);
  }
  group.traverse(object => { if (object.isMesh) object.raycast = () => {}; });
  const base = new THREE.Vector3(nursery.position.x - 2.1, 0, nursery.position.z + 1.15);
  let placed = false;
  return {
    cat, group,
    near(player) {
      return placed && Math.abs(player.y - group.position.y) < 1.2
        && (group.position.x - player.x) ** 2 + (group.position.z - player.z) ** 2 < 1.9 ** 2;
    },
    update(dt, time, player, ground) {
      if (!placed) {
        const height = ground(base.x, base.z);
        if (height == null) return;
        placed = group.visible = true;
        group.position.set(base.x, height + 0.03, base.z);
      }
      const walk = (time % 20) / 3.2;
      const moving = walk < 1;
      const phase = walk * Math.PI * 2;
      const uneven = moving ? Math.sin(phase * 3) : 0;
      cat.group.position.x = moving ? Math.sin(phase) * 0.32 : 0;
      cat.group.position.y = Math.abs(uneven) * 0.035;
      cat.group.rotation.z = uneven * 0.12;
      cat.group.rotation.y = moving && Math.cos(phase) < 0 ? -Math.PI / 2 : Math.PI / 2;
      cat.update(dt, player);
    },
  };
}

export function askCinderpelt(clan) {
  for (const cat of Object.values(clan.cats)) cat.happy = Math.max(cat.happy, 90);
  befriend(clan.cats.Cinderpelt, 3);
  return 'Cinderpelt makes the rounds. “A little rest for everyone, even Clan leaders!”';
}
