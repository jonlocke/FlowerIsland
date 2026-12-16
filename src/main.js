import { createBuilderShop } from './builderShop.js';
import { createRunwayJobs } from './runwayJobs.js';
import { createBuildersYard } from './buildersYard.js';
import { createAvaFlowers } from './avaFlowers.js';
import { createRowingBoat } from './rowingBoat.js';
import { buildFleetModel } from './jetModels.js';
import { createFlightBank, createFleet, FLEET } from './flightBank.js';
import { createHangar } from './hangar.js';
import { createChristmasStory } from './christmasStory.js';
import { createFlowerTown, createTownSigns } from './flowerTown.js';
import { createIslandExpansion, expansionSurfaceHeight } from './islandExpansion.js';
// Voxel Starter - three.js first-person walk-around.
//
// Three worlds:
//   1. public/models/world.glb  - the default world: a voxel island modelled
//      as cubes and merged per material (made by blender/make_world.py in
//      Blender, or by scripts/make_world.mjs when Blender isn't installed).
//      Fixed scenery. The Gateway stone on Flower Island leads to the flight
//      world; the C key toggles to/from the code world.
//   2. src/voxelChunk.js        - a chunk generated in code from a 3D array,
//      drawn with InstancedMesh. This is the one you can make editable.
//      Only reachable via the C key.
//   3. src/flightWorld.js       - three themed islands for the flight sim
//      (List 3 Phase 1). Loaded on-demand when entering the Gateway,
//      unloaded (and disposed) when returning to Flower Island.
//
// Player: PointerLockControls for mouse look, W/S to walk, A/D to turn the
// cat (no strafing), Space to jump. In third person the camera follows the
// cat and the mouse orbits it; idle, the camera circles the still cat.
// Gravity pulls the player down; a ray cast straight down from the feet finds
// the ground (works on both worlds). Movement is blocked by rays at knee and
// chest height, with a small automatic step-up for 1-block steps.

import * as THREE from 'three';
import { bindQualitySettings, getQuality, tabletDevice } from './quality.js';
import { bindings, createPlayerInput } from './playerInput.js';
import { mountTouchControls } from './touchControls.js';
import { mountFullscreen } from './fullscreen.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VoxelChunk } from './voxelChunk.js';
import { createDayNight, DAY_SKY } from './skyCycle.js';
import { createFlowers } from './flowers.js';
import { createPlayerCat, createStallCat, createClanCat, CLAN_CATS } from './cat.js';
import { createMultiplayer, defaultServerUrl, getSavedName, getServerUrl, setServerUrl } from './multiplayer.js'; // [WORK-182] optional join-code multiplayer
import { createGirlPilot } from './girlPilot.js';
import { createHouse, detailBuildingMaterial } from './house.js';
import { createFisherman, updateFisherman, updateCopilotAnimation, createCatRod, dressFishermanForFlight, seatFisherman } from './fisherman.js';
import { createGatewayStone, GATEWAY_CREDITS } from './gateway.js';
import { createFlightWorld, FLIGHT_ISLANDS, flightSurfaceAt, updateForestCulling } from './flightWorld.js';
import { createAircraft, createAirport, COPILOT_SEAT } from './aircraft.js';
import { createPassengerWalkers } from './passengerWalk.js';
import { createFoxBoats, createFlightFoxBoats } from './foxBoats.js';
import { initAudio, audioState, swoosh, meow, chirp, splashYelp, startMusic, muteGameAudio, musicInfo, munch, glug, laserPew, setBattleMusic, vaderCry, setDefenseSceneMusic } from './audio.js';
import { LORE_ENTRIES, SPLASH_LORE, loadUnlocked, saveUnlocked } from './lore.js';
import { mountIntro, mountOutro } from './intro/mountIntro.js';
import { createDeathStar, PILOT_SHIELD } from './deathStar.js';
import { createIslandDefense, DEFENSE_GUIDANCE, DEFENSE_SCENE_DURATION } from './islandDefense.js';
import { createNineLives } from './nineLives.js'; // [WORK-159] hook
import { createShadowClanInvasion } from './shadowclanInvasion.js'; // [WORK-159] hook
import { createIslandHorizon } from './islandHorizon.js';
import { animateIslandCanopy, detailIslandSurface } from './islandSurfaces.js';
import { refineIslandTrees } from './islandTrees.js';
import { refineIslandBuildings } from './islandBuildings.js';
import { addIslandPaths, gradeHills } from './islandPaths.js';
import { rebuildPier } from './islandPier.js';
import { bakeGroundCover, bakeShoreDistance, createBeachDetails, createShoreLights, flattenShoreWater } from './islandShore.js';
import { sampleDefenseCamera } from './islandDefenseCamera.js';
import { createIslandWeather } from './islandWeather.js';
import { createQuestLog } from './quests.js';
import { hasSavedGame, resetSavedGame, SAVE_KEYS, loadClanSave, saveClan } from './saveGame.js';
import { createTownIslandRise } from './cutscenes/townIslandRise.js'; // [WORK-158] hook
import { befriend, createClan, LIKES, tickClan } from './clan.js';
import { createClanPanel } from './clanPanel.js';
import { addCatch, createClanProps, prey, startPatrol, updatePatrol } from './clanHunt.js';
import { beginSunbathe, createClanForest, endSunbathe, trailhead } from './clanForest.js';
import { atPatrolStop } from './clanPatrolRoute.js';
import { openClanStranger, STRANGER_CHANCE } from './clanStranger.js';
import { startPreyGame } from './clanMinigames.js';
import { askCinderpelt, createClanMedicine } from './clanMedicine.js';
import { getFinaleApron, getFinaleCast, sampleFinaleBoarding, PILOT_SEAT, FINALE_BOARDING_SEATED } from './finaleBoarding.js';
import { createNorthPoleGift, NORTH_POLE_GIFT } from './northPoleGift.js';

// ---------------------------------------------------------------- settings
const EYE_HEIGHT = 1.7;      // camera height above the feet
const PLAYER_RADIUS = 0.3;
const FIRST_PERSON_RADIUS = 0.25;
const WALK_SPEED = 5;        // units (blocks) per second
const RUN_SPEED = 9;
const JUMP_SPEED = 7.5;
const GRAVITY = 22;
const STEP_HEIGHT = 1.05;    // can walk up steps up to this high
const TURN_SPEED = 2.4;      // A/D turn rate for the cat, rad/s
const SWIPE_TIME = 0.28;     // seconds of the swipe paw swing
const SWIPE_COOLDOWN = 0.5;  // min seconds between swipes
const POUNCE_TIME = 0.3;     // seconds of the pounce forward burst
const POUNCE_COOLDOWN = 1.4; // min seconds between pounces
const POUNCE_SPEED = 10;     // units per second during the burst
const ORBIT_MOUSE_SENS = 0.002; // third-person mouse orbit rate, rad per px
const SPAWN = new THREE.Vector3(14.5, 0, 21.5); // x,z on the island; y found by raycast
const LOOK_AT = new THREE.Vector3(23.5, 0, 3);  // spawn faces this point (the hut)
// ?debug=1 enables the extra window.__game test hooks (teleport/lookAt).
const DEBUG = new URLSearchParams(window.location.search).has('debug');

// ---------------------------------------------------------------- renderer
const quality = getQuality();
bindQualitySettings(quality);
document.body.dataset.quality = quality.tier;
const renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, quality.pixelRatio)); // cap for FPS on big screens
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = quality.shadowSize > 0;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(DAY_SKY);
scene.fog = new THREE.Fog(DAY_SKY, 40 * quality.viewScale, 110 * quality.viewScale);
const islandHorizon = createIslandHorizon(scene, quality.reflection);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300 * quality.viewScale);
camera.position.set(SPAWN.x, 20, SPAWN.z);

// ---------------------------------------------------------------- lights
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x68744e);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d6, 2.2);
sun.position.set(30, 45, 20);
sun.castShadow = true;
if (quality.shadowSize) sun.shadow.mapSize.setScalar(quality.shadowSize);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
sun.shadow.bias = -0.0005;
sun.shadow.normalBias = 0.02;
sun.shadow.radius = 2;
sun.target.position.set(16, 0, 16);
scene.add(sun, sun.target);

// Day/night cycle: sun/moon orbit, sky + fog colour, stars, moon disc.
const dayNight = createDayNight({ scene, sun, hemi });
const HEADLAMP_PRICE = 80;
const HEADLAMP_KEY = SAVE_KEYS.headlamp;
let hasHeadlamp = false;
let headlampOn = false;
try { hasHeadlamp = localStorage.getItem(HEADLAMP_KEY) === '1'; } catch { /* optional storage */ }
const headlamp = new THREE.SpotLight(0xfff2d0, 33, 16, Math.PI / 6, 0.65, 1.4);
headlamp.name = 'Firestar headlamp';
headlamp.visible = false;
scene.add(headlamp, headlamp.target);

// Item 12: at dawn the picked flowers grow back at their old spawn points, so
// the 500-credit goal stays reachable no matter how many days have passed.
dayNight.onDawn(() => {
  avaFlowers.regrow();
  const grown = flowers.respawn();
  if (grown > 0) showMessage(`Dawn: ${grown} flowers grew back`, 4);
});

// ---------------------------------------------------------------- worlds
const worlds = { blender: new THREE.Group(), code: new THREE.Group(), flight: new THREE.Group() };
worlds.blender.name = 'blender-world';
worlds.code.name = 'code-chunk-world';
worlds.flight.name = 'flight-world';
worlds.code.visible = worlds.flight.visible = false;
scene.add(worlds.blender, worlds.code, worlds.flight);
const islandExpansion = createIslandExpansion(quality.chunkScale, DEBUG);
const flowerTown = createFlowerTown();
const townScenery = new THREE.Group();
townScenery.add(flowerTown.group, createTownSigns());
let activeWorld = 'blender';

// Flight world (List 3): loaded on-demand, contains three island regions
let flightWorldData = null;
const hangar = createHangar();
for (const [id, bay] of hangar.bays) {
  const model = buildFleetModel(id);
  model.scale.setScalar(id === 'a320' ? 0.72 : 0.84);
  bay.add(model);
}
const buildersYard = createBuildersYard();
function loadFlightWorld() {
  if (flightWorldData) return flightWorldData;
  flightWorldData = createFlightWorld();
  flightWorldData.group.getObjectByName('island-volcanic').add(hangar.group, buildersYard.group);
  worlds.flight.add(flightWorldData.group);
  islandHorizon.addWater('flight', flightWorldData.group.getObjectByName('flight-water'), null, flightWorldData.shore);
  createAirports();
  runwayJobs.attach(airports); // add terminals at each island
  prepareMeshes(worlds.flight);
  // The group is brand new: refresh matrices NOW, or the arrival-probe
  // raycasts below would hit the un-rotated geometry (identity matrixWorld)
  // and drop the player in mid-air.
  worlds.flight.updateMatrixWorld(true);
  avaFlowers.place('flight', (x, z) => groundIn('flight', x, z)?.point.y);
  return flightWorldData;
}
function unloadFlightWorld() {
  if (!flightWorldData) return;
  hangar.group.removeFromParent();
  buildersYard.group.removeFromParent();
  islandHorizon.removeWater('flight');
  flightWorldData.shore.texture.dispose();
  worlds.flight.remove(flightWorldData.group);
  // Clean up airports
  for (const airport of airports) {
    worlds.flight.remove(airport.group);
    airport.group.traverse((o) => {
      if (o.isMesh) {
        o.geometry.dispose();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        for (const m of mats) {
          if (o.name === 'airport-placard') m.map?.dispose();
          m.dispose();
        }
      }
    });
  }
  airports.length = 0;
  // Free GPU memory: the flight world is only resident while the player is
  // inside it, so Flower Island keeps its full frame budget (List 3 item 1).
  flightWorldData.group.traverse((o) => {
    if (o.isMesh) {
      o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      for (const m of mats) m.dispose();
    }
  });
  flightWorldData = null;
}

/** Register the flight world's return monolith as its gateway stone. */
function registerFlightStone() {
  if (gatewayStones.flight || !flightWorldData) return;
  const s = flightWorldData.returnStone;
  s.visible = true;
  gatewayStones.flight = { group: s, x: s.position.x, y: s.position.y, z: s.position.z, yaw: s.rotation.y };
}

function prepareMeshes(root) {
  root.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = !o.userData.noShadow;
      o.receiveShadow = true;
    }
  });
}

// Flowers: runtime objects scattered on the island grass, outside worlds.blender
// so physics raycasts never hit them. Sold at the stall (position from the
// generator's world-info.json sidecar).
const flowers = createFlowers();
scene.add(flowers.group);

// Cats: added directly to the scene, outside worlds.blender/code, so the
// physics raycasts never hit them.
const playerCat = createPlayerCat({ fur: 0xe98343, belly: 0xf6d8ad, eye: 0x39784a });
const playerGirl = createGirlPilot(); // flight-world avatar (List 3 Phase 2)
const stallCat = createStallCat();
const clanCats = CLAN_CATS.map((c) => createClanCat(c));
const DEFENSE_COMPLETE_KEY = SAVE_KEYS.islandDefense;
let defenseRewardClaimed = false;
try { defenseRewardClaimed = localStorage.getItem(DEFENSE_COMPLETE_KEY) === '1'; } catch { /* optional storage */ }
const loreUnlocked = loadUnlocked();
const questsPanel = document.getElementById('quests-panel');
const questsButton = document.getElementById('quests-button');
const questsClose = document.getElementById('quests-close');
const questList = document.getElementById('quest-list');
const questsSummary = document.getElementById('quests-summary');
const inventoryPanel = document.getElementById('inventory-panel');
const inventoryButton = document.getElementById('inventory-button');
const inventoryClose = document.getElementById('inventory-close');
const inventoryList = document.getElementById('inventory-list');
let questStorage;
try { questStorage = localStorage; } catch { /* optional storage */ }
const resumeSavedGame = hasSavedGame(questStorage);
const questLog = createQuestLog(questStorage, () => {
  if (gameMenu?.panel === questsPanel) renderQuests();
  checkNewQuests();
});
// Quest ids already known at load come from a save, so only discoveries made
// during play animate; the badge stays until the quest log is opened. Announcements
// stay off until the load-time save migration has run (see below), so an older save
// that reveals quests on load marks them seen silently instead of toasting.
const seenQuestIds = new Set(questLog.entries.map((entry) => entry.id));
let questAnnounceEnabled = false;
let questBadge = null;
let pendingNewQuests = 0;
function clearQuestBadge() {
  pendingNewQuests = 0;
  questBadge?.remove();
  questBadge = null;
}
function announceNewQuest(entry) {
  pendingNewQuests++;
  if (!questBadge) {
    questBadge = document.createElement('span');
    questBadge.className = 'quest-badge';
    questsButton.appendChild(questBadge);
  }
  questBadge.textContent = pendingNewQuests;
  questsButton.classList.add('quest-new');
  setTimeout(() => questsButton.classList.remove('quest-new'), 2800);
  document.getElementById('quest-toast')?.remove();
  const toast = document.createElement('div');
  toast.id = 'quest-toast';
  const title = document.createElement('strong');
  title.textContent = 'New quest!';
  toast.append(title, entry.name);
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 4500);
}
function checkNewQuests() {
  if (!questAnnounceEnabled) return;
  for (const entry of questLog.entries) {
    if (seenQuestIds.has(entry.id)) continue;
    seenQuestIds.add(entry.id);
    announceNewQuest(entry);
  }
}
const questAnimStyle = document.createElement('style');
questAnimStyle.textContent = `
@keyframes quest-pop {
  0%, 100% { transform: none; }
  25% { transform: translateY(-4px) scale(1.15); }
  50% { transform: translateY(0) scale(0.95); }
  75% { transform: translateY(-2px) scale(1.08); }
}
#quests-button.quest-new {
  animation: quest-pop 0.9s ease-in-out 3;
  box-shadow: 0 0 0 3px #f0d491, 0 0 16px 4px rgba(240, 212, 145, 0.55);
}
#quests-button .quest-badge {
  position: absolute; top: -7px; right: -7px; width: 18px; height: 18px;
  border-radius: 50%; background: #e0a33c; color: #202d2a; text-align: center;
  font: 700 12px/18px system-ui, sans-serif; box-shadow: 0 0 8px rgba(224, 163, 60, 0.8);
}
#quest-toast {
  position: fixed; top: 46px; right: 12px; z-index: 12; max-width: 250px;
  padding: 8px 12px; border: 2px solid #caa66a; border-radius: 10px; background: #202d2a;
  color: #fff4d8; font: 600 13px/1.4 system-ui, sans-serif; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
}
#quest-toast strong { display: block; color: #f0d491; }`;
document.head.appendChild(questAnimStyle);
const flightBank = createFlightBank(questStorage, flowers.inventory);
const rowingBoat = createRowingBoat();
scene.add(rowingBoat.group);
const BOAT_PRICE = 50;
let boatOwned = false;
try { boatOwned = questStorage?.getItem(SAVE_KEYS.rowingBoat) === '1'; } catch { /* optional storage */ }
const avaFlowers = createAvaFlowers({
  scene, storage: questStorage,
  reward(credits) {
    flowers.inventory.coins += credits;
    earnCredits(credits);
  },
  refresh() {
    hunger = Math.min(1, hunger + 0.35);
    thirst = Math.min(1, thirst + 0.35);
  },
});
const builderShop = createBuilderShop(questStorage, flowers.inventory, worlds.flight, hangar);
const runwayJobs = createRunwayJobs({
  yard: buildersYard, quests: questLog, wallet: flowers.inventory,
  flightRoot: worlds.flight, homeRoot: worlds.blender,
  reward(id, message) { unlockLore(id); showMessage(message, 5); },
});
const fleet = createFleet(questStorage, flowers.inventory, (id, selecting) => {
  if (id === 'a320' && !runwayJobs.isExtended('volcanic')) return 'Needs the long runway. Help Bruno at his builder’s yard.';
  if (selecting) return null;
  if (id === 'citation' && deliveries < 3) return 'Complete three passenger flights to unlock the Citation.';
  if (id === 'harrier' && !fleet.owned.includes('citation')) return 'Own the Citation first to unlock the Harrier.';
  if (id === 'a320' && questLog.status('north-pole') !== 'complete') return 'Finish the North Pole delivery to unlock the A320.';
  return null;
});
const christmasStory = createChristmasStory({
  quests: questLog,
  clanCats,
  unlockLore,
  reward(coins, lore, message) {
    flowers.inventory.coins += coins;
    earnCredits(coins);
    unlockLore(lore);
    showMessage(message, 5);
  },
});
islandExpansion.group.add(christmasStory.group);
worlds.blender.add(christmasStory.home);
const clan = createClan(loadClanSave());
const clanForest = createClanForest();
islandExpansion.group.add(clanForest.group);
const leafkitGroup = christmasStory.home.getObjectByName('clan-cat-Leafkit');
const nursery = christmasStory.home.getObjectByName("Sandstorm's nursery");
const medicine = createClanMedicine(nursery);
christmasStory.home.add(medicine.group);
const clanActors = [...clanCats, christmasStory.sandstorm, { name: 'Leafkit', group: leafkitGroup }, medicine.cat];
const clanProps = createClanProps(clanActors, nursery);
const clanGround = (x, z) => groundBelow(x, z, 30);
let clanSaveTime = 0;
let clearingClanSave = false;
const clanWaterPosition = new THREE.Vector3();
window.addEventListener('pagehide', () => { if (!clearingClanSave && clanSaveTime > 0) saveClan(clan); });

function clanNearWater(name) {
  if (activeWorld !== 'blender') return false;
  const group = clanActors.find(cat => cat.name === name)?.group;
  if (!group?.visible) return false;
  group.getWorldPosition(clanWaterPosition);
  return (house.placed && clanWaterPosition.distanceToSquared(house.waterPos) < 16)
    || (clanWaterPosition.y > WATER_TOP && clanWaterPosition.y < WATER_TOP + 1.2);
}

function updateClanNeeds(dt) {
  const elapsed = tickClan(clan, dt, clanNearWater, prey);
  if (!elapsed) return;
  clanProps.update(clan, clanGround);
  if (gameMenu === clanMenu) clanPanel.refresh();
  clanSaveTime += elapsed;
  if (clanSaveTime >= 8) {
    clanSaveTime = 0;
    saveClan(clan);
  }
}

function progressClanPatrol(now) {
  const reply = updatePatrol(clan, now);
  if (!reply) return;
  saveClan(clan);
  showMessage(reply, 5);
  if (gameMenu === clanMenu) clanPanel.render();
}
function syncTownUnlock() {
  if (!christmasStory.townUnlocked() || townScenery.parent) return;
  worlds.blender.add(townScenery);
  scene.add(islandExpansion.group);
  islandExpansion.group.updateMatrixWorld(true);
  townScenery.updateMatrixWorld(true);
  flowers.setExpansionUnlocked(true);
}
syncTownUnlock();
let gameMenu = null;
let gameMenuResumeLock = false;
let hasNorthPoleGift = false;
try { hasNorthPoleGift = questStorage?.getItem(SAVE_KEYS.snowGlobe) === '1'; } catch { /* optional storage */ }
const northPoleGift = createNorthPoleGift();
scene.add(northPoleGift.group);
let endingAttempted = false;
const defenseHud = document.getElementById('island-defense-hud');
const islandGroundMeshes = [];
const islandGroundHeights = new Map();
const islandGroundProbe = new THREE.Vector3();
function islandGroundHeight(x, z) {
  const cellX = Math.floor(x), cellZ = Math.floor(z);
  const cell = `${cellX},${cellZ}`;
  if (!islandGroundHeights.has(cell)) {
    ray.set(islandGroundProbe.set(cellX + 0.5, 35, cellZ + 0.5), DOWN);
    ray.far = 35;
    const hit = ray.intersectObjects(islandGroundMeshes, false)[0];
    islandGroundHeights.set(cell, hit?.point.y ?? null);
  }
  return islandGroundHeights.get(cell);
}
const islandWeather = createIslandWeather(islandGroundHeight, quality);
const canopyTime = { value: 0 };
const shoreLights = createShoreLights();
islandWeather.group.add(shoreLights.group);
scene.add(islandWeather.group);
const islandDefense = createIslandDefense({
  friends: clanCats,
  ground: islandGroundHeight,
  announce: showMessage,
  reward: (coins) => {
    if (!defenseRewardClaimed) {
      defenseRewardClaimed = true;
      try { localStorage.setItem(DEFENSE_COMPLETE_KEY, '1'); } catch { /* optional storage */ }
      flowers.inventory.coins += coins;
      earnCredits(coins);
      showMessage(`Stand Together complete! The clan awards you ${coins} credits.`, 6);
    } else {
      showMessage('Stand Together complete! Flower Island is safe.', 6);
    }
    unlockLore('stand-together');
    questLog.complete('stand-together');
  },
});
if (questLog.status('stand-together') === 'complete') islandDefense.completed = true;
scene.add(islandDefense.group);
// [WORK-159] hook: nine-lives HUD + ShadowClan invasion quest (logic lives in
// nineLives.js / shadowclanInvasion.js; player and velocity are declared below,
// so they are passed as getter closures).
const nineLives = createNineLives({ announce: showMessage });
const shadowclan = createShadowClanInvasion({
  ground: islandGroundHeight,
  announce: showMessage,
  questLog,
  reward: (coins) => { flowers.inventory.coins += coins; earnCredits(coins); },
  getVelocity: () => velocity,
  teleport: (x, y, z) => { player.set(x, y, z); velocity.set(0, 0, 0); },
  quality,
  getYaw: () => catYaw,
  nineLives,
});
scene.add(shadowclan.group);
for (const c of clanCats) c.group.visible = false; // placed once the world loads
const fisherman = { group: createFisherman() }; // { group } shape like the cats
fisherman.group.visible = false; // placed on the jetty once the world loads
scene.add(playerCat.group, playerGirl.group, stallCat.group, fisherman.group, ...clanCats.map((c) => c.group));
playerGirl.group.visible = false; // only shown in the flight world
const rodRig = createCatRod(); // the cat's line + bobber, rides on the avatar
playerCat.group.add(rodRig.group);
scene.add(rodRig.world); // line + bobber live in scene space, parked in the sea

// Foxes in speed boats (List 4 item 1): scene-root actors on the sea around
// Flower Island, like the cats - the physics raycasts never hit them.
const foxBoats = createFoxBoats(3);
scene.add(foxBoats.group);

// The same foxes run speed boats between the flight world's three islands
// (dock at a pier, circle the coast, then a high-speed passage to the next
// pier). Also scene-root; only visible in the flight world.
const flightFoxBoats = createFlightFoxBoats(3);
flightFoxBoats.group.visible = false;
scene.add(flightFoxBoats.group);

// Aircraft (List 3 Phase 3): low-poly PA-24-style plane for flight missions
const aircraft = createAircraft();
aircraft.group.visible = false; // hidden until flight world loads
worlds.flight.add(aircraft.group);
// Route arc lives in world space, not on the airframe (the group rotates,
// and setRoute() computes world-space points).
worlds.flight.add(aircraft.routeLine);

// List 4 item 12: passengers walk from the terminal door to the plane
const walkers = createPassengerWalkers(worlds.flight);

// Flight mode state (Phase 3)
const flightMode = {
  active: false, // true when player is flying
  boarding: false, // true when boarding at airport
  paused: false, // true when flight is paused
  inApproach: false, // true when near destination
  landing: false, // true while the auto-landing glide runs
  currentAirport: null, // { name, x, z, runwayY }
  destination: null, // { name, x, z, runwayY }
  hasVader: false,
  passengersAboard: 3, // List 5 item 26: 4 once Darth Vader is unlocked
};

