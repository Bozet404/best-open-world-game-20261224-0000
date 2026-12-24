// main.js — Emberfall Atlas game loop and rules: Wren's movement on foot,
// by sail-cart and by skiff; talking, beacon-lighting, atlas pages, the
// camera, keyboard and mouse input, screenshot poses and the win check.
// The valley, tasks, drawing, HUD and sound live in their own modules.

import {
  WORLD, LANDMARKS, isWater, isRoad, nearestLand, distance,
  scatterTrees, scatterDetails, scatterHouses,
} from "./atlas-world.js";
import {
  BEACONS, LIGHT_SECONDS, ATLAS_PAGES, FOLK,
  activeTask, litCount, revealNearestLandmark,
} from "./route-and-quests.js";
import { bakeTerrain, drawWorld, drawAtmosphere } from "./render-valley.js";
import {
  SCREEN, SOUND_BUTTON, START_BUTTON,
  drawQuestPanel, drawMinimap, drawFullMap, fullMapClickToWorld,
  drawStatusBar, drawPrompt, drawToast, drawTitleScreen,
  drawHelpOverlay, drawPauseOverlay, drawDialogue, drawWinScreen,
} from "./hud-minimap.js";
import { ValleyAudio, DAY_SECONDS, daylightAt, weatherAt, roadSpeedFactor } from "./audio-and-weather.js";

const canvas = document.getElementById("atlas");
const ctx = canvas.getContext("2d");
const audio = new ValleyAudio();

const assets = {
  trees: scatterTrees(),
  houses: scatterHouses(),
  terrain: null,
};
assets.terrain = bakeTerrain(scatterDetails());

// --------------------------------------------------------------------- state
function freshState() {
  return {
    started: false,
    won: false,
    paused: false,
    helpOpen: false,
    mapOpen: false,
    questCompact: false,
    muted: audio.muted,
    mode: "foot", // foot | cart | skiff
    player: { x: 980, y: 1990, facing: 1, angle: 0, moving: false, walkPhase: 0 },
    velocity: { x: 0, y: 0 },
    cart: { x: 1240, y: 2030, facing: 1, moving: false, wheelAngle: 0 },
    skiff: { x: 2560, y: 1452, facing: 1, moving: false },
    folk: FOLK.map((person, index) => ({
      ...person,
      x: person.home[0],
      y: person.home[1],
      facing: index % 2 ? -1 : 1,
      moving: false,
      walkPhase: index * 1.7,
      targetX: person.home[0],
      targetY: person.home[1],
      wait: index * 0.9,
    })),
    lit: Object.fromEntries(BEACONS.map((beacon) => [beacon.id, false])),
    revealed: { tower: true, market: true },
    pages: ATLAS_PAGES.map((page) => ({ ...page })),
    pagesTaken: ATLAS_PAGES.map(() => false),
    lighting: null,
    dialogue: null,
    waypoint: null,
    prompt: "",
    toast: "",
    toastUntil: 0,
    stamina: 1,
    speed: 0,
    elapsed: 0,
    distanceTravelled: 0,
    timeOfDay: 0.34,
    weather: { kind: "clear", strength: 0 },
    darkness: 0,
    cameraLock: null,
    frozenShot: false,
    stepDistance: 0,
    splashTimer: 0,
  };
}

let state = freshState();
const keys = new Set();

function toast(message, seconds) {
  state.toast = message;
  state.toastUntil = state.elapsed + (seconds || 3.4);
}

function startGame() {
  audio.unlock();
  if (!state.started) {
    state.started = true;
    toast("Relight the five beacons, Wren — the nearest is marked ◆", 4.5);
  }
}

function restartGame() {
  const muted = audio.muted;
  state = freshState();
  state.muted = muted;
  state.started = true;
  toast("A fresh route: five dark beacons await", 3.4);
}

// ------------------------------------------------------------------ movement
function solidAt(x, y) {
  for (const house of assets.houses) {
    if (distance(x, y, house.x, house.y) < house.solid) return true;
  }
  for (const place of LANDMARKS) {
    if (place.kind === "town" || place.kind === "village" || place.kind === "harbor" || place.kind === "terraces") continue;
    if (distance(x, y, place.x, place.y + 30) < 52) return true;
  }
  return false;
}

