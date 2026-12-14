import * as THREE from 'three';

function hullGeometry() {
  const sections = [
    [0, 0.42, 1.08],
    [0.12, 0.65, 1.31],
    [0.39, 0.78, 1.48],
    [0.39, 0.68, 1.35],
    [0.16, 0.51, 1.18],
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
  rig.add(hull, box(0.91, 0.05, 1.87, wood, 0, 0.14, 0));
  for (const z of [-0.66, 0.66]) rig.add(box(1.13, 0.10, 0.31, trim, 0, 0.29, z));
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
  let aboard = false;
  const position = group.position;
  let yaw = 0;
  let stroke = 0;

  function park() {
    position.set(dock.x + 1.3, 1.91, dock.z + 1.85);
    yaw = 0;
    group.rotation.y = yaw;
  }
  park();

  function nearDock(player) {
    return player.x > dock.x + 0.58 && Math.hypot(player.x - dock.x, player.z - dock.z) < 1.8
      && Math.abs(player.y - dock.y) < 0.8;
  }

  function moored() {
    return Math.hypot(position.x - dock.x - 1.3, position.z - dock.z - 1.85) < 1.9;
  }

  return {
    group,
    get aboard() { return aboard; },
    place(jetty) { dock.copy(jetty); park(); },
    reset() { aboard = false; park(); },
    hint(player) {
      return aboard ? (moored() ? 'E - step onto the jetty · WASD - row' : 'WASD - row back to the jetty')
        : nearDock(player) ? 'E - row to the water lilies' : null;
    },
    interact(player) {
      if (aboard) {
        if (!moored()) return 'Row back to the jetty to hop out.';
        aboard = false;
        park();
        player.copy(dock);
        player.z -= 0.36;
        return 'Back at the jetty.';
      }
      if (!nearDock(player)) return null;
      aboard = true;
      player.set(position.x, 2.23, position.z);
      return 'Row with W and S. Steer with A and D.';
    },
    update(dt, time, keys, player, water) {
      rig.position.y = Math.sin(time * 1.7) * 0.045;
      if (!aboard) return;
      const turn = Number(keys.has('KeyA')) - Number(keys.has('KeyD'));
      const thrust = Number(keys.has('KeyW')) - Number(keys.has('KeyS'));
      yaw += turn * dt * 1.65;
      const x = position.x + Math.sin(yaw) * thrust * dt * 3.5;
      const z = position.z + Math.cos(yaw) * thrust * dt * 3.5;
      if (Math.hypot(x - dock.x, z - dock.z) < 34 && z >= dock.z + 1.30 && water(x, z)) {
        position.x = x;
        position.z = z;
      }
      group.rotation.y = yaw;
      player.set(position.x, 2.23 + rig.position.y, position.z);
      stroke += dt * (thrust || turn ? 6.4 : 1.2);
      for (const [i, oar] of oars.entries()) {
        oar.rotation.y = Math.sin(stroke + i * Math.PI) * (thrust || turn ? 0.58 : 0.07);
        oar.rotation.z = (i ? 1 : -1) * (0.17 + Math.cos(stroke) * 0.13);
      }
    },
  };
}
