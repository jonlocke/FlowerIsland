import * as THREE from 'three';
import { makeBox, townSign } from './flowerTown.js';
import { flightSurfaceAt } from './flightWorld.js';

export const LONG_RUNWAY = 56;

export const RUNWAY_JOBS = {
  volcanic: {
    id: 'long-runway', title: "Bruno's long runway", fee: 600,
    ask: 'A storm washed my slabs and lights away. Could you fetch the three replacement crates?',
    supplies: [['coastal', 7.8, 3.6], ['icy', 8.1, 3.8], ['blender', 20.1, 25.5]],
  },
  icy: {
    id: 'ice-runway', title: "Bruno's grippy ice runway", fee: 400,
    ask: 'Ordinary slabs slide on ice. Fetch two crates of my sandy grippy slabs from the ice hut.',
    supplies: [['icy', 17, -6.5], ['icy', 20, -7.7]],
  },
  coastal: {
    id: 'seagull-runway', title: "Bruno's seagull runway", fee: 400,
    ask: 'The gulls love chips! Leave some on their rock and fetch the two sandbags by the shore.',
    supplies: [['coastal', 28, 6.4], ['coastal', 33, 7.7]],
  },
};

function makeSupply(label) {
  const group = new THREE.Group();
  makeBox(group, 0, 0.25, 0, 0.68, 0.5, 0.55, 0x9f7851);
  for (const x of [-0.23, 0.23]) makeBox(group, x, 0.26, 0.29, 0.11, 0.51, 0.045, 0xd7b07d);
  const sign = townSign(label, 1.45);
  sign.position.y = 0.85;
  group.add(sign);
  return group;
}

function runwayExtension(airport) {
  const group = new THREE.Group();
  group.position.set(airport.x, airport.runwayY, airport.z);
  const half = (LONG_RUNWAY - 26) / 2;
  for (const direction of [-1, 1]) {
    const mid = direction * (13 + half / 2);
    makeBox(group, mid, 0, 0, half, 0.2, 3.2, airport.name === 'icy' ? 0x77726a : 0x333333);
    for (let x = 14; x < LONG_RUNWAY / 2 - 1; x += 4) {
      makeBox(group, direction * x, 0.108, 0, 2, 0.012, 0.16, 0xf3f0e8);
    }
  }
  return group;
}

