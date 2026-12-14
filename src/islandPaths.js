import * as T from 'three';

const ROUTES = [
  [[14.5, 21.5], [14.12, 19.85], [14.25, 17.36], [14.42, 14.07],
    [15.27, 11.35], [17.15, 10.42], [19.15, 10.48], [20.5, 10.68], [20.5, 12.0]],
  [[14.5, 21.5], [14.73, 22.25], [15.62, 23.9], [15.91, 24.65], [16.49, 25.66]],
];

export function gradeHills(grass, sand, waterLevel) {
  const meshes = [grass, sand].filter(mesh => mesh?.geometry.index);
  const cell = new Map();
  const key = (x, z) => x + ',' + z;
  const cellAt = (x, z) => cell.get(key(x, z));
  for (const mesh of meshes) {
    const xyz = mesh.geometry.getAttribute('position');
    const normals = mesh.geometry.getAttribute('normal');
    const source = mesh.geometry.getIndex();
    for (let i = 0; i < source.count; i += 3) {
      const a = source.getX(i), b = source.getX(i + 1), c = source.getX(i + 2);
      if (normals.getY(a) < 0.9) continue;
      const x = Math.min(xyz.getX(a), xyz.getX(b), xyz.getX(c));
      const z = Math.min(xyz.getZ(a), xyz.getZ(b), xyz.getZ(c));
      const y = xyz.getY(a);
      if ((cellAt(x, z)?.y ?? -Infinity) < y) cell.set(key(x, z), { x, y, z, mesh });
    }
  }
  if (!cell.size) return;
  const pinned = (x, z) => (x >= 18 && x <= 23 && z >= 10 && z <= 18)
    || (x >= 15 && x <= 18 && z >= 25 && z <= 27)
    || (x >= 16 && x <= 17 && z === 28);
  const corners = new Map();
  const corner = (x, z, base) => {
    if (base > waterLevel && pinned(x, z)) return base;
    const id = key(x, z);
    if (!corners.has(id)) {
      const neighbours = [cellAt(x - 1, z - 1), cellAt(x, z - 1), cellAt(x - 1, z), cellAt(x, z)];
      const ocean = neighbours.filter(entry => entry && entry.y <= waterLevel);
      let height;
      if (neighbours.every(Boolean)) {
        if (ocean.length === 4) {
          let distance = 3;
          for (let dx = -3; dx <= 2; dx++) {
            for (let dz = -3; dz <= 2; dz++) {
              if ((cellAt(x + dx, z + dz)?.y ?? 0) <= waterLevel) continue;
              distance = Math.min(distance, Math.hypot(Math.max(dx, -dx - 1, 0), Math.max(dz, -dz - 1, 0)));
            }
          }
          height = waterLevel * (1 - T.MathUtils.smoothstep(distance, 0, 3));
        } else if (ocean.length) {
          height = waterLevel - 0.045;
        } else {
          const heights = neighbours.map(entry => entry.y);
          const maxRise = neighbours.some(entry => entry.mesh === sand) ? 2.01 : 1.01;
          if (Math.max(...heights) - Math.min(...heights) <= maxRise) {
            height = heights.reduce((sum, y) => sum + y, 0) / 4;
          }
        }
      }
      corners.set(id, height);
    }
    return corners.get(id) ?? base;
  };
  for (const mesh of meshes) rebuildSurface(mesh, cell, cellAt, corner, waterLevel);
  if (meshes.length === 2) blendTerrainNormals(...meshes);
}

function blendTerrainNormals(first, second) {
  const matching = new Map();
  const normalKey = (position, i) => [position.getX(i), position.getY(i), position.getZ(i)].join(',');
  const a = first.geometry.attributes;
  const b = second.geometry.attributes;
  const average = new T.Vector3();
  for (let i = 0; i < a.position.count; i++) {
    if (a.normal.getY(i) > 0.44) matching.set(normalKey(a.position, i), i);
  }
  for (let i = 0; i < b.position.count; i++) {
    if (b.normal.getY(i) <= 0.44) continue;
    const j = matching.get(normalKey(b.position, i));
    if (j === undefined) continue;
    average.set(a.normal.getX(j) + b.normal.getX(i), a.normal.getY(j) + b.normal.getY(i),
      a.normal.getZ(j) + b.normal.getZ(i)).normalize();
    a.normal.setXYZ(j, average.x, average.y, average.z);
    b.normal.setXYZ(i, average.x, average.y, average.z);
  }
}