function canStand(x, y, mode) {
  if (x < 46 || y < 46 || x > WORLD.width - 46 || y > WORLD.height - 46) return false;
  if (mode === "skiff") return isWater(x, y);
  if (isWater(x, y)) return false;
  return !solidAt(x, y);
}

function moveWithCollision(dx, dy) {
  const player = state.player;
  let moved = 0;
  if (dx !== 0 && canStand(player.x + dx, player.y, state.mode)) {
    player.x += dx;
    moved += Math.abs(dx);
  }
  if (dy !== 0 && canStand(player.x, player.y + dy, state.mode)) {
    player.y += dy;
    moved += Math.abs(dy);
  }
  state.distanceTravelled += moved;
  return moved;
}

function inputVector() {
  let x = 0;
  let y = 0;
  if (keys.has("a") || keys.has("arrowleft")) x -= 1;
  if (keys.has("d") || keys.has("arrowright")) x += 1;
  if (keys.has("w") || keys.has("arrowup")) y -= 1;
  if (keys.has("s") || keys.has("arrowdown")) y += 1;
  const length = Math.hypot(x, y);
  if (length === 0) return { x: 0, y: 0 };
  return { x: x / length, y: y / length };
}

function topSpeed(input) {
  const onRoad = isRoad(state.player.x, state.player.y);
  if (state.mode === "skiff") return 410;
  if (state.mode === "cart") {
    const base = onRoad ? 575 : 325;
    return onRoad ? base * roadSpeedFactor(state.weather) : base;
  }
  const sprinting = (keys.has("shift")) && state.stamina > 0.02 && (input.x !== 0 || input.y !== 0);
  let speed = sprinting ? 368 : 238;
  if (onRoad) speed *= 1.12 * roadSpeedFactor(state.weather);
  return speed;
}

function updateMovement(delta) {
  const input = inputVector();
  const wantsMove = input.x !== 0 || input.y !== 0;
  const sprinting = state.mode === "foot" && keys.has("shift") && wantsMove && state.stamina > 0.02;
  if (sprinting) state.stamina = Math.max(0, state.stamina - delta * 0.3);
  else state.stamina = Math.min(1, state.stamina + delta * 0.17);

  const target = wantsMove ? topSpeed(input) : 0;
  const responsiveness = state.mode === "foot" ? 14 : 3.2;
  const blend = Math.min(1, responsiveness * delta);
  state.velocity.x += (input.x * target - state.velocity.x) * blend;
  state.velocity.y += (input.y * target - state.velocity.y) * blend;
  if (!wantsMove && Math.hypot(state.velocity.x, state.velocity.y) < 6) {
    state.velocity.x = 0;
    state.velocity.y = 0;
  }
  const beforeX = state.player.x;
  const beforeY = state.player.y;
  const moved = moveWithCollision(state.velocity.x * delta, state.velocity.y * delta);
  if (moved === 0 && wantsMove) {
    // Nose against a shore or wall: bleed off speed so turning is instant.
    state.velocity.x *= 0.4;
    state.velocity.y *= 0.4;
  }
  const actualSpeed = delta > 0 ? Math.hypot(state.player.x - beforeX, state.player.y - beforeY) / delta : 0;
  state.speed += (actualSpeed - state.speed) * Math.min(1, delta * 8);
  const player = state.player;
  player.moving = actualSpeed > 24;
  if (player.moving) {
    player.angle = Math.atan2(state.velocity.y, state.velocity.x);
    if (Math.abs(state.velocity.x) > 18) player.facing = state.velocity.x > 0 ? 1 : -1;
    player.walkPhase += delta * (state.mode === "foot" ? 11 : 5);
    state.stepDistance += moved;
    if (state.mode === "foot" && state.stepDistance > 74) {
      state.stepDistance = 0;
      audio.footstep(isRoad(player.x, player.y));
    }
    if (state.mode === "skiff") {
      state.splashTimer -= delta;
      if (state.splashTimer <= 0) {
        state.splashTimer = 0.85;
        audio.splash();
      }
    }
  }
  // The vehicle Wren rides travels with her; the other stays parked.
  if (state.mode === "cart") {
    state.cart.x = player.x;
    state.cart.y = player.y;
    state.cart.facing = player.facing;
    state.cart.moving = player.moving;
    state.cart.wheelAngle += (moved / 21) * player.facing;
  }
  if (state.mode === "skiff") {
    state.skiff.x = player.x;
    state.skiff.y = player.y;
    state.skiff.facing = player.facing;
    state.skiff.moving = player.moving;
  }
}

