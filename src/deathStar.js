import * as T from 'three';

const HITS = 5;
const SHIELD_HITS = 2;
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
  let shimmer = 0;
  let shotTime = 0;
  return {
    group, beam, target, shieldTarget,
    get objective() { return shieldHits < SHIELD_HITS ? 'generator' : 'core'; },
    get remaining() { return HITS - hits; },
    fire(aircraft) {
      if (shotTime > 0 || hits >= HITS) return null;
      const position = aircraft.group.position;
      const { yaw, pitch } = aircraft.state;
      forward.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
      const shielded = shieldHits < SHIELD_HITS;
      const objective = shielded ? shieldTarget : target;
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
    update(dt) {
      shotTime = Math.max(0, shotTime - dt);
      shimmer = Math.max(0, shimmer - dt * 3);
      shield.material.opacity = 0.16 + shimmer * 0.56;
      generator.rotation.y += dt * 1.8;
      beam.visible = shotTime > 0;
      beam.material.opacity = Math.min(1, shotTime * 10);
      shell.emissive.setHex(0xa44228);
      shell.emissiveIntensity = hits / HITS * 0.35 + shotTime;
    },
    explode(progress) {
      hull.visible = seam.visible = dish.visible = progress < 0.38;
      burst.visible = true;
      burst.scale.setScalar(1 + 24 * progress);
      burst.material.opacity = 1 - progress;
    },
    dispose() {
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
