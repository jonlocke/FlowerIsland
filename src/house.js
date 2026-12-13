// Runtime-placed hut furniture (safe, crafting table, bed, food + water bowls).
// The hut shell comes from world.glb; its interior coordinates come from the
// generator's world-info.json sidecar (`hut` entry), so nothing terrain-derived
// is hardcoded here. Furniture lives outside worlds.blender/code like the cats
// and flowers, so physics raycasts never hit it.
import * as THREE from 'three';
import { detailIslandSurface } from './islandSurfaces.js';

const BODY = 0x4a4f57; // safe body, gunmetal
const FACE = 0x33373d; // recessed door panel
const TRIM = 0xc9b26a; // brass dial + handle
const LEG = 0x6b4423; // crafting table legs, dark wood
const TOP = 0xc9a066; // crafting table work surface, light planks
const BOARD = 0x8a5a34; // inlaid cutting board on the work surface
const FRAME = 0x8a5a34; // bed frame, mid wood
const MATTRESS = 0xd8d2c2; // bed mattress, undyed linen
const BLANKET = 0x4f74c9; // bed blanket, clan blue
const PILLOW = 0xf2efe4; // bed pillow
const BOWL = 0xb8b0a2; // food / water bowl, glazed ceramic
const FISH = 0xe07856; // the fish dinner
const WATER = 0x5aa7d8; // water in the bowl
const PANE = 0xbfe3f2; // window glass, pale sky blue (List 4 item 7)
const IRON = 0x3a3d42; // lantern cap + cord, dark iron
const GLASS = 0x6e5a44; // lantern body, unlit amber glass
const GLOW = 0xffc27a; // lantern flame, warm emissive
const LAMP_MAX = 8; // lantern light intensity at full night (To do 11)
const DOOR_OPEN = 1.85; // front door swing, radians (List 4 item 8)
const DOOR_REACH = 2.2; // how close the player must be for the door to open