// Airports: one per island, created when flight world loads
const airports = [];
function createAirports() {
  airports.length = 0;
  for (const island of FLIGHT_ISLANDS) {
    const airport = createAirport(island.name);
    // Place terminal abeam the runway (List 4 item 14): north side of the
    // runway centre, rotated -90 deg so the doorway faces the runway. The
    // spot stays on the plateau and clears the return stone (0,-7), the
    // volcano (6,6) and the icy/coastal props on every island.
    airport.group.position.set(island.x - 1.5, 3, island.z + 9);
    airport.group.rotation.y = -Math.PI / 2;
    worlds.flight.add(airport.group);
    airports.push({
      name: island.name,
      group: airport.group,
      x: island.x,
      z: island.z,
      runwayY: 3.05, // runway surface is at plateau y + 0.05
      ticketDesk: airport.ticketDesk,
      assistant: airport.assistant,
      waiting: airport.waiting, // seated waiting passengers (List 4 item 22)
      waitingVader: airport.waitingVader, // Darth Vader at the bench end (List 5 item 26)
      ticketDeskX: island.x - 1.5, // counter inside the terminal (local x + 2.4, rotated to world z + 2.4)
      ticketDeskZ: island.z + 11.4,
    });
  }
  refreshVaderWaiting();
}

// List 5 item 26: successful passenger deliveries, persisted in localStorage
// (same pattern as the lore journal) so the Darth Vader unlock survives
// reloads. He joins the waiting crowd, the boarding walk and the payment
// once the count reaches 3; cancelled and failed flights never count.
const DELIVERIES_KEY = SAVE_KEYS.deliveries;
let deliveries = 0;
try {
  deliveries = parseInt(localStorage.getItem(DELIVERIES_KEY), 10) || 0;
} catch { /* storage unavailable: unlock resets each session */ }
const vaderUnlocked = () => deliveries >= 3;
const vaderWaitsAt = (airport) => vaderUnlocked() && airport.name !== 'icy';
function saveDeliveries() {
  try { localStorage.setItem(DELIVERIES_KEY, String(deliveries)); } catch { /* ignore */ }
}
function refreshVaderWaiting() {
  for (const a of airports) a.waitingVader.visible = vaderWaitsAt(a);
}

// List 5 item 27: Vader's wanted destination is the North Pole (the icy
// island). Delivering him there once pays a bonus and sets a persisted
// story flag that items 28-29 (dialogue at the pole, then flying him back)
// build on.
const VADER_DELIVERED_KEY = SAVE_KEYS.vaderDelivered;
const FINALE_COMPLETE_KEY = SAVE_KEYS.finale;
let finaleComplete = false;
let finale = null;
try { finaleComplete = localStorage.getItem(FINALE_COMPLETE_KEY) === '1'; } catch { /* optional storage */ }
const VADER_BONUS = 500;
let vaderDelivered = false;
try { vaderDelivered = localStorage.getItem(VADER_DELIVERED_KEY) === '1'; } catch { /* ignore */ }
function saveVaderDelivered() {
  try { localStorage.setItem(VADER_DELIVERED_KEY, '1'); } catch { /* ignore */ }
}

// Flight controls (Phase 3): arcade-style, keyboard-driven
const flightInput = { pitch: 0, roll: 0, throttleDelta: 0 };

/** Runway spawn for a new flight (List 4 item 11): the runway runs along X
 *  across the island centre (x-8..x+8) with the terminal abeam to the north,
 *  so the plane starts 1 unit inside the west end with its nose (+Z local)
 *  pointing down the runway toward +X. Spawning mid-runway facing +Z put it
 *  90 degrees off the runway. */
const RUNWAY_SPAWN_OFFSET = -7;
const RUNWAY_SPAWN_YAW = Math.PI / 2; // nose points toward +X (east)
function runwaySpawn(airport) {
  const offset = aircraft.modelId === 'a320' && airport.runwayLength > 26 ? -23 : RUNWAY_SPAWN_OFFSET;
  return new THREE.Vector3(
    airport.x + offset,
    airport.runwayY + 0.75,
    airport.z,
  );
}

/** Find the nearest airport within boarding range. */
function nearAirport() {
  if (activeWorld !== 'flight' || flightMode.active) return null;
  for (const a of airports) {
    const dx = player.x - a.x;
    const dz = player.z - a.z;
    if (dx * dx + dz * dz < 25) return a; // within 5 units
  }
  return null;
}

/** Find the nearest ticket desk within interaction range (Phase 5: item 10). */
function nearTicketDesk() {
  if (activeWorld !== 'flight') return null;
  for (const a of airports) {
    const dx = player.x - a.ticketDeskX;
    const dz = player.z - a.ticketDeskZ;
    if (dx * dx + dz * dz < 4) return a; // within 2 units
  }
  return null;
}

/** Show flight instructions when player is near a ticket desk (Phase 5: item 10). */
let ticketDeskShown = false;
function checkTicketDesk() {
  const desk = nearTicketDesk();
  if (desk && !ticketDeskShown) {
    ticketDeskShown = true;
    showMessage('Ticket desk: E to board, F to take off, 1/2/3 destination, W nose down, S nose up, A/D roll, Q/E throttle, L to land, Esc cancel');
  } else if (!desk) {
    ticketDeskShown = false;
  }
}

// Crew travel with the airframe. The sealed Comanche cabin conceals the
// full-size avatars between boarding and disembarkation.
let crewSeated = false;
let concealedCrewVisibility = null;

function seatCrew() {
  if (crewSeated) return;
  crewSeated = true;
  if (aircraft.modelId === 'pa24') {
    concealedCrewVisibility = [playerGirl.group.visible, fisherman.group.visible];
    playerGirl.group.visible = false;
    fisherman.group.visible = false;
  }
  aircraft.group.add(playerGirl.group);
  playerGirl.group.position.set(...(aircraft.modelId === 'pa24' ? PILOT_SEAT : [-0.19, 0, 1.68]));
  playerGirl.group.rotation.set(0, 0, 0);
  playerGirl.setSeated(true);
  aircraft.group.add(fisherman.group);
  fisherman.group.position.set(...(aircraft.modelId === 'pa24' ? COPILOT_SEAT : [0.16, -0.28, 1.68]));
  fisherman.group.rotation.set(0, 0, 0);
  seatFisherman(fisherman.group, true);
}

/** Return both crew to the scene root standing; the caller places them. */
function unseatCrew() {
  if (!crewSeated) return;
  crewSeated = false;
  if (concealedCrewVisibility) {
    [playerGirl.group.visible, fisherman.group.visible] = concealedCrewVisibility;
    concealedCrewVisibility = null;
  }
  scene.add(playerGirl.group);
  scene.add(fisherman.group);
  playerGirl.setSeated(false);
  seatFisherman(fisherman.group, false);
}

/** Step back out of the aircraft before take-off (Esc while boarding). */
function unboardAircraft() {
  if (!flightMode.boarding) return;
  flightMode.boarding = false;
  unseatCrew();
  aircraft.disembarkPassengers();
  walkers.cancel();
  flightMode.currentAirport.waiting.visible = true; // bench crowd back on the bench
  flightMode.currentAirport.waitingVader.visible = vaderWaitsAt(flightMode.currentAirport);
  fisherman.group.position.set(player.x + 1.6, player.y, player.z + 1.6);
  showMessage('Left the aircraft');
}

/** Board the aircraft at the current airport. */
function boardAircraft() {
  const airport = nearAirport();
  if (!airport) return;
  if (flightMode.boarding) return;
  flightMode.currentAirport = airport;
  flightMode.boarding = true;
  aircraft.setModel(fleet.selected);
  // Position aircraft at the runway start, nose down the runway
  aircraft.reset(runwaySpawn(airport), RUNWAY_SPAWN_YAW);
  aircraft.group.visible = true;
  seatCrew();
  // List 4 item 12: the passengers walk out of the terminal to the plane;
  // each arrival reveals one seated figure in the fuselage. List 5 item 26:
  // once unlocked, Darth Vader walks fourth and takes the fourth seat.
  flightMode.hasVader = vaderWaitsAt(airport);
  flightMode.passengersAboard = aircraft.profile.capacity + Number(flightMode.hasVader);
  walkers.start(airport, i => aircraft.boardPassengers(Math.min(i + 1, aircraft.profile.capacity),
    i === 3 && flightMode.hasVader), flightMode.hasVader ? 4 : Math.min(3, aircraft.profile.capacity));
  airport.waiting.visible = false; // the bench crowd is walking to the plane
  airport.waitingVader.visible = false; // Vader walks too, once unlocked
  // Park the logical player just ahead of the nose so the boarding camera
  // frames the cockpit; movement is frozen while boarding (render loop).
  player.set(airport.x + RUNWAY_SPAWN_OFFSET + 3.5, airport.runwayY, airport.z);
  showMessage(`Boarding at ${airport.name} airport - passengers walking to the plane`
    + (flightMode.hasVader ? ' - Darth Vader is aboard too; he wants the North Pole.' : ''));
}

/** Take off from the current airport. */
function takeoff() {
  if (!flightMode.boarding || flightMode.active) return;
  flightMode.active = true;
  flightMode.boarding = false;
  walkers.cancel();
  aircraft.boardPassengers(aircraft.profile.capacity, flightMode.hasVader); // anyone still walking boards instantly
  aircraft.takeoff({ fromRunway: true });
  showMessage('Takeoff! W nose down, S nose up, A/D roll, Q/E throttle');
}

/** Select a destination and start the flight. */
function selectDestination(destIndex) {
  if (!flightMode.active || flightMode.landing || finale) return;
  const dest = airports[destIndex];
  if (!dest || dest === flightMode.destination) return;
  if (aircraft.modelId === 'a320' && !runwayJobs.isExtended(dest.name)) {
    showMessage(`Runway too short for the A320. Ask Bruno about the ${dest.name} runway.`, 5);
    return;
  }
  if (dest === flightMode.currentAirport && aircraft.modelId !== 'a320') return;
  flightMode.destination = dest;
  flightMode.inApproach = false;
  flightMode.landingHintShown = false;
  aircraft.setRoute(dest.x, dest.z, dest.name);
  showMessage(`Heading to ${dest.name} - follow the blue line into the runway valley`);
}

/** Engage autoland (List 4 item 9): the aircraft levels out, glides to the
 *  runway centre and touches down; finishLanding() runs once it has landed. */
function landAircraft() {
  if (!flightMode.active || !flightMode.inApproach || flightMode.landing) return;
  flightMode.landing = true;
  aircraft.beginAutoland(flightMode.destination.runwayY);
  showMessage('Autoland engaged - gliding to the runway');
}

/** Post-landing bookkeeping: payment, player position, messages. */
function finishLanding() {
  setDeathStarEncounterActive(false);
  const dest = flightMode.destination;
  flightMode.active = false;
  flightMode.inApproach = false;
  flightMode.landing = false;
  flightMode.landingHintShown = false;
  aircraft.clearRoute();
  // List 4 item 23: the delivered passengers leave the aircraft and walk
  // into the destination terminal instead of staying seated in the fuselage.
  aircraft.disembarkPassengers();
  walkers.startExit(dest);
  // An apron hover ends as a normal touchdown without delivering this flight's passengers.
  if (aircraft.state.vertical && dest === flightMode.currentAirport) {
    player.set(dest.x, dest.runwayY, dest.z);
    unseatCrew();
    fisherman.group.position.set(dest.x + 1.6, dest.runwayY, dest.z + 1.6);
    refreshVaderWaiting();
    flightMode.destination = null;
    showMessage('Harrier touchdown. Your passengers are back at the terminal.');
    return;
  }
  // List 5 item 26: a delivered flight counts towards the Darth Vader
  // unlock (cancelled flights return via cancelFlight and never get here).
  deliveries += 1;
  questLog.recordPassengerFlight();
  if (vaderUnlocked()) {
    questLog.discover('north-pole');
  }
  saveDeliveries();
  refreshVaderWaiting();
  // Award passenger payment (each aboard passenger pays PASSENGER_PAY)
  const payment = flightMode.passengersAboard * PASSENGER_PAY;
  flowers.inventory.coins += payment;
  // List 5 item 27: one-time bonus for delivering Vader to his wanted
  // destination, the North Pole (the icy island).
  let vaderBonus = 0;
  const firstIcyGift = dest.name === 'icy' && flightMode.hasVader && !hasNorthPoleGift;
  if (dest.name === 'icy' && flightMode.hasVader) {
    if (!firstIcyGift) questLog.complete('north-pole');
    if (!vaderDelivered) {
      vaderDelivered = true;
      saveVaderDelivered();
      vaderBonus = VADER_BONUS;
      flowers.inventory.coins += vaderBonus;
    }
  }
  earnCredits(payment + vaderBonus);
  // Position player at the airport
  player.set(dest.x, dest.runwayY, dest.z);
  unseatCrew();
  fisherman.group.position.set(dest.x + 1.6, dest.runwayY, dest.z + 1.6);
  flightMode.currentAirport = dest;
  flightMode.destination = null;
  showMessage(`Landed at ${dest.name} airport - passengers paid ${payment} credits!`
    + (deliveries === 3 ? ' Darth Vader is now waiting at the airports - he wants the North Pole.' : '')
    + (vaderBonus ? ` Vader reached the North Pole! Bonus +${vaderBonus} credits, permanently unlocked.` : ''));
  if (firstIcyGift) queueVaderArrival(dest, true);
  else if (dest.name !== 'icy' && flightMode.hasVader && !finaleComplete) {
    queueVaderArrival(dest);
  }
}

function queueVaderArrival(airport, gift = false) {
  if (!gift) questLog.discover('death-star');
  finale = { phase: 'disembarking', airport, cast: getFinaleCast(airport), time: 0, model: null, gift };
  unseatCrew();
  getFinaleApron(airport, player);
  velocity.set(0, 0, 0);
  playerGirl.group.position.copy(player);
  playerGirl.group.visible = true;
  fisherman.group.position.copy(finale.cast.dad);
  fisherman.group.rotation.y = Math.atan2(finale.cast.vader.x - finale.cast.dad.x, finale.cast.vader.z - finale.cast.dad.z);
  input.clear();
  overlay.classList.add('hidden');
  showMessage(gift ? 'Vader has something for Ava.' : 'Vader is getting off the plane. He asked for the North Pole.', 5);
}

const ICY_GIFT_DURATION = 7.4;
const ICY_GIFT_LINES = [
  [0, 3.65, 'Darth Vader', 'The North Pole, at last. Merry Christmas, Ava!'],
  [4.0, ICY_GIFT_DURATION, 'Ava', 'A snow globe! Thank you, Vader.'],
];
const VADER_ARRIVAL_DURATION = 15;
const VADER_ARRIVAL_LINES = [
  [0, 3.25, 'Darth Vader', 'Wrong airport. I asked for the North Pole.'],
  [3.25, 5.55, 'Dad', 'We can get you there. Let us make it right.'],
  [5.55, 8.65, 'Darth Vader', 'I am not happy. I will summon the Death Star.'],
  [11.8, 14.95, 'Firestar', "Don't worry, Dad. I've got this."],
];
const finaleDialogue = document.getElementById('finale-dialogue');
const finaleAnchor = new THREE.Vector3();
let finaleSpeech = null;