// --------------------------------------------------------------------- folk
function updateFolk(delta) {
  for (const person of state.folk) {
    const dx = person.targetX - person.x;
    const dy = person.targetY - person.y;
    const distanceToTarget = Math.hypot(dx, dy);
    if (distanceToTarget < 8) {
      person.moving = false;
      person.wait -= delta;
      if (person.wait <= 0) {
        person.wait = 1.6 + Math.random() * 2.6;
        person.targetX = person.home[0] + (Math.random() - 0.5) * 260;
        person.targetY = person.home[1] + (Math.random() - 0.5) * 170;
        if (isWater(person.targetX, person.targetY)) {
          person.targetX = person.home[0];
          person.targetY = person.home[1];
        }
      }
      continue;
    }
    const step = Math.min(distanceToTarget, 62 * delta);
    person.x += (dx / distanceToTarget) * step;
    person.y += (dy / distanceToTarget) * step;
    person.moving = true;
    person.walkPhase += delta * 8;
    if (Math.abs(dx) > 4) person.facing = dx > 0 ? 1 : -1;
  }
}

// ------------------------------------------------------- tasks and interaction
function nearestDarkBeacon() {
  let best = null;
  let bestDistance = Infinity;
  for (const beacon of BEACONS) {
    if (state.lit[beacon.id]) continue;
    const d = distance(state.player.x, state.player.y, beacon.bowlX, beacon.bowlY);
    if (d < bestDistance) {
      bestDistance = d;
      best = beacon;
    }
  }
  return { beacon: best, distance: bestDistance };
}

function nearestFolk() {
  let best = null;
  let bestDistance = Infinity;
  for (const person of state.folk) {
    const d = distance(state.player.x, state.player.y, person.x, person.y);
    if (d < bestDistance) {
      bestDistance = d;
      best = person;
    }
  }
  return { person: best, distance: bestDistance };
}

function updateBeaconLighting(delta) {
  const { beacon, distance: beaconDistance } = nearestDarkBeacon();
  const holding = keys.has("e") && state.mode === "foot" && beacon && beaconDistance < 128;
  if (!holding) {
    if (state.lighting) {
      state.lighting.progress = Math.max(0, state.lighting.progress - delta * 0.7);
      if (state.lighting.progress <= 0) state.lighting = null;
    }
    return;
  }
  if (!state.lighting || state.lighting.id !== beacon.id) {
    state.lighting = { id: beacon.id, progress: 0 };
  }
  state.lighting.progress += delta / LIGHT_SECONDS;
  if (state.lighting.progress >= 1) {
    state.lit[beacon.id] = true;
    state.revealed[beacon.id] = true;
    state.lighting = null;
    audio.beaconBell();
    const lit = litCount(state);
    toast(lit === 5
      ? "🔥 All five beacons burn! Return to the Map Tower"
      : `🔥 ${beacon.name} beacon relit — ${lit}/5`, 4.6);
  }
}

function updatePages() {
  if (state.mode !== "foot") return;
  state.pages.forEach((page, index) => {
    if (state.pagesTaken[index]) return;
    if (distance(state.player.x, state.player.y, page.x, page.y) > 52) return;
    state.pagesTaken[index] = true;
    const revealed = revealNearestLandmark(state, page.x, page.y);
    audio.pageTaken();
    toast(revealed
      ? `▤ Atlas page found — ${revealed.name} inked onto the map`
      : "▤ Atlas page found — the map is complete", 4);
  });
}

function updatePrompt() {
  const player = state.player;
  if (state.dialogue) {
    state.prompt = "";
    return;
  }
  if (state.mode === "cart") {
    state.prompt = "F — step down from the sail-cart";
    return;
  }
  if (state.mode === "skiff") {
    state.prompt = "F — step ashore from the skiff";
    return;
  }
  const { beacon, distance: beaconDistance } = nearestDarkBeacon();
  if (beacon && beaconDistance < 128) {
    state.prompt = `Hold E — relight the ${beacon.name} beacon`;
    return;
  }
  if (distance(player.x, player.y, state.cart.x, state.cart.y) < 128) {
    state.prompt = "F — climb into the sail-cart (fast on roads)";
    return;
  }
  if (distance(player.x, player.y, state.skiff.x, state.skiff.y) < 168) {
    state.prompt = "F — board the skiff (sail the lake and river)";
    return;
  }
  const { person, distance: folkDistance } = nearestFolk();
  if (person && folkDistance < 118) {
    state.prompt = `E — talk to ${person.name}`;
    return;
  }
  state.prompt = "";
}

