import * as T from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { createPlayerCat } from '../cat.js';
import { createFisherman } from '../fisherman.js';
import { createIslandHorizon } from '../islandHorizon.js';
import { DIALOGUE, INTRO_DURATION, OUTRO_DURATION, OUTRO_SHOTS, SHOTS } from './timeline.js';

const { clamp, lerp, smoothstep } = T.MathUtils;
const crystalZ = 95;
const crystalX = 2.65;

function group(name, parent) {
  const node = new T.Group();
  node.name = name;
  parent.add(node);
  return node;
}

function material(name, color, params = {}) {
  const mat = new T.MeshStandardMaterial({ color, ...params });
  mat.name = name;
  return mat;
}

function mesh(parent, name, geo, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
  const object = new T.Mesh(geo, mat);
  object.name = name;
  object.position.set(x, y, z);
  object.scale.set(sx, sy, sz);
  object.castShadow = object.receiveShadow = true;
  parent.add(object);
  return object;
}

function lighting(scene, size) {
  const lights = group('Lighting', scene);
  const sun = new T.DirectionalLight(0xffe7bc, 2.4);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -size, right: size, top: size, bottom: -size, near: 1, far: 85 });
  sun.shadow.normalBias = 0.07;
  sun.shadow.bias = -0.0002;
  lights.add(new T.HemisphereLight(0xe1ecff, 0x63553e, 1.65), sun, sun.target);
  return sun;
}

function forestEnvironment(scene) {
  let seed = 92871;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  const environment = group('Environment / procedural Delamere proxy', scene);
  const plane = new T.PlaneGeometry();
  const earth = mesh(environment, 'Forest floor', plane, material('Forest floor', 0x493c29), 0, -0.04, 50, 145, 154);
  earth.rotation.x = -Math.PI / 2;
  earth.castShadow = false;

  const pathGeo = new T.PlaneGeometry(1, 150, 1, 120);
  pathGeo.rotateX(-Math.PI / 2);
  const v = pathGeo.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const z = v.getZ(i);
    v.setX(i, v.getX(i) * (4.25 + 0.35 * Math.sin(z * 0.45)) + 0.15 * Math.sin(z * 0.18));
  }
  mesh(environment, 'Delamere walking trail', pathGeo, material('Warm compacted soil', 0x786047), 0, 0, 48).castShadow = false;

  const dummy = new T.Object3D();
  function batch(name, geometry, colors, count, place, shadows) {
    const instances = new T.InstancedMesh(geometry, material(name, 0xffffff), count);
    instances.name = name;
    for (let i = 0; i < count; i++) {
      place(i);
      dummy.updateMatrix();
      instances.setMatrixAt(i, dummy.matrix);
      instances.setColorAt(i, new T.Color(colors[Math.floor(random() * colors.length)]));
    }
    instances.castShadow = shadows;
    instances.receiveShadow = true;
    environment.add(instances);
    return instances;
  }
  const trees = Array.from({ length: 470 }, () => ({
    x: (3.75 + random() ** 1.55 * 48) * (random() < 0.5 ? -1 : 1),
    z: -18 + random() * 149,
    height: 7 + random() * 14,
    width: 1.15 + random() * 1.7,
    angle: random() * Math.PI * 2,
  }));
  batch('Pine and birch trunks', new T.CylinderGeometry(0.085, 0.24, 1, 7), [0x433328, 0x69503d, 0x80766a], trees.length, i => {
    const tree = trees[i];
    dummy.position.set(tree.x, tree.height / 2, tree.z);
    dummy.rotation.set(0.025 * Math.sin(tree.angle), tree.angle, 0.03 * Math.cos(tree.angle));
    dummy.scale.set(tree.width, tree.height, tree.width);
  }, true);
  const crowns = batch('Pine crowns', new T.ConeGeometry(1, 1, 8), [0x243c30, 0x354d33, 0x45613f, 0x324b37], trees.length * 3, i => {
    const tree = trees[Math.floor(i / 3)];
    const tier = i % 3;
    const radius = tree.width * (1 - 0.18 * tier);
    dummy.position.set(tree.x, tree.height * (0.67 + tier * 0.12), tree.z);
    dummy.scale.set(radius, tree.height * 0.34, radius);
    dummy.rotation.set(0.04, tree.angle + tier, 0.035);
  }, true);
  crowns.material.onBeforeCompile = shader => {
    shader.uniforms.windTime = crowns.userData.windTime;
    shader.vertexShader = 'uniform float windTime;\n' + shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\ntransformed.x += (position.y + 0.5) * 0.10 * sin(windTime * 1.1 + instanceMatrix[3].z * 0.24);');
  };
  crowns.userData.windTime = { value: 0 };

  batch('Bracken and woodland ground cover', new T.IcosahedronGeometry(1, 0), [0x30422b, 0x52663b, 0x6d703b, 0x3e552e], 2100, () => {
    const x = (2.25 + random() ** 2 * 24) * (random() < 0.5 ? -1 : 1);
    dummy.position.set(x, 0.06, -16 + random() * 140);
    dummy.rotation.set(0, random() * 6.28, 0);
    dummy.scale.set(0.18 + random() * 0.54, 0.08 + random() * 0.46, 0.21 + random() * 0.63);
  }, false);
  batch('Trail grit and leaves', new T.IcosahedronGeometry(1, 0), [0x584637, 0x886a4a, 0xa48054, 0x675c50], 2600, () => {
    dummy.position.set((random() - 0.5) * 6.3, 0.005, -12 + random() * 132);
    dummy.rotation.set(0, random() * 6.28, 0);
    dummy.scale.set(0.025 + random() * 0.12, 0.012 + random() * 0.027, 0.03 + random() * 0.09);
  }, false);
  return crowns.userData.windTime;
}