function setFinaleDialogue(cue, speak = false) {
  if (finaleSpeech) {
    window.speechSynthesis.cancel();
    finaleSpeech = null;
  }
  finaleDialogue.hidden = !cue;
  if (!cue) return;
  const [, , speaker, line] = cue;
  finaleDialogue.firstElementChild.textContent = speaker;
  finaleDialogue.lastElementChild.textContent = line;
  if (!speak || speaker !== 'Darth Vader' || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
  const voice = window.speechSynthesis.getVoices().find(voice => voice.localService && /^en(?:[-_]|$)/i.test(voice.lang));
  if (!voice) return;
  finaleSpeech = new SpeechSynthesisUtterance(line);
  finaleSpeech.voice = voice;
  finaleSpeech.pitch = 0.55;
  finaleSpeech.rate = 1.15;
  window.speechSynthesis.speak(finaleSpeech);
}

function placeFinaleDialogue(x, y, z) {
  if (finaleDialogue.hidden) return;
  camera.updateMatrixWorld();
  finaleAnchor.set(x, y, z).project(camera);
  const px = (finaleAnchor.x * 0.5 + 0.5) * window.innerWidth;
  const py = (-finaleAnchor.y * 0.5 + 0.5) * window.innerHeight;
  const gutter = finaleDialogue.offsetWidth / 2 + 8;
  finaleDialogue.style.left = `clamp(calc(${gutter}px + var(--safe-left)), ${px}px, calc(100vw - ${gutter}px - var(--safe-right)))`;
  finaleDialogue.style.top = `clamp(calc(${finaleDialogue.offsetHeight + 22}px + var(--safe-top)), ${py}px, calc(100dvh - 22px - var(--safe-bottom)))`;
}

function finalBattleStart() {
  const { airport } = finale;
  setFinaleDialogue(null);
  walkers.cancel();
  finale.model?.dispose();
  aircraft.setModel('pa24');
  finale.model = createDeathStar(new THREE.Vector3(airport.x, airport.runwayY, airport.z));
  scene.add(finale.model.group, finale.model.beam, finale.model.bolts);
  aircraft.reset(new THREE.Vector3(airport.x + 1, airport.runwayY + 18, airport.z), Math.PI / 2);
  aircraft.takeoff();
  aircraft.state.pitch = 0.08;
  aircraft.state.throttle = 0;
  seatCrew();
  flightMode.active = true;
  finale.phase = 'combat';
  finale.time = 0;
  input.clear();
  setDeathStarEncounterActive(true);
  showMessage('Fire at the glowing generator on the flying island first!', 4);
  if (!controls.isLocked) overlay.classList.remove('hidden');
}

function finalBattleRetry() {
  flightMode.active = false;
  setDeathStarEncounterActive(false);
  unseatCrew();
  const { airport } = finale;
  aircraft.reset(runwaySpawn(airport), RUNWAY_SPAWN_YAW);
  player.set(airport.x, airport.runwayY, airport.z);
  fisherman.group.position.set(airport.x + 1.6, airport.runwayY, airport.z + 1.6);
  finale.model.clearShots();
  finale.phase = 'retry';
  input.clear();
  showMessage('Press R to try again', 4);
}

function fireAtDeathStar(debug = false) {
  if (finale?.phase !== 'combat' || (!controls.isLocked && !(DEBUG && debug === true))) return;
  const result = finale.model.fire(aircraft);
  if (!result) return;
  laserPew();
  if (result === 'miss') return;
  if (result === 'shielded') { showMessage('The shield is holding. Aim for the generator!'); return; }
  if (result === 'generator-hit') { showMessage('Generator hit! One more.'); return; }
  if (result === 'generator-down') { showMessage('Shield down! Fire at the orange turret bank.'); return; }
  if (result === 'turret-hit') { showMessage('Turret bank hit! Keep firing.'); return; }
  if (result === 'turrets-down') { showMessage('Turrets down! Aim at the green core.'); return; }
  if (finale.model.remaining) {
    showMessage(`Hit! ${finale.model.remaining} more to go`);
    return;
  }
  setDeathStarEncounterActive(false);
  finale.model.clearShots();
  aircraft.group.visible = false;
  swoosh();
  finale.phase = 'destruction';
  finale.time = 0;
  finaleComplete = true;
  questLog.complete('death-star');
  try { localStorage.setItem(FINALE_COMPLETE_KEY, '1'); } catch { /* optional storage */ }
  input.clear();
  showMessage('Death Star destroyed!', 2.5);
}

function updateFinale(dt, debug = false) {
  if (!finale) return;
  const { phase, airport, model } = finale;
  if (phase === 'disembarking') {
    if (walkers.active) return;
    if (finale.gift) {
      finale.phase = 'icy-gift';
      finale.time = 0;
      finale.subtitle = null;
      messageTimer = 0;
      messageLabel.textContent = '';
      return;
    }
    aircraft.setModel('pa24');
    finale.model = createDeathStar(new THREE.Vector3(airport.x, airport.runwayY, airport.z));
    scene.add(finale.model.group, finale.model.beam, finale.model.bolts);
    finale.model.group.scale.setScalar(0.03);
    finale.model.group.visible = false;
    finale.phase = 'arrival';
    finale.time = 0;
    finale.subtitle = null;
    input.clear();
    aircraft.reset(runwaySpawn(airport), RUNWAY_SPAWN_YAW);
    return;
  }
  if (phase === 'combat' && !controls.isLocked && !(DEBUG && debug)) return;
  finale.time += phase === 'destruction' && finale.time < 1.3 ? dt * 0.68 : dt;
  const t = finale.time;
  if (phase === 'icy-gift') {
    const cue = ICY_GIFT_LINES.find(([start, end]) => t >= start && t < end) ?? null;
    if (cue !== finale.subtitle) {
      finale.subtitle = cue;
      setFinaleDialogue(cue, true);
    }
    if (t < ICY_GIFT_DURATION) return;
    hasNorthPoleGift = true;
    try { questStorage?.setItem(SAVE_KEYS.snowGlobe, '1'); } catch { /* optional storage */ }
    questLog.complete('north-pole');
    walkers.cancel();
    northPoleGift.group.visible = false;
    finale = null;
    if (!controls.isLocked) overlay.classList.remove('hidden');
    showMessage('North Pole Snow Globe added to inventory. Press I to see it.', 6);
    return;
  }
  model.update(dt);
  if (phase === 'arrival') {
    const reveal = THREE.MathUtils.smoothstep(t, 8.65, 11.4);
    model.group.visible = reveal > 0;
    model.group.scale.setScalar(0.03 + 0.97 * reveal);
    model.group.position.y = airport.runwayY + 23 + (1 - reveal) * 22;
    const cue = VADER_ARRIVAL_LINES.find(([start, end]) => t >= start && t < end) ?? null;
    if (cue !== finale.subtitle) {
      finale.subtitle = cue;
      setFinaleDialogue(cue, true);
    }
    if (t >= FINALE_BOARDING_SEATED) seatCrew();
    if (t >= VADER_ARRIVAL_DURATION) finalBattleStart();
  } else if (phase === 'combat') {
    if (model.fight(dt, aircraft)) {
      aircraft.group.position.y += 1.4;
      aircraft.state.pitch = 0.14;
      showMessage('Shield hit! Barrel roll to dodge the next volley.');
    }
    if (t > 90 || aircraft.state.waterHitCooldown > 0 || model.pilotShield === 0) finalBattleRetry();
  } else if (phase === 'destruction') {
    model.explode(Math.min(1, t / 6.3));
    if (t < 6.3) return;
    finale.phase = 'vader-reaction';
    finale.time = 0;
    messageTimer = 0;
    messageLabel.textContent = '';
    setFinaleDialogue([0, 3.15, 'Darth Vader', 'Nooooo!']);
    vaderCry();
  } else if (phase === 'vader-reaction' && t >= 3.15) {
    model.dispose();
    finale = null;
    returnToFlowerIsland();
    if (!questLog.allComplete) showMessage('Death Star defeated! Check the quest log for what remains.', 5);
  }
}

const finalePilotPosition = new THREE.Vector3();

function frameFinale(dt) {
  if (finale?.phase === 'icy-gift') {
    const { airport, cast, time, subtitle } = finale;
    const { x, z, runwayY: y } = airport;
    const ava = playerGirl.group.position;
    const { x: vaderX, z: vaderZ } = cast.vader;
    walkers.poseVader(vaderX, y, vaderZ, -Math.PI / 2, 0, 0.5);
    playerGirl.group.rotation.y = Math.atan2(vaderX - ava.x, vaderZ - ava.z);
    const handoff = THREE.MathUtils.smoothstep(time, 2.35, 4);
    northPoleGift.show(time >= 4);
    northPoleGift.group.position.set(
      THREE.MathUtils.lerp(vaderX - 0.45, ava.x + 0.39, handoff),
      y + 0.45 + Math.sin(handoff * Math.PI) * 0.23,
      THREE.MathUtils.lerp(vaderZ, ava.z + 0.09, handoff),
    );
    northPoleGift.group.rotation.y = time * 0.75;
    camera.position.set(x - 5.1 + time * 0.13, y + 1.63 - time * 0.04, z + 0.42 + handoff * 0.46);
    camera.lookAt(x - 3.56, y + 0.77, z + 3.05);
    if (subtitle?.[2] === 'Darth Vader') placeFinaleDialogue(vaderX, y + 1.42, vaderZ);
    else if (subtitle?.[2] === 'Ava') placeFinaleDialogue(ava.x, y + 1.53, ava.z);
  } else if (finale?.phase === 'arrival') {
    const { airport, cast, model, time } = finale;
    const { x, z, runwayY: y } = airport;
    const plane = aircraft.group.position;
    const raised = THREE.MathUtils.smoothstep(time, 7.45, 9.3);
    const gesture = time < 8 ? Math.abs(Math.sin(time * 2.6)) * (1 - raised) : 0;
    walkers.poseVader(cast.vader.x, y, cast.vader.z, -Math.PI / 2, raised, gesture);
    if (crewSeated) {
      playerGirl.group.getWorldPosition(finalePilotPosition);
    } else {
      fisherman.group.rotation.y = Math.atan2(cast.vader.x - cast.dad.x, cast.vader.z - cast.dad.z);
      const pose = sampleFinaleBoarding(airport, aircraft.group, time, finalePilotPosition);
      playerGirl.update(dt, {
        ...pose, x: finalePilotPosition.x, z: finalePilotPosition.z, feetY: finalePilotPosition.y,
      });
    }
    if (time < 8.65) {
      camera.position.set(x - 4.96 + time * 0.05, y + 1.54, z + 0.57);
      camera.lookAt(x - 3.6, y + 0.78, z + 3.09);
    } else if (time < 11.8) {
      const tilt = THREE.MathUtils.smoothstep(time, 8.65, 11.5);
      camera.position.set(x - 6.5, y + 1.85 + tilt * 0.7, z + 1.27 - tilt * 0.3);
      camera.lookAt(
        THREE.MathUtils.lerp(cast.vader.x, model.group.position.x, tilt),
        THREE.MathUtils.lerp(y + 1.12, model.group.position.y, tilt),
        THREE.MathUtils.lerp(cast.vader.z, model.group.position.z, tilt),
      );
    } else {
      camera.position.set(plane.x - 3.8, plane.y + 2.4, plane.z + 5);
      camera.lookAt(finalePilotPosition.x, finalePilotPosition.y + 0.62,
        THREE.MathUtils.lerp(finalePilotPosition.z, plane.z, 0.55));
    }
    const speaker = finale.subtitle?.[2];
    if (speaker === 'Darth Vader') placeFinaleDialogue(cast.vader.x, y + 1.42, cast.vader.z);
    else if (speaker === 'Dad') placeFinaleDialogue(cast.dad.x, y + 1.95, cast.dad.z);
    else if (speaker === 'Firestar') {
      placeFinaleDialogue(finalePilotPosition.x, finalePilotPosition.y + 1.52, finalePilotPosition.z);
    }
  } else if (finale?.phase === 'destruction') {
    const { time, model } = finale;
    const location = model.group.position;
    const shake = Math.max(0, 1.5 - time) * 0.34;
    const fireworksRise = THREE.MathUtils.smoothstep(time, 2.2, 3.6);
    camera.position.set(location.x - 32 - fireworksRise * 6, location.y + 4.5 + Math.sin(time * 41) * shake,
      location.z + (1 - fireworksRise) * 7 + Math.cos(time * 33) * shake);
    camera.lookAt(location.x, location.y + fireworksRise * 5.5, location.z);
  } else if (finale?.phase === 'vader-reaction') {
    const { time, cast } = finale;
    const { x, y, z } = cast.vader;
    const shake = Math.sin(time * 27) + 0.3 * Math.sin(time * 39);
    walkers.poseVader(x, y, z, -Math.PI / 2, 1, 0, shake);
    camera.position.set(x - 2.5 + time * 0.11, y + 1.18, z - 0.85);
    camera.lookAt(x, y + 0.92, z);
    placeFinaleDialogue(x, y + 1.42, z);
  }
}

/** Cancel the flight and return to the ground. */
function cancelFlight() {
  if (!flightMode.active) return;
  setDeathStarEncounterActive(false);
  flightMode.active = false;
  flightMode.inApproach = false;
  flightMode.landing = false;
  flightMode.destination = null; // PR #4 P2: clear stale destination so the next flight can pick one
  aircraft.clearRoute();
  aircraft.disembarkPassengers();
  walkers.cancel();
  flightMode.currentAirport.waiting.visible = true; // bench crowd back on the bench
  flightMode.currentAirport.waitingVader.visible = vaderWaitsAt(flightMode.currentAirport);
  aircraft.reset(runwaySpawn(flightMode.currentAirport), RUNWAY_SPAWN_YAW);
  aircraft.group.visible = true;
  player.set(flightMode.currentAirport.x + RUNWAY_SPAWN_OFFSET + 3.5, flightMode.currentAirport.runwayY, flightMode.currentAirport.z);
  unseatCrew();
  fisherman.group.position.set(player.x + 1.6, player.y, player.z + 1.6);
  showMessage('Flight cancelled - returned to airport');
}

/** Update flight mode per frame. */
function updateFlight(dt, debug = false) {
  if (activeWorld !== 'flight') return;
  if (finale && finale.phase !== 'combat') return;
  if (finale?.phase === 'combat' && !controls.isLocked && !(DEBUG && debug)) return;

  // Check if near an airport (for boarding hint)
  const airport = nearAirport();
  if (airport && !flightMode.active && !flightMode.boarding) {
    // Show boarding hint (handled in updateHud)
  }

  if (!flightMode.active) return;

  flightInput.pitch = input.has('back') ? 1 : -input.forward;
  flightInput.roll = input.has('right') ? -1 : input.turn;
  flightInput.throttleDelta = input.has('interact') || input.has('throttleUp') ? 0.5
    : input.has('throttleDown') ? -0.5 : 0;

  // Update aircraft
  const hadTerrainContact = aircraft.state.terrainHitCooldown > 0;
  const inApproach = aircraft.update(dt, flightInput);
  flightMode.inApproach = inApproach;
  aircraft.updateRoute();
  if (!hadTerrainContact && aircraft.state.terrainHitCooldown > 0) {
    showMessage('Too low over the ridge. Climb and follow the valley.', 3);
  }
  if (aircraft.state.vertical && aircraft.state.throttle < 0.445 && !flightMode.landing) {
    const position = aircraft.group.position;
    const touchdown = airports.find(a => Math.abs(a.x - position.x) <= (a.runwayLength ?? 26) / 2
      && Math.abs(a.z - position.z) < 4 && position.y <= a.runwayY + 0.77);
    if (touchdown) {
      flightMode.destination = touchdown;
      aircraft.state.airborne = false;
      aircraft.state.landed = true;
      flightMode.landing = true;
    }
  }
  if (flightMode.landing && aircraft.state.landed) finishLanding();

  // Auto-landing hint
  if (inApproach && !flightMode.landingHintShown) {
    showMessage('Press L to land');
    flightMode.landingHintShown = true;
  } else if (!inApproach) {
    flightMode.landingHintShown = false;
  }
}

// Hut furniture (safe now, crafting table and bed later), placed at runtime
// from the `hut` entry of world-info.json.
const house = createHouse();
let updateExteriorLighting;
scene.add(house.group);
playerCat.group.visible = false; // only shown in third person
let thirdPerson = false;

let stallPos = null;
let worldLoaded = false;
const STALL_CAT_FORWARD = 3; // "3 cat lengths": stand clear of the stall posts

/**
 * Put the shopkeeper cat in front of the stall (toward the player's approach
 * side, the way it faces) so it is clearly outside the posts/counter instead
 * of sitting inside the stall structure. Needs world-info + the loaded world
 * (for the ground raycast), so both call sites run it.
 */
const stallCatDir = new THREE.Vector3();
function placeStallCat() {
  if (!stallPos || !worldLoaded) return;
  stallCatDir.set(SPAWN.x - stallPos.x, 0, SPAWN.z - stallPos.z).normalize();
  const x = stallPos.x + stallCatDir.x * STALL_CAT_FORWARD;
  const z = stallPos.z + stallCatDir.z * STALL_CAT_FORWARD;
  const g = groundBelow(x, z, 30, 60);
  // stall.y is the ground block index; the walkable surface is one up
  stallCat.group.position.set(x, g ?? stallPos.y + 1, z);
  stallCat.group.rotation.y = Math.atan2(SPAWN.x - x, SPAWN.z - z);
}

// The jetty end from world-info.json; the fisherman stands a couple of units
// short of it so the very end stays free for the cat's fishing mini-game.
const JETTY = new THREE.Vector3(16, 3, 31);
const FISH_STAND_BACK = 1.8;
function placeFisherman() {
  if (!worldLoaded) return;
  const x = JETTY.x;
  const z = JETTY.z - FISH_STAND_BACK;
  const g = groundBelow(x, z, 30, 60);
  if (g == null) return;
  fisherman.group.position.set(x, g, z);
  // Face the open sea to the side: facing along the jetty would drop his
  // line onto the deck planks instead of into the water.
  const seaRight = groundBelow(x + 2, z, 30, 60) == null;
  fisherman.group.rotation.y = seaRight ? Math.PI / 2 : -Math.PI / 2;
  fisherman.group.visible = true;
}

// Clan friends scattered around the island (coats from CLAN_CATS in cat.js).
const CLAN_SPOTS = [[14.5, 19.5], [23.5, 7.5], [9.5, 14.5], [26.5, 18.5], [15.5, 23.5]];
const CLAN_NUDGE = [
  [0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [2, 0], [-2, 0], [0, 2], [0, -2],
  [2, 2], [-2, -2], [2, -2], [-2, 2], [3, 0], [-3, 0], [0, 3], [0, -3],
];

function inHutFootprint(x, z) {
  return x > 17 && x < 23.5 && z > 11 && z < 18.5;
}

const CLAN_FOOTPRINT = [[0, 0], [0.79, 0], [-0.79, 0], [0, 0.79], [0, -0.79],
  [0.55, 0.55], [-0.55, 0.55], [0.55, -0.55], [-0.55, -0.55]];

function clearClanGround(x, z) {
  if (inHutFootprint(x, z)) return null;
  const ground = islandGroundHeight(x, z);
  if (ground == null || ground <= WATER_TOP) return null;
  for (const [dx, dz] of CLAN_FOOTPRINT) {
    const hit = surfaceHit(x + dx, z + dz, 32, 60);
    if (!hit || !/^world_(grass|sand)$/.test(hit.object.name)
      || hit.point.y > ground + 0.48 || hit.point.y < ground - 0.80) return null;
  }
  return ground;
}

/**
 * Find clear ground for each clan cat. Probing the full footprint keeps
 * the head and tail clear of foliage, walls and ledges beside the feet.
 */
function placeClanCats() {
  if (!worldLoaded) return;
  clanCats.forEach((cat, i) => {
    const [sx, sz] = CLAN_SPOTS[i % CLAN_SPOTS.length];
    for (const [dx, dz] of CLAN_NUDGE) {
      const x = sx + dx;
      const z = sz + dz;
      const g = clearClanGround(x, z);
      if (g == null) continue;
      cat.group.position.set(x, g, z);
      cat.group.rotation.y = Math.atan2(16 - x, 16 - z); // face the island centre
      cat.group.visible = true;
      return;
    }
    cat.group.visible = false; // no ground found: keep it out of the void
  });
}

const islandMetadata = fetch('/models/world-info.json')
  .then((r) => (r.ok ? r.json() : null))
  .catch(() => null);
islandMetadata.then((info) => {
    if (info && info.hut) house.place(info.hut);
    if (info && info.stall) {
      stallPos = new THREE.Vector3(info.stall.x, info.stall.y, info.stall.z);
      placeStallCat();
      if (gatewayAccess) raiseGateway({ restore: true });
    }
    if (info && info.jetty) {
      JETTY.set(info.jetty.x, info.jetty.y, info.jetty.z);
      rowingBoat.place(JETTY);
      placeFisherman();
    }
    shoreLights.place(info?.stall, info?.jetty);
  })
  .catch(() => {}); // graceful: selling just won't be available

const loader = new GLTFLoader();
loader.load(
  '/models/world.glb',
  async (gltf) => {
    const info = await islandMetadata;
    refineIslandTrees(gltf.scene);
    updateExteriorLighting = refineIslandBuildings(gltf.scene, info);
    const pier = rebuildPier(gltf.scene, info?.jetty);
    if (pier) islandWeather.group.add(pier);
    prepareMeshes(gltf.scene);
    const grass = gltf.scene.getObjectByName('world_grass');
    const cover = grass ? bakeGroundCover(grass) : null;
    const surfaces = { wood: 'bark', leaves: 'canopy', grass: 'grass', sand: 'sand', stone: 'stone' };
    if (cover) surfaces.grass = surfaces.sand = surfaces.dirt = 'islandGround';
    for (const [name, pattern] of Object.entries(surfaces)) {
      const mesh = gltf.scene.getObjectByName('world_' + name);
      if (!mesh) continue;
      detailIslandSurface(mesh.material, pattern, pattern === 'islandGround' ? cover : undefined);
      if (name === 'leaves') animateIslandCanopy(mesh, canopyTime);
    }
    const planks = gltf.scene.getObjectByName('world_planks');
    if (planks) detailBuildingMaterial(planks.material);
    worlds.blender.add(gltf.scene);
    const sand = gltf.scene.getObjectByName('world_sand');
    const shore = bakeShoreDistance([sand, grass], WATER_TOP);
    gradeHills(grass, sand, WATER_TOP);
    addIslandPaths(gltf.scene, grass, sand);
    const water = gltf.scene.getObjectByName('world_water');
    flattenShoreWater(water, WATER_TOP);
    islandHorizon.addWater('blender', water, sand, shore);
    islandWeather.group.add(createBeachDetails(gltf.scene, shore.sandCells, WATER_TOP));
    flowers.populate(gltf.scene);
    for (const name of ['world_grass', 'world_sand']) {
      const mesh = gltf.scene.getObjectByName(name);
      if (mesh) islandGroundMeshes.push(mesh);
    }
    islandWeather.populate(gltf.scene);
    worldLoaded = true;
    placeStallCat();
    placeClanCats();
    christmasStory.placeHomeClues((x, z) => groundBelow(x, z, 30), islandGroundHeight);
    avaFlowers.place('blender', (x, z) => groundBelow(x, z, 30));
    placeFisherman();
    if (gatewayAccess) raiseGateway({ restore: true });
    respawn();
    islandWeather.update(0, 12, player, activeWorld === 'blender');
  },
  undefined,
  (err) => console.error('Could not load /models/world.glb', err),
);

// Code-generated chunk (same 0..32 footprint as the island).
const chunk = new VoxelChunk(32, 16, 32).generate();
chunk.digHole(20, 16, 1, 2); // shows the array is editable: a small hole
worlds.code.add(chunk.rebuild());
worlds.code.visible = false;

// ---------------------------------------------------------------- controls
const touchOverride = new URLSearchParams(location.search).get('touch');
const autoInputMode = touchOverride !== '1' && touchOverride !== '0';
let touchEnabled = touchOverride === '1' || (autoInputMode &&
  matchMedia('(pointer: coarse) and (hover: none)').matches &&
  !matchMedia('(any-pointer: fine)').matches);
const phoneLayout = !tabletDevice() && Math.min(screen.width, screen.height) < 600;
window.addEventListener('touchend', () => { initAudio(); }, { once: true, passive: true, capture: true });
const pointerControls = new PointerLockControls(camera, renderer.domElement);
pointerControls.pointerSpeed = 0; // Rotation is applied by the shared look intent.
let touchLocked = false;
const controls = {
  get isLocked() { return touchEnabled ? touchLocked : pointerControls.isLocked; },
  lock() {
    if (!touchEnabled) return pointerControls.lock();
    touchLocked = true;
    onPlayLock();
  },
  unlock() {
    if (!touchEnabled) return pointerControls.unlock();
    touchLocked = false;
    onPlayUnlock();
  },
};
pointerControls.addEventListener('lock', () => {
  if (touchEnabled) pointerControls.unlock(); // A pending desktop request can finish after a switch.
  else onPlayLock();
});
pointerControls.addEventListener('unlock', () => {
  if (!touchEnabled) onPlayUnlock();
});
// Keep native editing gestures available for form fields inside game panels.
function suppressGameSelection(event) {
  if (!event.target.closest?.('input, textarea, select, [contenteditable]')) {
    event.preventDefault();
  }
}
for (const type of ['contextmenu', 'selectstart', 'dragstart']) {
  document.addEventListener(type, suppressGameSelection);
}

const requestInitialFullscreen = mountFullscreen(document.getElementById('fullscreen-button'));
const overlay = document.getElementById('overlay');
const worldLabel = document.getElementById('world-label');
const clockLabel = document.getElementById('clock');
const fpsLabel = document.getElementById('fps');
const flowerCountEl = document.getElementById('flower-count');
const bundleCountEl = document.getElementById('bundle-count');
const coinCountEl = document.getElementById('coin-count');
const backpackChip = document.getElementById('chip-backpack');
const messageLabel = document.getElementById('message');
const hintLabel = document.getElementById('hint');

// [WORK-180] Message the developers: a speech bubble on the ESC screen (the
// overlay) opens a Demolish-style feedback dialog. The button lives inside
// #overlay so it shows exactly when that screen shows, and is dev-only like
// Demolish. Notes are appended to feedback/feedback.jsonl by the dev-server
// plugin in vite.config.js.
const feedbackButton = document.getElementById('feedback-button');
const feedbackDialog = document.getElementById('feedback-dialog');
const feedbackForm = document.getElementById('feedback-form');
const feedbackStatus = document.getElementById('feedback-status');
feedbackButton.hidden = !import.meta.env.DEV;
feedbackButton.addEventListener('click', event => {
  event.stopPropagation(); // a click on the overlay would lock the pointer and start the game
  feedbackDialog.showModal();
});
document.getElementById('feedback-close').addEventListener('click', () => feedbackDialog.close());
feedbackForm.addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const response = await fetch('/api/feedback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(Object.fromEntries(new FormData(feedbackForm))),
    });
    if (!response.ok) throw new Error('Feedback save failed');
    feedbackForm.reset();
    feedbackStatus.textContent = 'Thank you! Saved.';
  } catch {
    feedbackStatus.textContent = 'Could not save. Try again later.';
  }
});

// [WORK-182] Optional multiplayer: "Play with friends" on the ESC screen.
// Opening the panel in Host mode creates a game and shows a 4-letter join
// code to share; a friend picks "Join with a code", types it, and both see
// each other as cats with name tags. Every control stops propagation so
// using the panel never starts the game, and handleAction ignores keys while
// focus is inside it so typing never drives the cat.
const mpPanel = document.getElementById('mp-panel');
const mpNameInput = document.getElementById('mp-name');
const mpModeInputs = [...document.querySelectorAll('input[name="mp-mode"]')];
const mpHostPane = document.getElementById('mp-host-pane');
const mpJoinPane = document.getElementById('mp-join-pane');
const mpCodeEl = document.getElementById('mp-code');
const mpCopyButton = document.getElementById('mp-copy');
const mpCodeInput = document.getElementById('mp-code-input');
const mpJoinButton = document.getElementById('mp-join');
const mpStatus = document.getElementById('mp-status');
const mpLeaveButton = document.getElementById('mp-leave');
const mpServerUrlInput = document.getElementById('mp-server-url');
const mpServerSaveButton = document.getElementById('mp-server-save');
const mpHud = document.getElementById('mp-hud');

const multiplayer = createMultiplayer({
  scene,
  onStatus: (text, info) => {
    mpStatus.textContent = text;
    const hosting = info.role === 'host' && !!info.code;
    mpCodeEl.textContent = hosting ? info.code : '----';
    mpCopyButton.hidden = !hosting;
    mpLeaveButton.hidden = !info.active;
    if (info.active) {
      mpHud.hidden = false;
      mpHud.classList.toggle('mp-on', info.connected);
      mpHud.textContent = info.connected
        ? `Friends ${info.code} · ${info.players} playing`
        : 'Friends: reconnecting…';
    } else {
      mpHud.hidden = true;
      mpHud.classList.remove('mp-on');
    }
  },
  onEvent: text => showMessage(text, 4),
});

mpNameInput.value = getSavedName();
mpServerUrlInput.value = getServerUrl();
mpServerUrlInput.placeholder = defaultServerUrl();
mpPanel.addEventListener('click', event => event.stopPropagation());

let mpBusy = false;
function mpName() {
  const name = mpNameInput.value.trim();
  if (!name) {
    mpStatus.textContent = 'Type your name first so friends know who is who.';
    return null;
  }
  return name;
}

async function startHosting() {
  if (mpBusy || multiplayer.active) return;
  const name = mpName();
  if (!name) return;
  mpBusy = true;
  try {
    await multiplayer.host(name);
  } catch (err) {
    mpStatus.textContent = `Could not start multiplayer: ${err.message}`;
  } finally {
    mpBusy = false;
  }
}

function mpMode() {
  return mpModeInputs.find(radio => radio.checked)?.value ?? 'host';
}

function applyMpMode() {
  const hostMode = mpMode() === 'host';
  mpHostPane.hidden = !hostMode;
  mpJoinPane.hidden = hostMode;
  if (!mpPanel.open) return; // closing the panel must not stop a running game
  if (hostMode) {
    if (multiplayer.active && multiplayer.role !== 'host') multiplayer.stop();
    if (!multiplayer.active) startHosting();
  } else if (multiplayer.active && multiplayer.role === 'host') {
    multiplayer.stop();
  }
}

mpPanel.addEventListener('toggle', applyMpMode);
for (const radio of mpModeInputs) radio.addEventListener('change', applyMpMode);
mpNameInput.addEventListener('change', applyMpMode);
mpNameInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') mpNameInput.blur();
});

mpJoinButton.addEventListener('click', async () => {
  if (mpBusy) return;
  const name = mpName();
  if (!name) return;
  mpBusy = true;
  try {
    await multiplayer.join(mpCodeInput.value, name);
  } catch (err) {
    mpStatus.textContent = err.message;
  } finally {
    mpBusy = false;
  }
});
mpCodeInput.addEventListener('keydown', event => {
  if (event.key === 'Enter') mpJoinButton.click();
});

mpCopyButton.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(multiplayer.code);
    mpStatus.textContent = `Code ${multiplayer.code} copied - send it to your friend!`;
  } catch {
    mpStatus.textContent = `Could not copy - the code is ${multiplayer.code}`;
  }
});

mpLeaveButton.addEventListener('click', () => {
  multiplayer.stop();
  mpCodeInput.value = '';
});

mpServerSaveButton.addEventListener('click', () => {
  try {
    setServerUrl(mpServerUrlInput.value);
    mpServerUrlInput.value = getServerUrl();
    mpStatus.textContent = multiplayer.active
      ? 'Server saved - leave the game and join again to use it.'
      : 'Server saved.';
  } catch (err) {
    mpStatus.textContent = err.message;
  }
});

const overlayPrompt = overlay.querySelector('.big');
const desktopPrompt = overlayPrompt.textContent;
const journalKeyHint = document.querySelector('.jr-close');
const journalClose = document.createElement('button');
journalClose.type = 'button';
journalClose.className = 'jr-close';
journalClose.textContent = 'Close journal';
journalClose.addEventListener('click', closeJournal);

const touchFlightHelp = 'Use the left stick to pitch and roll, the throttle buttons to change speed, and Land on approach.';
const touchHintPairs = [
  [DEFENSE_GUIDANCE, 'Tap S to swipe, P to pounce, and I at the banner to rally your ally.'],
  ['1 deposit - 2 withdraw - E close', 'Tap Deposit, Withdraw or Close safe'],
  ['F - take off', 'Tap Take off'],
  ['R - retry the Death Star encounter', 'Tap Retry to try the Death Star encounter again'],
  ['Press R to try again', 'Tap Retry to try again'],
  ['Press J for your journal.', 'Open ! and tap Journal.'],
  ['Press I to see it.', 'Open ! and tap Inventory to see it.'],
  ['Press L to land', 'Tap Land'],
  ['(R)', '(open ! and tap Buy rod)'],
  ['Press E!', 'Tap I!'],
  ['with E', 'by tapping I'],
  ['Press H after dark', 'Open ! and tap Lamp after dark'],
  ['press E', 'tap I'],
  ['Press 1, 2 or 3', 'Tap Route 1, Route 2 or Route 3'],
  ['F to take off', 'tap Take off'],
  ['E to board', 'tap I to board'],
  ['1/2/3 destination', 'tap a Route button'],
  ['W nose down, S nose up, A/D roll, Q/E throttle, L to land', touchFlightHelp],
  ['W nose down, S nose up, A/D roll, Q/E throttle', touchFlightHelp],
  ['L to land', 'tap Land'],
  ['W nose down, S nose up · A/D roll · Q/E throttle · 1/2/3 change destination · Esc cancel',
    touchFlightHelp + ' Tap a Route button to change destination or Cancel to return.'],
  ['Esc cancel', 'tap Cancel'],
  ['Vertical mode | E climb | Q descend | Half throttle hover | N wing-borne',
    'Vertical mode | Throttle up to climb | Throttle down to descend | Half throttle to hover | Harrier mode to switch back'],
  ['E climb, Q descend', 'Throttle up to climb, Throttle down to descend'],
  ['1/2/3 - select destination', 'Tap a Route button to select a destination'],
  ['L - land at destination', 'Tap Land at the destination'],
  ['| G fire | X dodge', '| Tap Fire or Barrel roll'],
  ['E reels in early', 'tap I to reel in early'],
  ['WASD - row toward', 'Use the left stick to row toward'],
  ['Row with W and S. Steer with A and D.', 'Use the left stick to row and steer.'],
  ['WASD - row', 'use the left stick to row'],
  ['row with W, A, S and D', 'row with the left stick'],
];

function hintForMode(text) {
  if (!touchEnabled) return text;
  for (const [desktop, touch] of touchHintPairs) text = text.replaceAll(desktop, touch);
  return text.replace(/\bE - /g, 'Tap I to ')
    .replace('R - buy rod', 'Open ! and tap Buy rod');
}

let currentHint = '';
let currentMessage = '';

function updateInputModeUI() {
  document.body.classList.toggle('touch-play', touchEnabled);
  document.body.classList.toggle('phone-play', touchEnabled && phoneLayout);
  overlayPrompt.textContent = touchEnabled ? 'Tap to play' : desktopPrompt;
  document.getElementById('splash-lore').textContent = hintForMode(SPLASH_LORE);
  if (touchEnabled) journalKeyHint.replaceWith(journalClose);
  else journalClose.replaceWith(journalKeyHint);
  hintLabel.textContent = hintForMode(currentHint);
  messageLabel.textContent = hintForMode(currentMessage);
  if (safeOpen) updateSafePanel();
  if (dialogueOpen && dlgReply) dlgLineEl.textContent = hintForMode(dlgReply);
  if (!openingMenu.hidden) updateOpeningPrompt();
}
overlay.addEventListener('click', () => {
  initAudio();
  startMusic();
  // Fullscreen consumes activation, so request pointer lock first if both are needed.
  controls.lock();
  requestInitialFullscreen();
});
function onPlayLock() {
  overlay.classList.add('hidden');
  setBattleMusic(deathStarEncounterActive);
  showChallenge();
}
// while a speech bubble is open the mouse is free for clicking replies, so
// the overlay must stay hidden on unlock
function onPlayUnlock() {
  setBattleMusic(false);
  if (!dialogueOpen && !journalOpen && !gameMenu && !clan.preyGame && !islandDefense.cinematic && (!finale || ['combat', 'retry'].includes(finale.phase))) {
    overlay.classList.remove('hidden');
  }
}
// if a pointer-lock request ever fails (e.g. straight after Esc), a click on
// the scene recaptures the mouse without dragging the start overlay back up
renderer.domElement.addEventListener('click', () => {
  if (!touchEnabled && !dialogueOpen && !gameMenu && !controls.isLocked) controls.lock();
});

