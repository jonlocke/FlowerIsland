import * as T from 'three';

const HITS = 5;
const SHIELD_HITS = 2;
const TURRET_HITS = 3;
export const PILOT_SHIELD = 4;
const RANGE = 80;
const forward = new T.Vector3();
const toTarget = new T.Vector3();

export function createDeathStar(origin) {
  const group = new T.Group();
  group.name = 'death-star';
  group.position.copy(origin).add(new T.Vector3(63, 23, 0));

  const shell = new T.MeshStandardMaterial({ color: 0x788491, roughness: 0.83 });
  const hull = new T.Mesh(new T.SphereGeometry(8.5, 32, 24), shell);
  const seam = new T.Mesh(
    new T.TorusGeometry(8.34, 0.22, 8, 48),
    new T.MeshStandardMaterial({ color: 0x242d3c }),
  );
  seam.rotation.x = Math.PI / 2;
  const dish = new T.Group();
  dish.rotation.y = -Math.PI / 2;
  dish.rotation.x = -0.4;
  const dishRim = new T.Mesh(
    new T.CircleGeometry(2.55, 28),
    new T.MeshStandardMaterial({ color: 0x404b58, side: T.DoubleSide }),
  );
  dishRim.position.z = 8.2;
  const core = new T.Mesh(
    new T.TorusGeometry(1.1, 0.19, 8, 24),
    new T.MeshBasicMaterial({ color: 0x9cf8a4 }),
  );
  core.position.z = 8.35;
  dish.add(dishRim, core);
  group.add(hull, seam, dish);
  const target = group.position.clone().add(new T.Vector3(-7, 3, 0));
  const shieldTarget = group.position.clone().add(new T.Vector3(-12, -2, -12));
  const island = new T.Group();
  island.position.set(-12, -3.1, -12);
  const rock = new T.Mesh(new T.ConeGeometry(2.85, 2.9, 7), new T.MeshStandardMaterial({ color: 0x84776c }));
  rock.rotation.x = Math.PI;
  rock.position.y = -1.45;
  const turf = new T.Mesh(new T.CylinderGeometry(2.9, 2.8, 0.25, 7), new T.MeshStandardMaterial({ color: 0x8c9a63 }));
  const generator = new T.Mesh(new T.OctahedronGeometry(1.0), new T.MeshBasicMaterial({ color: 0x79e8ff }));
  generator.position.y = 1.1;
  island.add(rock, turf, generator);
  const shield = new T.Mesh(new T.SphereGeometry(9.15, 24, 16),
    new T.MeshBasicMaterial({ color: 0x71c8ff, wireframe: true, transparent: true, opacity: 0.22, depthWrite: false }));
  group.add(island, shield);
  const turretTarget = group.position.clone().add(new T.Vector3(-8, -2.8, 4));
  const turretBank = new T.Group();
  turretBank.position.set(-8, -2.8, 4);
  const turretMat = new T.MeshBasicMaterial({ color: 0xff995f });
  for (const offset of [-1.05, 0, 1.05]) {
    const turret = new T.Mesh(new T.BoxGeometry(0.85, 0.42, 0.63), turretMat);
    turret.position.z = offset;
    turretBank.add(turret);
  }
  group.add(turretBank);
  const drones = new T.Group();
  const droneMat = new T.MeshStandardMaterial({ color: 0x637484, emissive: 0xa34c37, emissiveIntensity: 0.45 });
  for (let i = 0; i < 6; i++) drones.add(new T.Mesh(new T.OctahedronGeometry(0.53), droneMat));
  group.add(drones);
  const bolts = new T.Group();
  const boltMaterial = new T.MeshBasicMaterial({ color: 0xffac77 });
  const boltGeo = new T.SphereGeometry(0.31, 8, 5);
  const projectiles = Array.from({ length: 9 }, () => {
    const mesh = new T.Mesh(boltGeo, boltMaterial);
    mesh.visible = false;
    bolts.add(mesh);
    return { mesh, life: 0, velocity: new T.Vector3() };
  });
  const path = new T.Line3();
  const hitPoint = new T.Vector3();
  const burst = new T.Mesh(
    new T.SphereGeometry(1, 16, 12),
    new T.MeshBasicMaterial({ color: 0xffc065, transparent: true, depthWrite: false }),
  );
  burst.visible = false;
  group.add(burst);
  const beamGeometry = new T.BufferGeometry().setFromPoints([new T.Vector3(), new T.Vector3()]);
  const beam = new T.Line(beamGeometry, new T.LineBasicMaterial({ color: 0x7fffea, transparent: true }));
  beam.frustumCulled = false;
  beam.visible = false;
  let hits = 0;
  let shieldHits = 0;
  let turretHits = 0;
  let pilotShield = PILOT_SHIELD;
  let attackTime = 2.6;
  let orbitTime = 0;
  let invulnerable = 0;
  let shimmer = 0;
  let shotTime = 0;
  return {
    group, beam, bolts, target, shieldTarget, turretTarget,
    get pilotShield() { return pilotShield; },
    get telegraph() { return attackTime > 0 && attackTime < 0.75; },
    get objective() { return shieldHits < SHIELD_HITS ? 'generator' : turretHits < TURRET_HITS ? 'turrets' : 'core'; },
    get remaining() { return HITS - hits; },
    fire(aircraft) {
      if (shotTime > 0 || hits >= HITS) return null;
      const position = aircraft.group.position;
      const { yaw, pitch } = aircraft.state;
      forward.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const shielded = shieldHits < SHIELD_HITS;
      const turrets = !shielded && turretHits < TURRET_HITS;
      const objective = shielded ? shieldTarget : turrets ? turretTarget : target;
      toTarget.subVectors(objective, position);
      const distance = toTarget.length();
      const aligned = distance < RANGE && distance > 5 && forward.dot(toTarget.normalize()) > 0.94;
      const blocked = !aligned && shielded && position.distanceTo(target) < RANGE
        && forward.dot(toTarget.subVectors(target, position).normalize()) > 0.94;
      const end = aligned ? objective : blocked ? target : forward.multiplyScalar(34).add(position);
      const vertices = beamGeometry.attributes.position;
      vertices.setXYZ(0, position.x, position.y, position.z);
      vertices.setXYZ(1, end.x, end.y, end.z);
      vertices.needsUpdate = true;
      shotTime = 0.22;
      beam.visible = true;
      if (aligned) hits++;
      return aligned ? 'hit' : 'miss';
    },
    update(dt, aircraft = null) {
      orbitTime += dt;
      drones.visible = hits < HITS;
      for (const [i, drone] of drones.children.entries()) {
        const angle = orbitTime * 0.53 + i * Math.PI / 3;
        drone.position.set(Math.cos(angle) * 10, Math.sin(angle * 2) * 2.8, Math.sin(angle) * 13);
        drone.rotation.y = -angle;
      }
      shotTime = Math.max(0, shotTime - dt);
      shimmer = Math.max(0, shimmer - dt * 3);
      shield.material.opacity = 0.16 + shimmer * 0.56;
      generator.rotation.y += dt * 1.8;
      beam.visible = shotTime > 0;
      beam.material.opacity = Math.min(1, shotTime * 10);
      shell.emissive.setHex(0xa44228);
      shell.emissiveIntensity = hits / HITS * 0.35 + shotTime;
    },
    fight(dt, aircraft) {
      const pos = aircraft.group.position;
      invulnerable = Math.max(0, invulnerable - dt);
      attackTime -= dt;
      turretMat.color.setHex(this.telegraph ? 0xffef9a : 0xff995f);
      droneMat.emissiveIntensity = this.telegraph ? 1.8 : 0.45;
      if (attackTime <= 0) {
        attackTime = turretHits < TURRET_HITS ? 2.65 : 3.25;
        const shots = turretHits < TURRET_HITS ? 3 : 2;
        const start = turretHits < TURRET_HITS ? turretTarget : group.position;
        if (pos.distanceTo(start) < 95) {
          for (let i = 0; i < shots; i++) {
            const bolt = projectiles.find(candidate => candidate.life <= 0);
            if (!bolt) break;
            bolt.mesh.position.copy(start);
            if (turretHits >= TURRET_HITS) bolt.mesh.position.add(drones.children[i * 2].position);
            bolt.mesh.position.z += (i - 1) * 1.2;
            bolt.velocity.subVectors(pos, bolt.mesh.position).normalize().multiplyScalar(26);
            bolt.life = 3.7;
          }
        }
      }
      let hit = false;
      for (const bolt of projectiles) {
        bolt.life -= dt;
        bolt.mesh.visible = bolt.life > 0;
        if (!bolt.mesh.visible) continue;
        path.start.copy(bolt.mesh.position);
        bolt.mesh.position.addScaledVector(bolt.velocity, dt);
        path.end.copy(bolt.mesh.position);
        path.closestPointToPoint(pos, true, hitPoint);
        if (hitPoint.distanceToSquared(pos) > 2.15) continue;
        bolt.life = 0;
        if (aircraft.state.barrelRollTime > 0 || invulnerable > 0) continue;
        invulnerable = 1.35;
        pilotShield = Math.max(0, pilotShield - 1);
        hit = true;
      }
      return hit;
    },
    clearShots() {
      for (const bolt of projectiles) {
        bolt.life = 0;
        bolt.mesh.visible = false;
      }
    },
    explode(progress) {
      hull.visible = seam.visible = dish.visible = progress < 0.38;
      burst.visible = true;
      burst.scale.setScalar(1 + 24 * progress);
      burst.material.opacity = 1 - progress;
    },
    dispose() {
      bolts.removeFromParent();
      boltMaterial.dispose();
      boltGeo.dispose();
      beam.removeFromParent();
      group.removeFromParent();
      beamGeometry.dispose();
      beam.material.dispose();
      group.traverse(node => {
        node.geometry?.dispose();
        node.material?.dispose();
      });
    },
  };
}