export function detailBuildingMaterial(material) {
  material.customProgramCacheKey = () => 'voxel-wood';
  material.onBeforeCompile = shader => {
    shader.vertexShader = `
      varying vec3 buildingPosition;
      varying vec3 buildingNormal;
    ` + shader.vertexShader.replace('#include <begin_vertex>', `
      #include <begin_vertex>
      buildingPosition = position;
      buildingNormal = normal;
    `);
    shader.fragmentShader = `
      varying vec3 buildingPosition;
      varying vec3 buildingNormal;
    ` + shader.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 face = abs(normalize(buildingNormal));
      vec2 surface = face.y > 0.5 ? buildingPosition.xz :
        vec2(face.x > 0.5 ? buildingPosition.z : buildingPosition.x, buildingPosition.y);
      float row = surface.y * 5.0;
      float seam = 1.0 - smoothstep(0.014, 0.075, abs(fract(row + 0.5) - 0.5));
      float grain = sin(surface.y * 184.0 + sin(surface.x * 6.0) * 1.6)
        * sin(surface.y * 109.0 + surface.x * 14.0);
      diffuseColor.rgb *= 0.96 + 0.10 * grain - 0.23 * seam;
    `);
  };
  return material;
}

export function createHouse() {
  const group = new THREE.Group();
  group.name = 'house-furniture';
  const safePos = new THREE.Vector3(); // floor-level centre, for proximity checks
  const tablePos = new THREE.Vector3();
  const bedPos = new THREE.Vector3();
  const foodPos = new THREE.Vector3();
  const waterPos = new THREE.Vector3();
  let placed = false;
  let doorHinge = null; // front door pivot, swings open near the player
  const doorPos = new THREE.Vector3(); // door centre at floor level, for reach checks

  const bodyMat = new THREE.MeshLambertMaterial({ color: BODY });
  const faceMat = new THREE.MeshLambertMaterial({ color: FACE });
  const trimMat = new THREE.MeshLambertMaterial({ color: TRIM });
  const legMat = new THREE.MeshLambertMaterial({ color: LEG });
  const topMat = new THREE.MeshLambertMaterial({ color: TOP });
  const boardMat = new THREE.MeshLambertMaterial({ color: BOARD });
  const frameMat = new THREE.MeshLambertMaterial({ color: FRAME });
  for (const material of [legMat, topMat, boardMat, frameMat]) detailBuildingMaterial(material);
  const mattressMat = new THREE.MeshLambertMaterial({ color: MATTRESS });
  const blanketMat = new THREE.MeshLambertMaterial({ color: BLANKET });
  const pillowMat = new THREE.MeshLambertMaterial({ color: PILLOW });
  const bowlMat = new THREE.MeshLambertMaterial({ color: BOWL });
  const fishMat = new THREE.MeshLambertMaterial({ color: FISH });
  const waterMat = new THREE.MeshLambertMaterial({ color: WATER });
  const ironMat = new THREE.MeshLambertMaterial({ color: IRON });
  const glassMat = new THREE.MeshLambertMaterial({
    color: GLASS, emissive: GLOW, emissiveIntensity: 0,
  });
  let lampLight = null; // created in place() once the hut coords are known
  let windowBounce = null;
  const roomCenter = new THREE.Vector3();
  const incomingSun = new THREE.Vector3();

  function box(w, h, d, mat, x, y, z) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    group.add(m);
    return m;
  }

  /** Place the furniture inside the hut. `hut` = world-info.json hut entry. */
  function place(hut) {
    if (!hut || placed) return;
    placed = true;
    const fy = hut.floorY; // walkable interior surface
    roomCenter.set(hut.x0 + hut.w / 2, fy, hut.z0 + hut.d / 2);
    const floorGeometry = new THREE.PlaneGeometry(hut.w - 1.98, hut.d - 1.98);
    floorGeometry.rotateX(-Math.PI / 2);
    const floorMaterial = new THREE.MeshStandardMaterial({ color: 0x92877a, roughness: 0.95 });
    detailIslandSurface(floorMaterial, 'stone');
    const floor = new THREE.Mesh(floorGeometry, floorMaterial);
    floor.name = 'hut-stone-floor';
    floor.position.copy(roomCenter);
    floor.position.y += 0.013;
    floor.receiveShadow = true;
    group.add(floor);
    for (const offset of [-1.27, 1.27]) {
      box(hut.w - 2, 0.18, 0.21, legMat, roomCenter.x, fy + 2.83, roomCenter.z + offset);
    }
    // Back-right corner of the interior, against the +z wall: interior columns
    // are x0+1..x0+w-2 and rows z0+1..z0+d-2, so the last cell centres here.
    const cx = hut.x0 + hut.w - 1.5;
    const cz = hut.z0 + hut.d - 1.5;
    safePos.set(cx, fy, cz);
    const h = 0.85;
    box(0.9, h, 0.75, bodyMat, cx, fy + h / 2, cz);
    box(0.94, 0.06, 0.79, trimMat, cx, fy + h + 0.03, cz); // top trim
    const faceZ = cz - 0.375 - 0.03; // door faces the interior (-z)
    box(0.7, 0.62, 0.06, faceMat, cx, fy + h / 2, faceZ);
    box(0.16, 0.16, 0.06, trimMat, cx, fy + h / 2 + 0.1, faceZ - 0.05); // dial
    box(0.06, 0.22, 0.06, trimMat, cx + 0.24, fy + h / 2, faceZ - 0.04); // handle

    // Crafting table: front-left interior cell, in from the -z door wall so
    // it is the first thing seen on entering but never blocks the doorway.
    const tx = hut.x0 + 1.5;
    const tz = hut.z0 + 1.5;
    tablePos.set(tx, fy, tz);
    const th = 0.78; // work surface height
    box(0.95, 0.12, 0.8, topMat, tx, fy + th, tz);
    const lw = 0.1;
    for (const [ox, oz] of [[-0.4, -0.32], [0.4, -0.32], [-0.4, 0.32], [0.4, 0.32]]) {
      box(lw, th - 0.06, lw, legMat, tx + ox, fy + (th - 0.06) / 2, tz + oz);
    }
    box(0.55, 0.05, 0.45, boardMat, tx, fy + th + 0.085, tz); // cutting board

    const shelfX = hut.x0 + hut.w - 0.99;
    const shelfZ = hut.z0 + hut.d - 1.65;
    const shelfY = fy + 1.82;
    const shelf = box(0.30, 0.09, 1.25, frameMat, shelfX, shelfY, shelfZ);
    shelf.name = 'hut-bookshelf';
    const covers = [0x873e31, 0x63734a, 0x345879, 0x994f2b, 0x867944, 0x435f4a];
    for (const [i, color] of covers.entries()) {
      const height = 0.19 + (i % 3) * 0.055;
      const cover = new THREE.MeshLambertMaterial({ color });
      box(0.18, height, 0.11, cover, shelfX, shelfY + 0.045 + height / 2,
        shelfZ - 0.4 + i * 0.14);
    }

    // Bed: back-left interior cell, head against the +z wall. One cell wide,
    // two long (rows z0+3..z0+4), so it clears the table (row z0+1), the
    // doorway column and the safe in the opposite corner.
    const bx = hut.x0 + 1.5;
    const bz = hut.z0 + hut.d - 2.0; // centre of a 2-long bed against +z wall
    bedPos.set(bx, fy, bz);
    box(0.96, 0.24, 1.96, frameMat, bx, fy + 0.12, bz); // frame
    box(0.96, 0.55, 0.08, frameMat, bx, fy + 0.35, bz + 0.96); // headboard
    box(0.88, 0.16, 1.84, mattressMat, bx, fy + 0.3, bz); // mattress
    box(0.92, 0.1, 1.1, blanketMat, bx, fy + 0.4, bz - 0.45); // blanket, foot half
    box(0.62, 0.12, 0.4, pillowMat, bx, fy + 0.42, bz + 0.3); // pillow at the head

    // Feeding corner: food and water bowls in the +x column by the door, so
    // eat / drink are one step inside the hut and never block the doorway.
    const fx = hut.x0 + hut.w - 1.5;
    const fz = hut.z0 + 1.5;
    foodPos.set(fx, fy, fz);
    box(0.46, 0.06, 0.46, bowlMat, fx, fy + 0.03, fz); // plate
    box(0.28, 0.08, 0.13, fishMat, fx - 0.02, fy + 0.09, fz); // fish body
    box(0.09, 0.06, 0.1, fishMat, fx + 0.16, fy + 0.09, fz); // tail fin
    const wz = hut.z0 + 2.5;
    waterPos.set(fx, fy, wz);
    box(0.5, 0.12, 0.5, bowlMat, fx, fy + 0.06, wz); // bowl
    box(0.4, 0.04, 0.4, waterMat, fx, fy + 0.12, wz); // water surface

    // Hanging lantern in the middle of the room (To do 11): the render loop
    // fades its light in with the night factor, so it comes on at dusk and
    // off at dawn. It casts shadows, so the walls and roof block it and the
    // light escapes through the doorway and the window holes in world.glb.
    const lx = hut.x0 + hut.w / 2;
    const lz = hut.z0 + hut.d / 2;
    const ly = fy + 2.0; // hangs near the top of the 3-high interior
    const ceiling = fy + 3;
    box(0.06, ceiling - (ly + 0.21), 0.06, ironMat, lx, (ceiling + ly + 0.21) / 2, lz); // cord
    box(0.34, 0.08, 0.34, ironMat, lx, ly + 0.17, lz); // cap
    box(0.26, 0.22, 0.26, glassMat, lx, ly, lz); // glowing body
    lampLight = new THREE.PointLight(0xffb168, 0, 12, 2);
    lampLight.position.set(lx, ly - 0.15, lz);
    lampLight.castShadow = true;
    lampLight.shadow.mapSize.set(512, 512);
    lampLight.shadow.camera.near = 0.2;
    lampLight.shadow.camera.far = 13; // matches the light distance
    lampLight.shadow.bias = -0.004;
    group.add(lampLight);

    // Real windows (List 4 item 7) in the five voxel holes the generators
    // carve: glazed pane, wood frame with a sill and a cross muntin, so the
    // hut reads as windowed instead of holed. Built in window-local space
    // (pane thin along +z) and rotated a quarter turn for the side walls.
    // Like the rest of the furniture this lives outside worlds.blender, so
    // the physics raycasts never hit it; the pane casts no shadow, so the
    // lantern light still escapes through the windows at night.
    const paneMat = new THREE.MeshLambertMaterial({
      color: PANE, transparent: true, opacity: 0.42,
    });
    const winZ = hut.z0 + Math.floor(hut.d / 2) + 0.5;
    const doorX = hut.x0 + Math.floor(hut.w / 2) + 0.5;
    const wy = fy + 1.5; // middle of the 1-high hole (walls span fy..fy+3)
    windowBounce = new THREE.PointLight(0xffecc7, 0, 4, 2);
    windowBounce.name = 'hut-window-bounce';
    group.add(windowBounce);
    const windowAt = (cx, cz, axis) => {
      const win = new THREE.Group();
      win.position.set(cx, wy, cz);
      if (axis === 'x') win.rotation.y = Math.PI / 2;
      const add = (w, h, d, mat, ox, oy, oz, shadow) => {
        const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
        m.position.set(ox, oy, oz);
        m.castShadow = shadow;
        m.receiveShadow = shadow;
        win.add(m);
      };
      add(0.94, 0.94, 0.06, paneMat, 0, 0, 0, false); // glass
      add(1.04, 0.12, 0.16, frameMat, 0, 0.5, 0, true); // top
      add(1.04, 0.12, 0.16, frameMat, 0, -0.5, 0, true); // bottom
      add(0.12, 0.88, 0.16, frameMat, -0.46, 0, 0, true); // left
      add(0.12, 0.88, 0.16, frameMat, 0.46, 0, 0, true); // right
      add(1.12, 0.1, 0.26, frameMat, 0, -0.56, 0, true); // sill
      add(0.08, 0.9, 0.1, frameMat, 0, 0, 0, false); // muntin, vertical
      add(0.9, 0.08, 0.1, frameMat, 0, 0, 0, false); // muntin, horizontal
      group.add(win);
    };
    windowAt(hut.x0 + 0.5, winZ, 'x'); // -x wall
    windowAt(hut.x0 + hut.w - 0.5, winZ, 'x'); // +x wall
    windowAt(doorX, hut.z0 + hut.d - 0.5, 'z'); // back +z wall
    windowAt(doorX - 1, hut.z0 + 0.5, 'z'); // front -z wall, left of door
    windowAt(doorX + 1, hut.z0 + 0.5, 'z'); // front -z wall, right of door

    // Front door (List 4 item 8): a wood panel filling the 1x2 doorway hole,
    // hinged on its left edge and swinging outward (-z). It opens by itself
    // when Firestar walks up and closes behind her. Furniture lives outside
    // worlds.blender, so like everything here it never blocks the physics.
    doorPos.set(hut.x0 + Math.floor(hut.w / 2) + 0.5, fy, hut.z0 + 0.5);
    doorHinge = new THREE.Group();
    doorHinge.position.set(hut.x0 + Math.floor(hut.w / 2), fy, hut.z0 + 0.5);
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.96, 1.96, 0.1), frameMat);
    panel.position.set(0.5, 1.0, 0);
    panel.castShadow = true;
    panel.receiveShadow = true;
    doorHinge.add(panel);
    const knob = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.18), trimMat);
    knob.position.set(0.86, 1.0, 0);
    doorHinge.add(knob);
    group.add(doorHinge);
  }

  /** Swing the front door toward the player: open within DOOR_REACH, else shut. */
  function updateDoor(dt, px, pz) {
    if (!doorHinge) return;
    const dx = px - doorPos.x, dz = pz - doorPos.z;
    const target = dx * dx + dz * dz < DOOR_REACH * DOOR_REACH ? DOOR_OPEN : 0;
    doorHinge.rotation.y += (target - doorHinge.rotation.y) * Math.min(1, dt * 6);
  }

  function updateLighting(n, sun) {
    if (!lampLight) return;
    lampLight.intensity = n * LAMP_MAX;
    glassMat.emissiveIntensity = n * 1.6;
    incomingSun.subVectors(sun.position, sun.target.position).normalize();
    const lowAngle = 1 - THREE.MathUtils.smoothstep(incomingSun.y, 0.3, 0.88);
    windowBounce.position.copy(roomCenter).addScaledVector(incomingSun, 1.30);
    windowBounce.position.y = roomCenter.y + 1.14;
    windowBounce.color.copy(sun.color);
    windowBounce.intensity = (1 - n) * (1.8 + lowAngle * 3.9);
  }

  return { group, place, safePos, tablePos, bedPos, foodPos, waterPos, updateLighting,
    updateDoor,
    get lampLight() { return lampLight; },
    get doorAngle() { return doorHinge ? doorHinge.rotation.y : null; },
    get placed() { return placed; } };
}