// ---------------------------------------------------------------- flowers UI
const SELL_RANGE = 3; // how close to the stall counts as "at the stall"
let messageTimer = 0;
const aimOrigin = new THREE.Vector3(); // player's eyes, for flower raycasts
const viewDir = new THREE.Vector3();

function showMessage(text, seconds = 2.5) {
  currentMessage = text;
  messageLabel.textContent = hintForMode(text);
  messageTimer = seconds;
}

function flowerTarget() {
  const eye = aimOrigin.set(player.x, player.y + EYE_HEIGHT, player.z);
  if (thirdPerson) return flowers.nearest(eye);
  camera.getWorldDirection(viewDir);
  return touchEnabled ? flowers.nearest(eye, undefined, viewDir) : flowers.aimFlower(eye, viewDir);
}

function nearStall() {
  return activeWorld === 'blender' && stallPos !== null &&
    Math.hypot(player.x - stallPos.x, player.z - stallPos.z) < SELL_RANGE;
}

// ---------------------------------------------------------------- hut safe
// Savings account: deposit/withdraw coins at the safe inside the hut.
// While the panel is open, 1 deposits and 2 withdraws; E closes it.

let safeOpen = false;
const savingsCountEl = document.getElementById('savings-count');
const safePanel = document.getElementById('safe-panel');
const spDeposit = document.getElementById('sp-deposit');
const spWithdraw = document.getElementById('sp-withdraw');

function updateSafePanel() {
  spDeposit.textContent = `${touchEnabled ? 'Deposit' : '1 - deposit'} all ${flowers.inventory.coins} coins`;
  spWithdraw.textContent = `${touchEnabled ? 'Withdraw' : '2 - withdraw'} all ${flightBank.savings} coins`;
}

function setSafeOpen(v) {
  safeOpen = v;
  safePanel.classList.toggle('hidden', !v);
  if (v) updateSafePanel();
}

function depositAll() {
  const n = flowers.inventory.coins;
  if (n <= 0) { showMessage('No coins to deposit'); return; }
  flightBank.depositAll();
  showMessage(`Deposited ${n} coins into the safe`);
}

function withdrawAll() {
  if (flightBank.savings <= 0) { showMessage('The safe holds no coins'); return; }
  const before = flightBank.savings;
  flightBank.withdrawAll();
  showMessage(`Withdrew ${before} coins from the safe`);
}

// ---------------------------------------------------------------- first goal
// The load-time challenge: earn GOAL_CREDITS. lifetimeEarned counts every
// coin ever sold at the stall, so deposits and rod purchases never lower it.
// Reaching the goal puts a fishing rod up for sale at the stall (R key).
const GOAL_CREDITS = 500;
const ROD_PRICE = 250;
const PASSENGER_PAY = 100; // credits per passenger for a successful flight delivery
const gatewayAccess = questLog.status('gateway') === 'complete' || questLog.legacyStatus('gateway') === 'complete' || deliveries > 0;
let lifetimeEarned = questLog.earnings;
let goalDone = lifetimeEarned >= GOAL_CREDITS;
let hasRod = loreUnlocked.has('rod');
let challengeShown = false;
const goalTextEl = document.getElementById('goal-text');

function showChallenge() {
  if (challengeShown) return;
  challengeShown = true;
  questLog.discover('market');
  if (goalDone) return;
  showMessage(`First goal: earn ${GOAL_CREDITS} credits selling flowers!`, 6);
}

function checkGoal() {
  if (goalDone || lifetimeEarned < GOAL_CREDITS) return;
  goalDone = true;
  questLog.complete('market');
  showMessage('Goal reached! A fishing rod is now for sale at the stall (R)', 5);
}

function earnCredits(coins) {
  lifetimeEarned = questLog.recordEarnings(coins);
  checkGoal();
}
function rodOnOffer() {
  return nearStall() && goalDone && !hasRod;
}

function canSummonGateway() {
  return activeWorld === 'blender' && !islandDefense.active &&
    (gatewayAccess || questLog.status('gateway') === 'complete');
}

const hutTouchActions = {
  safe: ['openSafe', 'Open safe'],
  table: ['craft', 'Craft'],
  bed: ['sleep', 'Sleep'],
  food: ['eat', 'Eat'],
  water: ['drink', 'Drink'],
};

function touchActionContext() {
  const spot = computeSpot();
  const nearby = [];
  if (spot && (spot.id !== 'bed' || dayNight.isDarkNow())) nearby.push(hutTouchActions[spot.id]);
  if (nearStall()) nearby.push(['sell', 'Sell']);
  if (rodOnOffer()) nearby.push(['rod', 'Buy rod']);
  return { nearby, gateway: canSummonGateway() };
}

function tryBuyRod() {
  if (hasRod) { showMessage('Firestar already has a fishing rod'); return; }
  if (!nearStall()) { showMessage('The fishing rod is for sale at the stall'); return; }
  if (!goalDone) {
    showMessage(`The stallkeeper wants proof: earn ${GOAL_CREDITS - lifetimeEarned} more credits first`);
    return;
  }
  if (flowers.inventory.coins < ROD_PRICE) { showMessage(`The fishing rod costs ${ROD_PRICE} coins`); return; }
  flowers.inventory.coins -= ROD_PRICE;
  hasRod = true;
  questLog.discover('fishing');
  questLog.discover('gateway');
  unlockLore('rod');
  showMessage(`Bought the fishing rod for ${ROD_PRICE} coins!`);
}

// ---------------------------------------------------------------- fishing
// The old fisherman on the jetty teaches the cat (once the rod from the
// stall is owned); after the lesson the cat casts from the very end of the
// pier and plays a timing mini-game: wait for the bobber, strike with E.
// Fish are eaten at the hut's food bowl or sold at the stall.
const FISH_PRICE = 6;
const JETTY_TIP_RANGE = 1.0; // how close to the jetty end counts as fishing
const FISH_TALK_RANGE = 1.5; // the old man's own talk range (shorter than cats)
let learnedFishing = loreUnlocked.has('fish');
let fishCount = 0;
const fishing = { phase: 'idle', timer: 0 };
const fishCountEl = document.getElementById('fish-count');

const FISH_TALE = [
  'The moon-high fish bite best after dark, they say.',
  'I have fished this jetty forty years and still chase the same silver.',
  'Raw? Never! The hut pan is the place for a fresh catch.',
];

function nearJettyTip() {
  return activeWorld === 'blender' &&
    Math.hypot(player.x - JETTY.x, player.z - JETTY.z) < JETTY_TIP_RANGE;
}

// The bobber goes past the physical end of the deck (the info tip is the
// last plank block's start), so it lands in open water whatever way the cat
// faces; the cat is turned to look down the jetty while casting.
const CAST_OFFSET = 1.2;
const castPoint = new THREE.Vector3();
function doCast() {
  const dir = new THREE.Vector3(JETTY.x - fisherman.group.position.x, 0,
    JETTY.z - fisherman.group.position.z);
  if (dir.lengthSq() < 1e-6) dir.set(0, 0, 1);
  dir.normalize();
  catYaw = Math.atan2(dir.x, dir.z);
  castPoint.set(JETTY.x + dir.x * CAST_OFFSET, JETTY.y - 0.98,
    JETTY.z + dir.z * CAST_OFFSET);
  rodRig.cast(castPoint.x, castPoint.y, castPoint.z);
}

function startFishing() {
  fishing.phase = 'wait';
  fishing.timer = 1.5 + Math.random() * 3.5;
  doCast();
  showMessage('Cast the line - watch the bobber...', 3);
}

function cancelFishing(msg) {
  fishing.phase = 'idle';
  rodRig.hide();
  if (msg) showMessage(msg);
}

/** E at the jetty end with a line out: reel in early, or strike on a bite. */
function fishingInput() {
  if (fishing.phase === 'wait') {
    cancelFishing('Reeled in empty - the fish are shy today');
  } else {
    fishCount++;
    questLog.complete('fishing');
    unlockLore('fish');
    cancelFishing(`Caught a fish! (${fishCount}) - eat it at the hut or sell it at the stall`);
    chirp();
  }
}

function updateFishing(dt, t) {
  if (fishing.phase === 'idle') return;
  if (Math.hypot(player.x - JETTY.x, player.z - JETTY.z) > JETTY_TIP_RANGE + 1.2) {
    cancelFishing('Firestar left the jetty');
    return;
  }
  fishing.timer -= dt;
  rodRig.update(dt, t);
  if (fishing.phase === 'wait') {
    if (fishing.timer <= 0) {
      fishing.phase = 'bite';
      fishing.timer = 1.1;
      rodRig.dip();
      swoosh();
      showMessage('Something bit! Press E!', 1.2);
    }
  } else if (fishing.timer <= 0) {
    fishing.phase = 'wait';
    fishing.timer = 1.5 + Math.random() * 3.5;
    doCast();
    showMessage('It got away... the line goes back in');
  }
}

// ---------------------------------------------------------------- hut spots
// The hut holds several interactions (safe, table, bed, food, water). The
// nearest one within range wins, so overlapping reach zones stay unambiguous.
const HUT_SPOTS = [
  { id: 'safe', range: 1.5 },
  { id: 'table', range: 1.5 },
  { id: 'bed', range: 1.5 },
  { id: 'food', range: 0.9 },
  { id: 'water', range: 0.9 },
];
const HUT_POS = {
  safe: () => house.safePos, table: () => house.tablePos, bed: () => house.bedPos,
  food: () => house.foodPos, water: () => house.waterPos,
};
const SPOT_HINTS = {
  safe: 'E - use the safe',
  table: 'E - craft a bundle at the table',
  bed: 'E - sleep until morning (only when dark)',
  food: 'E - eat the fish',
  water: 'E - drink from the bowl',
};

function computeSpot() {
  if (activeWorld !== 'blender' || !house.placed) return null;
  let best = null;
  for (const s of HUT_SPOTS) {
    const p = HUT_POS[s.id]();
    const d = Math.hypot(player.x - p.x, player.z - p.z);
    if (d < s.range && (!best || d < best.dist)) best = { id: s.id, dist: d };
  }
  return best;
}

// ---------------------------------------------------------------- bed, food, drink
// Hunger and thirst are gentle meters (0..1, no death): they drain slowly and
// refill at the hut's food / water bowls; a night's sleep refreshes a little.
let hunger = 0.75;
let thirst = 0.75;
const HUNGER_DECAY = 1 / 360; // full -> empty in ~6 minutes of play
const THIRST_DECAY = 1 / 300;
const hungerBarEl = document.getElementById('hunger-bar');
const thirstBarEl = document.getElementById('thirst-bar');
let hungryWarned = false;
let thirstyWarned = false;

function trySleep() {
  if (!dayNight.isDarkNow()) {
    showMessage('Still too light to sleep - Firestar naps only at night');
    return;
  }
  dayNight.setHours(7);
  hunger = Math.min(1, hunger + 0.25);
  thirst = Math.min(1, thirst + 0.25);
  showMessage('Firestar curls up and sleeps until morning');
}

function tryEat() {
  if (hunger > 0.99) { showMessage('Firestar is too full to eat'); return; }
  munch(); // To do 11: chomp-chomp while eating
  const caught = fishCount > 0; // a fresh catch goes first, then the hut bowl
  if (caught) fishCount--;
  hunger = Math.min(1, hunger + 0.5);
  showMessage(caught ? 'Firestar eats a freshly caught fish' : 'Firestar eats the fish');
}

function tryDrink() {
  if (thirst > 0.99) { showMessage('Firestar is not thirsty'); return; }
  glug(); // To do 11: glug-glug while drinking
  thirst = Math.min(1, thirst + 0.5);
  showMessage('Firestar drinks from the bowl');
}

/** Sell everything sellable at the stall; returns the sale or null. */
function sellAll() {
  const sold = flowers.sellAtStall();
  if (sold) {
    showMessage(sold.kind === 'bundle'
      ? `Sold a bundle for ${sold.coins} coins!`
      : `Sold a ${sold.color} flower for ${sold.coins} coins!`);
    earnCredits(sold.coins); // after the sale message so the announcement survives
    return sold;
  }
  if (fishCount > 0) {
    const n = fishCount;
    fishCount = 0;
    const coins = n * FISH_PRICE;
    flowers.inventory.coins += coins;
    showMessage(`Sold ${n} fish for ${coins} coins!`);
    earnCredits(coins);
    return { kind: 'fish', coins };
  }
  showMessage('Nothing to sell - pick some flowers or catch some fish first');
  return null;
}

function tryInteract() {
  if (interactWithClanForest()) return;
  if (activeWorld === 'blender' && !rowingBoat.aboard && !islandDefense.active && medicine.near(player)) {
    showMessage(askCinderpelt(clan), 5);
    saveClan(clan);
    return;
  }
  if (islandDefense.active) {
    if (!islandDefense.rally(player) && !islandDefense.cinematic) showMessage('Defend the banner. ' + DEFENSE_GUIDANCE, 3);
    return;
  }
  if (!flightMode.active && !flightMode.boarding) {
    const runwayReply = runwayJobs.interact(player, activeWorld);
    if (runwayReply) { showMessage(runwayReply); return; }
  }
  // Flight world (Phase 3): board at airport
  if (activeWorld === 'flight' && !flightMode.active && !flightMode.boarding) {
    const airport = nearAirport();
    if (airport) { boardAircraft(); return; }
  }
  // a line out at the jetty end wins over everything: E is the strike key
  if (fishing.phase !== 'idle' && nearJettyTip()) { fishingInput(); return; }
  const avaReply = avaFlowers.interact(player, activeWorld, rowingBoat.aboard);
  if (avaReply) { showMessage(avaReply, 4); return; }
  if (activeWorld === 'blender') {
    const boatReply = boatOwned ? rowingBoat.interact(player, boatLanding)
      : rowingBoat.hint(player, boatLanding) && `Ask the old fisherman about the rowing boat (${BOAT_PRICE} coins).`;
    if (boatReply) {
      velocity.set(0, 0, 0);
      showMessage(boatReply, 4);
      return;
    }
  }
  const t = talkTarget();
  if (t) { openDialogue(t); return; }
  if (activeWorld === 'blender') {
    const christmasReply = christmasStory.interact(player);
    if (christmasReply) {
      const wasLocked = !townScenery.parent;
      syncTownUnlock();
      if (wasLocked) townIslandRise.play(); // [WORK-158] hook: rise cinematic on fresh unlock
      showMessage(wasLocked && townScenery.parent
        ? 'Leafkit is home with Sandstorm! The bridge to Flower Town is open.' : christmasReply);
      return;
    }
  }
  // learned the lesson and holding the rod: cast from the very end
  if (nearJettyTip() && hasRod && learnedFishing) { startFishing(); return; }
  const spot = computeSpot();
  if (spot) {
    if (spot.id === 'safe') setSafeOpen(true);
    else if (spot.id === 'table') tryCraft(); // same bundle rule as the B key
    else if (spot.id === 'bed') trySleep();
    else if (spot.id === 'food') tryEat();
    else tryDrink();
    return;
  }
  if (nearStall()) { sellAll(); return; }
  const color = flowers.take(flowerTarget());
  if (color) {
    christmasStory.picked(flowers.lastPicked);
    showMessage(`Picked a ${color} flower`);
  }
}

function tryCraft() {
  if (flowers.craftBundle()) { showMessage('Crafted a flower bundle!'); unlockLore('bundle'); }
  else showMessage('Bundle needs 1 red + 1 yellow + 1 blue flower');
}

// ---------------------------------------------------------------- talk
// Cats converse through speech bubbles: press E beside a cat and pick one of
// the mouse-clickable replies (sell / buy the rod / chat / bye with the
// shopkeeper; say hello / ask about the island among the clan friends).
const TALK_RANGE = 2.4;
const dialogueEl = document.getElementById('dialogue');
const dlgNameEl = document.getElementById('dlg-name');
const dlgLineEl = document.getElementById('dlg-line');
const dlgOptionsEl = document.getElementById('dlg-options');
let talkCat = null; // { cat, kind: 'shop' | 'clan' }
let dialogueOpen = false;
let dlgReply = null;

// Keep camera input suspended during splash screens and conversations.
const cameraCinematic = () => introActive || islandDefense.cinematic || shadowclan.cutscene || !overlay.classList.contains('hidden') || dialogueOpen; // [WORK-159] hook: shadowclan.cutscene

const SHOP_CHATTER = [
  'These blooms were cut at sunrise - smell them!',
  'Bundles pay best: one red, one yellow, one blue.',
  'The sea cats say the fish run deep when the moon is high.',
];
const CLAN_ASK = [
  'The tall grass by the jetty hides a thousand butterflies.',
  'I dug by the rocks all morning and found only pretty stones.',
  'The hut smoke smells like fish today - lucky day!',
  'Sleep on the warm planks and the whole island hums.',
  'Rain or shine, the flowers win. That is the clan way.',
];

function talkName(t) {
  if (t.kind === 'shop') return 'Shopkeeper';
  if (t.kind === 'fish') return 'Old fisherman';
  if (t.kind === 'ticket') return 'Ticket agent';
  return t.cat.name;
}

const talkPos = new THREE.Vector3();
function talkTarget() {
  if (!worldLoaded) return null;
  let best = null;
  const consider = (cat, kind, range = TALK_RANGE) => {
    cat.group.getWorldPosition(talkPos); // airport NPCs are nested under the airport group
    const d = Math.hypot(player.x - talkPos.x, player.z - talkPos.z);
    if (cat.group.visible && d < range && (!best || d < best.dist)) best = { cat, kind, dist: d };
  };
  consider(stallCat, 'shop');
  consider(fisherman, 'fish', FISH_TALK_RANGE);
  for (const c of clanCats) consider(c, 'clan');
  if (activeWorld === 'blender') {
    consider(christmasStory.sandstorm, 'clan', 1.8);
    if (christmasStory.townUnlocked()) consider(christmasStory.grandma, 'grandma');
  }
  if (activeWorld === 'flight') {
    consider(hangar.mechanic, 'mechanic', 2.4);
    consider(buildersYard.bruno, 'bruno', 2.5);
    for (const a of airports) consider({ group: a.assistant }, 'ticket', 2.2);
  }
  return best;
}

function dialogueOptions() {
  const opts = [];
  if (talkCat.kind === 'grandma' || talkCat.kind === 'clan') {
    for (const option of christmasStory.options(talkCat.cat.name)) {
      opts.push({ label: option.label, run() { dlgReply = option.reply(); renderDialogue(); } });
    }
  }
  if (talkCat.kind === 'bruno') {
    for (const option of [...runwayJobs.options(), ...builderShop.options()]) {
      opts.push({ label: option.label, run() {
        dlgReply = option.reply();
        renderDialogue();
      } });
    }
  } else if (talkCat.kind === 'mechanic') {
    for (const [id, model] of Object.entries(FLEET)) {
      const owned = fleet.owned.includes(id);
      const requirement = fleet.requirement(id, owned);
      const action = fleet.selected === id ? 'Selected' : owned ? 'Fly this one' : `Buy for ${model.price} credits`;
      opts.push({
        label: `${model.name} · ${action}${requirement ? ` · ${requirement}` : ''}`,
        run() {
          dlgReply = owned ? fleet.select(id) : fleet.buy(id);
          for (const [modelId, bay] of hangar.bays) bay.visible = modelId !== fleet.selected;
          if (!flightMode.boarding && !flightMode.active) {
            aircraft.setModel(fleet.selected);
            const volcanic = airports.find(airport => airport.name === 'volcanic');
            aircraft.reset(runwaySpawn(volcanic), RUNWAY_SPAWN_YAW);
          }
          if (fleet.selected === id && !requirement) {
            dlgReply += ' Follow the yellow line to the runway to board.';
          }
          renderDialogue();
        },
      });
    }
  } else if (talkCat.kind === 'grandma') {
    opts.push({ label: 'Say hello', run() { dlgReply = 'Hello, love! Welcome to the post office.'; renderDialogue(); } });
  } else if (talkCat.kind === 'shop') {
    if (!hasHeadlamp) {
      opts.push({
        label: `Buy headlamp (${HEADLAMP_PRICE})`,
        run: () => {
          const short = HEADLAMP_PRICE - flowers.inventory.coins;
          if (short > 0) {
            dlgReply = `You need ${short} more credits for the headlamp.`;
          } else {
            flowers.inventory.coins -= HEADLAMP_PRICE;
            hasHeadlamp = true;
            try { localStorage.setItem(HEADLAMP_KEY, '1'); } catch { /* optional storage */ }
            dlgReply = 'The headlamp is yours. Press H after dark to switch it on or off.';
          }
          renderDialogue();
        },
      });
    }
    opts.push({
      label: 'Sell flowers & bundles',
      run: () => {
        const sold = sellAll();
        dlgReply = sold
          ? (sold.kind === 'bundle'
            ? `A fine bundle - ${sold.coins} coins for you!`
            : sold.kind === 'fish'
              ? `A fine catch - ${sold.coins} coins for you!`
              : `A ${sold.color} bloom, ${sold.coins} coins. The clan will smile.`)
          : 'Nothing to sell? Pick some flowers out there.';
        renderDialogue();
      },
    });
    if (!goalDone) {
      opts.push({
        label: 'About the fishing rod',
        run: () => {
          dlgReply = `Earn ${GOAL_CREDITS - lifetimeEarned} more credits and the rod is yours to buy.`;
          renderDialogue();
        },
      });
    } else if (!hasRod) {
      opts.push({
        label: `Buy the fishing rod (${ROD_PRICE})`,
        run: () => {
          const short = flowers.inventory.coins < ROD_PRICE;
          tryBuyRod();
          dlgReply = short
            ? `You're ${ROD_PRICE - flowers.inventory.coins} coins short - keep selling!`
            : 'Purr! The rod is yours. Go catch the moon-high fish!';
          renderDialogue();
        },
      });
    } else if (questLog.status('gateway') !== 'complete') {
      if (lifetimeEarned < GATEWAY_CREDITS) {
        opts.push({
          label: 'About the Gateway',
          run: () => {
            dlgReply = `Beyond the island there is another sky. Earn ${GATEWAY_CREDITS - lifetimeEarned} more credits and the stall cat will raise the Gateway.`;
            renderDialogue();
          },
        });
      } else {
        opts.push({
          label: gatewayRaised ? 'Confirm the Gateway quest' : 'Raise the Gateway',
          run: () => {
            const alreadyRaised = gatewayRaised;
            if (raiseGateway()) dlgReply = alreadyRaised
              ? 'The Gateway is open, and you have earned your passage. Mind your whiskers!'
              : 'The ground hums and a black stone rises ahead of you. Step into it and mind your whiskers - it leads to a wind-swept island, and a matching monolith waits to send you home.';
            else dlgReply = 'The Gateway needs clear, dry ground ahead. Try facing an open spot.';
            renderDialogue();
          },
        });
      }
    }
    opts.push({
      label: 'Chat',
      run: () => {
        dlgReply = SHOP_CHATTER[Math.floor(Math.random() * SHOP_CHATTER.length)];
        renderDialogue();
      },
    });
  } else if (talkCat.kind === 'fish') {
    if (activeWorld === 'blender' && !boatOwned) opts.push({
      label: `Buy the rowing boat (${BOAT_PRICE} coins)`,
      run() {
        if (flowers.inventory.coins < BOAT_PRICE) {
          dlgReply = `It costs ${BOAT_PRICE} coins, kit. Come back when you have enough.`;
        } else {
          flowers.inventory.coins -= BOAT_PRICE;
          boatOwned = true;
          try { questStorage?.setItem(SAVE_KEYS.rowingBoat, '1'); } catch { /* session still owns it */ }
          dlgReply = 'All yours! Board from the side of the jetty and row with W, A, S and D.';
        }
        renderDialogue();
      },
    });
    if (!hasRod) {
      opts.push({
        label: 'How do I catch fish?',
        run: () => {
          dlgReply = 'A rod first, kit - the stall cat sells one once you have earned your 500 credits. Then come back and I will teach you.';
          renderDialogue();
        },
      });
    } else if (!learnedFishing) {
      opts.push({
        label: 'Teach me to fish',
        run: () => {
          learnedFishing = true;
          dlgReply = 'Good! Now stand at the very end of the pier and press E to cast. When the bobber dips, press E again - quick, or it swims off!';
          showMessage('Firestar learned to fish! Cast from the jetty end with E', 5);
          renderDialogue();
        },
      });
    } else {
      opts.push({
        label: 'Ask about the fish',
        run: () => {
          dlgReply = FISH_TALE[Math.floor(Math.random() * FISH_TALE.length)];
          renderDialogue();
        },
      });
    }
    opts.push({
      label: 'Say hello',
      run: () => {
        dlgReply = 'The old man tips his cap. "Easy on the jetty, kit. The planks are old."';
        renderDialogue();
      },
    });
  } else if (talkCat.kind === 'ticket') {
    opts.push({
      label: 'Where can I fly?',
      run: () => {
        dlgReply = 'Three islands today: Volcanic, Icy and Coastal. Press 1, 2 or 3 to pick one and follow the blue line.';
        renderDialogue();
      },
    });
    opts.push({
      label: 'How do I board?',
      run: () => {
        dlgReply = 'Stand by the runway and press E to board, F to take off. W nose down, S nose up, A/D roll, Q/E throttle, L to land.';
        renderDialogue();
      },
    });
    opts.push({
      label: 'Chat',
      run: () => {
        dlgReply = 'The agent taps the timetable. "Head winds over the sea, kit. Fly the arc, not the straight line."';
        renderDialogue();
      },
    });
  } else {
    const i = Math.max(0, clanCats.indexOf(talkCat.cat));
    if (talkCat.cat.name === 'Brambleclaw' && activeWorld === 'blender' && !islandDefense.completed) {
      opts.push({
        label: 'Defend Flower Island',
        run: () => {
          if (islandDefense.start()) closeDialogue();
        },
      });
    }
    // [WORK-159] hook: Greystripe's invasion topic, once the town is unlocked
    if (talkCat.cat.name === 'Greystripe' && activeWorld === 'blender'
        && christmasStory.townUnlocked() && shadowclan.canStart()) {
      opts.push({
        label: 'ShadowClan at the North Trail',
        run: () => {
          if (shadowclan.start()) closeDialogue();
        },
      });
    }
    opts.push({
      label: 'Say hello',
      run: () => {
        dlgReply = `${talkCat.cat.name} purrs: "Hello, friend! The island is kind today."`;
        renderDialogue();
      },
    });
    opts.push({
      label: 'Ask about the island',
      run: () => {
        dlgReply = CLAN_ASK[i % CLAN_ASK.length];
        renderDialogue();
      },
    });
  }
  opts.push({ label: 'Bye', run: closeDialogue });
  return opts;
}