function toggleVehicle() {
  const player = state.player;
  if (state.mode === "cart") {
    state.mode = "foot";
    player.x += 56 * state.cart.facing;
    player.y += 44;
    const shore = nearestLand(player.x, player.y);
    player.x = shore.x;
    player.y = shore.y;
    state.velocity = { x: 0, y: 0 };
    audio.boardVehicle();
    toast("On foot again", 1.8);
    return;
  }
  if (state.mode === "skiff") {
    const shore = nearestLand(player.x, player.y);
    player.x = shore.x;
    player.y = shore.y;
    state.mode = "foot";
    state.velocity = { x: 0, y: 0 };
    audio.splash();
    toast("Ashore. The skiff waits where you left it", 2.4);
    return;
  }
  if (distance(player.x, player.y, state.cart.x, state.cart.y) < 128) {
    state.mode = "cart";
    player.x = state.cart.x;
    player.y = state.cart.y;
    player.facing = state.cart.facing;
    state.velocity = { x: 0, y: 0 };
    audio.boardVehicle();
    toast("Sail-cart! Roads are fast, water stops the wheels", 3.2);
    return;
  }
  if (distance(player.x, player.y, state.skiff.x, state.skiff.y) < 168) {
    state.mode = "skiff";
    player.x = state.skiff.x;
    player.y = state.skiff.y;
    player.facing = state.skiff.facing;
    state.velocity = { x: 0, y: 0 };
    audio.splash();
    toast("Skiff away! Sail the dashed route on the map (M)", 3.2);
  }
}

function talkOrClose() {
  if (state.dialogue) {
    state.dialogue = null;
    return;
  }
  if (state.mode !== "foot") return;
  const { beacon, distance: beaconDistance } = nearestDarkBeacon();
  if (beacon && beaconDistance < 128) return; // E is for holding here
  const { person, distance: folkDistance } = nearestFolk();
  if (person && folkDistance < 118) {
    state.dialogue = { name: person.name, line: person.line };
    person.facing = state.player.x >= person.x ? 1 : -1;
  }
}

function updateWin() {
  if (state.won || litCount(state) < 5) return;
  const tower = LANDMARKS.find((place) => place.id === "tower");
  if (distance(state.player.x, state.player.y, tower.x, tower.y) < 140) {
    state.won = true;
    audio.winFanfare();
  }
}

// --------------------------------------------------------------------- input
window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  if (["arrowup", "arrowdown", "arrowleft", "arrowright", " "].includes(key)) event.preventDefault();
  if (event.repeat) {
    keys.add(key);
    return;
  }
  keys.add(key);
  audio.unlock();
  if (!state.started) {
    if (key === "enter" || key === " ") startGame();
    return;
  }
  if (key === "r") {
    restartGame();
    return;
  }
  if (key === "h") state.helpOpen = !state.helpOpen;
  if (key === "p" || key === "escape") {
    if (state.mapOpen && key === "escape") state.mapOpen = false;
    else if (state.helpOpen && key === "escape") state.helpOpen = false;
    else state.paused = !state.paused;
  }
  if (state.paused || state.helpOpen || state.won) return;
  if (key === "m") state.mapOpen = !state.mapOpen;
  if (key === "q") state.questCompact = !state.questCompact;
  if (state.mapOpen) return;
  if (key === "f") toggleVehicle();
  if (key === "e") talkOrClose();
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});
window.addEventListener("blur", () => keys.clear());

canvas.addEventListener("click", (event) => {
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const x = ((event.clientX - rect.left) / rect.width) * SCREEN.width;
  const y = ((event.clientY - rect.top) / rect.height) * SCREEN.height;
  if (!state.started) {
    if (x >= START_BUTTON.x && x <= START_BUTTON.x + START_BUTTON.w
      && y >= START_BUTTON.y && y <= START_BUTTON.y + START_BUTTON.h) {
      startGame();
    }
    return;
  }
  if (x >= SOUND_BUTTON.x && x <= SOUND_BUTTON.x + SOUND_BUTTON.w
    && y >= SOUND_BUTTON.y && y <= SOUND_BUTTON.y + SOUND_BUTTON.h) {
    state.muted = audio.toggleMute();
    toast(state.muted ? "Sound off" : "Sound on", 1.6);
    return;
  }
  if (state.mapOpen) {
    const worldPoint = fullMapClickToWorld(x, y);
    if (worldPoint) {
      state.waypoint = worldPoint;
      toast("Waypoint set — follow the violet marker", 2.6);
    }
  }
});