function performers(scene) {
  const cast = group('Characters / proxy rigs', scene);
  const sphere = new T.SphereGeometry(1, 16, 12);
  const capsule = new T.CapsuleGeometry(0.32, 0.36, 5, 12);
  const skin = material('Proxy skin', 0xdba687);
  const boots = material('Proxy boots and nose', 0x24201c);
  const dadHair = material('Dad dark hair', 0x543627);
  const beard = material('Dad fisherman-gray beard', 0xe3e3dc);
  const brownHair = material('Ava chestnut-brown hair', 0x593421, { roughness: 0.84 });
  const brownHighlights = material('Ava warm-brown locks', 0x734727, { roughness: 0.88 });
  const white = material('Baxter white proxy coat', 0xf4f2e8);
  const gray = material('Baxter pale gray proxy coat', 0xc9cacc);

  function person(name, color, size) {
    const root = group(name, cast);
    root.scale.setScalar(size);
    const body = group(name + ' body', root);
    const coat = material(name + ' jacket', color);
    const jeans = material(name + ' trousers', 0x333b45);
    mesh(body, 'Torso', capsule, coat, 0, 1.26, 0, 0.65, 0.72, 0.42);
    const head = group('Head pivot', body);
    head.position.y = 1.73;
    mesh(head, 'Face', sphere, skin, 0, 0, 0, 0.148, 0.193, 0.144);
    const hair = name === 'Ava' ? brownHair : dadHair;
    mesh(head, 'Hair cap', sphere, hair, 0, 0.076, -0.037, 0.152, 0.145, 0.147);
    if (name === 'Ava') {
      mesh(head, 'Long hair back', sphere, brownHair, 0, -0.22, -0.18, 0.175, 0.31, 0.105);
      for (const side of [-1, 1]) {
        const lock = mesh(head, 'Long side lock', sphere, brownHair, side * 0.137, -0.12, -0.049, 0.059, 0.258, 0.091);
        lock.rotation.z = side * 0.12;
        const strand = mesh(head, 'Back hair strand', sphere, brownHighlights, side * 0.075, -0.255, -0.252, 0.043, 0.245, 0.041);
        strand.rotation.z = side * 0.085;
      }
    } else {
      mesh(head, 'Full gray chin beard', sphere, beard, 0, -0.127, 0.113, 0.132, 0.113, 0.074);
      for (const side of [-1, 1]) {
        mesh(head, 'Gray cheek beard', sphere, beard, side * 0.104, -0.086, 0.08, 0.037, 0.081, 0.051);
        const moustache = mesh(head, 'Gray moustache', sphere, beard, side * 0.039, -0.058, 0.147, 0.055, 0.023, 0.03);
        moustache.rotation.z = side * -0.22;
      }
    }
    mesh(head, 'Nose', sphere, skin, 0, -0.012, 0.135, 0.034, 0.032, 0.046);
    for (const sign of [-1, 1]) mesh(head, 'Eye', sphere, boots, sign * 0.052, 0.025, 0.132, 0.013, 0.014, 0.009);
    const legs = [-1, 1].map(sign => {
      const hip = group('Hip', body);
      hip.position.set(sign * 0.125, 0.93, 0);
      mesh(hip, 'Thigh', capsule, jeans, 0, -0.2, 0, 0.31, 0.46, 0.32);
      const knee = group('Knee', hip);
      knee.position.y = -0.41;
      mesh(knee, 'Shin', capsule, jeans, 0, -0.19, 0, 0.28, 0.43, 0.28);
      const foot = mesh(knee, 'Boot', sphere, boots, 0, -0.44, 0.057, 0.092, 0.08, 0.161);
      return { hip, knee, foot };
    });
    const arms = [-1, 1].map(sign => {
      const arm = group('Shoulder', body);
      arm.position.set(sign * 0.233, 1.53, 0);
      arm.rotation.z = sign * 0.12;
      mesh(arm, 'Sleeve', capsule, coat, 0, -0.25, 0, 0.235, 0.57, 0.24);
      mesh(arm, 'Hand', sphere, skin, 0, -0.56, 0, 0.061, 0.081, 0.052);
      return arm;
    });
    return { root, body, head, legs, arms };
  }
  const dad = person('Dad', 0x384e5b, 1);
  const ava = person('Ava', 0xaa563e, 0.74);
  const dog = group('Baxter / white husky proxy', cast);
  mesh(dog, 'Husky body', sphere, white, 0, 0.52, 0, 0.235, 0.236, 0.46);
  const muzzle = group('Husky head pivot', dog);
  muzzle.position.set(0, 0.68, 0.29);
  mesh(muzzle, 'Head', sphere, white, 0, 0.085, 0.135, 0.168, 0.178, 0.193);
  mesh(muzzle, 'Muzzle', sphere, white, 0, 0.021, 0.26, 0.113, 0.086, 0.158);
  mesh(muzzle, 'Nose', sphere, boots, 0, 0.043, 0.39, 0.062, 0.045, 0.039);
  for (const sign of [-1, 1]) {
    mesh(muzzle, 'Ear', new T.ConeGeometry(0.084, 0.23, 4), gray, sign * 0.098, 0.247, 0.114);
    mesh(muzzle, 'Eye', sphere, boots, sign * 0.105, 0.126, 0.255, 0.023, 0.022, 0.025);
  }
  const tail = group('Tail pivot', dog);
  tail.position.set(0, 0.62, -0.34);
  mesh(tail, 'Plume tail', capsule, white, 0, 0.13, -0.15, 0.28, 0.44, 0.27).rotation.x = -0.76;
  const paws = [-1, 1].flatMap(x => [-1, 1].map(z => {
    const pivot = group('Husky leg pivot', dog);
    pivot.position.set(x * 0.135, 0.46, z * 0.26);
    mesh(pivot, 'Leg', capsule, white, 0, -0.2, 0, 0.23, 0.39, 0.25);
    mesh(pivot, 'Paw', sphere, white, 0, -0.41, 0.038, 0.072, 0.05, 0.105);
    return { pivot, phase: x * z };
  }));
  return { dad, ava, dog, paws, muzzle, tail };
}