function renderDialogue() {
  chirp(); // the cats answer with little mew-chirps
  dlgNameEl.textContent = talkName(talkCat);
  dlgLineEl.textContent = dlgReply ? hintForMode(dlgReply) : (talkCat.kind === 'shop'
    ? 'Fresh flowers, bundles too! What can I do for you?'
    : talkCat.kind === 'fish'
      ? 'Those pesky foxes in their speedboats are scaring the fish again. I had a bite just before they came roaring past!'
      : talkCat.kind === 'ticket'
        ? 'The ticket agent looks up from the timetable.'
        : talkCat.kind === 'mechanic'
          ? 'Welcome, pilot! Pick a plane here, then meet it on the runway.'
          : talkCat.kind === 'grandma'
            ? 'Hello, love. Come see what came in the post!'
            : talkCat.cat.name === 'Sandstorm'
              ? 'Come sit with me, Firestar. There is a warm spot by the kits.'
              : `${talkCat.cat.name} blinks at you, tail curled.`);
  dlgOptionsEl.innerHTML = '';
  for (const opt of dialogueOptions()) {
    const b = document.createElement('button');
    b.className = 'dlg-opt';
    b.textContent = opt.label;
    b.addEventListener('click', opt.run);
    dlgOptionsEl.appendChild(b);
  }
}

function openDialogue(t) {
  talkCat = t;
  dialogueOpen = true;
  dlgReply = null;
  input.clear();
  if (t.kind === 'shop') {
    unlockLore('stall');
    if (hasRod) questLog.discover('gateway');
  } else if (t.kind === 'fish') {
    unlockLore('fisher');
    questLog.discover('fishing');
  } else if (t.kind === 'clan') {
    befriend(clan.cats[t.cat.name], LIKES.talking);
    saveClan(clan);
    unlockLore('clan');
    if (t.cat.name === 'Brambleclaw') questLog.discover('stand-together');
  }
  controls.unlock(); // the unlock handler keeps the overlay hidden while talking
  renderDialogue();
  dialogueEl.classList.remove('hidden');
}

function closeDialogue(relock = true) {
  dialogueOpen = false;
  talkCat = null;
  dlgReply = null;
  dialogueEl.classList.add('hidden');
  // Re-capture the mouse straight away instead of re-showing the start
  // overlay; closeDialogue runs inside a click or keydown, so the
  // pointer-lock request has a user gesture behind it.
  if (relock) controls.lock();
}

// ---------------------------------------------------------------- journal
// J opens the lore journal: the island story plus entries that unlock as
// events happen (see lore.js). Like a speech bubble it frees the mouse, so
// the unlock handler keeps the start overlay hidden while it is open.
const journalEl = document.getElementById('journal');
const jrEntriesEl = document.getElementById('jr-entries');
let journalOpen = false;


function unlockLore(id) {
  if (loreUnlocked.has(id)) return;
  loreUnlocked.add(id);
  saveUnlocked(loreUnlocked);
  if (journalOpen) renderJournal();
}

function renderJournal() {
  jrEntriesEl.innerHTML = '';
  for (const e of LORE_ENTRIES) {
    const known = loreUnlocked.has(e.id);
    const div = document.createElement('div');
    div.className = known ? 'jr-entry' : 'jr-entry locked';
    const h = document.createElement('h3');
    h.textContent = e.title;
    const p = document.createElement('p');
    p.textContent = known ? e.text : '(a story you have not lived yet)';
    div.append(h, p);
    jrEntriesEl.appendChild(div);
  }
}

function openJournal() {
  if (journalOpen || dialogueOpen) return;
  journalOpen = true;
  renderJournal();
  journalEl.classList.remove('hidden');
  input.clear();
  controls.unlock(); // the unlock handler keeps the overlay hidden
}

function closeJournal() {
  journalOpen = false;
  journalEl.classList.add('hidden');
  controls.lock(); // same gesture rule as closeDialogue
}

function renderQuests() {
  const entries = questLog.entries;
  questList.replaceChildren();
  for (const quest of entries) {
    const item = document.createElement('li');
    const heading = document.createElement('div');
    const title = document.createElement('strong');
    const status = document.createElement('span');
    const objective = document.createElement('p');
    const completed = quest.status === 'complete';
    title.textContent = quest.name;
    status.className = completed ? 'quest-status completed' : 'quest-status';
    status.textContent = completed ? 'Completed' : 'In progress';
    const progress = quest.id === 'market' ? `${Math.min(lifetimeEarned, GOAL_CREDITS)}/${GOAL_CREDITS} credits`
      : quest.id === 'gateway' ? `${Math.min(lifetimeEarned, GATEWAY_CREDITS)}/${GATEWAY_CREDITS} credits`
        : quest.id === 'flights' ? `${questLog.passengerFlights}/3 flights` : '';
    const runway = ['long-runway', 'ice-runway', 'seagull-runway'].includes(quest.id);
    const count = questLog.count(quest.id, runway ? 'crate-' : '');
    const gullProgress = quest.id === 'seagull-runway' ? `${Number(questLog.hasStep(quest.id, 'gulls'))}/1 gull family moved.` : '';
    const counter = quest.target ? `${Math.min(quest.target, count)}/${quest.target} ${quest.counter}.` : progress;
    objective.textContent = [
      quest.giver && `From ${quest.giver}.`, quest.objective, counter, gullProgress,
    ].filter(Boolean).join(' ');
    heading.append(title, status);
    item.append(heading, objective);
    questList.append(item);
  }
  const done = entries.filter(quest => quest.status === 'complete').length;
  questsSummary.textContent = questLog.allComplete ? 'All quests completed.'
    : entries.length ? `${done} of ${entries.length} discovered quests completed.`
      : 'Talk to characters and explore the islands to discover quests.';
}

function renderInventory() {
  const inventory = flowers.inventory;
  const items = [
    ['Red flowers', inventory.red],
    ['Yellow flowers', inventory.yellow],
    ['Blue flowers', inventory.blue],
    ['Purple flowers', inventory.purple],
    ['Flower bundles', inventory.bundles],
    ['Fish', fishCount],
    ['Fishing rod', Number(hasRod)],
    ['Headlamp', Number(hasHeadlamp)],
    [NORTH_POLE_GIFT.name, Number(hasNorthPoleGift), NORTH_POLE_GIFT.description],
    ...avaFlowers.collection,
  ].filter(([, count]) => count > 0);
  inventoryList.replaceChildren();
  if (!items.length) {
    const empty = document.createElement('li');
    empty.textContent = 'Your inventory is empty.';
    inventoryList.append(empty);
    return;
  }
  for (const [name, count, description] of items) {
    const item = document.createElement('li');
    const heading = document.createElement('div');
    const title = document.createElement('strong');
    const quantity = document.createElement('span');
    title.textContent = name;
    quantity.textContent = String(count);
    heading.append(title, quantity);
    item.append(heading);
    if (description) {
      const detail = document.createElement('p');
      detail.textContent = description;
      item.append(detail);
    }
    inventoryList.append(item);
  }
}

const questMenu = { panel: questsPanel, button: questsButton, close: questsClose, render: renderQuests, key: 'quests' };
const itemMenu = { panel: inventoryPanel, button: inventoryButton, close: inventoryClose, render: renderInventory, key: 'inventory' };

function forestSpot() {
  if (activeWorld !== 'blender' || !townScenery.parent || rowingBoat.aboard || islandDefense.active) return null;
  return clanForest.near(player);
}

function returnFromForest() {
  const { position, cats } = clan.forestTrip;
  player.copy(position);
  velocity.set(0, 0, 0);
  clan.forestTrip = null;
  for (const { name } of cats) befriend(clan.cats[name], LIKES.joinedPatrol);
  const haul = addCatch(clan, { mouse: 2, bird: 1 });
  saveClan(clan);
  showMessage(`${cats[0].name} brought home ${haul}. Well done, patrol!`, 5);
}

function currentPatrolStop() {
  return clanForest.patrolStops[clan.forestTrip.stop];
}

function nextPatrolStop() {
  clan.forestTrip.stop++;
  showMessage(currentPatrolStop().goal, 5);
}

let forcedPatrolMeeting;

function interactWithClanForest() {
  if (clan.sunbathing) {
    const { third } = clan.sunbathing;
    endSunbathe(clan, player);
    setThirdPerson(third);
    return true;
  }
  const trip = clan.forestTrip;
  const stop = trip && currentPatrolStop();
  const reached = stop && atPatrolStop(player, stop);
  if (trip) {
    if (activeWorld !== 'blender' || rowingBoat.aboard || islandDefense.active) return false;
    if (atPatrolStop(player, trailhead)) {
      returnFromForest();
      return true;
    }
    if (!reached) {
      showMessage(stop.goal, 4);
      return true;
    }
    if (stop.id === 'shrew' && trip.meeting && !trip.meeting.departing) {
      const wasLocked = controls.isLocked;
      input.clear();
      openClanStranger(clan, () => {
        input.clear();
        if (wasLocked) controls.lock();
        saveClan(clan);
        nextPatrolStop();
      });
      overlay.classList.add('hidden');
      controls.unlock();
      return true;
    }
    if (!prey[stop.id] || stop.id === 'shrew') {
      nextPatrolStop();
      return true;
    }
  }
  const spot = stop || forestSpot();
  if (!spot) return false;
  if (spot.id === 'sun') {
    const third = thirdPerson;
    beginSunbathe(clan, spot, player);
    clan.sunbathing.third = third;
    setThirdPerson(true);
    velocity.set(0, 0, 0);
    saveClan(clan);
    showMessage('Warm paws, soft breeze. E - get up when you’re ready', 4);
    return true;
  }
  const wasLocked = controls.isLocked;
  input.clear();
  void startPreyGame(clan, {
    id: prey[spot.id].game,
    parent: document.body,
    readStick: () => input,
    onExit({ caught }) {
      input.clear();
      if (wasLocked) controls.lock();
      if (caught) {
        const haul = addCatch(clan, { [spot.id]: caught });
        showMessage(`You brought ${haul} to the fresh-kill pile!`, 5);
        saveClan(clan);
      }
      if (trip && clan.forestTrip === trip) nextPatrolStop();
    },
  });
  controls.unlock();
  return true;
}

function joinClanPatrol(cats) {
  if (clan.sunbathing) {
    const { third } = clan.sunbathing;
    endSunbathe(clan, player);
    setThirdPerson(third);
  }
  if (clan.forestTrip) {
    closeGameMenu();
    showMessage(currentPatrolStop().goal, 5);
    return;
  }
  if (activeWorld !== 'blender' || !townScenery.parent || islandDefense.active || rowingBoat.aboard) {
    closeGameMenu();
    showMessage('Meet Leafkit at camp to open the way to Town Wood. You can send the patrol ahead for now.', 5);
    return;
  }
  const meetsStranger = forcedPatrolMeeting ?? Math.random() < STRANGER_CHANCE;
  forcedPatrolMeeting = undefined;
  clan.forestTrip = { cats, position: player.clone(), stop: 0, meeting: meetsStranger ? {} : null,
    lead: new THREE.Vector2(trailhead.x, trailhead.z), heading: Math.PI / 2 };
  player.set(trailhead.x, trailhead.y, trailhead.z);
  velocity.set(0, 0, 0);
  closeGameMenu();
  showMessage('Follow your patrol. ' + currentPatrolStop().goal + '!', 5);
}

const clanPanel = createClanPanel(clan, document.getElementById('clan-roster'), cats => {
  if (!startPatrol(clan, cats)) return;
  closeGameMenu();
  showMessage(`${cats[0].name} leads the hunting patrol. They’ll be back soon!`, 4);
}, joinClanPatrol, () => saveClan(clan));
const clanMenu = {
  render: clanPanel.render,
  panel: document.getElementById('clan-panel'),
  button: document.getElementById('clan-button'),
  close: document.getElementById('clan-close'),
  key: 'clan',
};

const settingsMenu = {
  panel: document.getElementById('settings-panel'),
  button: document.getElementById('settings-button'),
  close: document.getElementById('settings-close'),
  key: 'settings',
};

function openGameMenu(menu) {
  if ((menu === clanMenu && clanMenu.button.hidden) || clan.preyGame || gameMenu || introActive || dialogueOpen || journalOpen || safeOpen || islandDefense.cinematic
    || (finale && !['combat', 'retry'].includes(finale.phase))) return;
  gameMenu = menu;
  if (menu === questMenu) clearQuestBadge();
  gameMenuResumeLock = controls.isLocked;
  input.clear();
  menu.render?.();
  menu.panel.hidden = false;
  menu.button.setAttribute('aria-expanded', 'true');
  menu.close.focus();
  controls.unlock();
}

function closeGameMenu() {
  const menu = gameMenu;
  gameMenu = null;
  menu.panel.hidden = true;
  menu.button.setAttribute('aria-expanded', 'false');
  if (gameMenuResumeLock) controls.lock();
  else menu.button.focus();
}

for (const menu of [questMenu, itemMenu, settingsMenu, clanMenu]) {
  menu.button.addEventListener('click', () => {
    if (gameMenu === clanMenu && menu === clanMenu) closeGameMenu();
    else openGameMenu(menu);
  });
  menu.close.addEventListener('click', closeGameMenu);
}

const input = createPlayerInput(handleAction, look, zoom);
const updateTouch = touchOverride === '0' ? null : mountTouchControls(input, renderer.domElement, touchActionContext);

function switchInputMode(useTouch) {
  if (useTouch === touchEnabled) return;
  const wasLocked = controls.isLocked;
  input.clear();
  touchEnabled = useTouch;
  if (useTouch) {
    touchLocked = wasLocked;
    if (wasLocked) pointerControls.unlock();
  } else {
    touchLocked = false;
    updateTouch(null);
    document.body.classList.remove('touch-in-game');
    if (wasLocked) onPlayUnlock();
  }
  updateInputModeUI();
}

if (autoInputMode) {
  window.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch') switchInputMode(true);
    else if (event.pointerType === 'mouse' || event.pointerType === 'pen') switchInputMode(false);
  }, { capture: true });
  window.addEventListener('pointermove', event => {
    if ((event.pointerType === 'mouse' || event.pointerType === 'pen') &&
        (event.movementX || event.movementY)) switchInputMode(false);
  }, { capture: true });
}
let lastTap = 0; // timestamp of the previous T tap (dev "tt" combo)
let lastTownTap = -Infinity;
// List 5 item 25: true while the opening cutscene owns the screen — all game
// input and the gameplay loop are suspended until the handoff runs.
let introActive = true;
let deathStarEncounterActive = false;

export function setDeathStarEncounterActive(active) {
  deathStarEncounterActive = active;
  setBattleMusic(active && controls.isLocked);
}

function handleAction(action, e) {
  if (feedbackDialog.open) return; // [WORK-180] keys typed in the feedback form must not drive the game
  if (mpPanel.contains(document.activeElement)) return; // [WORK-182] keys typed in the multiplayer panel must not drive the game
  if (clan.preyGame) {
    if (action === 'pounce') clan.preyGame.paw();
    return;
  }
  if (clan.sunbathing && (action === 'interact' || action === 'cancel')) {
    interactWithClanForest();
    return;
  }
  if (clan.sunbathing && action !== 'clan') return;
  if (action === 'town') {
    if (e.touchShortcut && !import.meta.env.DEV) return;
    const editing = e.target instanceof HTMLElement
      && (e.target.isContentEditable || e.target.matches('input, textarea, select'));
    if (editing || e.repeat || !worldLoaded || activeWorld !== 'blender'
        || introActive || gameMenu || dialogueOpen || journalOpen) {
      lastTownTap = -Infinity;
      return;
    }
    const now = performance.now();
    if (e.touchShortcut || now - lastTownTap <= 1000) {
      questLog.complete('lost-kitten');
      const townWasLocked = !townScenery.parent;
      syncTownUnlock();
      townIslandRise.play({ replay: !townWasLocked }); // [WORK-158] hook: fresh unlock plays once, replay otherwise
      showMessage('Test shortcut: Flower Town is open.', 3);
      lastTownTap = -Infinity;
    } else lastTownTap = now;
    return;
  }
  if (gameMenu) {
    if (!e.repeat && (action === gameMenu.key || action === 'cancel')) {
      e.preventDefault?.();
      closeGameMenu();
    } else if (action === 'tab') {
      e.preventDefault?.();
      const stops = [...gameMenu.panel.querySelectorAll('button, select')];
      const current = stops.indexOf(document.activeElement);
      const step = e.shiftKey ? -1 : 1;
      const next = current < 0 ? (e.shiftKey ? stops.length - 1 : 0)
        : (current + step + stops.length) % stops.length;
      stops[next]?.focus();
    }
    return;
  }
  if (introActive || islandDefense.cinematic || shadowclan.cutscene) { // [WORK-159] hook: shadowclan.cutscene
    if (islandDefense.cinematic && action === 'jump') e.preventDefault?.();
    return;
  }
  if (action === 'jump') e.preventDefault?.();
  if (action === 'swipe') { primaryAction(); return; }
  if (finale && finale.phase !== 'combat') {
    if (finale.phase === 'retry' && action === 'rod' && !e.repeat && controls.isLocked) finalBattleStart();
    return;
  }
  if (finale?.phase === 'combat' && !e.repeat) {
    if (action === 'fire') { fireAtDeathStar(); return; }
    if (action === 'cancel') { finalBattleRetry(); return; }
    if (['world', 'journal', 'pounce', 'land', 'gateway', 'slot1', 'slot2', 'slot3'].includes(action)) return;
  }
  if (dialogueOpen) {
    if (action === 'interact' || action === 'cancel') closeDialogue();
    return;
  }
  if (journalOpen) {
    if (action === 'journal' || action === 'interact' || action === 'cancel') closeJournal();
    return;
  }
  if (action === 'journal') { openJournal(); return; }
  if (action === 'clan') {
    if (!e.repeat) openGameMenu(clanMenu);
    return;
  }
  if (action === 'settings') {
    if (!e.repeat) openGameMenu(settingsMenu);
    return;
  }
  if (action === 'quests' || action === 'inventory') {
    if (!e.repeat) openGameMenu(action === 'quests' ? questMenu : itemMenu);
    return;
  }
  if (e.repeat) return true;
  if (action === 'lamp' && controls.isLocked && activeWorld === 'blender' && hasHeadlamp) {
    if (dayNight.isDarkNow()) {
      headlampOn = !headlampOn;
      showMessage(headlampOn ? 'Headlamp on' : 'Headlamp off');
    } else {
      showMessage('The headlamp works after dark');
    }
  }
  if (action === 'gateway' && !e.repeat) {
    const now = performance.now();
    const devShortcut = import.meta.env.DEV && !e.touchShortcut && now - lastTap < 700;
    if (import.meta.env.DEV) lastTap = devShortcut ? -Infinity : now;
    if (activeWorld === 'blender' && !islandDefense.active) {
      if (devShortcut || canSummonGateway()) {
        raiseGateway({ dev: devShortcut, summon: true });
      } else if (e.touchShortcut || !import.meta.env.DEV) {
        showMessage('Earn Gateway access from the Flower Island shopkeeper first.');
      }
    } else if (activeWorld === 'flight' && devShortcut && gatewayRaised) {
      travelGateway('blender');
    }
  }
  if (action === 'world' && !islandDefense.active) toggleWorld();
  if (action === 'interact') {
    if (safeOpen) setSafeOpen(false);
    else if (!flightMode.active) tryInteract(); // PR #4 P2: E is throttle in flight, not ground interact
  }
  if (action === 'slot1' && safeOpen) { depositAll(); updateSafePanel(); }
  if (action === 'slot2' && safeOpen) { withdrawAll(); updateSafePanel(); }
  if (e.touchShortcut) {
    const spot = computeSpot()?.id;
    if (action === 'openSafe' && spot === 'safe') setSafeOpen(true);
    if (action === 'sleep' && spot === 'bed') trySleep();
    if (action === 'eat' && spot === 'food') tryEat();
    if (action === 'drink' && spot === 'water') tryDrink();
    if (action === 'sell' && nearStall()) sellAll();
    if (action === 'craft' && spot !== 'table') return;
    if (action === 'rod' && !rodOnOffer()) return;
  }
  if (action === 'craft') tryCraft();
  if (action === 'rod') tryBuyRod();
  if (action === 'pounce') {
    if (flightMode.boarding) takeoff();
    else tryPounce();
  }
  if (action === 'view') setThirdPerson(!thirdPerson);
  if (action === 'vertical' && (flightMode.active || flightMode.boarding) && !finale && aircraft.toggleVertical()) {
    showMessage(aircraft.state.vertical ? 'Harrier vertical mode · E climb, Q descend, half throttle to hover' : 'Harrier wing-borne mode', 5);
  }
  // Flight controls (Phase 3)
  if (action === 'roll' && deathStarEncounterActive && flightMode.active && controls.isLocked) {
    aircraft.barrelRoll();
  }
  if (action === 'land' && flightMode.active && flightMode.inApproach) landAircraft();
  if (action === 'cancel' && flightMode.active) cancelFlight();
  else if (action === 'cancel' && flightMode.boarding) unboardAircraft();
  if (flightMode.active && !flightMode.landing) {
    if (action === 'slot1') selectDestination(0);
    if (action === 'slot2') selectDestination(1);
    if (action === 'slot3') selectDestination(2);
  }
  return true;
}
window.addEventListener('keydown', event => {
  const action = event.code === 'KeyU' ? 'clan' : event.code === 'KeyT' && event.shiftKey ? 'town'
    : event.code === 'Tab' ? 'tab' : bindings[event.code];
  if (autoInputMode && action && !event.repeat) switchInputMode(false);
  input.press(action, event.code, event);
});
window.addEventListener('keyup', event => input.release(event.code));
window.addEventListener('blur', () => input.clear());

// ---------------------------------------------------------------- melee
// Defensive moves: LMB swipe (a paw swing) and F pounce (a short forward
// burst with a hop). Cooldowns stop spamming; both drive the cat's pose.
let swipeT = 0, swipeCd = 0;
let pounceT = 0, pounceCd = 0, pounceAir = false;
let defensePounceHit = false;

function trySwipe() {
  if (swipeCd > 0) return;
  swipeCd = SWIPE_COOLDOWN;
  swipeT = SWIPE_TIME;
  meow();
  islandDefense.strike(player, catYaw, false);
  shadowclan.strike(player, catYaw, false); // [WORK-159] hook
}

function tryPounce() {
  if (pounceCd > 0 || !onGround) return;
  pounceCd = POUNCE_COOLDOWN;
  pounceT = POUNCE_TIME;
  pounceAir = true;
  defensePounceHit = false;
  velocity.y = JUMP_SPEED * 0.75;
  onGround = false;
  swoosh();
}

function primaryAction() {
  if (gameMenu || islandDefense.cinematic) return;
  if (finale) {
    fireAtDeathStar();
    return;
  }
  if (controls.isLocked) {
    // List 4 item 17: in flight mode, left-click triggers a pilot salute instead of the cat's paw swipe
    if (activeWorld === 'flight' && !playerGirl.seated) {
      playerGirl.salute();
    } else {
      trySwipe();
    }
  }
}
window.addEventListener('mousedown', event => {
  if (event.button !== 0 || touchEnabled) return;
  input.press('swipe', 'mouse');
  input.release('mouse');
});

let idleTime = 0;
let camOrbitYaw = 0;
const lookEuler = new THREE.Euler(0, 0, 0, 'YXZ');
function look(dx, dy) {
  if (cameraCinematic() || (!dx && !dy)) return;
  idleTime = 0;
  if (controls.isLocked) {
    lookEuler.setFromQuaternion(camera.quaternion);
    lookEuler.y -= dx * ORBIT_MOUSE_SENS;
    lookEuler.x = THREE.MathUtils.clamp(lookEuler.x - dy * ORBIT_MOUSE_SENS, -Math.PI / 2, Math.PI / 2);
    camera.quaternion.setFromEuler(lookEuler);
  }
  if (thirdPerson) {
    camOrbitYaw -= dx * ORBIT_MOUSE_SENS;
    camOrbitPitch = clampPitch(camOrbitPitch + dy * ORBIT_PITCH_SENS);
  }
}
function zoom(delta) {
  if (!thirdPerson || cameraCinematic()) return;
  thirdDist = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, thirdDist + delta * 0.01 * ZOOM_SPEED));
}
window.addEventListener('mousemove', event => {
  if (!touchEnabled) input.look(event.movementX, event.movementY);
});
window.addEventListener('wheel', event => input.zoom(event.deltaY));

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function setThirdPerson(v) {
  if (v === thirdPerson) return;
  thirdPerson = v;
  // first person hides the avatar: standing under the camera it would clip
  // through the near plane and into walls
  playerCat.group.visible = v;
  if (v) {
    // start the orbit from behind the cat, along the current look direction
    camera.getWorldDirection(camDir);
    catYaw = Math.atan2(camDir.x, camDir.z);
    camOrbitYaw = catYaw + Math.PI;
    camOrbitPitch = ORBIT_PITCH_HOME;
    thirdDist = THIRD_DIST; // reset zoom on each entry
    orbitWeight = 0;
  } else {
    // back to first person: look level along the cat's facing
    camera.position.set(player.x, player.y + EYE_HEIGHT, player.z);
    camera.lookAt(player.x + Math.sin(catYaw), player.y + EYE_HEIGHT, player.z + Math.cos(catYaw));
  }
}