// -------------------------------------------------------------------- camera
function cameraView() {
  if (state.cameraLock) {
    const { centerX, centerY, scale } = state.cameraLock;
    const width = SCREEN.width / scale;
    const height = SCREEN.height / scale;
    return {
      x: Math.max(0, Math.min(WORLD.width - width, centerX - width / 2)),
      y: Math.max(0, Math.min(WORLD.height - height, centerY - height / 2)),
      width,
      height,
      scale,
    };
  }
  const scale = 0.8;
  const width = SCREEN.width / scale;
  const height = SCREEN.height / scale;
  return {
    x: Math.max(0, Math.min(WORLD.width - width, state.player.x - width / 2)),
    y: Math.max(0, Math.min(WORLD.height - height, state.player.y - height / 2)),
    width,
    height,
    scale,
  };
}

// ------------------------------------------------------------ screenshot poses
// Deterministic poses for the entry screenshots: ?shot=cover|crossing|map|beacon
// Each is a real render of this same game code, arranged to show the map,
// character, route, landmarks, task and crossing in one readable frame.
function applyShotPose(name) {
  state.started = true;
  state.frozenShot = true;
  for (const place of LANDMARKS) state.revealed[place.id] = true;
  state.weather = { kind: "clear", strength: 0 };
  if (name === "cover") {
    state.timeOfDay = 0.36;
    state.questCompact = true;
    state.player.x = 1186;
    state.player.y = 1986;
    state.player.facing = 1;
    state.player.moving = true;
    state.player.walkPhase = 1.2;
    state.cart.x = 1120;
    state.cart.y = 1600;
    state.speed = 238;
    state.elapsed = 96;
    state.distanceTravelled = 18400;
    state.cameraLock = { centerX: 1000, centerY: 1500, scale: 0.58 };
  } else if (name === "crossing") {
    state.timeOfDay = 0.43;
    state.lit.windmill = true;
    state.lit.pine = true;
    state.mode = "skiff";
    state.skiff.x = 2905;
    state.skiff.y = 1652;
    state.skiff.facing = 1;
    state.skiff.moving = true;
    state.player.x = state.skiff.x;
    state.player.y = state.skiff.y;
    state.player.facing = 1;
    state.player.moving = true;
    state.speed = 392;
    state.elapsed = 402;
    state.distanceTravelled = 61200;
    state.pagesTaken = state.pagesTaken.map((taken, index) => index < 5);
    state.waypoint = { x: 3340, y: 1580 };
    state.cameraLock = { centerX: 2630, centerY: 1560, scale: 0.66 };
  } else if (name === "map") {
    state.timeOfDay = 0.38;
    state.lit.windmill = true;
    state.lit.pine = true;
    state.lit.ruins = true;
    state.player.x = 2260;
    state.player.y = 1240;
    state.mapOpen = true;
    state.elapsed = 655;
    state.distanceTravelled = 98400;
    state.pagesTaken = state.pagesTaken.map((taken, index) => index < 8);
    state.waypoint = { x: 3340, y: 1580 };
  } else if (name === "beacon") {
    state.timeOfDay = 0.735;
    state.lit.windmill = true;
    state.lit.pine = true;
    state.lit.ruins = true;
    state.lit.lighthouse = true;
    state.player.x = 2996;
    state.player.y = 472;
    state.player.facing = 1;
    const pilgrim = state.folk.find((person) => person.id === "snow");
    if (pilgrim) {
      pilgrim.x = 2910;
      pilgrim.y = 540;
    }
    state.lighting = { id: "shrine", progress: 0.74 };
    state.elapsed = 918;
    state.distanceTravelled = 141000;
    state.pagesTaken = state.pagesTaken.map((taken, index) => index < 10);
    state.cameraLock = { centerX: 3070, centerY: 430, scale: 0.86 };
    state.prompt = "Hold E — relight the Snow Shrine beacon";
  }
  state.darkness = 1 - daylightAt(state.timeOfDay);
  updatePrompt();
  if (name === "beacon") state.prompt = "Hold E — relight the Snow Shrine beacon";
}

