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
  const hullBands = new T.Group();
  for (const height of [-5.2, -2.65, 2.65, 5.2]) {
    const radius = Math.sqrt(8.5 ** 2 - height ** 2);
    const band = new T.Mesh(new T.TorusGeometry(radius, 0.045, 5, 48), seam.material);
    band.rotation.x = Math.PI / 2;
    band.position.y = height;
    hullBands.add(band);
  }
  const portholes = new T.InstancedMesh(new T.BoxGeometry(0.085, 0.068, 0.23),
    new T.MeshBasicMaterial({ color: 0xcde5e8 }), 64);
  const port = new T.Object3D();
  for (let i = 0; i < portholes.count; i++) {
    const angle = i * Math.PI / 16;
    const y = i < 32 ? 0.63 : -0.66;
    port.position.set(Math.cos(angle) * 8.49, y, Math.sin(angle) * 8.49);
    port.rotation.y = -angle;
    port.updateMatrix();
    portholes.setMatrixAt(i, port.matrix);
  }
  hullBands.add(portholes);
  const dish = new T.Group();
  const coreOffset = new T.Vector3(-7, 3, 0);
  dish.quaternion.setFromUnitVectors(new T.Vector3(0, 0, 1), coreOffset.clone().normalize());
  const dishRim = new T.Mesh(
    new T.CircleGeometry(2.55, 28),
    new T.MeshStandardMaterial({ color: 0x404b58, side: T.DoubleSide }),
  );
  dishRim.position.z = 8.2;
  const core = new T.Mesh(
    new T.TorusGeometry(1.1, 0.19, 8, 24),
    new T.MeshBasicMaterial({ color: 0x9cf8a4 }),
  );
  core.position.z = 8.56;
  const rim = new T.Mesh(new T.TorusGeometry(2.52, 0.09, 6, 36), seam.material);
  rim.position.z = 8.36;
  const emitter = new T.Mesh(new T.OctahedronGeometry(0.56),
    new T.MeshBasicMaterial({ color: 0xb8ffcf }));
  emitter.position.z = 8.49;
  dish.add(dishRim, rim, core, emitter);
  group.add(hull, hullBands, seam, dish);
  const target = group.position.clone().add(coreOffset);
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
  const shield = new T.Mesh(new T.SphereGeometry(9.15, 36, 24), new T.ShaderMaterial({
    transparent: true, depthWrite: false, blending: T.AdditiveBlending,
    uniforms: { strength: { value: 0.6 }, time: { value: 0 } },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vView;
      varying float vHeight;
      void main() {
        vec4 p = modelViewMatrix * vec4(position, 1.0);
        vNormal = normalize(normalMatrix * normal);
        vView = -p.xyz;
        vHeight = position.y;
        gl_Position = projectionMatrix * p;
      }
    `,
    fragmentShader: `
      uniform float strength, time;
      varying vec3 vNormal, vView;
      varying float vHeight;
      void main() {
        float rim = pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vView))), 2.45);
        float ripple = pow(0.5 + 0.5 * sin(vHeight * 1.8 - time * 1.5), 14.0);
        gl_FragColor = vec4(0.34, 0.76, 1.0, strength * (rim * 0.47 + ripple * 0.10 + 0.035));
      }
    `,
  }));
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
  const shockwave = new T.Mesh(new T.TorusGeometry(1, 0.024, 9, 64),
    new T.MeshBasicMaterial({ color: 0xffda92, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
  shockwave.rotation.set(0.15, Math.PI / 2, 0);
  shockwave.visible = false;
  group.add(shockwave);
  const chain = Array.from({ length: 11 }, (_, index) => {
    const flash = new T.Mesh(new T.SphereGeometry(1, 10, 7),
      new T.MeshBasicMaterial({ color: index % 2 ? 0xff9046 : 0xffe099, transparent: true, depthWrite: false }));
    const angle = index * 2.39996;
    flash.position.set(-3 + 5.9 * Math.cos(angle), Math.sin(angle * 1.6) * 6.5, 7.2 * Math.sin(angle));
    flash.visible = false;
    group.add(flash);
    return flash;
  });
  const debris = new T.InstancedMesh(new T.DodecahedronGeometry(0.49, 0), shell, 70);
  debris.frustumCulled = false;
  debris.visible = false;
  group.add(debris);
  const pose = new T.Object3D();
  const letters = [
    ['01110', '11011', '10001', '11111', '10001', '10001', '10001'],
    ['10001', '10001', '10001', '10001', '01010', '01010', '00100'],
    ['01110', '11011', '10001', '11111', '10001', '10001', '10001'],
  ];
  const sparks = [];
  letters.forEach((letter, i) => letter.forEach((row, y) => [...row].forEach((bit, x) => {
    if (bit === '1') sparks.push(new T.Vector3(0, 11 - y * 1.47, (i * 6 + x - 8) * 1.49));
  })));
  const fireworks = new T.InstancedMesh(new T.OctahedronGeometry(0.36),
    new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false }), sparks.length);
  fireworks.frustumCulled = false;
  fireworks.visible = false;
  const sparkColors = [0xffad72, 0xfbe683, 0xffa6d3, 0xc0e9ff].map(color => new T.Color(color));
  sparks.forEach((_, i) => fireworks.setColorAt(i, sparkColors[i % sparkColors.length]));
  group.add(fireworks);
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
      if (blocked) {
        shimmer = 1;
        return 'shielded';
      }
      if (!aligned) return 'miss';
      if (shielded) {
        shieldHits++;
        if (shieldHits < SHIELD_HITS) return 'generator-hit';
        island.visible = shield.visible = false;
        return 'generator-down';
      }
      if (turrets) {
        turretHits++;
        if (turretHits < TURRET_HITS) return 'turret-hit';
        turretBank.visible = false;
        return 'turrets-down';
      }
      hits++;
      return 'hit';
    },
    update(dt) {
      orbitTime += dt;
      drones.visible = hits < HITS;
      for (const [i, drone] of drones.children.entries()) {
        const angle = orbitTime * 0.53 + i * Math.PI / 3;
        drone.position.set(Math.cos(angle) * 10, Math.sin(angle * 2) * 2.8, Math.sin(angle) * 13);
        drone.rotation.y = -angle;
      }
      shotTime = Math.max(0, shotTime - dt);
      shimmer = Math.max(0, shimmer - dt * 3);
      shield.material.uniforms.strength.value = 0.64 + shimmer * 0.31;
      shield.material.uniforms.time.value = orbitTime;
      generator.rotation.y += dt * 1.8;
      emitter.rotation.z = orbitTime * 0.7;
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
      const time = progress * 6.3;
      hull.visible = hullBands.visible = seam.visible = dish.visible = time < 1.2;
      burst.visible = time >= 0.65 && time < 2.4;
      burst.scale.setScalar(1 + Math.max(0, time - 0.65) * 11);
      burst.material.opacity = T.MathUtils.clamp(1 - (time - 0.65) / 1.75, 0, 1);
      shockwave.visible = time >= 0.8 && time < 2.85;
      shockwave.scale.setScalar(5 + Math.max(0, time - 0.8) * 13);
      shockwave.material.opacity = (1 - T.MathUtils.smoothstep(time, 0.95, 2.85)) * 0.7;
      chain.forEach((flash, index) => {
        const age = time - index * 0.105;
        flash.visible = age >= 0 && age < 0.8;
        flash.material.opacity = Math.max(0, 1 - age / 0.8);
        flash.scale.setScalar(0.4 + Math.max(0, age) * 8);
      });
      debris.visible = time >= 0.3 && time < 4.15;
      if (debris.visible) {
        const age = Math.max(0, time - 0.3);
        for (let i = 0; i < debris.count; i++) {
          const angle = i * 2.39996;
          const y = 1 - i * 2 / debris.count;
          const radius = 6 + age * (3 + i % 8);
          pose.position.set(Math.cos(angle) * radius, y * radius - age * age * 0.8, Math.sin(angle) * radius);
          pose.rotation.set(age * i, age * 2, age + i);
          pose.scale.setScalar((0.35 + (i % 7) * 0.18) * Math.max(0.05, 1 - age / 4));
          pose.updateMatrix();
          debris.setMatrixAt(i, pose.matrix);
        }
        debris.instanceMatrix.needsUpdate = true;
      }
      fireworks.visible = time > 2.55;
      if (fireworks.visible) {
        const spread = T.MathUtils.smoothstep(time, 2.55, 3.65);
        fireworks.material.opacity = 1 - T.MathUtils.smoothstep(time, 5.65, 6.35);
        sparks.forEach((spark, i) => {
          pose.position.copy(spark).multiplyScalar(spread);
          pose.rotation.set(time, i, time * 2);
          pose.scale.setScalar(0.78 + 0.18 * Math.sin(time * 4 + i * 1.73));
          pose.updateMatrix();
          fireworks.setMatrixAt(i, pose.matrix);
        });
        fireworks.instanceMatrix.needsUpdate = true;
      }
    },
    dispose() {
      bolts.removeFromParent();
      boltMaterial.dispose();
      boltGeo.dispose();
      beam.removeFromParent();
      group.removeFromParent();
      beamGeometry.dispose();
      beam.material.dispose();
      const materials = new Set();
      group.traverse(node => {
        node.geometry?.dispose();
        if (node.material) materials.add(node.material);
      });
      for (const material of materials) material.dispose();
    },
  };
}