function setWorld(name) {
  northPoleGift.group.visible = false;
  setDeathStarEncounterActive(false);
  finale?.model?.dispose();
  finale = null;
  setFinaleDialogue(null);
  islandDefense.stop();
  activeWorld = name;
  christmasStory.endReunion();
  rowingBoat.reset();
  rowingBoat.group.visible = name === 'blender';
  dressFishermanForFlight(fisherman.group, name === 'flight');
  // Unseat before the world assigns visibility: unseatCrew restores the crew's
  // saved visibility, so it has to run first or it would undo the world's choice.
  unseatCrew();
  worlds.blender.visible = name === 'blender';
  islandExpansion.group.visible = worlds.blender.visible;
  worlds.code.visible = name === 'code';
  worlds.flight.visible = name === 'flight';
  flowers.setVisible(name === 'blender');
  // The flight world is much larger: widen the fog there so neighbouring
  // islands are visible across the water.
  scene.fog.near = (name === 'flight' ? 175 : 48) * quality.viewScale;
  scene.fog.far = (name === 'flight' ? 780 : 82) * quality.viewScale;
  camera.far = (name === 'flight' ? 1050 : 300) * quality.viewScale;
  camera.updateProjectionMatrix();
  walkers.cancel(); // no walk survives a world switch
  worldLabel.textContent = name === 'blender'
    ? 'World: Blender export (world.glb)'
    : name === 'flight'
      ? 'World: flight world (three islands)'
      : 'World: code-generated chunk (voxelChunk.js)';
  for (const [wn, stone] of Object.entries(gatewayStones)) stone.group.visible = wn === name;
  // Scene-root Flower-Island actors (hut, stall cat, fisherman, clan cats,
  // fishing rig) live outside worlds.blender, so world visibility misses
  // them: hide them in the flight world or they float over the islands.
  // (The code world keeps the old behaviour - it is the edit/debug space.)
  // Phase 2: swap cat avatar for girl pilot in the flight world; the
  // fisherman becomes her visible co-pilot there.
  // Phase 3: aircraft visible in flight world, hidden elsewhere.
  if (name === 'flight') {
    playerCat.group.visible = false;
    playerGirl.group.visible = thirdPerson;
    house.group.visible = false;
    rodRig.world.visible = false;
    stallCat.group.visible = false;
    fisherman.group.visible = true; // co-pilot in the flight world
    for (const c of clanCats) c.group.visible = false;
    aircraft.group.visible = true; // aircraft at the airport
    // Reset flight mode when entering the flight world
    flightMode.active = false;
    flightMode.boarding = false;
    flightMode.inApproach = false;
    flightMode.currentAirport = null;
    flightMode.destination = null;
    aircraft.setModel(fleet.selected);
    for (const [id, bay] of hangar.bays) bay.visible = id !== fleet.selected;
    aircraft.reset(runwaySpawn(airports[0]), RUNWAY_SPAWN_YAW);
  } else if (name === 'blender') {
    playerCat.group.visible = thirdPerson;
    playerGirl.group.visible = false;
    house.group.visible = true;
    // Line + bobber only while actually cast; returning from a flight must
    // not leave them floating on the sea when fishing.phase is 'idle'.
    rodRig.world.visible = fishing.phase !== 'idle';
    stallCat.group.visible = true;
    placeFisherman(); // re-place: keeps a no-ground clan cat / fisherman hidden
    placeClanCats();
    aircraft.group.visible = false;
    // Reset flight mode when leaving
    flightMode.active = false;
    flightMode.boarding = false;
    flightMode.inApproach = false;
  }
  // Fox boats need their world's sea: Flower Island boats in blender,
  // island-hopping boats in flight. Hidden in the code world.
  foxBoats.group.visible = name === 'blender';
  flightFoxBoats.group.visible = name === 'flight';
  // The flight world has no Flower-Island spawn: travelGateway places the
  // player at the arrival spot right after switching.
  if (name !== 'flight') respawn();
}

function toggleWorld() {
  if (activeWorld === 'flight') return; // the flight world is Gateway-only
  setWorld(activeWorld === 'blender' ? 'code' : 'blender');
}

// ---------------------------------------------------------------- physics
// player is the logical feet position; camera.position is derived from it
// every frame (first person: at the eyes; third person: pulled back behind).
const player = new THREE.Vector3(SPAWN.x, 0, SPAWN.z);
const velocity = new THREE.Vector3();
let onGround = false;
let catYaw = 0; // the cat's facing angle; third person keeps it, A/D turns it
const ray = new THREE.Raycaster();
const DOWN = new THREE.Vector3(0, -1, 0);

function activeRoot() { return worlds[activeWorld]; }

/** First surface hit below (or slightly above) `fromY` at x,z, or null. */
function surfaceHit(x, z, fromY, maxDist = 200, includeBridge = true) {
  ray.set(new THREE.Vector3(x, fromY, z), DOWN);
  ray.far = maxDist;
  const hits = ray.intersectObject(activeRoot(), true);
  if (activeWorld === 'blender' && townScenery.parent) {
    const [terrain] = ray.intersectObjects(islandExpansion.collisionMeshes(x, z, 0, includeBridge), false);
    if (terrain && (!hits.length || terrain.distance < hits[0].distance)) return terrain;
  }
  return hits.length ? hits[0] : null;
}

/** Highest surface below (or slightly above) `fromY` at x,z, or null. */
function groundBelow(x, z, fromY, maxDist = 200) {
  const hit = surfaceHit(x, z, fromY, maxDist);
  return hit ? hit.point.y : null;
}

// To do 6: the sea rejects the cat. Water only exists in the Blender world
// (surface y = 2; every walkable island surface is y >= 3), and the code
// chunk has none, so water is recognised by mesh name (world_water), not by
// height - the chunk's lowest ground can also sit at y = 2.
const WATER_TOP = 2;
let splashCd = 0;
function isWaterHit(obj) {
  for (let o = obj; o; o = o.parent) if (/water/i.test(o.name)) return true;
  return false;
}

/** True for hits on the north-shore expansion: terrain, bridge or cottages. */
function isExpansionHit(obj) {
  for (let o = obj; o; o = o.parent) if (o === islandExpansion.group) return true;
  return false;
}

/** Nearest walkable, non-water surface around (x, z), ring by ring outward. */
function nearestLand(x, z) {
  for (let r = 0.5; r <= 24; r += 0.5) {
    const step = r < 3 ? 0.5 : 1;
    const n = Math.max(8, Math.round((2 * Math.PI * r) / step));
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const hit = surfaceHit(px, pz, 100);
      if (hit && hit.point.y > WATER_TOP + 0.05 && !isWaterHit(hit.object))
        return { x: px, y: hit.point.y, z: pz };
    }
  }
  return null;
}

/** Yelp + splash, then an immediate bounce to the nearest land. */
function splashOut() {
  if (splashCd > 0) return;
  splashCd = 1.5;
  splashYelp();
  const land = nearestLand(player.x, player.z);
  if (land) {
    player.set(land.x, land.y, land.z);
    velocity.set(0, 7, 0);
  } else {
    respawn();
  }
  onGround = false;
  showMessage('Yelp! Cold water! Firestar scrambles back to land.', 2.5);
}

function respawn() {
  const stone = activeWorld === 'blender' ? gatewayStones.blender : null;
  const safe = stone && Math.hypot(SPAWN.x - stone.x, SPAWN.z - stone.z) < GATEWAY_TRIGGER
    ? arrivalSpotIn('blender', stone) : null;
  const x = safe?.x ?? SPAWN.x;
  const z = safe?.z ?? SPAWN.z;
  const g = safe?.y ?? groundBelow(x, z, 100) ?? 0;
  player.set(x, g, z);
  camera.position.set(x, g + EYE_HEIGHT, z);
  camera.lookAt(LOOK_AT.x, g + EYE_HEIGHT - 1.0, LOOK_AT.z);
  velocity.set(0, 0, 0);
}

// ---------------------------------------------------------------- gateway
// To do 10 + List 3 Phase 1: black monoliths that carry the cat between
// Flower Island and the flight world. The shopkeeper raises the island stone
// (rod owned + GATEWAY_CREDITS lifetime); stepping into it loads the flight
// world and pops the cat out by the return monolith there. Walking into the
// return monolith carries the cat back to the island stone it entered from.
const gatewayStones = {};
const GATEWAY_TRIGGER = 1.6; // walk-into radius of a stone (slab is 2.4 wide: half-width 1.2 + body radius 0.3, so the cat trips as it steps into the face)
let gatewayRaised = false;
let gatewayCd = 0;

/**
 * First TERRAIN hit below y=100 in a named world, or null. The world groups
 * also hold props (the gateway stones), so only terrain meshes - world_* from
 * the Blender export, chunk_* from the code chunk, flight_* from the flight
 * world - count as ground.
 */
function groundIn(name, x, z) {
  ray.set(new THREE.Vector3(x, 100, z), DOWN);
  ray.far = 200;
  const hits = ray.intersectObject(worlds[name], true);
  return hits.find((h) => /^(world|chunk|flight)_/.test(h.object.name)) ?? null;
}

/**
 * groundIn with small offsets retried: a ray that lands exactly on a block
 * grid corner (four face edges meeting) is numerically unstable and can miss;
 * a few-centimetre jitter finds the same surface.
 */
const GROUND_JITTERS = [[0, 0], [0.13, 0.07], [-0.07, 0.13], [0.13, -0.11], [-0.11, -0.13]];
function groundInJittered(name, x, z) {
  for (const [dx, dz] of GROUND_JITTERS) {
    const hit = groundIn(name, x + dx, z + dz);
    if (hit) return hit;
  }
  return null;
}

/** Solid ground spot in a world near (x, z); null if only sea/air there. */
function solidSpotIn(name, x, z) {
  const hit = groundInJittered(name, x, z);
  if (hit && hit.point.y > WATER_TOP + 0.05 && !isWaterHit(hit.object))
    return { x, y: hit.point.y, z };
  return null;
}

// Sample across the slab and just beyond its edges so a clear centre alone
// cannot place it inside a wall or leave half of it over water.
function gatewayGroundAt(x, z) {
  const terrain = townScenery.parent ? islandExpansion.collisionMeshes(x, z) : [];
  ray.set(new THREE.Vector3(x, 100, z), DOWN);
  ray.far = 200;
  const previous = gatewayStones.blender?.group;
  const hits = ray.intersectObject(worlds.blender, true);
  if (townScenery.parent) {
    ray.intersectObjects(islandExpansion.collisionMeshes(x, z, 0, true, true), false, hits);
  }
  const hit = hits.find(h => h.object.parent !== previous);
  if (!hit || hit.point.y <= WATER_TOP + 0.05 || isWaterHit(hit.object)) return null;
  if (!terrain.includes(hit.object) && !/^world_(grass|sand)$/.test(hit.object.name)) return null;
  return hit.point.y;
}

function findGatewaySummonSpot() {
  for (const angle of [0, 20, -20, 40, -40, 60, -60]) {
    const heading = catYaw + THREE.MathUtils.degToRad(angle);
    const fx = Math.sin(heading), fz = Math.cos(heading);
    for (const distance of [5, 4, 6]) {
      const x = player.x + fx * distance, z = player.z + fz * distance;
      const y = gatewayGroundAt(x, z);
      if (y === null || Math.abs(y - player.y) > 2) continue;
      const clear = [-1.4, -0.7, 0, 0.7, 1.4].every(side => [-0.55, 0, 0.55].every(depth => {
        const ground = gatewayGroundAt(x + fz * side + fx * depth, z - fx * side + fz * depth);
        return ground !== null && Math.abs(ground - y) <= 0.6;
      }));
      if (clear) return { x, y, z, yaw: heading + Math.PI };
    }
  }
  return null;
}

/**
 * The shopkeeper unlocks the Gateway after the rod and earnings requirements.
 * Players with access can summon it again on Flower Island. Restoring an
 * existing save still gives it a known starting position near the stall.
 */
function raiseGateway({ dev = false, restore = false, summon = false } = {}) {
  if (!worldLoaded || stallPos === null || (restore && gatewayRaised)) return false;
  if (!dev && !restore && !summon && !(hasRod && lifetimeEarned >= GATEWAY_CREDITS)) return false;
  if (gatewayRaised && !summon && !dev) {
    questLog.complete('gateway');
    return true;
  }

  let spot;
  if (restore) {
    const dir = new THREE.Vector2(SPAWN.x - stallPos.x, SPAWN.z - stallPos.z).normalize();
    spot = solidSpotIn('blender', stallPos.x + dir.x * 4.5, stallPos.z + dir.y * 4.5)
      ?? { x: SPAWN.x, y: 3, z: SPAWN.z };
    spot.yaw = Math.atan2(stallPos.x - spot.x, stallPos.z - spot.z);
  } else {
    if (activeWorld !== 'blender') return false;
    spot = findGatewaySummonSpot();
    if (!spot) {
      showMessage('The Gateway needs clear, dry ground ahead.', 4);
      return false;
    }
  }

  const group = gatewayStones.blender?.group ?? createGatewayStone();
  group.position.set(spot.x, spot.y, spot.z);
  group.rotation.y = spot.yaw;
  group.visible = activeWorld === 'blender';
  if (!group.parent) worlds.blender.add(group);
  group.updateMatrixWorld(true);
  gatewayStones.blender = { group, ...spot };
  gatewayRaised = true;
  if (restore) {
    if (activeWorld === 'blender' && Math.hypot(player.x - spot.x, player.z - spot.z) < GATEWAY_TRIGGER) respawn();
    return true;
  }
  if (!dev && !summon) questLog.complete('gateway');
  chirp();
  showMessage('The ground hums - a black Gateway stone rises ahead!', 5);
  return true;
}

/**
 * Ground-probe the arrival spot in world `to` for a stone: the point in front
 * of it, then sidesteps, then a ring scan - the first hit on solid, non-water
 * ground outside the stone's trigger radius wins, so the cat is never dropped
 * into a hole, the sea, or straight back onto the stone that just carried it.
 */
function arrivalSpotIn(to, stone) {
  const minD2 = (GATEWAY_TRIGGER + 0.5) * (GATEWAY_TRIGGER + 0.5);
  const tryPoint = (x, z) => {
    const dx = x - stone.x, dz = z - stone.z;
    if (dx * dx + dz * dz < minD2) return null;
    const hit = groundIn(to, x, z);
    if (hit && hit.point.y > WATER_TOP + 0.05 && !isWaterHit(hit.object))
      return { x, y: hit.point.y, z };
    return null;
  };
  const fx = Math.sin(stone.yaw), fz = Math.cos(stone.yaw); // the stone's facing
  for (const d of [2.4, 3.2, 4.2]) {
    for (const side of [0, 1.6, -1.6, 3.2, -3.2]) {
      const spot = tryPoint(stone.x + fx * d + fz * side, stone.z + fz * d - fx * side);
      if (spot) return spot;
    }
  }
  for (let r = 2; r <= 5; r += 1) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const spot = tryPoint(stone.x + Math.cos(a) * r, stone.z + Math.sin(a) * r);
      if (spot) return spot;
    }
  }
  return null;
}

/** Step through a stone: switch world, pop out on the other world's stone. */
function travelGateway(to) {
  if (gatewayCd > 0) return false;
  const from = activeWorld;

  // Flight world (List 3 Phase 1): load on demand and register its return
  // monolith as the destination stone before looking it up.
  if (to === 'flight') {
    questLog.discover('flights');
    loadFlightWorld();
    registerFlightStone();
  }

  const stone = gatewayStones[to];
  if (!stone) return false;
  gatewayCd = 2;
  if (fishing.phase !== 'idle') cancelFishing('The Gateway swallows the fishing line.');
  setWorld(to);
  const spot = arrivalSpotIn(to, stone);
  if (spot) {
    player.set(spot.x, spot.y, spot.z);
  } else {
    // No solid ground found near the stone (should not happen): stand on the
    // stone's own base, with a long cooldown so the cat can walk clear of the
    // trigger before it can fire again.
    player.set(stone.x, stone.y + 0.2, stone.z);
    gatewayCd = 8;
  }

  // Phase 2: position the fisherman as co-pilot in the flight world, a few
  // units to the side of the arrival spot.
  if (to === 'flight') {
    fisherman.group.position.set(player.x + 2, player.y, player.z);
    fisherman.group.rotation.y = catYaw;
  }
  velocity.set(0, 0, 0);
  onGround = false;

  // Leaving the flight world: tear it down again so Flower Island stays fast.
  // The cat returns to the Flower Island gateway stone - the spot it entered.
  if (from === 'flight') {
    unloadFlightWorld();
    delete gatewayStones.flight;
  }
  chirp();
  showMessage(to === 'flight'
    ? 'Welcome, pilot! Mia is at the volcanic hangar beside Bruno.'
    : 'The world ripples - the girl pilot transforms back into Firestar, home on Flower Island.', 4);
  return true;
}

function returnToFlowerIsland() {
  if (activeWorld === 'blender') return;
  const fromFlight = activeWorld === 'flight';
  setWorld('blender');
  if (fromFlight) {
    unloadFlightWorld();
    delete gatewayStones.flight;
  }
}

/** Per-frame: seam pulse + walk-into detection in the active world. */
function updateGateway(dt, t) {
  if (gatewayCd > 0) gatewayCd -= dt;
  if (!gatewayRaised) return;
  const stone = gatewayStones[activeWorld];
  if (!stone) return; // the code world (C-key) has no stone
  stone.group.userData.pulse(t);
  if (flightMode.active || flightMode.boarding || finale || islandDefense.active) return;
  const dx = player.x - stone.x, dz = player.z - stone.z;
  if (gatewayCd <= 0 && dx * dx + dz * dz < GATEWAY_TRIGGER * GATEWAY_TRIGGER
    && Math.abs(player.y - stone.y) < 4.6) {
    travelGateway(activeWorld === 'flight' ? 'blender' : 'flight');
  }
}

/** Within hint range of the active world's stone? */
function nearGateway() {
  if (!gatewayRaised) return false;
  const stone = gatewayStones[activeWorld];
  if (!stone) return false;
  const dx = player.x - stone.x, dz = player.z - stone.z;
  return dx * dx + dz * dz < 3.2 * 3.2 && Math.abs(player.y - stone.y) < 4.6;
}

/**
 * Would the player body hit something moving along horizontal unit vector dir?
 * `pos` is the feet position. Casts rays at knee, waist and head height, from
 * the centre and from both sides of the body (PLAYER_RADIUS), so you can't
 * slip past wall edges/corners.
 */
const SIDE_OFFSETS = [0, -PLAYER_RADIUS * 0.8, PLAYER_RADIUS * 0.8];
const sideOrigin = new THREE.Vector3();
function blocked(pos, dir, dist) {
  const perpX = -dir.z, perpZ = dir.x;
  for (const off of SIDE_OFFSETS) {
    for (const h of [0.35, 0.95, 1.6]) {
      sideOrigin.set(pos.x + perpX * off, pos.y + h, pos.z + perpZ * off);
      ray.set(sideOrigin, dir);
      ray.far = dist + (thirdPerson ? PLAYER_RADIUS : FIRST_PERSON_RADIUS);
      if (ray.intersectObject(activeRoot(), true).length) return true;
      if (activeWorld === 'blender' && townScenery.parent && ray.intersectObjects(
        islandExpansion.collisionMeshes(sideOrigin.x, sideOrigin.z, ray.far, true, true), false,
      ).length) return true;
    }
  }
  return false;
}

const sideDirs = [new THREE.Vector3()];
const forward = new THREE.Vector3();
const moveVec = new THREE.Vector3();
const SLIDE_DURATION = 1.35;
const SLIDE_GRADE = Math.tan(27 * Math.PI / 180);
const slideDirection = new THREE.Vector3();
const slopeNormal = new THREE.Vector3();
const slopeNormalMatrix = new THREE.Matrix3();
let slopePitch = 0;
let slideTime = 0;
let slideCooldown = 0;
let downhillTime = 0;
let slidePuff;
let puffTime = 0;

function startSlidePuff() {
  if (!slidePuff) {
    slidePuff = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 0),
      new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false }));
    scene.add(slidePuff);
  }
  slidePuff.position.copy(player);
  slidePuff.material.color.setHex(player.y > 11 ? 0xe8eef4 : 0xa99271);
  slidePuff.visible = true;
  puffTime = 0.32;
}

function updateSlidePuff(dt) {
  if (!puffTime) return;
  puffTime = Math.max(0, puffTime - dt);
  slidePuff.visible = puffTime > 0;
  slidePuff.position.y += dt * 0.7;
  slidePuff.material.opacity = puffTime * 1.35;
  slidePuff.scale.set(0.48 - puffTime, 0.29 - puffTime * 0.62, 0.48 - puffTime);
}

function updatePlayer(dt) {
  swipeCd = Math.max(0, swipeCd - dt);
  pounceCd = Math.max(0, pounceCd - dt);
  splashCd = Math.max(0, splashCd - dt);
  if (swipeT > 0) swipeT -= dt;

  // W/S walk along the facing; A/D TURN the cat (no more strafing). In first
  // person turning rotates the camera (the cat follows the camera yaw); in
  // third person it rotates the cat's own facing.
  const f = input.forward;
  const turn = input.turn;
  if (turn !== 0) {
    if (thirdPerson) {
      catYaw += turn * TURN_SPEED * dt;
      if (touchEnabled) camOrbitYaw += turn * TURN_SPEED * dt;
    } else {
      turnQuat.setFromAxisAngle(UP, turn * TURN_SPEED * dt);
      camera.quaternion.premultiply(turnQuat);
    }
  }
  if (thirdPerson) {
    forward.set(Math.sin(catYaw), 0, Math.cos(catYaw));
  } else {
    camera.getWorldDirection(forward); forward.y = 0; forward.normalize();
  }
  const side = input.strafe;
  const move = moveVec.set(forward.x * f - forward.z * side, 0, forward.z * f + forward.x * side);
  const speed = input.has('run') ? RUN_SPEED : WALK_SPEED;
  const wasGrounded = onGround;
  const startY = player.y;
  slideCooldown = Math.max(0, slideCooldown - dt);
  slideTime = Math.max(0, slideTime - dt);
  if (!onGround || input.has('jump') || pounceT > 0) slideTime = 0;
  if (slideTime > 0) {
    move.multiplyScalar(0.52).addScaledVector(slideDirection, (3.5 + 3 * slideTime) / speed);
  }

  // horizontal movement one axis at a time (lets you slide along walls)
  for (const axis of ['x', 'z']) {
    const delta = move[axis] * speed * dt;
    if (delta === 0) continue;
    sideDirs[0].set(axis === 'x' ? Math.sign(delta) : 0, 0, axis === 'z' ? Math.sign(delta) : 0);
    const dir = sideDirs[0];
    if (!blocked(player, dir, Math.abs(delta))) {
      player[axis] += delta;
      continue;
    }

    // blocked: try stepping up onto a 1-block ledge
    if (onGround) {
      const stepped = player.clone();
      stepped.y += STEP_HEIGHT;
      // reach far enough forward to land on top of the ledge (past the body radius)
      const radius = thirdPerson ? PLAYER_RADIUS : FIRST_PERSON_RADIUS;
      const reach = Math.max(Math.abs(delta), radius + 0.1);
      if (!blocked(stepped, dir, reach)) {
        stepped.addScaledVector(dir, reach);
        const g = groundBelow(stepped.x, stepped.z, stepped.y + 0.1, STEP_HEIGHT + 0.2);
        const rise = g === null ? Infinity : g - player.y;
        if (rise > 0.01 && rise <= STEP_HEIGHT) {
          player.copy(stepped);
          player.y = g;
        }
      }
    }
  }

  // pounce: a short forward burst along the facing, with the same wall check
  if (pounceT > 0) {
    if (thirdPerson) forward.set(Math.sin(catYaw), 0, Math.cos(catYaw));
    else { camera.getWorldDirection(forward); forward.y = 0; forward.normalize(); }
    const delta = POUNCE_SPEED * dt;
    for (const axis of ['x', 'z']) {
      if (forward[axis] === 0) continue;
      sideDirs[0].set(axis === 'x' ? Math.sign(forward[axis]) : 0, 0,
        axis === 'z' ? Math.sign(forward[axis]) : 0);
      if (!blocked(player, sideDirs[0], Math.abs(forward[axis]) * delta)) {
        player[axis] += forward[axis] * delta;
      }
    }
    pounceT -= dt;
    if (!defensePounceHit) defensePounceHit = islandDefense.strike(player, catYaw, true);
    if (!defensePounceHit) defensePounceHit = shadowclan.strike(player, catYaw, true); // [WORK-159] hook
  }

  // jump + gravity
  if (input.has('jump') && onGround) { velocity.y = JUMP_SPEED; onGround = false; swoosh(); }
  velocity.y -= GRAVITY * dt;
  player.y += velocity.y * dt;

  // ground collision: cast down from just above the feet
  // start the ray STEP_HEIGHT above the feet so fast falls can't tunnel through a block
  const hit = surfaceHit(player.x, player.z, player.y + STEP_HEIGHT, 60);
  const canFollowSlope = wasGrounded && !input.has('jump') && hit?.face
    && hit.point.y >= startY - Math.min(0.28, move.length() * speed * dt + 0.04);
  let pitchTarget = 0;
  if (hit !== null && (player.y <= hit.point.y + 0.001 || canFollowSlope) && velocity.y <= 0) {
    // The north shore has no water mesh, so its terrain sinking below the sea
    // surface is the water: treat it as a splash instead of a standable floor.
    if (isWaterHit(hit.object) || (hit.point.y <= WATER_TOP + 0.05 && isExpansionHit(hit.object))) {
      splashOut(); // the cat never stands on the water surface
    } else {
      player.y = hit.point.y;
      velocity.y = 0;
      onGround = true;
      pounceAir = false;
      if (activeWorld === 'blender' && f && hit.face && !pounceT) {
        slopeNormalMatrix.getNormalMatrix(hit.object.matrixWorld);
        slopeNormal.copy(hit.face.normal).applyNormalMatrix(slopeNormalMatrix);
        if (slopeNormal.y > 0.25) {
          const facingX = thirdPerson ? Math.sin(catYaw) : forward.x;
          const facingZ = thirdPerson ? Math.cos(catYaw) : forward.z;
          const grade = -(slopeNormal.x * facingX + slopeNormal.z * facingZ) / slopeNormal.y;
          pitchTarget = THREE.MathUtils.clamp(-Math.atan(grade), -0.48, 0.48);
          downhillTime = grade * Math.sign(f) < -SLIDE_GRADE ? downhillTime + dt : 0;
          if (downhillTime > 0.18 && slideCooldown === 0) {
            slideDirection.set(slopeNormal.x, 0, slopeNormal.z).normalize();
            slideTime = SLIDE_DURATION;
            slideCooldown = 6;
            startSlidePuff();
          }
        }
      }
    }
  } else {
    onGround = false;
  }
  if (!onGround || !f || pitchTarget === 0) downhillTime = 0;
  if (!onGround) slideTime = 0;
  slopePitch = THREE.MathUtils.damp(slopePitch, pitchTarget, 10, dt);

  // fell off the world
  if (player.y < -30) respawn();
}