function rebuildSurface(mesh, cell, cellAt, corner, waterLevel) {
  const original = mesh.geometry;
  const xyz = original.getAttribute('position');
  const normals = original.getAttribute('normal');
  const source = original.getIndex();
  const positions = [], indices = [];
  const shared = new Map();
  const vertex = (x, y, z) => {
    const id = [x, y, z].join(',');
    if (!shared.has(id)) {
      shared.set(id, positions.length / 3);
      positions.push(x, y, z);
    }
    return shared.get(id);
  };
  const join = (x, z, y, dx, dz, a, b, c, d) => {
    const other = cellAt(x + dx, z + dz)?.y;
    if (other === undefined || y <= other) return;
    const highA = corner(a, b, y), highB = corner(c, d, y);
    const lowA = corner(a, b, other), lowB = corner(c, d, other);
    if (highA === lowA && highB === lowB) return;
    const k = positions.length / 3;
    positions.push(a, lowA, b, c, lowB, d, c, highB, d, a, highA, b);
    indices.push(k, k + 1, k + 2, k, k + 2, k + 3);
  };
  for (const entry of cell.values()) {
    if (entry.mesh !== mesh) continue;
    const { x, y, z } = entry;
    const heights = [corner(x, z, y), corner(x, z + 1, y), corner(x + 1, z + 1, y), corner(x + 1, z, y)];
    const a = vertex(x, heights[0], z);
    const b = vertex(x, heights[1], z + 1);
    const c = vertex(x + 1, heights[2], z + 1);
    const d = vertex(x + 1, heights[3], z);
    if (y > waterLevel && Math.min(...heights) <= waterLevel) {
      const middle = vertex(x + 0.5, Math.max(waterLevel + 0.22, heights.reduce((sum, h) => sum + h, 0) / 4), z + 0.5);
      indices.push(a, b, middle, b, c, middle, c, d, middle, d, a, middle);
    } else {
      indices.push(a, b, c, a, c, d);
    }
    join(x, z, y, -1, 0, x, z, x, z + 1);
    join(x, z, y, 1, 0, x + 1, z + 1, x + 1, z);
    join(x, z, y, 0, -1, x + 1, z, x, z);
    join(x, z, y, 0, 1, x, z + 1, x + 1, z + 1);
  }
  for (let i = 0; i < source.count; i += 3) {
    const a = source.getX(i), b = source.getX(i + 1), c = source.getX(i + 2);
    const ny = normals.getY(a);
    if (ny > 0.9) continue;
    const nx = normals.getX(a), nz = normals.getZ(a);
    const x = (xyz.getX(a) + xyz.getX(b) + xyz.getX(c)) / 3, z = (xyz.getZ(a) + xyz.getZ(b) + xyz.getZ(c)) / 3;
    if (ny === 0 && cellAt(Math.floor(x - nx * 0.1), Math.floor(z - nz * 0.1))
      && cellAt(Math.floor(x + nx * 0.1), Math.floor(z + nz * 0.1))) continue;
    const start = positions.length / 3;
    for (const n of [a, b, c]) positions.push(xyz.getX(n), xyz.getY(n), xyz.getZ(n));
    indices.push(start, start + 1, start + 2);
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  mesh.geometry = geometry;
  original.dispose();
}

function trailMask() {
  const resolution = 192, span = 32;
  const routes = ROUTES.map(route => new T.CatmullRomCurve3(
    route.map(([x, z]) => new T.Vector3(x, 0, z)), false, 'centripetal',
  ).getPoints(route.length * 12));
  const data = new Uint8Array(resolution * resolution);
  for (let z = 0; z < resolution; z++) {
    for (let x = 0; x < resolution; x++) {
      const px = (x + 0.5) * span / resolution, pz = (z + 0.5) * span / resolution;
      let distance2 = 1.4;
      for (const samples of routes) {
        for (const p of samples) {
          distance2 = Math.min(distance2, (px - p.x) ** 2 + (pz - p.z) ** 2);
        }
      }
      const width = 0.80 + Math.sin(px * 0.81 + pz * 1.86) * 0.11;
      data[z * resolution + x] = Math.round(255 * (1 - T.MathUtils.smoothstep(Math.sqrt(distance2), width * 0.55, width)));
    }
  }
  const map = new T.DataTexture(data, resolution, resolution, T.RedFormat);
  map.minFilter = map.magFilter = T.LinearFilter;
  map.name = 'flower-island-trails';
  map.needsUpdate = true;
  return map;
}

function paintPaths(material, mask) {
  const detail = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + '-paths';
  material.onBeforeCompile = shader => {
    detail(shader);
    shader.uniforms.islandTrails = { value: mask };
    shader.fragmentShader = 'uniform sampler2D islandTrails;\n' + shader.fragmentShader.replace(
      '#include <roughnessmap_fragment>', `
        vec2 routeUV = worldPoint.xz / 32.0;
        float routeWeight = texture2D(islandTrails, clamp(routeUV, 0.0, 1.0)).r;
        float looseEdge = islandNoise(worldPoint.xz * 8.0);
        float path = smoothstep(0.055, 0.92, routeWeight + (looseEdge - 0.5) * 0.15);
        vec3 road = mix(vec3(0.28, 0.196, 0.114), vec3(0.43, 0.318, 0.179), looseEdge);
        road *= 0.92 + 0.19 * islandNoise(surface * 25.0);
        diffuseColor.rgb = mix(diffuseColor.rgb, road * mix(0.74, 1.0, face.y), path);
        #include <roughnessmap_fragment>
      `,
    );
  };
}

function trailRamp(positions, colors, indices, x, z, axis, side, lowY, width = 0.93) {
  const across = 8, along = 8;
  const start = positions.length / 3;
  const dirt = new T.Color(0xa38055);
  const verge = new T.Color(0x5b793e);
  const color = new T.Color();
  for (let u = 0; u <= along; u++) {
    const progress = u / along;
    const shift = progress - 0.98;
    for (let v = 0; v <= across; v++) {
      const distance = (v / across * 2 - 1) * width;
      const shoulder = 1 - T.MathUtils.smoothstep(Math.abs(distance), width * 0.43, width);
      const lift = progress * (0.82 + 0.18 * progress);
      const height = lowY + 0.009 + lift * shoulder;
      positions.push(x + (axis === 'x' ? shift * side : distance), height,
        z + (axis === 'z' ? shift * side : distance));
      color.lerpColors(verge, dirt, shoulder);
      colors.push(color.r, color.g, color.b);
      if (u === along || v === across) continue;
      const a = start + u * (across + 1) + v, b = a + 1, c = a + across + 1, d = c + 1;
      if (axis === 'x' ? side < 0 : side > 0) indices.push(a, c, b, b, c, d);
      else indices.push(a, b, c, b, d, c);
    }
  }
}

export function addIslandPaths(model, grass, sand) {
  const mask = trailMask();
  for (const mesh of [grass, sand]) {
    if (mesh) paintPaths(mesh.material, mask);
  }
  const positions = [], colors = [], indices = [];
  trailRamp(positions, colors, indices, 19.0, 10.52, 'x', 1, 6, 0.52);
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const ramps = new T.Mesh(geometry, new T.MeshStandardMaterial({
    roughness: 0.96, vertexColors: true, side: T.DoubleSide,
  }));
  ramps.name = 'world_footpaths';
  ramps.receiveShadow = true;
  model.add(ramps);
}