// ------------------------------------------------------------------ main loop
let lastTimestamp = performance.now();
function frame(timestamp) {
  const delta = Math.min(0.05, (timestamp - lastTimestamp) / 1000);
  lastTimestamp = timestamp;
  const time = timestamp / 1000;

  const playing = state.started && !state.paused && !state.helpOpen && !state.won && !state.frozenShot;
  if (playing) {
    state.elapsed += delta;
    state.timeOfDay = (state.timeOfDay + delta / DAY_SECONDS) % 1;
    state.weather = weatherAt(state.elapsed);
    if (!state.mapOpen) {
      updateMovement(delta);
      updateFolk(delta);
      updateBeaconLighting(delta);
      updatePages();
      updateWin();
    }
    updatePrompt();
    audio.updateAmbient(delta, state.weather.kind === "rain");
  }
  if (!state.frozenShot) state.darkness = 1 - daylightAt(state.timeOfDay);

  const view = cameraView();
  ctx.clearRect(0, 0, SCREEN.width, SCREEN.height);
  drawWorld(ctx, state, assets, view, time);
  drawAtmosphere(ctx, state, view, time, SCREEN.width, SCREEN.height);
  if (state.started) {
    drawQuestPanel(ctx, state, time);
    drawMinimap(ctx, state, assets.terrain, time);
    drawStatusBar(ctx, state);
    drawPrompt(ctx, state);
    drawToast(ctx, state);
    drawDialogue(ctx, state);
  }
  if (state.mapOpen) drawFullMap(ctx, state, assets.terrain, time);
  if (state.helpOpen) drawHelpOverlay(ctx);
  if (state.paused) drawPauseOverlay(ctx);
  if (state.won) drawWinScreen(ctx, state);
  if (!state.started) drawTitleScreen(ctx, state, time);

  requestAnimationFrame(frame);
}

const shotName = new URLSearchParams(window.location.search).get("shot");
if (shotName) applyShotPose(shotName);
requestAnimationFrame(frame);

// A small read-only handle so automated play-tests can verify every control
// really changed the game, and place Wren beside an objective when a full
// hand-driven crossing would take minutes. All rules still run for real.
window.__emberfall = {
  snapshot() {
    const task = activeTask(state);
    return {
      started: state.started,
      won: state.won,
      paused: state.paused,
      helpOpen: state.helpOpen,
      mapOpen: state.mapOpen,
      questCompact: state.questCompact,
      muted: state.muted,
      mode: state.mode,
      x: Math.round(state.player.x),
      y: Math.round(state.player.y),
      speed: Math.round(state.speed),
      stamina: Number(state.stamina.toFixed(3)),
      lit: litCount(state),
      task: task.id,
      dialogue: state.dialogue ? state.dialogue.name : null,
      waypoint: state.waypoint
        ? { x: Math.round(state.waypoint.x), y: Math.round(state.waypoint.y) }
        : null,
      pages: state.pagesTaken.filter(Boolean).length,
      prompt: state.prompt,
      nearestFolk: (() => {
        const near = nearestFolk();
        return near.person
          ? { name: near.person.name, distance: Math.round(near.distance), x: Math.round(near.person.x), y: Math.round(near.person.y) }
          : null;
      })(),
      lighting: state.lighting
        ? { id: state.lighting.id, progress: Number(state.lighting.progress.toFixed(3)) }
        : null,
    };
  },
  place(x, y) {
    state.player.x = x;
    state.player.y = y;
    state.velocity = { x: 0, y: 0 };
  },
  placeNearBeacon(id) {
    const beacon = BEACONS.find((entry) => entry.id === id);
    if (!beacon) return false;
    state.mode = "foot";
    state.player.x = beacon.bowlX - 64;
    state.player.y = beacon.bowlY + 30;
    state.velocity = { x: 0, y: 0 };
    return true;
  },
  placeNearVehicle(kind) {
    state.mode = "foot";
    const vehicle = kind === "cart" ? state.cart : state.skiff;
    const shore = nearestLand(vehicle.x - 70, vehicle.y + 40);
    state.player.x = shore.x;
    state.player.y = shore.y;
    state.velocity = { x: 0, y: 0 };
    return { x: Math.round(state.player.x), y: Math.round(state.player.y) };
  },
};
