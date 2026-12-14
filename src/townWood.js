import * as THREE from 'three';

// Two loops and a cross-trail lead from the east end of the village street.
const TRAILS = [
  [[32, -95], [39, -96], [44, -100], [50, -100]],
  [[50, -100], [58, -97], [66, -102], [68, -111], [62, -119],
    [54, -121], [48, -116], [46, -108], [50, -100]],
  [[54, -121], [52, -128], [57, -134], [68, -133], [72, -125], [62, -119]],
  [[46, -108], [54, -109], [60, -112], [68, -111]],
];
const segments = TRAILS.flatMap(points => points.slice(1).map(([x, z], i) => {
  const [ax, az] = points[i];
  const dx = x - ax;
  const dz = z - az;
  return { ax, az, dx, dz, lengthSquared: dx * dx + dz * dz };
}));

export function woodTrailDistance(x, z) {
  if (x < 28 || x > 76 || z > -91 || z < -138) return Infinity;
  let nearest = Infinity;
  for (const { ax, az, dx, dz, lengthSquared } of segments) {
    const t = THREE.MathUtils.clamp(((x - ax) * dx + (z - az) * dz) / lengthSquared, 0, 1);
    nearest = Math.min(nearest, (x - ax - t * dx) ** 2 + (z - az - t * dz) ** 2);
  }
  return Math.sqrt(nearest);
}

const bark = new THREE.CylinderGeometry(0.11, 0.17, 1, 6);
const branches = new THREE.CylinderGeometry(0.10, 1, 1, 7, 2);
const leaves = new THREE.IcosahedronGeometry(1, 0);
const material = new THREE.MeshLambertMaterial();
const greens = [0x24453b, 0x345344, 0x3f6049, 0x4c6548];
const shrubs = [0x526d3e, 0x65764a, 0x6b6250, 0x526b58];
const snow = new THREE.Color(0xdeebed);

function scatter(x, z, salt) {
  const seed = Math.imul(x + salt, 374761393) ^ Math.imul(z - salt, 668265263);
  return ((Math.imul(seed ^ (seed >>> 13), 1274126177) >>> 0) / 4294967296);
}

export function createWoodChunk(cx, cz, size, heightAt, recordBase) {
  const minX = cx * size;
  const minZ = cz * size;
  if (minX >= 78 || minX + size < 37 || minZ >= -86 || minZ + size < -140) return null;

  const instances = new Map([[bark, []], [branches, []], [leaves, []]]);
  function add(geometry, color, x, y, z, w, h, d, yaw = 0) {
    instances.get(geometry).push({ color, x, y, z, w, h, d, yaw });
  }
  for (let iz = Math.floor(minZ / 3); iz < (minZ + size) / 3; iz++) {
    for (let ix = Math.floor(minX / 3); ix < (minX + size) / 3; ix++) {
      const x = ix * 3 + scatter(ix, iz, 1) * 2.8;
      const z = iz * 3 + scatter(ix, iz, 2) * 2.8;
      if (x < minX || x >= minX + size || z < minZ || z >= minZ + size) continue;
      const density = Math.hypot((x - 56) / 21, (z + 111) / 31);
      const r = scatter(ix, iz, 3);
      if (density > 0.88 + r * 0.22) continue;
      const distance = woodTrailDistance(x, z);
      const y = heightAt(x, z);
      if (y < 2.9 || distance < 2.55 || (x < 37 && z > -114)) continue;
      const turn = scatter(ix, iz, 6) * Math.PI * 2;
      const shade = Math.min(3, Math.floor(scatter(ix, iz, 5) * 4));
      if (r > 0.39 && distance > 3.25) {
        const h = 2.6 + scatter(ix, iz, 7) * 3.6;
        const width = h * (0.22 + scatter(ix, iz, 8) * 0.09);
        const root = y - 0.06;
        recordBase?.('fir', x, root, z);
        add(bark, 0x684d38, x, root + h * 0.34, z, h * 0.38, h * 0.68, h * 0.38, turn);
        for (let tier = 0; tier < 3; tier++) {
          const mid = y + h * (0.48 + tier * 0.22);
          const radius = width * (1 - tier * 0.23);
          const tint = new THREE.Color(greens[shade]).multiplyScalar(0.9 + tier * 0.09);
          add(branches, tint, x, mid, z, radius, h * 0.36, radius * 0.93, turn + tier * 0.39);
          if (shade < 2 && tier > 0) {
            const frost = tint.clone().lerp(snow, 0.82);
            add(branches, frost, x, mid + h * 0.085, z, radius * 0.7, h * 0.20, radius * 0.64, turn + tier * 0.39);
          }
        }
      } else {
        const w = 0.43 + scatter(ix, iz, 8) * 0.73;
        const sx = x + w * 0.57;
        const sz = z - w * 0.34;
        const sy = heightAt(sx, sz);
        recordBase?.('woodland shrub', x, y, z);
        recordBase?.('woodland shrub', sx, sy, sz);
        add(leaves, shrubs[shade], x, y + w * 0.47, z, w, w * 0.58, w * 0.82, turn);
        add(leaves, shrubs[(shade + 1) % shrubs.length], sx, sy + w * 0.37, sz,
          w * 0.62, w * 0.44, w * 0.65, turn + 1);
        if (shade === 2) {
          for (let i = 0; i < 3; i++) {
            add(leaves, 0xb84d42, x + w * (i - 1) * 0.28, y + w * 0.82, z + w * 0.22, 0.085, 0.085, 0.085);
          }
        }
      }
    }
  }

  const group = new THREE.Group();
  group.name = 'Town island wood';
  const pose = new THREE.Object3D();
  const tint = new THREE.Color();
  for (const [geometry, entries] of instances) {
    if (!entries.length) continue;
    const mesh = new THREE.InstancedMesh(geometry, material, entries.length);
    mesh.name = geometry === bark ? 'Fir trunks' : geometry === branches ? 'Fir boughs' : 'Woodland shrubs';
    mesh.receiveShadow = true;
    entries.forEach(({ color, x, y, z, w, h, d, yaw }, i) => {
      pose.position.set(x, y, z);
      pose.scale.set(w, h, d);
      pose.rotation.y = yaw;
      pose.updateMatrix();
      mesh.setMatrixAt(i, pose.matrix);
      mesh.setColorAt(i, tint.set(color));
    });
    mesh.computeBoundingSphere();
    group.add(mesh);
  }
  return group.children.length ? group : null;
}
