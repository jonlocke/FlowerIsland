import * as T from 'three';

const LAND_SIZE = 32;
const MARGIN = 3;
const EXTENT = LAND_SIZE + MARGIN * 2;
const RESOLUTION = EXTENT * 5;
const MAX_DISTANCE = 3;

// Use the baked grass footprint as a soft field shared across every terrain mesh.
export function bakeGroundCover(grass) {
  const cells = new Uint8Array(LAND_SIZE * LAND_SIZE);
  const { position, normal } = grass.geometry.attributes;
  const index = grass.geometry.index;
  for (let i = 0; i < index.count; i += 3) {
    const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
    if (normal.getY(a) < 0.9) continue;
    const x = Math.floor(Math.min(position.getX(a), position.getX(b), position.getX(c)));
    const z = Math.floor(Math.min(position.getZ(a), position.getZ(b), position.getZ(c)));
    if (x >= 0 && z >= 0 && x < LAND_SIZE && z < LAND_SIZE) cells[z * LAND_SIZE + x] = 1;
  }
  const cover = new Uint8Array(cells.length);
  const weights = [1, 4, 6, 4, 1];
  for (let z = 0; z < LAND_SIZE; z++) {
    for (let x = 0; x < LAND_SIZE; x++) {
      let sample = 0;
      for (let dz = -2; dz <= 2; dz++) {
        for (let dx = -2; dx <= 2; dx++) {
          const px = x + dx, pz = z + dz;
          if (px >= 0 && pz >= 0 && px < LAND_SIZE && pz < LAND_SIZE) {
            sample += cells[pz * LAND_SIZE + px] * weights[dx + 2] * weights[dz + 2];
          }
        }
      }
      cover[z * LAND_SIZE + x] = Math.round(sample * 255 / 256);
    }
  }
  const texture = new T.DataTexture(cover, LAND_SIZE, LAND_SIZE, T.RedFormat);
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.name = 'Flower Island ground cover';
  texture.needsUpdate = true;
  return texture;
}

export function flattenShoreWater(water, waterLevel) {
  if (!water) return;
  const original = water.geometry;
  original.computeBoundingBox();
  const size = original.boundingBox.getSize(new T.Vector3());
  const center = original.boundingBox.getCenter(new T.Vector3());
  water.geometry = new T.PlaneGeometry(size.x, size.z).rotateX(-Math.PI / 2)
    .translate(center.x, waterLevel, center.z);
  original.dispose();
}

/** Distance from playable water to the exposed terrain, in 1/5-block steps. */
export function bakeShoreDistance(groundMeshes, waterLevel) {
  const land = new Uint8Array(LAND_SIZE * LAND_SIZE);
  const sandTop = new Float32Array(land.length);
  for (const mesh of groundMeshes) {
    if (!mesh) continue;
    const { geometry } = mesh;
    const position = geometry.getAttribute('position');
    const normal = geometry.getAttribute('normal');
    const indices = geometry.getIndex();
    for (let i = 0; i < indices.count; i += 3) {
      const a = indices.getX(i), b = indices.getX(i + 1), c = indices.getX(i + 2);
      if (normal.getY(a) < 0.9 || position.getY(a) <= waterLevel + 0.01) continue;
      const minX = Math.floor(Math.min(position.getX(a), position.getX(b), position.getX(c)));
      const minZ = Math.floor(Math.min(position.getZ(a), position.getZ(b), position.getZ(c)));
      if (minX >= 0 && minX < LAND_SIZE && minZ >= 0 && minZ < LAND_SIZE) {
        const cell = minZ * LAND_SIZE + minX;
        land[cell] = 1;
        if (mesh.name === 'world_sand') sandTop[cell] = Math.max(sandTop[cell], position.getY(a));
      }
    }
  }
  const dry = (x, z) => x >= 0 && x < LAND_SIZE && z >= 0 && z < LAND_SIZE
    && land[z * LAND_SIZE + x] === 1;
  const coast = [];
  for (let z = 0; z < LAND_SIZE; z++) {
    for (let x = 0; x < LAND_SIZE; x++) {
      if (dry(x, z) && !(dry(x + 1, z) && dry(x - 1, z) && dry(x, z + 1) && dry(x, z - 1))) {
        coast.push([x, z]);
      }
    }
  }

  const distances = new Uint8Array(RESOLUTION * RESOLUTION);
  for (let j = 0; j < RESOLUTION; j++) {
    const z = (j + 0.5) * EXTENT / RESOLUTION - MARGIN;
    for (let i = 0; i < RESOLUTION; i++) {
      const x = (i + 0.5) * EXTENT / RESOLUTION - MARGIN;
      if (dry(Math.floor(x), Math.floor(z))) continue;
      let closest = MAX_DISTANCE ** 2;
      for (const [left, top] of coast) {
        const dx = Math.max(left - x, x - left - 1, 0);
        if (dx * dx >= closest) continue;
        const dz = Math.max(top - z, z - top - 1, 0);
        closest = Math.min(closest, dx * dx + dz * dz);
      }
      distances[j * RESOLUTION + i] = Math.round(Math.sqrt(closest) / MAX_DISTANCE * 255);
    }
  }
  const texture = new T.DataTexture(distances, RESOLUTION, RESOLUTION, T.RedFormat);
  texture.name = 'flower-island-shore-distance';
  texture.minFilter = texture.magFilter = T.LinearFilter;
  texture.needsUpdate = true;
  const sandCells = coast.map(([x, z]) => ({ x, z, y: sandTop[z * LAND_SIZE + x] }))
    .filter(cell => cell.y > waterLevel);
  return { texture, extent: new T.Vector4(-MARGIN, -MARGIN, EXTENT, MAX_DISTANCE), waterLevel, sandCells };
}

