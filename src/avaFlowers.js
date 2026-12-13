import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { flightSurfaceAt } from './flightWorld.js';
import { SAVE_KEYS } from './saveGame.js';

const FLOWERS = {
  tark: { name: 'Tark Flower', description: 'An endangered and rare flower. Only two left.', credits: 200 },
  dark: { name: 'Dark Flower', description: 'A glowing flower that only glows and grows at night.', credits: 24 },
  pine: { name: 'Pine Flower', description: 'A stingy yet sweet tasting flower that magically heals.', credits: 18 },
  sun: { name: 'Sun Flower', description: 'A warm feeling flower.', credits: 18 },
  lily: { name: 'Water Lily', description: 'Get by boat.', credits: 26 },
};

const LILY_REGROW_SECONDS = 60;
const LILY_PATCHES = [
  ['jetty', 20.5, 38.1], ['west', 12, 40.1], ['southwest', -1.6, 32.9],
  ['west-bank', -4.3, 19.2], ['west-point', -3.5, 7.1], ['northwest', 4.5, -3.6],
  ['north', 25.8, -4.7], ['east-point', 35.9, 4.3], ['east-bank', 37.6, 16.4],
  ['southeast', 34.4, 31.7], ['north-coast-west', -101, -120],
  ['north-coast-east', 134, -119], ['north-coast-tip', 16, -231],
];

const SITES = [
  ['home-tark', 'tark', 'blender', 8, 7],
  ['volcano-tark', 'tark', 'flight', 18.6, -47.1],
  ['dark-wood', 'dark', 'blender', 6.5, 14.5],
  ['dark-hill', 'dark', 'blender', 29, 18.8],
  ['pine-hut', 'pine', 'blender', 15, 10.5],
  ['pine-shore', 'pine', 'blender', 25.4, 12.5],
  ['sun-home', 'sun', 'blender', 11, 23.3],
  ['sun-volcano', 'sun', 'flight', 38, -14],
  ['sun-ridge', 'sun', 'flight', 39, -26],
  ...LILY_PATCHES.flatMap(([name, x, z], patch) => [[0, 0], [1.25, 0.8], [-0.94, -1.05]]
    .map(([dx, dz], i) => [`${name}-lily${i ? '-' + i : ''}`, 'lily', 'blender',
      x + dx, z + dz * (patch % 2 ? -1 : 1)])),
];

const STEM = 0x416331;
const BLOOMS = {
  tark: { count: 7, width: 0.15, radius: 0.34, curl: 0.43, shape: 'point', colors: [0xda6126, 0xf4923f], center: 0xffe8be, height: 0.71 },
  dark: { count: 7, width: 0.235, radius: 0.55, curl: -0.07, shape: 'point', colors: [0x392054, 0x60358a, 0x753e97], center: 0xe47e32, height: 0.69 },
  pine: { count: 9, width: 0.12, radius: 0.30, curl: 0.31, shape: 'point', colors: [0x29462d, 0x365531], center: 0xe69437, height: 0.62 },
  sun: { count: 6, width: 0.16, radius: 0.31, curl: 0.50, shape: 'flame', colors: [0xfb9a43, 0xe26026, 0xf58b37], center: 0xf3a531, height: 0.59 },
  lily: { count: 6, width: 0.21, radius: 0.48, curl: 0.13, shape: 'round', colors: [0x70499c, 0x8759ae], center: 0xd87831, height: 0.13 },
};

function petal(width, length, tip, kind) {
  const round = kind === 'round';
  const flame = kind === 'flame';
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(-width * 0.76, length * 0.22, -width, length * 0.55);
  if (round) shape.bezierCurveTo(-width * 1.05, length * 1.13, width, length * 1.13, width, length * 0.56);
  else if (flame) {
    shape.bezierCurveTo(-width, length * 0.81, -width * 0.06, length * 0.83, -width * 0.55, length);
    shape.bezierCurveTo(width * 0.8, length * 0.92, width * 0.42, length * 0.68, width * 0.84, length * 0.53);
  } else shape.quadraticCurveTo(-width * 0.82, length * 0.83, width * 0.28, length);
  shape.quadraticCurveTo(width * 0.84, length * 0.52, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 4);
  const p = geo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const w = p.getX(i);
    const z = p.getY(i);
    p.setXYZ(i, w, tip * (z / length) ** 1.5 + Math.abs(w) * 0.29, z);
  }
  geo.computeVertexNormals();
  return geo;
}

