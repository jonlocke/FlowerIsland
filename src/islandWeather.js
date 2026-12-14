import * as T from 'three';

const MAX_TUFTS = 150;
const MAX_LEAVES = 40;

export function duskWind(hour) {
  return T.MathUtils.smoothstep(hour, 16.95, 17.28)
    * (1 - T.MathUtils.smoothstep(hour, 17.79, 18.03));
}

function strawGeometry() {
  const positions = [];
  const colors = [];
  const root = new T.Color(0x888888);
  const tips = [new T.Color(0xffffff), new T.Color(0xe5e5e5), new T.Color(0xbfbfbf)];
  for (let i = 0; i < 8; i++) {
    const angle = i * 2.4;
    const x = Math.cos(angle);
    const z = Math.sin(angle);
    const width = 0.028;
    positions.push(x * 0.045 - z * width, 0, z * 0.045 + x * width,
      x * 0.045 + z * width, 0, z * 0.045 - x * width,
      x * (0.16 + 0.016 * i), 0.22 + i % 4 * 0.065, z * (0.16 + 0.016 * i));
    const tip = tips[i % tips.length];
    colors.push(root.r, root.g, root.b, root.r, root.g, root.b, tip.r, tip.g, tip.b);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  return geometry;
}

export function createIslandWeather(groundHeight, { foliage = 1, particles: particleDensity = 1 } = {}) {
  const tuftLimit = Math.round(MAX_TUFTS * foliage);
  const leafLimit = Math.round(MAX_LEAVES * particleDensity);
  const group = new T.Group();
  group.name = 'island-weather';
  const straw = new T.InstancedMesh(strawGeometry(), new T.MeshLambertMaterial({
    side: T.DoubleSide, vertexColors: true,
  }), tuftLimit);
  straw.name = 'brushable-straw-tufts';
  const leaves = new T.InstancedMesh(new T.PlaneGeometry(0.17, 0.085), new T.MeshLambertMaterial({
    side: T.DoubleSide,
  }), leafLimit);
  leaves.name = 'windblown-leaves';
  for (const batch of [straw, leaves]) {
    batch.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batch.count = 0;
    batch.frustumCulled = false;
    group.add(batch);
  }

  let seed = 31913;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const tint = [0xd7ad42, 0x9ba33c, 0xc88434, 0xa7af46].map(c => new T.Color(c));
  const tuftColors = [0x44713a, 0x638546, 0x758e49, 0x91a950, 0xdcb65e].map(c => new T.Color(c));
  const tufts = [];
  const branches = [];
  const particles = [];
  const dummy = new T.Object3D();
  const ray = new T.Raycaster();
  const probe = new T.Vector3();
  const down = new T.Vector3(0, -1, 0);
  const previous = new T.Vector3();
  let tracking = false;
  let spawnBudget = 0;
  let time = 0;

  function populate(model) {
    const grass = model.getObjectByName('world_grass');
    const treeLeaves = model.getObjectByName('world_leaves');
    if (!grass || !treeLeaves) return;
    model.updateMatrixWorld(true);
    for (let i = 0; i < 540 && tufts.length < tuftLimit; i++) {
      const x = 5.1 + random() * 22.8;
      const z = 5.1 + random() * 21.3;
      if (x > 17 && x < 24 && z > 11 && z < 19) continue; // hut footprint
      ray.set(probe.set(x, 40, z), down);
      const hit = ray.intersectObject(model, true)[0];
      if (hit?.object !== grass || tufts.some(tuft => Math.hypot(tuft.x - x, tuft.z - z) < 0.42)) continue;
      const dry = tufts.length % 4 === 0;
      straw.setColorAt(tufts.length, dry ? tuftColors[4] : tuftColors[i % 4]);
      tufts.push({ x, y: hit.point.y + 0.015, z, size: 0.8 + random() * 0.62,
        yaw: random() * Math.PI * 2, bendX: 0, bendZ: 0 });
    }
    for (let x = 4.5; x <= 28; x += 1.4) {
      for (let z = 4.5; z <= 28; z += 1.4) {
        ray.set(probe.set(x, 40, z), down);
        const canopy = ray.intersectObject(treeLeaves, false)[0];
        if (!canopy) continue;
        branches.push({ x, y: canopy.point.y - 0.25, z });
      }
    }
    straw.count = tufts.length;
    if (straw.instanceColor) straw.instanceColor.needsUpdate = true;
  }

  function update(dt, hour, player, active) {
    group.visible = active;
    if (!active) {
      tracking = false;
      particles.length = 0;
      leaves.count = 0;
      spawnBudget = 0;
      return;
    }
    time += dt;
    const strength = duskWind(hour);
    const gust = 0.14 + strength * (0.64 + 0.36 * Math.sin(time * 2.3));
    const moving = tracking && Math.hypot(player.x - previous.x, player.z - previous.z) > 0.016;
    for (const [i, tuft] of tufts.entries()) {
      const dx = tuft.x - player.x, dz = tuft.z - player.z;
      const distance = Math.hypot(dx, dz);
      if (moving && distance < 0.76 && distance > 0.015 && Math.abs(player.y - tuft.y) < 0.8) {
        const brush = 0.84 * (1 - distance / 0.84);
        tuft.bendX = dz / distance * brush;
        tuft.bendZ = -dx / distance * brush;
      }
      const relax = Math.exp(-dt * 3.2);
      tuft.bendX *= relax;
      tuft.bendZ *= relax;
      dummy.position.set(tuft.x, tuft.y, tuft.z);
      dummy.rotation.set(tuft.bendX + gust * Math.sin(time * 4 + i) * 0.18, tuft.yaw,
        tuft.bendZ + gust * (0.12 + 0.14 * Math.sin(time * 3.5 + i * 0.4)), 'XZY');
      dummy.scale.setScalar(tuft.size);
      dummy.updateMatrix();
      straw.setMatrixAt(i, dummy.matrix);
    }
    straw.instanceMatrix.needsUpdate = true;
    previous.copy(player);
    tracking = true;

    spawnBudget = strength > 0 ? spawnBudget + dt * strength * 8 * particleDensity : 0;
    while (spawnBudget >= 1 && particles.length < leafLimit && branches.length) {
      spawnBudget -= 1;
      const branch = branches[Math.floor(random() * branches.length)];
      particles.push({ ...branch, age: 0, spin: random() * 7, drift: 0.68 + random() * 0.76,
        drop: 0.95 + random() * 0.65, color: tint[Math.floor(random() * tint.length)] });
    }
    spawnBudget = Math.min(spawnBudget, 1);
    for (let i = particles.length - 1; i >= 0; i--) {
      const leaf = particles[i];
      leaf.age += dt;
      leaf.x += dt * leaf.drift * (0.45 + 1.4 * gust);
      leaf.z += dt * (0.45 + 0.22 * Math.sin(leaf.age * 4 + leaf.spin));
      leaf.y -= dt * (leaf.drop + 0.18 * Math.sin(leaf.age * 5 + leaf.spin));
      if (leaf.age > 8 || leaf.y <= (groundHeight(leaf.x, leaf.z) ?? 2) + 0.05) particles.splice(i, 1);
    }
    for (const [i, leaf] of particles.entries()) {
      dummy.position.set(leaf.x, leaf.y, leaf.z);
      dummy.rotation.set(leaf.spin + leaf.age * 3, leaf.age * 2, Math.sin(leaf.age * 4 + leaf.spin));
      dummy.scale.setScalar(1 + 0.2 * Math.sin(leaf.spin));
      dummy.updateMatrix();
      leaves.setMatrixAt(i, dummy.matrix);
      leaves.setColorAt(i, leaf.color);
    }
    leaves.count = particles.length;
    leaves.instanceMatrix.needsUpdate = true;
    if (leaves.instanceColor) leaves.instanceColor.needsUpdate = true;
  }

  return { group, populate, update };
}