export function createBeachDetails(model, sandCells, waterLevel) {
  const group = new T.Group();
  group.name = 'beach-pebbles-and-reeds';
  const pebble = new T.InstancedMesh(new T.DodecahedronGeometry(0.1), new T.MeshLambertMaterial(), sandCells.length * 3);
  const reedShape = new T.BufferGeometry();
  const blades = [];
  for (let i = 0; i < 6; i++) {
    const angle = i * 2.399;
    const x = Math.cos(angle), z = Math.sin(angle);
    const height = 0.16 + 0.042 * i;
    blades.push(x * 0.035 - z * 0.018, 0, z * 0.035 + x * 0.018,
      x * 0.035 + z * 0.018, 0, z * 0.035 - x * 0.018,
      x * (0.12 + i * 0.013), height, z * (0.12 + i * 0.013));
  }
  reedShape.setAttribute('position', new T.Float32BufferAttribute(blades, 3));
  reedShape.computeVertexNormals();
  const reeds = new T.InstancedMesh(reedShape, new T.MeshLambertMaterial({ side: T.DoubleSide }), sandCells.length);
  const pebbleColors = [0xaa9b82, 0x847a6b, 0xbab19a, 0xc8ae88].map(c => new T.Color(c));
  const reedColors = [0x83904b, 0xa99c45, 0x657c40].map(c => new T.Color(c));
  const dummy = new T.Object3D();
  const ray = new T.Raycaster(new T.Vector3(), new T.Vector3(0, -1, 0));
  let seed = 8351;
  const next = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  let pebbles = 0, tufts = 0;
  model.updateMatrixWorld(true);
  for (const cell of sandCells) {
    const x = cell.x + 0.27 + next() * 0.46;
    const z = cell.z + 0.27 + next() * 0.46;
    ray.ray.origin.set(x, 32, z);
    const hit = ray.intersectObject(model, true)[0];
    if (hit?.object.name !== 'world_sand' || hit.point.y <= waterLevel + 0.05) continue;
    const y = hit.point.y;
    if (next() < 0.27) {
      dummy.position.set(x, y, z);
      dummy.rotation.set(0, next() * Math.PI * 2, 0);
      dummy.scale.setScalar(0.60 + next() * 0.43);
      dummy.updateMatrix();
      reeds.setMatrixAt(tufts, dummy.matrix);
      reeds.setColorAt(tufts++, reedColors[Math.floor(next() * reedColors.length)]);
    }
    if (next() < 0.4) continue;
    for (let i = 0; i < 3; i++) {
      const rockX = x + (next() - 0.5) * 0.24, rockZ = z + (next() - 0.5) * 0.24;
      ray.ray.origin.set(rockX, 32, rockZ);
      const rockGround = ray.intersectObject(model, true)[0];
      if (rockGround?.object.name !== 'world_sand' || rockGround.point.y <= waterLevel + 0.02) continue;
      dummy.position.set(rockX, rockGround.point.y + 0.021, rockZ);
      dummy.rotation.set(0.16, next() * Math.PI * 2, 0);
      dummy.scale.set(0.34 + next() * 0.7, 0.22 + next() * 0.2, 0.25 + next() * 0.6);
      dummy.updateMatrix();
      pebble.setMatrixAt(pebbles, dummy.matrix);
      pebble.setColorAt(pebbles++, pebbleColors[Math.floor(next() * pebbleColors.length)]);
    }
  }
  for (const [mesh, count] of [[pebble, pebbles], [reeds, tufts]]) {
    mesh.count = count;
    mesh.receiveShadow = true;
    group.add(mesh);
  }
  return group;
}

export function createShoreLights() {
  const group = new T.Group();
  group.name = 'shore-lanterns';
  const metal = new T.MeshLambertMaterial({ color: 0x494238 });
  const glass = new T.MeshLambertMaterial({ color: 0x976a3b, emissive: 0xffad48, emissiveIntensity: 0 });
  const bulbs = [];

  function lantern(position, hanging) {
    const fixture = new T.Group();
    fixture.position.copy(position);
    group.add(fixture);
    const box = (width, height, y, material) => {
      const part = new T.Mesh(new T.BoxGeometry(width, height, width), material);
      part.position.y = y;
      fixture.add(part);
    };
    box(0.20, 0.23, 0, glass);
    box(0.27, 0.065, 0.145, metal);
    box(0.24, 0.055, -0.145, metal);
    box(0.055, hanging ? 0.32 : 0.34, hanging ? 0.30 : -0.31, metal);
    const light = new T.PointLight(0xffb85c, 0, hanging ? 7.3 : 5, 2);
    fixture.add(light);
    bulbs.push({ light, power: hanging ? 15 : 5.5 });
  }

  function place(stall, jetty) {
    if (!stall || !jetty || bulbs.length) return;
    const out = new T.Vector3(jetty.x - stall.x, 0, jetty.z - stall.z).normalize();
    const right = new T.Vector3(out.z, 0, -out.x);
    lantern(new T.Vector3(stall.x, stall.y + 3.52, stall.z)
      .addScaledVector(out, 0.8).addScaledVector(right, 0.65), true);
    lantern(new T.Vector3(jetty.x, jetty.y + 0.48, jetty.z)
      .addScaledVector(out, -1.06).addScaledVector(right, 0.81), false);
  }

  function update(night) {
    const glow = T.MathUtils.smoothstep(night, 0.20, 0.90);
    glass.emissiveIntensity = glow * 1.24;
    for (const { light, power } of bulbs) light.intensity = power * glow;
  }

  return { group, place, update };
}