function buildFlower(kind, foliage, bloomMaterial) {
  const config = BLOOMS[kind];
  const { count, width, radius, curl, shape, colors, center, height } = config;
  const leaves = [];
  const petals = [];
  function add(parts, geometry, color) {
    const rgb = new THREE.Color(color);
    const values = new Float32Array(geometry.attributes.position.count * 3);
    for (let i = 0; i < values.length; i += 3) rgb.toArray(values, i);
    geometry.setAttribute('color', new THREE.BufferAttribute(values, 3));
    parts.push(geometry.index ? geometry.toNonIndexed() : geometry);
    if (geometry.index) geometry.dispose();
  }
  if (kind === 'lily') {
    for (const a of [-1.8, 1.13]) {
      const pad = new THREE.CircleGeometry(0.54, 15, 0.29, Math.PI * 1.79);
      add(leaves, pad.rotateX(-Math.PI / 2).rotateY(a)
        .translate(Math.sin(a) * 0.32, 0.027, Math.cos(a) * 0.31), 0x496b3b);
    }
  } else {
    add(leaves, new THREE.CylinderGeometry(0.023, 0.037, height, 7).translate(0, height / 2, 0), STEM);
    for (const [i, angle] of [0.55, 2.58, 4.38].entries()) {
      if (kind === 'pine') {
        for (let tooth = 0; tooth < 3; tooth++) {
          add(leaves, petal(0.059, 0.24 - tooth * 0.05, 0.19, 'point')
            .rotateY(angle).translate(0, 0.14 + tooth * 0.12 + i * 0.038, 0), tooth % 2 ? 0x315132 : 0x496338);
        }
      } else add(leaves, petal(0.088, 0.29, 0.17, 'point')
        .rotateY(angle).translate(0, height * (0.31 + i * 0.16), 0), i % 2 ? 0x547743 : STEM);
    }
  }
  for (let i = 0; i < count; i++) {
    const a = i * Math.PI * 2 / count;
    const reach = radius * (i % 3 === 0 ? 1 : 0.89);
    add(petals, petal(width, reach, curl * (i % 2 ? 1 : 0.80), shape)
      .rotateY(a).translate(0, height, 0), colors[i % colors.length]);
    if (kind === 'sun' || kind === 'tark') {
      for (const t of [0.36, 0.54]) {
        add(petals, new THREE.SphereGeometry(1, 6, 4).scale(0.037, 0.016, 0.039)
          .translate(0, height + curl * (i % 2 ? 1 : 0.80) * t ** 1.5 + 0.02, reach * t).rotateY(a),
        kind === 'sun' ? 0xbd4b1f : 0xffead4);
      }
    }
  }
  const disk = kind === 'pine' ? 0.064 : kind === 'dark' ? 0.135 : 0.104;
  add(petals, new THREE.SphereGeometry(1, 12, 6).scale(disk, 0.072, disk)
    .translate(0, height + 0.055, 0), center);
  for (let i = 0; i < 6; i++) {
    const a = i * Math.PI / 3;
    add(petals, new THREE.IcosahedronGeometry(0.023, 0).translate(disk * 0.58 * Math.cos(a),
      height + 0.104, disk * 0.58 * Math.sin(a)), kind === 'tark' ? 0xf47f32 : 0xf4ac44);
  }
  const group = new THREE.Group();
  for (const [parts, material] of [[leaves, foliage], [petals, bloomMaterial]]) {
    group.add(new THREE.Mesh(mergeGeometries(parts), material));
    for (const geometry of parts) geometry.dispose();
  }
  return group;
}

function protectionRing() {
  const model = new THREE.Group();
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.67, 0.046, 5, 24),
    new THREE.MeshLambertMaterial({ color: 0xe3cc91 }));
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.2;
  model.add(band);
  const stake = new THREE.CylinderGeometry(0.04, 0.051, 0.36, 5);
  const wood = new THREE.MeshLambertMaterial({ color: 0x8d6949 });
  for (let i = 0; i < 6; i++) {
    const angle = i * Math.PI / 3;
    const post = new THREE.Mesh(stake, wood);
    post.position.set(Math.sin(angle) * 0.67, 0.18, Math.cos(angle) * 0.67);
    model.add(post);
  }
  return model;
}

