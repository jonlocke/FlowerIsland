import * as THREE from 'three';

function hullGeometry() {
  const sections = [
    [0, 0.42, 1.08],
    [0.12, 0.65, 1.31],
    [0.39, 0.78, 1.48],
    [0.39, 0.68, 1.35],
    [0.23, 0.54, 1.18],
  ];
  const vertices = [];
  const indices = [];
  const n = 16;
  for (let row = 0; row < sections.length; row++) {
    const [y, width, length] = sections[row];
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2;
      const point = Math.sin(a);
      vertices.push(point * width * (0.72 + 0.28 * Math.abs(point)), y, Math.cos(a) * length);
      if (row === 0) continue;
      const top = row * n + i;
      const next = row * n + (i + 1) % n;
      indices.push(top - n, next - n, top, top, next - n, next);
    }
  }
  // Cap the inside floor above the highest wave. The old open hull let the
  // sea plane show through its floor when the boat bobbed down.
  const floor = vertices.length / 3;
  vertices.push(0, 0.23, 0);
  for (let i = 0; i < n; i++) indices.push(floor, 4 * n + (i + 1) % n, 4 * n + i);
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  geom.setIndex(indices);
  geom.computeVertexNormals();
  return geom;
}

export function createRowingBoat() {
  const group = new THREE.Group();
  group.name = "Fisherman's rowing boat";
  const rig = new THREE.Group();
  rig.name = 'Rowboat seats';
  const hull = new THREE.Mesh(hullGeometry(), new THREE.MeshLambertMaterial({
    color: 0x865538, side: THREE.DoubleSide, flatShading: true,
  }));
  const trim = new THREE.MeshLambertMaterial({ color: 0xc79762 });
  const wood = new THREE.MeshLambertMaterial({ color: 0x795038 });
  const box = (w, h, d, material, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
    mesh.position.set(x, y, z);
    return mesh;
  };
  rig.add(hull, box(0.91, 0.05, 1.87, wood, 0, 0.25, 0));
  for (const z of [-0.66, 0.66]) rig.add(box(1.13, 0.10, 0.31, trim, 0, 0.33, z));
  const oars = [-1, 1].map(side => {
    const oar = new THREE.Group();
    oar.position.set(side * 0.64, 0.39, -0.15);
    oar.add(box(1.08, 0.047, 0.05, trim, side * 0.36, 0, 0));
    oar.add(box(0.44, 0.053, 0.16, wood, side * 0.89, 0, 0));
    rig.add(oar);
    return oar;
  });
  group.add(rig);
  const dock = new THREE.Vector3(16, 3, 31);
  const berth = new THREE.Vector2(1.7, 2.92);
  let aboard = false;
  const position = group.position;
  let yaw = 0;
  let stroke = 0;
  let atJetty = true;
  const probes = [[0, 0], [0, 1.52], [0, -1.52], [-0.8, 0], [0.8, 0],
    [-0.54, 0.88], [0.54, 0.88], [-0.54, -0.88], [0.54, -0.88]];
  const shore = new THREE.Vector3();
  let hintTime = 0;
  let nextHint = 0;
  let shoreNearby = false;

  function park() {
    position.set(dock.x + berth.x, 1.99, dock.z + berth.y);
    yaw = 0;
    group.rotation.y = yaw;
    atJetty = true;
  }
  park();

  function nearDock(player) {
    return player.x > dock.x + 0.58 && Math.hypot(player.x - dock.x, player.z - dock.z) < 1.8
      && Math.abs(player.y - dock.y) < 0.8;
  }

  function moored() {
    return Math.hypot(position.x - dock.x - berth.x, position.z - dock.z - berth.y) < 1.75;
  }

  function landing(ground) {
    if (moored()) return shore.set(dock.x + 0.7, dock.y, dock.z - 0.36);
    for (const r of [1.5, 1.95, 2.45, 2.95, 3.45, 3.75]) {
      for (let i = 0; i < 12; i++) {
        const a = yaw + i * Math.PI / 6;
        const x = position.x + Math.sin(a) * r;
        const z = position.z + Math.cos(a) * r;
        const y = ground(x, z);
        if (y != null) return shore.set(x, y, z);
      }
    }
    return null;
  }

  function nearBoat(player) {
    return atJetty ? nearDock(player) : Math.hypot(player.x - position.x, player.z - position.z) <= 3.8
      && Math.abs(player.y - position.y) < 2.25;
  }

  function canFloat(x, z, heading, water) {
    if (x < -145 || x > 178 || z < -265 || z > 105) return false;
    const s = Math.sin(heading), c = Math.cos(heading);
    return probes.every(([a, b]) => water(x + a * c + b * s, z + b * c - a * s));
  }

  return {
    group, rig,
    get aboard() { return aboard; },
    get heading() { return yaw; },
    place(jetty) { dock.copy(jetty); park(); },
    reset() { aboard = false; },
    hint(player, ground) {
      if (!aboard) return nearBoat(player) ? 'E - board the rowing boat' : null;
      if (hintTime >= nextHint) {
        shoreNearby = !!landing(ground);
        nextHint = hintTime + 0.22;
      }
      return shoreNearby ? 'E - step ashore · WASD - row' : 'WASD - row toward a shore';
    },
    interact(player, ground) {
      if (aboard) {
        const exit = landing(ground);
        if (!exit) return 'Row a little closer to shore to hop out.';
        aboard = false;
        atJetty = moored();
        player.copy(exit);
        return atJetty ? 'Back at the jetty.' : 'You pulled up beside the shore.';
      }
      if (!nearBoat(player)) return null;
      aboard = true;
      nextHint = 0;
      player.set(position.x, position.y + 0.30 + rig.position.y, position.z);
      return 'Row with W and S. Steer with A and D.';
    },
    update(dt, time, keys, player, water) {
      hintTime = time;
      rig.position.y = Math.sin(time * 1.7) * 0.045;
      if (!aboard) return;
      const turn = Number(keys.has('KeyA')) - Number(keys.has('KeyD'));
      const thrust = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
      const heading = yaw + turn * dt * 1.65;
      const x = position.x + Math.sin(heading) * thrust * dt * 4.6;
      const z = position.z + Math.cos(heading) * thrust * dt * 4.6;
      if ((turn || thrust) && canFloat(x, z, heading, water)) {
        position.x = x;
        position.z = z;
        yaw = heading;
      } else if (turn && canFloat(position.x, position.z, heading, water)) {
        yaw = heading;
      }
      group.rotation.y = yaw;
      player.set(position.x, position.y + 0.30 + rig.position.y, position.z);
      stroke += dt * (thrust || turn ? 6.4 : 1.2);
      for (const [i, oar] of oars.entries()) {
        oar.rotation.y = Math.sin(stroke + i * Math.PI) * (thrust || turn ? 0.58 : 0.07);
        oar.rotation.z = (i ? 1 : -1) * (0.17 + Math.cos(stroke) * 0.13);
      }
    },
  };
}