export function createRunwayJobs({ yard, quests, wallet, flightRoot, homeRoot, reward }) {
  const jobs = new Map();
  let build = null;
  for (const [name, config] of Object.entries(RUNWAY_JOBS)) {
    const supplies = config.supplies.map(([world, x, z], index) => {
      const group = makeSupply(name === 'icy' ? 'Grippy slabs' : name === 'coastal' ? 'Sandbags' : 'Runway supplies');
      group.visible = false;
      return { world, x, z, group, step: `crate-${index}` };
    });
    if (name === 'coastal') {
      supplies.push({ world: 'coastal', x: 3, z: 6, group: makeSupply('Bag of chips'), step: 'chips' });
      supplies.push({ world: 'coastal', x: -16, z: 7, group: makeSupply('Gulls’ rock'), step: 'gulls' });
    }
    jobs.set(name, { ...config, supplies, name, extension: null });
  }

  const gulls = new THREE.Group();
  for (let i = 0; i < 4; i++) {
    makeBox(gulls, i * 0.43, 0.29, i % 2 * 0.31, 0.28, 0.21, 0.38, 0xf0ecdf);
    makeBox(gulls, i * 0.43, 0.35, 0.23 + i % 2 * 0.31, 0.11, 0.09, 0.2, 0xeeb756);
  }
  let gullNest;
  let gullRock;

  function isExtended(name) {
    return quests.status(jobs.get(name)?.id) === 'complete';
  }

  function attach(airports) {
    for (const job of jobs.values()) {
      const airport = airports.find(a => a.name === job.name);
      job.airport = airport;
      job.extension?.removeFromParent();
      job.extension = runwayExtension(airport);
      job.extension.visible = isExtended(job.name);
      if (isExtended(job.name)) flightRoot.add(job.extension);
      Object.defineProperty(airport, 'runwayLength', { get: () => isExtended(job.name) ? LONG_RUNWAY : 26 });
      if (job.name === 'coastal') {
        gullNest = new THREE.Vector3(airport.x + 21, airport.runwayY, airport.z + 1);
        gullRock = new THREE.Vector3(airport.x - 16, flightSurfaceAt(airport.x - 16, airport.z + 7).height, airport.z + 7);
        gulls.position.copy(quests.hasStep(job.id, 'gulls') ? gullRock : gullNest);
        flightRoot.add(gulls);
      }
      for (const supply of job.supplies) {
        const target = airports.find(a => a.name === supply.world);
        const x = (target?.x ?? 0) + supply.x;
        const z = (target?.z ?? 0) + supply.z;
        const y = target ? flightSurfaceAt(x, z).height : 3.15;
        supply.group.position.set(x, y, z);
      }
    }
  }

  function checkSupplies(job) {
    return job.supplies.every(item => quests.hasStep(job.id, item.step));
  }

  function options() {
    const options = [];
    for (const job of jobs.values()) {
      if (job.name !== 'volcanic' && !isExtended('volcanic')) continue;
      if (isExtended(job.name)) continue;
      const ready = quests.status(job.id) === 'active' && checkSupplies(job) && !quests.hasStep(job.id, 'paid');
      options.push({ label: ready ? `Pay ${job.fee} credits · ${job.title}` : job.title, reply() {
        if (!quests.status(job.id)) {
          quests.discover(job.id);
          return job.ask;
        }
        if (!checkSupplies(job)) return job.ask;
        if (build) return 'The crew are already working. Give us a moment, pilot!';
        if (!quests.hasStep(job.id, 'paid')) {
          const short = job.fee - wallet.coins;
          if (short > 0) return `We still need ${short} credits for the concrete and crew.`;
          wallet.coins -= job.fee;
          quests.step(job.id, 'paid');
        }
        build = { job, time: 0 };
        return 'Stand back and watch. The crew are on their way!';
      } });
    }
    return options;
  }

  function update(dt) {
    const coastal = jobs.get('coastal');
    if (gullNest && coastal) {
      const moved = quests.hasStep(coastal.id, 'gulls');
      gulls.visible = !!quests.status(coastal.id);
      gulls.position.lerp(moved ? gullRock : gullNest, Math.min(1, dt * 2));
      gulls.rotation.y += moved ? dt * 0.3 : 0;
    }
    for (const job of jobs.values()) {
      if (job.name === 'coastal') {
        gullNest = new THREE.Vector3(airport.x + 21, airport.runwayY, airport.z + 1);
        gullRock = new THREE.Vector3(airport.x - 16, flightSurfaceAt(airport.x - 16, airport.z + 7).height, airport.z + 7);
        gulls.position.copy(quests.hasStep(job.id, 'gulls') ? gullRock : gullNest);
        flightRoot.add(gulls);
      }
      for (const supply of job.supplies) {
        supply.group.visible = quests.status(job.id) === 'active' && !quests.hasStep(job.id, supply.step)
          && (supply.step !== 'gulls' || quests.hasStep(job.id, 'chips'));
        const root = supply.world === 'blender' ? homeRoot : flightRoot;
        if (supply.group.visible && supply.group.parent !== root) root.add(supply.group);
        if (!supply.group.visible && supply.group.parent) supply.group.removeFromParent();
      }
    }
    yard.marker.visible = options().length > 0 && !build;
    if (!build) return;
    const { job } = build;
    build.time += dt;
    const { x, runwayY, z } = job.airport;
    yard.bruno.group.position.set(x + 14 + build.time * 3, runwayY, z - 2.5);
    yard.mixer.group.position.set(x + 15 + build.time * 3, runwayY, z - 2.8);
    yard.mixer.drum.rotation.y += dt * 6;
    if (build.time < 2.5) return;
    quests.complete(job.id);
    job.extension.visible = true;
    flightRoot.add(job.extension);
    yard.bruno.group.position.set(5.7, 3.08, -13);
    yard.mixer.group.position.set(2.45, 3.09, -13.45);
    build = null;
    reward(job.id, `One long ${job.name} runway, ready for the A320!`);
  }

  function interact(player, world) {
    for (const job of jobs.values()) {
      for (const item of job.supplies) {
        if (!item.group.visible || (world === 'flight') !== (item.world !== 'blender')) continue;
        if (item.world === 'blender' && world !== 'blender') continue;
        if (item.group.position.distanceTo(player) > 2.3) continue;
        if (!quests.step(job.id, item.step)) continue;
        if (item.step === 'chips') return 'Take these chips to the gulls’ rock away from the runway.';
        if (item.step === 'gulls') return 'The gulls are following their chips to the rock!';
        return 'Picked up runway supplies for Bruno.';
      }
    }
    return null;
  }

  return {
    attach, options, update, interact, isExtended,
    get building() { return build?.job.airport ?? null; },
    get state() {
      return Array.from(jobs.values(), job => ({
        airport: job.name, status: quests.status(job.id), extended: isExtended(job.name),
        crates: job.supplies.filter(item => item.step.startsWith('crate-') && quests.hasStep(job.id, item.step)).length,
        gulls: quests.hasStep(job.id, 'gulls'), chips: quests.hasStep(job.id, 'chips'), paid: quests.hasStep(job.id, 'paid'),
      }));
    },
  };
}