function boatLanding(x, z) {
  const hit = surfaceHit(x, z, WATER_TOP + 2.2);
  if (!hit || isWaterHit(hit.object) || hit.point.y < WATER_TOP + 0.15 || hit.face.normal.y < 0.43) return null;
  return hit.point.y;
}

function updateRowing(dt, time) {
  const heading = rowingBoat.heading;
  rowingBoat.update(dt, time, input, player, (x, z) => {
    const surface = surfaceHit(x, z, 100, 200, false);
    return !surface || isWaterHit(surface.object) || surface.point.y <= WATER_TOP + 0.02;
  });
  if (rowingBoat.aboard) {
    if (!thirdPerson) camera.rotateOnWorldAxis(UP, rowingBoat.heading - heading);
    else if (touchEnabled) camOrbitYaw += rowingBoat.heading - heading;
    catYaw = rowingBoat.heading;
  }
}

// ---------------------------------------------------------------- camera
const THIRD_DIST = 4.5;   // how far from the cat the camera sits
const THIRD_HEIGHT = 1.6; // how far above the feet
const ZOOM_MIN = 2.5;     // List 4 item 20: closest zoom
const ZOOM_MAX = 10.0;    // furthest zoom
const ZOOM_SPEED = 0.5;   // units per scroll tick
let thirdDist = THIRD_DIST; // List 4 item 20: mutable zoom distance
// Item 13: mouse-controlled orbit pitch (rad), positive arcs the camera up and
// over the cat. Clamped so it never dips under the ground or flips over the top.
const ORBIT_PITCH_SENS = 0.002;
const ORBIT_PITCH_MIN = -0.12;
const ORBIT_PITCH_MAX = 1.35;
// The old fixed height expressed as an orbit elevation, so the default view
// is unchanged: sin(HOME) * THIRD_DIST = THIRD_HEIGHT - 0.9 (pivot offset).
const ORBIT_PITCH_HOME = Math.asin((THIRD_HEIGHT - 0.9) / THIRD_DIST);
let camOrbitPitch = ORBIT_PITCH_HOME;
const clampPitch = (p) => Math.min(ORBIT_PITCH_MAX, Math.max(ORBIT_PITCH_MIN, p));
const ORBIT_AFTER = 2.0;  // idle seconds before the camera starts circling the cat
const ORBIT_SPEED = 0.22; // idle orbit rate, rad/s
const camDesired = new THREE.Vector3();
const camDir = new THREE.Vector3();
const turnQuat = new THREE.Quaternion();

// Third person: the camera follows the cat from the orbit angle camOrbitYaw
// (steered with the mouse) and always looks at it. While the cat sits idle the
// orbit angle also drifts slowly, so the camera circles the still cat; any
// input fades the drift back out.
let orbitWeight = 0;
const orbitPivot = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Pull a desired camera position in to the first terrain hit. */
function clipCamera(desired, pivot) {
  camDir.subVectors(desired, pivot);
  const len = camDir.length();
  ray.set(pivot, camDir.normalize());
  ray.far = len;
  const hits = ray.intersectObject(activeRoot(), true);
  if (hits.length) desired.copy(pivot).addScaledVector(camDir, Math.max(hits[0].distance - 0.3, 0.5));
}

const CAMERA_CLEARANCE = 0.65;
let cameraLift = 0;
let cameraArm = Infinity;

function groundOrbit(desired, pivot, dt) {
  const expansion = activeWorld === 'blender' && townScenery.parent;
  const reach = desired.distanceTo(pivot);
  const scenery = expansion ? islandExpansion.collisionMeshes(pivot.x, pivot.z, reach, true, true) : [];
  const onExpansion = (x, z) => expansion
    && islandExpansion.collisionMeshes(x, z, 0, false).length > 0;

  let lift = 0;
  // Solve for the endpoint height that clears the slope along the viewing ray.
  for (const t of [0.25, 0.5, 0.75, 1]) {
    const x = THREE.MathUtils.lerp(pivot.x, desired.x, t);
    const z = THREE.MathUtils.lerp(pivot.z, desired.z, t);
    if (!onExpansion(x, z)) continue;
    const rayY = THREE.MathUtils.lerp(pivot.y, desired.y, t);
    lift = Math.max(lift, (expansionSurfaceHeight(x, z) + CAMERA_CLEARANCE - rayY) / t);
  }
  if (!onExpansion(desired.x, desired.z)) {
    const ground = surfaceHit(desired.x, desired.z, desired.y + 2, 8);
    if (ground && !isWaterHit(ground.object)) lift = Math.max(lift, ground.point.y + CAMERA_CLEARANCE - desired.y);
  }
  cameraLift = Math.max(lift, THREE.MathUtils.damp(cameraLift, lift, 7, dt));
  desired.y += cameraLift;

  camDir.subVectors(desired, pivot);
  const length = camDir.length();
  ray.set(pivot, camDir.normalize());
  ray.far = length;
  const worldHit = ray.intersectObject(activeRoot(), true)[0];
  const sceneryHit = ray.intersectObjects(scenery, false)[0];
  const obstruction = Math.min(worldHit?.distance ?? Infinity, sceneryHit?.distance ?? Infinity);
  const arm = Math.min(length, Math.max(0.05, obstruction - 0.3));
  cameraArm = Number.isFinite(cameraArm)
    ? Math.min(arm, THREE.MathUtils.damp(cameraArm, arm, 9, dt))
    : arm;
  desired.copy(pivot).addScaledVector(camDir, cameraArm);
}

// Chase distance for the flight camera: the plane is ~5 units long, so the
// orbit camera's 4.5 sits inside the wings.
const FLIGHT_CAM_DIST = 9;

function updateCamera(dt) {
  if (dialogueOpen) return;
  const flying = flightMode.active;
  // While the splash is up the camera is
  // on a cinematic orbit even in first-person mode; normal controls resume
  // when the overlay hides.
  const cinematic = cameraCinematic();
  if (!thirdPerson && !flying && !cinematic) {
    cameraLift = 0;
    cameraArm = Infinity;
    camera.position.set(player.x, player.y + EYE_HEIGHT, player.z);
    return;
  }
  if (flying) {
    // Chase camera: swing smoothly in behind the aircraft's heading so the
    // view follows the plane (List 4 item 2). Mouse input still nudges the
    // view; the lerp pulls it back behind the tail.
    let d = (aircraft.state.yaw + Math.PI - camOrbitYaw) % (Math.PI * 2);
    if (d > Math.PI) d -= Math.PI * 2;
    if (d < -Math.PI) d += Math.PI * 2;
    camOrbitYaw += d * Math.min(1, dt * 3);
    orbitWeight = 0;
  } else {
    // While the splash is up the camera
    // circles the player straight away; otherwise it only drifts in once the
    // cat has been still for a moment (and fades out on any input).
    const target = (cinematic || (idleTime > ORBIT_AFTER && onGround)) ? 1 : 0;
    orbitWeight += (target - orbitWeight) * Math.min(1, dt * 2.5);
    if (orbitWeight < 0.001) orbitWeight = 0;
    camOrbitYaw += dt * ORBIT_SPEED * orbitWeight;
  }

  orbitPivot.set(player.x, player.y + (flying ? 1.4 : 0.9), player.z);
  const dist = flying ? FLIGHT_CAM_DIST : thirdDist;
  const horiz = Math.cos(camOrbitPitch) * dist;
  camDesired.set(
    orbitPivot.x + Math.sin(camOrbitYaw) * horiz,
    orbitPivot.y + Math.sin(camOrbitPitch) * dist,
    orbitPivot.z + Math.cos(camOrbitYaw) * horiz,
  );
  if (thirdPerson && !flying && !cinematic && !rowingBoat.aboard && !finale) {
    groundOrbit(camDesired, orbitPivot, dt);
  } else {
    cameraLift = 0;
    cameraArm = Infinity;
    clipCamera(camDesired, orbitPivot);
  }
  camera.position.copy(camDesired);
  camera.lookAt(orbitPivot);
}

// [WORK-158] hook: Town island rise cinematic (all logic in src/cutscenes/townIslandRise.js)
const townIslandRise = createTownIslandRise({ scene, camera, townScenery, islandExpansion, quality, player });

// ---------------------------------------------------------------- loop
// Debug handle for headless testing (Playwright browser_evaluate).
if (DEBUG) window.__game = {
  christmasStory, questLog, fleet,
  sceneryAudit: islandExpansion.sceneryAudit,
  get avaCollection() { return avaFlowers.collection; },
  get rowing() { return { owned: boatOwned, aboard: rowingBoat.aboard, heading: rowingBoat.heading,
    position: rowingBoat.group.position.toArray() }; },
  stepRowing: dt => updateRowing(Math.min(0.1, Math.max(0, dt)), canopyTime.value),
  stepAvaFlowers: seconds => avaFlowers.update(0, canopyTime.value, dayNight.getNight(),
    activeWorld, player, performance.now() / 1000 + seconds),
  toggleNozzles: () => aircraft.toggleVertical(),
  get nozzleMode() { return aircraft.state.vertical ? 'vertical' : 'wing-borne'; },
  get aircraftState() { return { ...aircraft.state, position: aircraft.group.position.clone() }; },
  get aircraftProfile() { return { id: aircraft.modelId, ...aircraft.profile }; },
  get wallet() { return flowers.inventory.coins; },
  setWallet: amount => { flowers.inventory.coins = amount; },
  get expansion() { return { unlocked: !!townScenery.parent, loadedChunks: islandExpansion.loadedChunks }; },
  get mp() { return { active: multiplayer.active, role: multiplayer.role, code: multiplayer.code, connected: multiplayer.connected, players: multiplayer.playerCount }; }, // [WORK-182] hook
  playTownIslandRise: () => townIslandRise.play({ replay: true }), // [WORK-158] hook: test replay
  get townIslandRiseActive() { return townIslandRise.active; },
  camera, scene, player, playerCat, playerGirl, stallCat, clanCats, flowers, house, fisherman,
  clan, clanForest, medicine,
  forceNextPatrolMeeting: (enabled = true) => { forcedPatrolMeeting = enabled; },
  advanceClan(seconds) {
    updateClanNeeds(seconds);
    progressClanPatrol(performance.now() + seconds * 1000);
  },
  debug: () => ({
    idleTime, orbitWeight, thirdPerson, sit: playerCat.sit, safeOpen, savings: flightBank.savings,
    catYaw, camOrbitYaw, camPitch: camOrbitPitch, hunger, thirst, hours: dayNight.getTime().hours,
    slopePitch, sliding: slideTime > 0,
    spot: computeSpot(), swiping: swipeT > 0, pouncing: pounceAir,
  }),
  get goal() { return { lifetimeEarned, goalDone, hasRod }; },
  foxBoats: () => foxBoats.boats.map((b) => ({
    state: b.state,
    x: +b.group.position.x.toFixed(1),
    z: +b.group.position.z.toFixed(1),
    speed: +b.speed.toFixed(1),
    distFromIsland: +Math.hypot(b.group.position.x - 16, b.group.position.z - 16).toFixed(1),
  })),
  flightFoxBoats: () => flightFoxBoats.boats.map((b) => {
    const surf = flightSurfaceAt(b.group.position.x, b.group.position.z);
    return {
      state: b.state,
      island: b.island,
      x: +b.group.position.x.toFixed(1),
      z: +b.group.position.z.toFixed(1),
      speed: +b.speed.toFixed(1),
      onWater: surf.water,
    };
  }),
  get dialogue() {
    return {
      open: dialogueOpen,
      name: talkCat ? talkName(talkCat) : null,
      line: dlgLineEl.textContent,
      options: [...dlgOptionsEl.children].map((b) => b.textContent),
    };
  },
  talk: () => { const t = talkTarget(); if (t) openDialogue(t); return !!t; },
  dlgSelect: (sel) => {
    const kids = [...dlgOptionsEl.children];
    const b = typeof sel === 'number' ? kids[sel] : kids.find((k) => k.textContent.includes(sel));
    if (b) b.click();
  },
  dlgClose: () => closeDialogue(false),
  openJournal,
  closeJournal,
  get journal() {
    return { open: journalOpen, unlocked: [...loreUnlocked], rendered: jrEntriesEl.children.length };
  },
  get quests() {
    return { entries: questLog.entries, allComplete: questLog.allComplete, endingSeen: questLog.endingSeen };
  },
  sound: (name) => {
    initAudio();
    const fn = { swoosh, meow, chirp, munch, glug }[name];
    if (fn) fn();
    return audioState();
  },
  get lamp() {
    return {
      night: dayNight.getNight(),
      intensity: house.lampLight ? house.lampLight.intensity : 0,
      on: !!house.lampLight && house.lampLight.intensity > 0.01,
    };
  },
  music: () => { initAudio(); startMusic(); return musicInfo(); },
  buyRod: tryBuyRod,
  get fishing() {
    return {
      phase: fishing.phase, timer: fishing.timer, learned: learnedFishing,
      hasRod, fishCount, atTip: nearJettyTip(),
    };
  },
  get rodRig() {
    return { worldVisible: rodRig.world.visible, rodVisible: rodRig.group.visible };
  },
  giveRod: () => { hasRod = true; },
  teachFishing: () => { learnedFishing = true; },
  giveFish: (n = 1) => { fishCount += n; },
  castFishing: startFishing,
  reelFishing: fishingInput,
  get gateway() {
    const pos = (w) => gatewayStones[w]
      ? { x: gatewayStones[w].x, y: gatewayStones[w].y, z: gatewayStones[w].z }
      : null;
    return { raised: gatewayRaised, active: activeWorld, blender: pos('blender'), flight: pos('flight') };
  },
  raiseGateway: () => raiseGateway({ dev: true }),
  raiseGated: () => raiseGateway(), // the shopkeeper's gated path, for tests
  travelGateway: (to) => travelGateway(to),
  get flightWorld() {
    return {
      loaded: !!flightWorldData,
      islands: flightWorldData ? flightWorldData.islands.map((i) => ({ ...i })) : [],
    };
  },
  // WORK-130 fix 4: canopy coverage per flight island. Coverage = fraction of
  // 2-unit grid land points (flightSurfaceAt: above water, not a lake) that
  // fall within a species canopy radius of a trunk (fir 4.0, broadleaf 2.6).
  treeCoverage: () => {
    const RADII = { fir: 4.0, broad: 2.6 };
    const report = { loaded: !!flightWorldData, islands: {} };
    if (!flightWorldData) return report;
    for (const island of FLIGHT_ISLANDS) {
      const group = flightWorldData.group.getObjectByName('island-' + island.name);
      const spots = group?.userData.treeSpots ?? [];
      const firs = spots.filter((s) => s.fir);
      const broads = spots.filter((s) => !s.fir);
      let land = 0, covered = 0;
      for (let lx = -220; lx <= 220; lx += 2) {
        for (let lz = -105; lz <= 105; lz += 2) {
          if (flightSurfaceAt(island.x + lx, island.z + lz).water) continue;
          land++;
          const within = (list, r) => list.some((s) => (s.x - lx) ** 2 + (s.z - lz) ** 2 < r * r);
          if (within(firs, RADII.fir) || within(broads, RADII.broad)) covered++;
        }
      }
      report.islands[island.name] = {
        fir: firs.length, broadleaf: broads.length,
        landPoints: land, coveredPoints: covered,
        coveragePct: land ? +(covered / land * 100).toFixed(1) : 0,
      };
    }
    return report;
  },
  get aircraft() {
    return {
      state: { ...aircraft.state },
      position: { x: aircraft.group.position.x, y: aircraft.group.position.y, z: aircraft.group.position.z },
      rotation: { x: aircraft.group.rotation.x, y: aircraft.group.rotation.y, z: aircraft.group.rotation.z },
      visible: aircraft.group.visible,
    };
  },
  setAircraftPos: (x, y, z) => { aircraft.group.position.set(x, y, z); },
  setAircraftState: (patch) => Object.assign(aircraft.state, patch),
  landingLights: () => {
    const spot = aircraft.group.children.find((o) => o.isSpotLight);
    const lens = aircraft.group.children.find((o) => o.isMesh && o.material.type === 'MeshBasicMaterial');
    return {
      intensity: spot ? +spot.intensity.toFixed(1) : null,
      lens: lens ? '#' + lens.material.color.getHexString() : null,
    };
  },
  get flightMode() {
    return { ...flightMode };
  },
  finaleFire: () => fireAtDeathStar(true),
  stepFinale(dt) {
    walkers.update(Math.min(0.1, Math.max(0, dt)));
    updateFinale(Math.min(0.1, Math.max(0, dt)), true);
  },
  retryFinale: () => { if (finale?.phase === 'retry') finalBattleStart(); },
  stepGateway: dt => updateGateway(dt, canopyTime.value),
  stepFishing: dt => updateFishing(dt, canopyTime.value),
  get defenseActors() { return { banner: islandDefense.banner, rivals: islandDefense.rivals }; },
  stepDefense: dt => islandDefense.update(dt),
  stepFlight(dt) { updateFlight(Math.min(0.1, Math.max(0, dt)), true); },
  stepWalk(x, z) {
    setThirdPerson(true);
    catYaw = Math.atan2(x - player.x, z - player.z);
    if (activeWorld === 'blender' && townScenery.parent) islandExpansion.update(player.x, player.z);
    input.press('forward', 'debug');
    updatePlayer(0.05);
    input.release('debug');
  },
  dodgeFinale: () => aircraft.barrelRoll(),
  get finaleTargets() {
    const model = finale?.model;
    return model ? { generator: model.shieldTarget, turrets: model.turretTarget, core: model.target } : null;
  },
  get finale() {
    return { phase: finale?.phase ?? null, remaining: finale?.model?.remaining ?? null, objective: finale?.model?.objective, shield: finale?.model?.pilotShield, complete: finaleComplete };
  },
  get islandDefense() { return { ...islandDefense.state, completed: islandDefense.completed }; },
  runwayJobs, builderShop,
  get airports() {
    return airports.map((a) => ({ name: a.name, x: a.x, z: a.z, runwayY: a.runwayY, runwayLength: a.runwayLength ?? 26, extended: runwayJobs.isExtended(a.name), waiting: a.waiting.visible, waitingVader: vaderWaitsAt(a) && a.waitingVader.visible }));
  },
  // List 5 item 26 test hooks: read/set the delivery count that unlocks Vader.
  get deliveries() { return deliveries; },
  vaderUnlocked,
  setDeliveries: (n) => { deliveries = Math.max(0, Math.trunc(n) || 0); saveDeliveries(); refreshVaderWaiting(); },
  // List 5 item 27 test hooks: the one-time North Pole delivery flag.
  get vaderDelivered() { return vaderDelivered; },
  setVaderDelivered: (v) => {
    vaderDelivered = !!v;
    try {
      if (vaderDelivered) saveVaderDelivered();
      else localStorage.removeItem(VADER_DELIVERED_KEY);
    } catch { /* ignore */ }
  },
  boardAircraft,
  unboardAircraft,
  walkers: () => walkers.debug(),
  crewSeated: () => crewSeated,
  takeoff,
  selectDestination,
  landAircraft,
  cancelFlight,
  showChallenge,
  swipe: trySwipe,
  pounce: tryPounce,
  setView: setThirdPerson,
  setOrbit: (yaw, pitch) => { camOrbitYaw = yaw; if (pitch !== undefined) camOrbitPitch = clampPitch(pitch); },
  setHours: (h) => dayNight.setHours(h),
  respawnFlowers: () => flowers.respawn(),
  sellAll,
  teleport: (x, y, z) => { player.set(x, y, z); velocity.set(0, 0, 0); },
  // [WORK-159] hook: invasion + nine-lives test hooks
  startInvasion: () => shadowclan.start(true),
  stopInvasion: () => shadowclan.stop(),
  shadowclan: () => shadowclan.debug(),
  nineLives: () => ({ lives: nineLives.lives, hp: nineLives.hp, cutscene: nineLives.cutscene }),
  setLives: (n) => nineLives.setLives(n),
  setHp: (n) => nineLives.setHp(n),
  groundY: (x, z) => groundBelow(x, z, 100),
  groundIn: (name, x, z) => {
    const h = groundIn(name, x, z);
    return h ? { y: h.point.y, mesh: h.object.name } : null;
  },
  isWaterAt: (x, z) => {
    const hit = surfaceHit(x, z, 100);
    return hit !== null && isWaterHit(hit.object);
  },
  lookAt: (x, y, z) => camera.lookAt(x, y, z),
  interact: tryInteract,
  deposit: () => { depositAll(); updateSafePanel(); },
  withdraw: () => { withdrawAll(); updateSafePanel(); },
  closeSafe: () => setSafeOpen(false),
  // List 5 item 25: intro cutscene state for headless tests. introSeek()
  // nears the end so the natural-end handoff can be tested in seconds.
  get intro() { return { active: introActive, done: introDone }; },
  introSeek: (t) => introPlayer?.seek(t),
  introSkipClick: () => introSkip.click(),
  setDeathStarEncounterActive,
};

// To do 1: the game opens in third person. Face the hut first (as first
// person did) so setThirdPerson derives the cat's yaw from the look dir.
camera.position.set(player.x, player.y + EYE_HEIGHT, player.z);
camera.lookAt(LOOK_AT.x, player.y + EYE_HEIGHT - 1.0, LOOK_AT.z);
setThirdPerson(true);

const clock = new THREE.Clock();
let frames = 0, fpsTime = 0;
let elapsed = 0; // scene time for NPC idle + fishing animation

/** Set textContent only when it changed (avoid per-frame DOM churn). */
function setLabel(el, text) {
  if (el.__last !== text) { el.__last = text; el.textContent = text; }
}

/** Repaint a meter bar only when the whole-percent value changed. */
function updateMeter(bar, v) {
  const pct = Math.round(v * 100);
  if (bar.__last !== pct) {
    bar.__last = pct;
    bar.style.width = `${pct}%`;
    bar.classList.toggle('low', pct <= 50 && pct > 20);
    bar.classList.toggle('crit', pct <= 20);
  }
}

const finaleShield = document.getElementById('finale-shield');