export function createAvaFlowers({ scene, storage, reward, refresh }) {
  let saved = {};
  try { saved = JSON.parse(storage?.getItem(SAVE_KEYS.avaFlowers) ?? '{}') ?? {}; } catch { /* optional save */ }
  const discovered = new Set(Array.isArray(saved.discovered) ? saved.discovered : []);
  const harvested = new Set();
  const lilyReady = new Map();
  const groups = { blender: new THREE.Group(), flight: new THREE.Group() };
  groups.blender.name = "Ava's Flower Island flowers";
  groups.flight.name = "Ava's volcanic flowers";
  groups.flight.visible = false;
  const foliage = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
  const ordinary = foliage.clone();
  const dark = foliage.clone();
  dark.emissive.setHex(0x6d36a0);
  const sun = foliage.clone();
  sun.emissive.setHex(0xf47a35);
  const templates = Object.fromEntries(Object.keys(FLOWERS).map(kind => [
    kind, buildFlower(kind, foliage, kind === 'dark' ? dark : kind === 'sun' ? sun : ordinary),
  ]));

  const sites = SITES.map(([id, kind, world, x, z], index) => {
    const group = new THREE.Group();
    const model = templates[kind].clone();
    const ring = kind === 'tark' ? protectionRing() : null;
    model.rotation.y = index * 2.39996;
    group.name = id;
    group.add(model);
    if (ring) {
      ring.visible = discovered.has(id);
      group.add(ring);
    }
    group.position.set(x, kind === 'lily' ? 2.045 : world === 'flight' ? flightSurfaceAt(x, z).height : 3, z);
    groups[world].add(group);
    return { id, kind, world, group, model, ring };
  });
  const sparkles = new THREE.Group();
  sparkles.visible = false;
  const sparkleMaterial = new THREE.MeshBasicMaterial({ color: 0xffce68, transparent: true, depthWrite: false });
  const geometry = new THREE.OctahedronGeometry(0.085);
  for (let i = 0; i < 9; i++) sparkles.add(new THREE.Mesh(geometry, sparkleMaterial));
  scene.add(groups.blender, groups.flight, sparkles);
  let effect = 0;
  let effectWorld;
  let currentNight = 0;

  function regrowLilies(now) {
    for (const [id, ready] of lilyReady) {
      if (now < ready) continue;
      harvested.delete(id);
      lilyReady.delete(id);
    }
  }

  function persist() {
    try { storage?.setItem(SAVE_KEYS.avaFlowers, JSON.stringify({ discovered: [...discovered] })); }
    catch { /* optional save */ }
  }

  function find(player, world, aboard) {
    let best = null;
    let distance = 2.1;
    for (const site of sites) {
      if (site.world !== world || harvested.has(site.id) || (site.kind === 'dark' && currentNight < 0.53)) continue;
      if ((site.kind === 'lily') !== aboard) continue;
      const p = site.group.position;
      if (Math.abs(p.y - player.y) > 1.3) continue;
      const d = Math.hypot(p.x - player.x, p.z - player.z);
      if (d >= distance) continue;
      distance = d;
      best = site;
    }
    return best;
  }

  function interact(player, world, aboard) {
    const site = find(player, world, aboard);
    if (!site) return null;
    const { id, kind, ring } = site;
    const { name, description, credits } = FLOWERS[kind];
    if (ring && discovered.has(id)) return 'This Tark Flower is safe.';
    if (!discovered.has(id)) {
      discovered.add(id);
      persist();
      reward(credits);
    }
    if (ring) {
      ring.visible = true;
      return `You protected a Tark Flower! (${sites.filter(s => s.ring && discovered.has(s.id)).length}/2)`;
    }
    harvested.add(id);
    if (kind === 'lily') lilyReady.set(id, performance.now() / 1000 + LILY_REGROW_SECONDS);
    site.group.visible = false;
    if (kind === 'pine' || kind === 'sun') {
      effect = kind === 'sun' ? 3 : 1.65;
      effectWorld = world;
      sparkleMaterial.color.setHex(kind === 'sun' ? 0xffba61 : 0xc3f28a);
      if (kind === 'pine') refresh();
    }
    return `${name} · ${description}`;
  }

  return {
    place(world, ground) {
      for (const site of sites) if (site.world === world && site.kind !== 'lily') {
        const p = site.group.position;
        site.group.position.y = ground(p.x, p.z) ?? p.y;
      }
    },
    interact,
    hint(player, world, aboard) {
      const site = find(player, world, aboard);
      if (!site) return null;
      const action = site.ring ? (discovered.has(site.id) ? 'check' : 'protect') : 'pick';
      return `E - ${action} ${FLOWERS[site.kind].name}`;
    },
    get collection() {
      return Object.entries(FLOWERS).map(([kind, { name, description }]) =>
        [name, sites.filter(site => site.kind === kind && discovered.has(site.id)).length, description]);
    },
    regrow() {
      for (const id of harvested) if (!lilyReady.has(id)) harvested.delete(id);
    },
    update(dt, time, night, world, player, now = performance.now() / 1000) {
      regrowLilies(now);
      currentNight = night;
      groups.blender.visible = world === 'blender';
      groups.flight.visible = world === 'flight';
      dark.emissiveIntensity = night * (0.43 + 0.09 * Math.sin(time * 2));
      sun.emissiveIntensity = 0.19 + 0.09 * Math.sin(time * 2.2);
      for (const { id, kind, group, model } of sites) {
        group.visible = !harvested.has(id) && (kind !== 'dark' || night > 0.1);
        if (kind === 'dark') model.scale.setScalar(THREE.MathUtils.smoothstep(night, 0.1, 0.63));
        if (kind === 'lily') model.position.y = Math.sin(time * 1.6 + group.position.x) * 0.04;
      }
      effect = Math.max(0, effect - dt);
      sparkles.visible = effect > 0 && world === effectWorld;
      if (sparkles.visible) {
        sparkles.position.copy(player);
        sparkleMaterial.opacity = Math.min(1, effect * 1.6);
        sparkles.children.forEach((spark, index) => {
          const a = index * Math.PI * 2 / sparkles.children.length + time * 1.8;
          spark.position.set(Math.sin(a) * 0.76, 0.46 + 0.34 * Math.sin(a * 3 + time), Math.cos(a) * 0.76);
          spark.rotation.y = time + index;
        });
      }
    },
  };
}