function gait(actor, clock, weight, crouch = 0, reach = 0, headYaw = 0) {
  const swing = Math.sin(clock);
  actor.body.position.y = 0.018 * (1 - Math.cos(2 * clock)) * weight - crouch * 0.34;
  actor.body.rotation.x = crouch * 0.27;
  actor.head.rotation.y = headYaw;
  actor.head.rotation.x = crouch * 0.28;
  actor.legs.forEach(({ hip, knee, foot }, i) => {
    const wave = i === 0 ? swing : -swing;
    hip.rotation.x = wave * 0.34 * weight - crouch * 0.92;
    knee.rotation.x = Math.max(0, wave) * 0.44 * weight + crouch * 1.55;
    foot.rotation.x = -hip.rotation.x - knee.rotation.x - actor.body.rotation.x;
  });
  actor.arms[0].rotation.x = -swing * 0.29 * weight;
  actor.arms[1].rotation.x = swing * 0.29 * weight - reach * 1.03;
}

function crystalEffects(scene) {
  const set = group('Crystals', scene);
  set.position.set(crystalX, 0, crystalZ);
  const crystals = [
    [0, 0, 0.49, -0.17], [-0.28, 0.03, 0.27, 0.33], [0.33, 0.15, 0.35, -0.43], [0.12, -0.32, 0.22, 0.24],
  ].map(([x, z, height, tilt], i) => {
    const stone = material('Smoky brown quartz ' + i, [0x593625, 0x73503b, 0x684031, 0x4c2d24][i],
      { emissive: 0xff9b42, emissiveIntensity: 0, roughness: 0.31, metalness: 0.19, flatShading: true });
    const base = group('Quartz ' + i, set);
    base.position.set(x, height * 0.53, z);
    mesh(base, 'Faceted shaft', new T.CylinderGeometry(0.105, 0.14, height, 5), stone, 0, 0, 0);
    mesh(base, 'Faceted tip', new T.ConeGeometry(0.105, height * 0.42, 5), stone, 0, height * 0.71, 0);
    base.rotation.z = tilt;
    return { stone, base, tilt };
  });
  const fx = group('Effects', scene);
  const pulse = new T.PointLight(0xffb367, 0, 24, 2);
  pulse.position.set(crystalX, 0.65, crystalZ);
  fx.add(pulse);
  const glow = new T.Mesh(new T.PlaneGeometry(6, 6), new T.ShaderMaterial({
    uniforms: { energy: { value: 0 }, clock: { value: 0 } },
    vertexShader: 'varying vec2 st; void main(){ st=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `varying vec2 st; uniform float energy; uniform float clock;
      void main(){float r=length(st); float a=atan(st.y,st.x);
      float rays=pow(max(0.0,cos(11.0*a+clock*0.7)),12.0);
      float halo=exp(-r*8.0)*0.7 + (0.07+rays*0.22)*pow(max(0.0,1.0-r),2.0);
      gl_FragColor=vec4(1.0,0.65,0.29,halo*energy); }`,
    transparent: true, blending: T.AdditiveBlending, depthWrite: false,
  }));
  glow.name = 'Crystal haze and radial light';
  glow.position.copy(pulse.position);
  fx.add(glow);
  const geometry = new T.BufferGeometry();
  const particles = new Float32Array(120 * 3);
  geometry.setAttribute('position', new T.BufferAttribute(particles, 3));
  const motes = new T.Points(geometry, new T.PointsMaterial({
    color: 0xffbd70, size: 0.045, transparent: true, blending: T.AdditiveBlending, depthWrite: false,
  }));
  motes.name = 'Rising amber dust';
  motes.frustumCulled = false;
  fx.add(motes);
  return (t, camera) => {
    const rise = smoothstep(t, 140, 144.75);
    const energy = rise * (0.9 + 0.1 * Math.sin((t - 140) * 12));
    pulse.intensity = energy * energy * 135;
    glow.visible = motes.visible = rise > 0;
    glow.quaternion.copy(camera.quaternion);
    glow.material.uniforms.energy.value = energy;
    glow.material.uniforms.clock.value = t;
    motes.material.opacity = energy;
    crystals.forEach(({ stone, base, tilt }, i) => {
      stone.emissiveIntensity = energy * 3.2;
      base.rotation.z = tilt + Math.sin(t * 36 + i) * energy * 0.05;
    });
    for (let i = 0; i < 120; i++) {
      const angle = i * 2.39996 + t * 0.75;
      const radius = (0.15 + (i % 19) / 17) * (0.4 + rise * 1.8);
      particles[i * 3] = crystalX + Math.cos(angle) * radius;
      particles[i * 3 + 1] = 0.12 + ((i / 120 + t * 0.32) % 1) * (0.5 + rise * 3.5);
      particles[i * 3 + 2] = crystalZ + Math.sin(angle) * radius;
    }
    geometry.attributes.position.needsUpdate = true;
  };
}

export async function createIntro({ islandUrl = '/models/world.glb', islandBaseY = 3 } = {}) {
  const forest = new T.Scene();
  forest.name = 'Delamere Forest';
  forest.background = new T.Color(0xa7b6a2);
  forest.fog = new T.FogExp2(0xa7b6a2, 0.036);
  const wind = forestEnvironment(forest);
  const forestSun = lighting(forest, 19);
  const { dad, ava, dog, paws, muzzle, tail } = performers(forest);
  const effects = crystalEffects(forest);

  const island = new T.Scene();
  island.name = 'Flower Island';
  island.background = new T.Color(0xafd9f2);
  island.fog = new T.Fog(0xafd9f2, 65, 172);
  const islandSun = lighting(island, 36);
  islandSun.target.position.set(16, 0, 16);
  islandSun.position.set(42, 40, 34);
  const loader = new GLTFLoader();
  const model = (await loader.loadAsync(islandUrl)).scene;
  model.name = 'Flower Island / game world asset';
  model.traverse(node => {
    if (node.isMesh) node.castShadow = node.receiveShadow = true;
  });
  island.add(model);
  const horizon = createIslandHorizon(island);
  horizon.addWater('blender', model.getObjectByName('world_water'), model.getObjectByName('world_sand'));
  const arrival = group('Arrival', island);
  const islandDad = createFisherman();
  const islandAva = createPlayerCat().group;
  arrival.add(islandDad, islandAva);
  islandDad.position.set(18.45, islandBaseY, 26.5);
  islandAva.position.set(19.65, islandBaseY, 26.8);
  islandDad.name = 'Dad / game fisherman';
  islandAva.name = 'Ava / game player cat';
  const fishermanParts = islandDad.userData.parts;
  const catParts = islandAva.userData.parts;
  fishermanParts.rod.visible = fishermanParts.line.visible = fishermanParts.bobber.visible = false;
  islandDad.rotation.y = 1.12;
  islandAva.rotation.y = -1.15;
  model.updateMatrixWorld(true);
  const ray = new T.Raycaster();
  const down = new T.Vector3(0, -1, 0);
  for (const actor of [islandDad, islandAva]) {
    const { x, z } = actor.position;
    ray.set(new T.Vector3(x, 50, z), down);
    const surface = ray.intersectObject(model, true)[0];
    actor.position.y = surface?.point.y ?? islandBaseY;
  }
  const arrivalY = (islandDad.position.y + islandAva.position.y) / 2;
  const camera = new T.PerspectiveCamera(48, 16 / 9, 0.08, 260);
  const target = new T.Vector3();
  const position = new T.Vector3();

  function sample(seconds) {
    const t = clamp(seconds, 0, INTRO_DURATION);
    const shotIndex = SHOTS.findLastIndex(([start]) => t >= start);
    const shot = SHOTS[shotIndex];
    const end = SHOTS[shotIndex + 1]?.[0] ?? INTRO_DURATION;
    const ratio = (t - shot[0]) / (end - shot[0]);
    const walking = clamp(t - 8, 0, 124);
    const z = walking * 0.75;
    const run = smoothstep(t, 132, 136.2);
    const crouch = smoothstep(t, 136.7, 138.5);
    const reach = smoothstep(t, 138.2, 140);
    const sniff = Math.max(1 - smoothstep(Math.abs(t - 53), 1.7, 4), 1 - smoothstep(Math.abs(t - 96), 1.7, 4));
    const stop = 1 - smoothstep(t, 132, 135);
    dad.root.position.set(-0.65 + 0.43 * (1 - stop), 0, Math.min(z, 93) + 0.8 * (1 - stop));
    ava.root.position.set(0.65 + 1.43 * run, 0, z + 1.94 * run);
    dog.position.set(-1.35 + 0.17 * Math.sin(t * 1.55) * stop, 0, z + 0.48 - sniff * 0.29);
    dad.root.rotation.y = (1 - stop) * 0.52;
    ava.root.rotation.y = run * 1.47;
    dad.root.visible = ava.root.visible = dog.visible = shotIndex > 0;
    dog.rotation.y = (1 - stop) * 0.55;
    gait(dad, walking * 4.85, stop, 0, 0, Math.sin(t * 0.32) * 0.27);
    gait(ava, clamp(t - 132, 0, 4.2) * 12 + walking * 5.7,
      1 - smoothstep(t, 135.7, 136.4), crouch, reach, smoothstep(t, 128, 130) * (1 - run) * 0.85);
    paws.forEach(({ pivot, phase }) => { pivot.rotation.x = Math.sin(walking * 7.8) * phase * 0.34 * stop; });
    muzzle.rotation.x = sniff * 0.73 + 0.05 * Math.sin(t * 5) * stop;
    muzzle.rotation.y = 0.34 * Math.sin(t * 0.74) * stop + 0.4 * (1 - stop);
    tail.rotation.y = Math.sin(t * 5.3) * 0.36;
    forestSun.target.position.set(0, 0, z);
    forestSun.position.set(-13, 24, z - 11);
    wind.value = t;

    switch (shotIndex) {
      case 0: position.set(-1.1, lerp(5.5, 2.6, ratio), -12 + 4 * ratio); target.set(0, 1.6, 13); break;
      case 1: position.set(-1.95, 2.05, z - 5.2); target.set(0, 1.22, z + 1.4); break;
      case 2: position.set(3.1, 1.55, z + 0.7); target.set(-0.3, 1.01, z); break;
      case 3: position.set(-2.58, 0.95, z + 2.65); target.set(-1.02, 0.67, z + 0.21); break;
      case 4: position.set(0.53, 1.86, z + 3.6); target.set(-0.12, 1.18, z); break;
      case 5: position.set(1.62, 2.45, z - 4.08); target.set(0, 1.33, z + 1.8); break;
      case 6: position.set(-0.65, 1.91, z + 4.4); target.set(0.35 + ratio * 0.45, 1.05, z); break;
      case 7: position.set(2.16, 1.4, z + 1.82); target.set(0.65, 1.23, z); break;
      case 8: position.set(0.09, 1.88, z - 3.1); target.set(lerp(0.8, 2.5, ratio), 0.88, z + 1.7); break;
      case 9: position.set(3.49, 0.98, 96.48); target.set(2.46, 0.49, 94.92); break;
      case 10: position.set(3.42, 1.62 + 0.15 * ratio, 97.32); target.set(1.25, 0.88, 94.08); break;
      case 11: {
        position.set(lerp(19.55, 19.22, ratio), arrivalY + 1.34, lerp(29.95, 29.46, ratio));
        target.set(19.05, arrivalY + 0.88, 26.65);
        break;
      }
      case 12: position.set(lerp(37, 49, ratio), lerp(24, 34, ratio), lerp(49, 53, ratio)); target.set(16, 4, 16); break;
    }
    camera.position.copy(position);
    camera.lookAt(target);
    effects(t, camera);
    if (t >= 145) {
      horizon.update(camera, 0, 'blender');
      const elapsed = t - 145;
      const recognition = smoothstep(t, 149, 150.1);
      fishermanParts.head.rotation.y = lerp(-0.48, 0.31, recognition);
      fishermanParts.head.rotation.x = lerp(0.01, 0.42, recognition);
      fishermanParts.armR.rotation.x = lerp(-0.11, -0.39, recognition) + Math.sin(elapsed * 2) * 0.05;
      catParts.head.rotation.y = lerp(0.56, -0.20, smoothstep(t, 145.9, 146.6));
      catParts.head.rotation.x = -0.24 + Math.sin(elapsed * 2.2) * 0.055;
      catParts.tail.rotation.y = Math.sin(elapsed * 2.1) * 0.24;
    }

    const line = DIALOGUE.find(([start, finish]) => start <= t && t < finish);
    return {
      scene: t >= 145 ? island : forest,
      camera,
      shot: shot[1],
      subtitle: line ? line[2] + ' — ' + line[3] : '',
      flash: smoothstep(t, 144.56, 144.94) * (1 - smoothstep(t, 145.12, 146.45)),
    };
  }

  return { sample, dispose: () => disposeScenes(forest, island) };
}

function disposeScenes(...scenes) {
  const resources = new Set();
  for (const scene of scenes) {
    scene.traverse(node => {
      if (node.geometry) resources.add(node.geometry);
      if (node.isInstancedMesh) resources.add(node);
      for (const mat of [node.material].flat().filter(Boolean)) {
        resources.add(mat);
        for (const value of Object.values(mat)) if (value?.isTexture) resources.add(value);
      }
      if (node.shadow) resources.add(node.shadow);
    });
    scene.clear();
  }
  for (const resource of resources) resource.dispose();
}

export function createOutro() {
  const scene = new T.Scene();
  scene.name = 'Delamere Forest / outro';
  scene.background = new T.Color(0xb5c0a5);
  scene.fog = new T.FogExp2(0xb5c0a5, 0.038);
  const wind = forestEnvironment(scene);
  const sun = lighting(scene, 17);
  const { dad, ava, dog, paws, muzzle, tail } = performers(scene);
  const camera = new T.PerspectiveCamera(45, 16 / 9, 0.08, 180);
  const aim = new T.Vector3();

  function sample(seconds) {
    const t = clamp(seconds, 0, OUTRO_DURATION);
    const z = 36 + 0.72 * t;
    const look = smoothstep(t, 6.2, 7.4) * (1 - smoothstep(t, 10.6, 12));
    const sniff = (1 - smoothstep(Math.abs(t - 3.2), 0.32, 1.2));
    dad.root.position.set(-0.64, 0, z - 0.08);
    ava.root.position.set(0.59, 0, z + 0.12);
    dog.position.set(-1.39 + 0.15 * Math.sin(t * 1.58), 0, z + 0.95 - sniff * 0.22);
    gait(dad, t * 4.9 + 0.5, 0.92, 0, 0, look * 0.64);
    gait(ava, t * 5.8, 0.94, 0, 0, look * -0.59);
    ava.head.rotation.x = -0.16 * look;
    muzzle.rotation.set(0.65 * sniff, Math.sin(t * 1.08) * 0.24, 0);
    tail.rotation.y = Math.sin(t * 5.3) * 0.33;
    paws.forEach(({ pivot, phase }) => { pivot.rotation.x = Math.sin(t * 7.8) * phase * 0.32; });
    sun.target.position.set(0, 0, z);
    sun.position.set(-14, 23, z + 12);
    wind.value = t;

    const index = OUTRO_SHOTS.findLastIndex(([start]) => t >= start);
    if (index === 0) {
      camera.position.set(-1.52 + t * 0.17, 2.18 - 0.065 * t, z + 4.85);
      aim.set(-0.21, 0.95, z);
    } else if (index === 1) {
      camera.position.set(2.82 - (t - 5) * 0.08, 1.52, z + 2.35);
      aim.set(-0.15, 1.16, z + 0.03);
    } else {
      camera.position.set(-0.25, 1.64 + (t - 12) * 0.25, 39 + (t - 12) * 0.16);
      aim.set(0, 1.1, z + 3);
    }
    camera.lookAt(aim);
    return {
      scene,
      camera,
      shot: OUTRO_SHOTS[index][1],
      subtitle: t >= 6.75 && t < 11.75 ? "Ava — Wow, no one will ever believe what we've been through." : '',
      flash: 0,
      fade: Math.max(1 - smoothstep(t, 0.15, 1.4), smoothstep(t, 16.55, 18.5)),
    };
  }

  return { sample, dispose: () => disposeScenes(scene) };
}