function updateHud(dt) {
  const combat = finale?.phase === 'combat';
  finaleShield.hidden = !combat;
  if (combat) finaleShield.value = finale.model.pilotShield;
  const inv = flowers.inventory;
  setLabel(flowerCountEl, String(inv.red + inv.yellow + inv.blue + inv.purple));
  setLabel(bundleCountEl, `${inv.bundles} bdl`);
  setLabel(coinCountEl, String(inv.coins));
  setLabel(fishCountEl, String(fishCount));
  setLabel(savingsCountEl, String(flightBank.savings));
  setLabel(goalTextEl, hasRod
    ? (gatewayRaised ? 'gateway open'
      : lifetimeEarned >= GATEWAY_CREDITS ? 'gateway at stall!'
      : `gw ${Math.min(lifetimeEarned, GATEWAY_CREDITS)}/${GATEWAY_CREDITS}`)
    : goalDone ? 'rod at stall!'
    : `${Math.min(lifetimeEarned, GOAL_CREDITS)}/${GOAL_CREDITS}`);
  const tip = `Red ${inv.red} · Yellow ${inv.yellow} · Blue ${inv.blue} · Purple ${inv.purple}`;
  if (backpackChip.__lastTip !== tip) { backpackChip.__lastTip = tip; backpackChip.title = tip; }

  // walking away from the safe closes the panel
  const spot = computeSpot();
  if (safeOpen && (!spot || spot.id !== 'safe')) setSafeOpen(false);

  // gentle meters: drain, repaint the bars, warn once when they get low
  hunger = Math.max(0, hunger - dt * HUNGER_DECAY);
  thirst = Math.max(0, thirst - dt * THIRST_DECAY);
  updateMeter(hungerBarEl, hunger);
  updateMeter(thirstBarEl, thirst);
  if (hunger < 0.25 && !hungryWarned) {
    hungryWarned = true;
    showMessage('Firestar is getting hungry - eat at the hut bowl');
  }
  if (hunger > 0.4) hungryWarned = false;
  if (thirst < 0.25 && !thirstyWarned) {
    thirstyWarned = true;
    showMessage('Firestar is thirsty - drink at the hut bowl');
  }
  if (thirst > 0.4) thirstyWarned = false;

  if (messageTimer > 0) {
    messageTimer -= dt;
    if (messageTimer <= 0) messageLabel.textContent = currentMessage = '';
  }

  let hint = '';
  if (finale?.phase === 'combat') {
    hint = `${finale.model.objective} | Shield ${finale.model.pilotShield}/${PILOT_SHIELD} | G fire | X dodge${finale.model.telegraph ? " | Incoming volley!" : ""}`;
  } else if (finale?.phase === 'retry') {
    hint = 'R - retry the Death Star encounter';
  } else if (finale?.phase === 'disembarking' && !finale.gift) hint = 'Vader is disembarking at the wrong airport…';
  else if (finale) hint = '';
  else if (dialogueOpen || journalOpen) hint = '';
  else if (islandDefense.active) hint = islandDefense.cinematic ? '' : DEFENSE_GUIDANCE;
  else if (safeOpen) hint = '1 deposit - 2 withdraw - E close';
  else if (!flightMode.active && !flightMode.boarding
    && (hint = avaFlowers.hint(player, activeWorld, rowingBoat.aboard))) { /* flower action */ }
  else if (activeWorld === 'blender' && fishing.phase === 'idle'
    && (hint = rowingBoat.hint(player, boatLanding))) {
    if (!boatOwned) hint = `E - ask about the rowing boat (${BOAT_PRICE} coins)`;
  }
  else if (nearGateway()) hint = 'Step into the black stone to cross worlds';
  else if (activeWorld === 'flight') {
    // Flight world hints (Phase 3)
    if (flightMode.active) {
      if (aircraft.state.vertical) hint = 'Vertical mode | E climb | Q descend | Half throttle hover | N wing-borne';
      else if (flightMode.landing) hint = 'Autoland - gliding to the runway';
      else if (flightMode.inApproach) hint = 'L - land at destination';
      else if (!flightMode.destination) hint = '1/2/3 - select destination';
      else hint = 'W nose down, S nose up · A/D roll · Q/E throttle · 1/2/3 change destination · Esc cancel';
    } else if (flightMode.boarding) {
      hint = 'F - take off';
    } else {
      const airport = nearAirport();
      if (airport) hint = `E - board at ${airport.name} airport`;
    }
  } else if (activeWorld === 'blender') {
    const huntSpot = forestSpot();
    if (clan.sunbathing) hint = 'E - get up';
    else if (clan.forestTrip) {
      const stop = currentPatrolStop();
      if (atPatrolStop(player, stop)) {
        hint = stop.id === 'shrew' && clan.forestTrip.meeting ? 'E - talk to the cat by the border' : `E - ${stop.goal}`;
      }
      else if (atPatrolStop(player, trailhead)) hint = `E - return to camp · Next: ${stop.label}`;
      else hint = `Follow your patrol to ${stop.label} · ${stop.goal}`;
    }
    else if (huntSpot?.id === 'sun') hint = 'E - sunbathe on the warm rock';
    else if (huntSpot) hint = `E - look for ${prey[huntSpot.id].plural}`;
    else if (!rowingBoat.aboard && medicine.near(player)) hint = 'E - ask Cinderpelt to help';
    else if (fishing.phase !== 'idle') {
      hint = fishing.phase === 'bite'
        ? 'E - strike! the bobber dipped'
        : 'Line is out - E reels in early';
    } else if (nearJettyTip() && hasRod && learnedFishing) {
      hint = 'E - cast a line';
    } else {
      const t = talkTarget();
      if (t?.cat.name === 'Brambleclaw' && !islandDefense.completed) hint = 'E - talk to Brambleclaw about defending the island';
      else if (t) hint = `E - talk to ${talkName(t)}`;
      else if (spot) hint = SPOT_HINTS[spot.id];
      else if (nearStall()) {
        hint = 'E - sell at the stall';
        if (rodOnOffer()) hint += ` · R - buy rod (${ROD_PRICE})`;
      }
      else {
        if (flowerTarget()) hint = 'E - pick flower';
      }
    }
  }
  currentHint = hint ?? '';
  hintLabel.textContent = hintForMode(currentHint);
}

const DEFENSE_SCENES = {
  briefing: [
    [0, 4.1, 'Brambleclaw', 'Briar Clan wants our island. They are coming for the West Meadow. Rally me at the banner, Firestar!'],
    [4.1, DEFENSE_SCENE_DURATION.briefing, 'Briar Clan scout', 'The meadow, the trail, the market. Before dusk, all three will be ours.'],
  ],
  victory: [
    [0, 2.5, 'Briar Clan scout', 'Aww Rats!'],
    [2.5, 4.9, 'Squirrelpaw', 'There they go! All three banners are still standing.'],
    [4.9, DEFENSE_SCENE_DURATION.victory, 'Brambleclaw', 'Flower Island is safe. We stood together, Firestar. This is your victory too.'],
  ],
  defeat: [[0, DEFENSE_SCENE_DURATION.defeat, 'Briar Clan scout', 'Until next time!']],
};
let defenseCue = null;
const defenseReducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

function frameIslandDefense() {
  const { phase, time, wave } = islandDefense.state;
  const cue = DEFENSE_SCENES[phase]?.find(([start, end]) => time >= start && time < end) ?? null;
  if (cue !== defenseCue) {
    defenseCue = cue;
    setFinaleDialogue(cue);
    input.clear();
    if (phase === 'victory' && cue === DEFENSE_SCENES.victory[1]) {
      islandDefense.rivals[0].cat.group.visible = false;
    }
  }
  if (!cue) return;
  const [, , speaker] = cue;
  const shot = DEFENSE_SCENES[phase].indexOf(cue);
  const progress = (time - cue[0]) / (cue[1] - cue[0]);
  sampleDefenseCamera(phase, shot, progress, defenseReducedMotion.matches, camera.position);
  if (phase === 'defeat' && wave === 2) camera.position.z *= -1; // keep the North Trail shot outside the hut
  const banner = islandDefense.banner.position;
  const bramble = clanCats[0].group.position;
  let anchor = bramble;
  if (speaker === 'Briar Clan scout') {
    const scout = islandDefense.rivals[0];
    scout.cat.group.visible = true;
    if (phase !== 'defeat') scout.cat.group.position.copy(scout.spawn);
    scout.cat.group.rotation.y = 1.08;
    scout.cat.group.userData.parts.head.rotation.x = phase === 'victory' ? 0.32 : 0;
    anchor = scout.cat.group.position;
    camera.position.add(anchor);
    camera.lookAt(anchor.x + 0.12, anchor.y + 0.66, anchor.z);
  } else if (phase === 'victory') {
    anchor = speaker === 'Squirrelpaw' ? clanCats[4].group.position : bramble;
    camera.position.add(banner);
    camera.lookAt(banner.x, banner.y + 0.85, banner.z - 0.62);
  } else {
    camera.position.add(bramble);
    camera.lookAt(bramble.x, bramble.y + 0.65, bramble.z + 0.42);
  }
  placeFinaleDialogue(anchor.x, anchor.y + 1.22, anchor.z);
}

function updateIslandDefense(dt) {
  const cinematic = islandDefense.cinematic;
  if (islandDefense.active && (cinematic || controls.isLocked)) islandDefense.update(dt);
  if (cinematic && !islandDefense.cinematic && !controls.isLocked) overlay.classList.remove('hidden');
  const state = islandDefense.state;
  setDefenseSceneMusic(islandDefense.cinematic ? state.phase : null);
  defenseHud.hidden = !islandDefense.active || islandDefense.cinematic;
  if (defenseHud.hidden) return;
  const remaining = Math.ceil((state.wave === 1 ? 15 : 14) - state.time);
  const distance = Math.ceil(Math.hypot(player.x - islandDefense.banner.position.x, player.z - islandDefense.banner.position.z));
  const defense = state.phase === 'regroup' ? `Raid arrives in ${remaining}s` : `${state.threats} rivals left`;
  const ally = state.rallied ? `${state.ally} · ${state.allyCharges} assists left` : `Rally ${state.ally} at the banner`;
  const text = `Wave ${state.wave}/3 · ${state.site} (${distance} blocks) · ${defense} · Banner ${state.strength}% · ${ally}`;
  if (defenseHud.textContent !== text) defenseHud.textContent = text;
}

const catDir = new THREE.Vector3();
const flightLightAnchor = new THREE.Vector3();
const openingCard = document.getElementById('opening-loading');
const openingCamera = new THREE.PerspectiveCamera(55, 1, 0.1, 180 * quality.viewScale);
openingCamera.position.set(9.4, 8.5, 34.5);
openingCamera.lookAt(17.6, 6.4, 18);
const openingSky = new THREE.Color(0x9ad4f0);
const openingFog = new THREE.Fog(openingSky, 32 * quality.viewScale, 110 * quality.viewScale);
renderer.domElement.classList.add('opening-island');

renderer.setAnimationLoop(() => {
  const hideClan = introActive || !openingCard.hidden;
  if (clanMenu.button.hidden !== hideClan) clanMenu.button.hidden = hideClan;
  if (touchEnabled) {
    let layout = clan.preyGame ? 'hunt' : null;
    if (!layout && openingCard.hidden && introDone && controls.isLocked &&
        !gameMenu && !dialogueOpen && !journalOpen && !islandDefense.cinematic) {
      const harrier = aircraft.modelId === 'harrier';
      if (finale) layout = finale.phase;
      else if (flightMode.active) layout = harrier ? 'harrier' : 'flight';
      else if (flightMode.boarding) layout = harrier ? 'boardingHarrier' : 'boarding';
      else layout = safeOpen ? 'safe' : 'ground';
    }
    updateTouch(layout);
    document.body.classList.toggle('touch-in-game', Boolean(layout));
  }
  if (!openingCard.hidden) {
    if (worldLoaded) {
      openingCamera.aspect = camera.aspect;
      openingCamera.updateProjectionMatrix();
      const { background, fog } = scene;
      scene.background = openingSky;
      scene.fog = openingFog;
      const dt = Math.min(clock.getDelta(), 0.05);
      canopyTime.value += dt;
      islandHorizon.update(openingCamera, 0, 'blender', dt, dayNight.solarDirection);
      islandHorizon.renderReflection(renderer, openingCamera, 'blender');
      renderer.render(scene, openingCamera);
      scene.background = background;
      scene.fog = fog;
      openingCard.classList.add('island-ready');
    }
    return;
  }
  if (!introActive) progressClanPatrol();
  if (!introActive && gameMenu === clanMenu) updateClanNeeds(Math.min(clock.getDelta(), 0.05));
  if (introActive || gameMenu || tryQuestEnding()) return;
  const dt = Math.min(clock.getDelta(), 0.05); // avoid big jumps after tab switches
  if (activeWorld === 'blender' && townScenery.parent) islandExpansion.update(player.x, player.z);
  // Boarding freezes the player at the nose (the crew are seated in the
  // cockpit); flying hands the player position to the aircraft below.
  if (activeWorld === 'blender') updateRowing(dt, canopyTime.value);
  if (!clan.preyGame && !clan.sunbathing && !rowingBoat.aboard && !flightMode.active && !flightMode.boarding && !finale && !islandDefense.cinematic && !townIslandRise.active && !shadowclan.cutscene) updatePlayer(dt); // [WORK-158] [WORK-159] hooks: no input during cinematics
  else {
    slideTime = 0;
    downhillTime = 0;
    slopePitch = 0;
  }
  updateSlidePuff(dt);
  const running = input.has('run');
  const moving = input.forward !== 0 || input.strafe !== 0 || input.has('forward') || input.has('back');
  const turning = input.turn !== 0 || input.has('left') || input.has('right');
  idleTime = moving || turning || !onGround ? 0 : idleTime + dt;
  updateCamera(dt);
  const buildAirport = activeWorld === 'flight' ? runwayJobs.building : null;
  if (buildAirport) {
    camera.position.set(buildAirport.x + 24, buildAirport.runwayY + 10, buildAirport.z - 13);
    camera.lookAt(buildAirport.x + 18, buildAirport.runwayY + 0.5, buildAirport.z);
  }
  const lightCenter = activeWorld !== 'code'
    ? flightLightAnchor.set(Math.round(player.x / 12) * 12, 0, Math.round(player.z / 12) * 12)
    : undefined;
  dayNight.update(dt, lightCenter);
  canopyTime.value += dt;
  runwayJobs.update(dt);
  const islandTime = dayNight.getTime();
  avaFlowers.update(dt, canopyTime.value, dayNight.getNight(), activeWorld, player);
  if (activeWorld === 'blender') {
    christmasStory.update(player, canopyTime.value, islandTime.hours, rowingBoat.aboard ? rowingBoat.rig : null,
      { night: dayNight.getNight(), reunion: !islandDefense.active });
    flowerTown.setNight(dayNight.getNight(), player, islandTime);
  }
  if (activeWorld === 'flight') {
    hangar.mechanic.update(canopyTime.value);
    builderShop.update(canopyTime.value, dayNight.getNight(), runwayJobs.isExtended('volcanic'));
  }
  islandWeather.update(dt, islandTime.hours + islandTime.minutes / 60, player, activeWorld === 'blender');
  flowers.setNight(dayNight.getNight(), dt);
  if (!dayNight.isDarkNow() || activeWorld !== 'blender') headlampOn = false;
  headlamp.visible = headlampOn;
  if (headlampOn) {
    headlamp.position.set(player.x, player.y + 0.75, player.z);
    headlamp.target.position.set(player.x + Math.sin(catYaw) * 7, player.y, player.z + Math.cos(catYaw) * 7);
  }
  // To do 11: the hut lantern follows the night factor - on at dusk, off at
  // dawn. Gated to the blender world, where the hut (and lantern) exists.
  if (activeWorld === 'blender') {
    house.updateLighting(dayNight.getNight(), sun);
    updateExteriorLighting?.(dayNight.getNight());
    shoreLights.update(dayNight.getNight());
  }
  // List 4 item 16: aircraft landing lights switch on automatically with the
  // night factor — no switch, no key. Only lit in the flight world.
  aircraft.setLandingLights(activeWorld === 'flight' ? dayNight.getNight() : 0);
  if (activeWorld === 'blender' && house.placed) house.updateDoor(dt, player.x, player.z);
  elapsed += dt;
  updateFishing(dt, elapsed);
  updateGateway(dt, elapsed);
  updateFlight(dt);
  walkers.update(dt);
  updateFinale(dt);
  updateIslandDefense(dt);
  shadowclan.update(dt, player); // [WORK-159] hook
  nineLives.update(dt); // [WORK-159] hook
  if (introActive) return;
  checkTicketDesk();
  if (flightMode.active) player.copy(aircraft.group.position);
  if (fisherman.group.visible) {
    // Use co-pilot animation in flight world, regular idle on Flower Island
    if (activeWorld === 'flight') {
      const destName = flightMode.destination ? flightMode.destination.name : null;
      updateCopilotAnimation(fisherman.group.userData.parts, elapsed, flightMode.active, destName);
    } else {
      updateFisherman(fisherman.group, elapsed);
    }
  }
  updateHud(dt);
  // Update the active avatar (cat on Flower Island, girl pilot in flight world)
  const activeAvatar = activeWorld === 'flight' ? playerGirl : playerCat;
  if (crewSeated) {
    // Seated in the cockpit: seatCrew() owns the group transform (parented
    // to the airframe), so only play the seated idle here.
    if (playerGirl.group.visible) playerGirl.updateSeated();
  } else if (activeAvatar.group.visible && finale?.phase !== 'arrival') {
    camera.getWorldDirection(catDir);
    if (!thirdPerson) catYaw = Math.atan2(catDir.x, catDir.z); // stay in sync for V toggles
    const resting = activeAvatar === playerCat && !!clan.sunbathing;
    if (activeAvatar === playerCat) {
      activeAvatar.group.rotation.z = resting ? 0.17 : 0;
      activeAvatar.group.scale.y = resting ? 0.69 + Math.sin(elapsed * 2) * 0.025 : 1;
    }
    activeAvatar.update(dt, {
      x: player.x, z: player.z,
      feetY: player.y,
      yaw: catYaw,
      speed: moving ? (running ? RUN_SPEED : WALK_SPEED) : 0,
      running,
      onGround,
      idleTime: resting ? 8 : idleTime,
      swipe: swipeT > 0 ? 1 - swipeT / SWIPE_TIME : 0,
      pounce: pounceAir,
      slopePitch,
      sliding: slideTime > 0,
      bundle: flowers.inventory.bundles > 0,
    });
  }
  multiplayer.update(dt, { x: player.x, y: player.y, z: player.z, yaw: catYaw, run: running, grounded: onGround, world: activeWorld }); // [WORK-182] presence sync for friends' cats
  stallCat.update(dt, player);
  for (const cat of clanCats) cat.update(dt, player);
  if (activeWorld === 'blender') medicine.update(dt, elapsed, player, clanGround);
  updateClanNeeds(dt);
  if (activeWorld === 'blender') clanForest.update(clan, elapsed, christmasStory.home, islandGroundHeight, player);
  if (foxBoats.group.visible) foxBoats.update(dt, elapsed);
  if (flightFoxBoats.group.visible) flightFoxBoats.update(dt, elapsed);
  if (flightWorldData) updateForestCulling(flightWorldData.group, camera, quality.forestDistance);
  frameFinale(dt);
  if (activeWorld === 'blender') christmasStory.frame(camera);
  frameIslandDefense();
  townIslandRise.update(dt); // [WORK-158] hook: advance the rise cinematic (camera + effects)
  dayNight.positionStars(camera);
  islandHorizon.update(camera, dayNight.getNight(), activeWorld, dt, dayNight.solarDirection);
  islandHorizon.renderReflection(renderer, camera, activeWorld);
  renderer.render(scene, camera);
  frames++; fpsTime += dt;
  if (fpsTime >= 0.5) {
    const { hours, minutes } = islandTime;
    clockLabel.textContent = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    fpsLabel.textContent = `${Math.round(frames / fpsTime)} fps`;
    frames = 0; fpsTime = 0;
  }
});

// ------------------------------------------------------- intro cutscene
// List 5 item 25: the opening cutscene plays once per page session, before
// the splash. Natural end, Skip Intro and a load failure all route through
// one handoff that disposes the intro renderer and restores the splash.
const introHost = document.getElementById('intro-host');
const introSkip = document.getElementById('intro-skip');
let introDone = false;
let introPlayer = null; // test hook: window.__game.introSeek() nears the end

function introHandoff() {
  introActive = false;
  introDone = true;
  try { questStorage?.setItem(SAVE_KEYS.introSeen, '1'); } catch { /* optional storage */ }
  introSkip.hidden = true;
  introHost.hidden = true;
  questLog.discover('market');
  overlay.classList.remove('hidden'); // the splash is the normal entry point
}

async function playOpening() {
  if (introDone) return;
  introActive = true;
  overlay.classList.add('hidden');
  introHost.hidden = false;
  introSkip.hidden = false;
  introSkip.focus();
  let player = null;
  let skipRequested = false;
  const skip = () => {
    if (player) player.skip();
    else {
      // Skip pressed while world.glb was still loading: hand off now and
      // tear the cinematic down as soon as it mounts.
      skipRequested = true;
      finish();
    }
  };
  introSkip.addEventListener('click', skip);
  const finish = () => {
    introSkip.removeEventListener('click', skip);
    player?.dispose();
    introPlayer = null;
    introHandoff();
  };
  try {
    player = await mountIntro(introHost, {
      islandUrl: import.meta.env.BASE_URL + 'models/world.glb',
      pixelRatio: quality.pixelRatio,
      antialias: quality.antialias,
      reduceFlash: matchMedia('(prefers-reduced-motion: reduce)').matches,
      onFinish: finish,
    });
  } catch (error) {
    console.error('Intro unavailable', error);
    finish();
    return;
  }
  if (skipRequested) {
    // The handoff already ran when skip was pressed mid-load; this
    // cinematic mounted too late to play, so dispose it right away.
    player.dispose();
    return;
  }
  introPlayer = player;
  player.play();
}
const openingContinue = document.getElementById('opening-continue');
const openingProgress = openingCard.querySelector('[role="status"]');
const openingMenu = document.getElementById('opening-menu');
const openingChoices = document.getElementById('opening-choices');
const openingRestart = document.getElementById('opening-restart');
const openingConfirm = document.getElementById('opening-confirm');
const openingCancel = document.getElementById('opening-cancel');
const openingReset = document.getElementById('opening-reset');
const saveError = document.getElementById('opening-save-error');

function startIntroFromTitle(event, restarting = false) {
  if (openingCard.hidden) return;
  event?.preventDefault();
  if (event?.type === 'click') requestInitialFullscreen();
  window.speechSynthesis?.getVoices();
  window.removeEventListener('keydown', handleOpeningKey);
  if (resumeSavedGame && !restarting) introHandoff();
  else void playOpening();
  openingCard.hidden = true;
  document.body.classList.remove('opening-loading');
  renderer.domElement.classList.remove('opening-island');
}

function confirmRestart(show) {
  openingChoices.hidden = show;
  openingConfirm.hidden = !show;
  saveError.hidden = true;
  if (show) openingCancel.focus();
  else openingRestart.focus();
}

function handleOpeningKey(event) {
  if (event.repeat || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
  if (!openingConfirm.hidden) {
    if (event.key === 'Escape') {
      event.preventDefault();
      confirmRestart(false);
    }
    return;
  }
  if (event.key === 'Tab' || /^(?:F\d+|Escape|Shift|Control|Alt|Meta)$/.test(event.key)) return;
  if (event.target instanceof HTMLButtonElement && (event.key === 'Enter' || event.key === ' ')) return;
  if (!openingRestart.hidden && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
    event.preventDefault();
    (event.key === 'ArrowLeft' ? openingContinue : openingRestart).focus();
    return;
  }
  if (event.target === openingRestart) return;
  startIntroFromTitle(event);
}

openingContinue.addEventListener('click', startIntroFromTitle);
openingRestart.addEventListener('click', () => confirmRestart(true));
openingCancel.addEventListener('click', () => confirmRestart(false));
openingReset.addEventListener('click', () => {
  try {
    resetSavedGame(questStorage);
    clearingClanSave = true;
  } catch {
    saveError.hidden = false;
    return;
  }
  try {
    history.replaceState({ ...history.state, flowerIslandRestart: true }, '');
  } finally {
    location.reload();
  }
});

function updateOpeningPrompt() {
  openingContinue.textContent = resumeSavedGame ? 'Continue' : touchEnabled ? 'Tap to play' : 'Press any key';
  openingRestart.hidden = !resumeSavedGame;
}

updateInputModeUI();
setTimeout(() => {
  openingProgress.hidden = true;
  if (history.state?.flowerIslandRestart) {
    const { flowerIslandRestart, ...previous } = history.state;
    history.replaceState(previous, '');
    startIntroFromTitle(undefined, true);
    return;
  }
  updateOpeningPrompt();
  openingMenu.hidden = false;
  window.addEventListener('keydown', handleOpeningKey);
  openingContinue.focus();
}, 4000);

// Older saves can reveal quests and retain access. They do not prove completion.
if (goalDone) questLog.complete('market');
if (hasRod || loreUnlocked.has('fisher')) questLog.discover('fishing');
if (gatewayAccess) questLog.discover('gateway');
if (deliveries > 0) questLog.discover('flights');
if (vaderUnlocked() || vaderDelivered) questLog.discover('north-pole');
if (finaleComplete) questLog.discover('death-star');
if (defenseRewardClaimed) questLog.discover('stand-together');

// The migration above can reveal quests from an older save. Mark every current
// entry seen and only then switch announcements on, so a restored save loads
// silently exactly like a current one while genuine in-play discoveries still
// animate. Without this the pre-migration snapshot would toast migrated quests.
for (const entry of questLog.entries) seenQuestIds.add(entry.id);
questAnnounceEnabled = true;

function tryQuestEnding() {
  if (endingAttempted || questLog.endingSeen || !questLog.allComplete || !worldLoaded || !introDone
    || !controls.isLocked || dialogueOpen || journalOpen || safeOpen || islandDefense.active
    || finale || flightMode.active || flightMode.boarding || walkers.active) return false;
  endingAttempted = true;
  returnToFlowerIsland();
  void playForestOutro(reason => {
    if (reason !== 'error') {
      questLog.finishEnding();
      showMessage('All quests completed! You can continue exploring Flower Island.', 5);
    }
  });
  return true;
}

async function playForestOutro(onFinish) {
  if (introActive) return;
  introActive = true;
  const splashWasVisible = !overlay.classList.contains('hidden');
  overlay.classList.add('hidden');
  introHost.hidden = false;
  muteGameAudio(true);
  if (controls.isLocked) controls.unlock();
  let player;
  const previousLabel = introSkip.textContent;
  introSkip.textContent = 'Skip Outro';
  introSkip.hidden = false;
  introSkip.disabled = true;
  const skip = () => player.skip();
  function finish(reason) {
    introSkip.removeEventListener('click', skip);
    introSkip.hidden = true;
    introSkip.disabled = false;
    introSkip.textContent = previousLabel;
    player?.dispose();
    introHost.hidden = true;
    introActive = false;
    muteGameAudio(false);
    if (splashWasVisible || !controls.isLocked) overlay.classList.remove('hidden');
    onFinish(reason);
  }
  try {
    player = await mountOutro(introHost, { onFinish: finish });
  } catch (error) {
    console.error('Forest outro unavailable', error);
    finish('error');
    return;
  }
  introSkip.addEventListener('click', skip);
  introSkip.disabled = false;
  introSkip.focus();
  player.play();
}
