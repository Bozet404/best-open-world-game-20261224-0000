// hud-minimap.js — everything Emberfall Atlas draws over the world: the
// quest panel with its task arrow, the always-on minimap, the full atlas
// map with clickable waypoints, the travel status bar, and the title, help,
// pause, dialogue and victory screens.

import { WORLD, LANDMARKS, SAIL_ROUTE, landmarkById, distance } from "./atlas-world.js";
import { BEACONS, activeTask, litCount, formatClock, atlasGrade, compassWord } from "./route-and-quests.js";
import { dayPhaseName } from "./audio-and-weather.js";

export const SCREEN = { width: 1280, height: 720 };
export const SOUND_BUTTON = { x: 1172, y: 648, w: 92, h: 52 };
export const START_BUTTON = { x: 490, y: 520, w: 300, h: 68 };
export const FULL_MAP = { x: 140, y: 40, w: 1000, h: 640 };

function panel(ctx, x, y, w, h, fill) {
  ctx.save();
  ctx.fillStyle = fill || "rgba(20,38,28,0.86)";
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 14);
  ctx.fill();
  ctx.strokeStyle = "rgba(255,233,168,0.75)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function wrapText(ctx, text, x, y, maxWidth, lineHeight) {
  const words = text.split(" ");
  let line = "";
  let cursorY = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      ctx.fillText(line, x, cursorY);
      line = word;
      cursorY += lineHeight;
    } else {
      line = trial;
    }
  }
  if (line) ctx.fillText(line, x, cursorY);
  return cursorY + lineHeight;
}

function flameIcon(ctx, x, y, size, lit) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = lit ? "#ff8c2e" : "rgba(200,210,215,0.55)";
  ctx.beginPath();
  ctx.moveTo(-size * 0.55, size * 0.5);
  ctx.quadraticCurveTo(-size * 0.7, -size * 0.3, 0, -size);
  ctx.quadraticCurveTo(size * 0.7, -size * 0.3, size * 0.55, size * 0.5);
  ctx.quadraticCurveTo(0, size * 0.85, -size * 0.55, size * 0.5);
  ctx.fill();
  if (lit) {
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath();
    ctx.moveTo(-size * 0.28, size * 0.5);
    ctx.quadraticCurveTo(-size * 0.3, -size * 0.1, 0, -size * 0.45);
    ctx.quadraticCurveTo(size * 0.3, -size * 0.1, size * 0.28, size * 0.5);
    ctx.fill();
  }
  ctx.restore();
}

// --------------------------------------------------------------- quest panel
export function drawQuestPanel(ctx, state, time) {
  const task = activeTask(state);
  const taskDistance = Math.round(distance(state.player.x, state.player.y, task.x, task.y) / 10);
  const angle = Math.atan2(task.y - state.player.y, task.x - state.player.x);
  if (state.questCompact) {
    panel(ctx, 16, 16, 430, 54);
    ctx.fillStyle = "#ffd76a";
    ctx.font = "bold 19px Georgia, serif";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`◆ ${task.title}`, 32, 36);
    ctx.fillStyle = "#fff7e0";
    ctx.font = "17px Georgia, serif";
    ctx.fillText(`${taskDistance} m ${compassWord(angle)}  ·  Q for detail`, 32, 58);
    return;
  }
  panel(ctx, 16, 16, 402, 196);
  ctx.textAlign = "left";
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = "#ffb347";
  ctx.font = "bold 15px Georgia, serif";
  ctx.fillText("EMBERFALL ATLAS — THE TASK", 34, 44);
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 25px Georgia, serif";
  const afterTitle = wrapText(ctx, task.title, 34, 76, 330, 29);
  ctx.font = "17px Georgia, serif";
  ctx.fillStyle = "#e8dfc4";
  wrapText(ctx, task.detail, 34, afterTitle + 2, 330, 21);
  // Direction arrow and distance to the task.
  ctx.save();
  ctx.translate(374, 82);
  ctx.rotate(angle);
  ctx.fillStyle = "#ffd76a";
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(-12, -11);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-12, 11);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = "#ffd76a";
  ctx.font = "bold 18px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(`${taskDistance} m`, 374, 122);
  ctx.font = "14px Georgia, serif";
  ctx.fillText(compassWord(angle), 374, 142);
  // Beacon flames and atlas pages along the panel foot.
  ctx.textAlign = "left";
  BEACONS.forEach((beacon, index) => {
    flameIcon(ctx, 48 + index * 34, 182, 13, state.lit[beacon.id]);
  });
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillText(`${litCount(state)}/5 beacons`, 222, 189);
  const pages = state.pagesTaken.filter(Boolean).length;
  ctx.font = "bold 16px Georgia, serif";
  ctx.fillText(`▤ ${pages}/12`, 348, 189);
  void time;
}

// ------------------------------------------------------------------- minimap
function mapPoint(rect, x, y) {
  return {
    x: rect.x + (x / WORLD.width) * rect.w,
    y: rect.y + (y / WORLD.height) * rect.h,
  };
}

export function drawMinimap(ctx, state, terrain, time) {
  const rect = { x: 992, y: 16, w: 272, h: 182 };
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.clip();
  ctx.drawImage(terrain, rect.x, rect.y, rect.w, rect.h);
  ctx.fillStyle = "rgba(255,247,224,0.10)";
  ctx.fillRect(rect.x, rect.y, rect.w, rect.h);
  const task = activeTask(state);
  // Dashed route line from Wren to the task.
  const from = mapPoint(rect, state.player.x, state.player.y);
  const to = mapPoint(rect, task.x, task.y);
  ctx.strokeStyle = "rgba(255,140,46,0.95)";
  ctx.lineWidth = 2.5;
  ctx.setLineDash([6, 5]);
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  ctx.stroke();
  ctx.setLineDash([]);
  for (const place of LANDMARKS) {
    if (!state.revealed[place.id]) continue;
    const point = mapPoint(rect, place.x, place.y);
    ctx.fillStyle = place.beacon ? (state.lit[place.id] ? "#ff8c2e" : "#5a6a72") : "#fff7e0";
    ctx.beginPath();
    ctx.arc(point.x, point.y, place.beacon ? 4.5 : 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(20,38,28,0.8)";
    ctx.lineWidth = 1.2;
    ctx.stroke();
  }
  if (state.waypoint) {
    const point = mapPoint(rect, state.waypoint.x, state.waypoint.y);
    ctx.fillStyle = "#6a4fd0";
    ctx.beginPath();
    ctx.moveTo(point.x, point.y - 8);
    ctx.lineTo(point.x + 6, point.y + 4);
    ctx.lineTo(point.x - 6, point.y + 4);
    ctx.closePath();
    ctx.fill();
  }
  // Pulsing task diamond and Wren's arrow.
  const pulse = 6 + Math.sin(time * 5) * 1.8;
  ctx.fillStyle = "#ffd76a";
  ctx.save();
  ctx.translate(to.x, to.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-pulse / 1.4, -pulse / 1.4, pulse * 1.42, pulse * 1.42);
  ctx.restore();
  ctx.save();
  ctx.translate(from.x, from.y);
  ctx.rotate(state.player.angle || 0);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#177e89";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(9, 0);
  ctx.lineTo(-6, -6);
  ctx.lineTo(-3, 0);
  ctx.lineTo(-6, 6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.restore();
  ctx.strokeStyle = "rgba(255,233,168,0.9)";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 12);
  ctx.stroke();
  ctx.fillStyle = "rgba(20,38,28,0.86)";
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y + rect.h - 26, 136, 26, 8);
  ctx.fill();
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 14px Georgia, serif";
  ctx.textAlign = "left";
  ctx.fillText("VALLEY MAP · M", rect.x + 9, rect.y + rect.h - 8);
}

// ------------------------------------------------------------------ full map
export function drawFullMap(ctx, state, terrain, time) {
  ctx.fillStyle = "rgba(12,24,18,0.72)";
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  const rect = FULL_MAP;
  // Parchment frame.
  ctx.fillStyle = "#f3e2c2";
  ctx.beginPath();
  ctx.roundRect(rect.x - 16, rect.y - 16, rect.w + 32, rect.h + 32, 18);
  ctx.fill();
  ctx.strokeStyle = "#8a5a33";
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.w, rect.h, 10);
  ctx.clip();
  ctx.drawImage(terrain, rect.x, rect.y, rect.w, rect.h);
  // The dashed sailing route across the lake.
  ctx.strokeStyle = "rgba(255,255,255,0.9)";
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  SAIL_ROUTE.forEach(([x, y], index) => {
    const point = mapPoint(rect, x, y);
    if (index === 0) ctx.moveTo(point.x, point.y);
    else ctx.lineTo(point.x, point.y);
  });
  ctx.stroke();
  ctx.setLineDash([]);
  // Ember lines join every lit beacon back to the map tower: the atlas
  // visibly re-knits itself as the task chain advances.
  const tower = landmarkById("tower");
  const towerPoint = mapPoint(rect, tower.x, tower.y);
  ctx.strokeStyle = "rgba(255,140,46,0.85)";
  ctx.lineWidth = 3.5;
  for (const beacon of BEACONS) {
    if (!state.lit[beacon.id]) continue;
    const point = mapPoint(rect, beacon.x, beacon.y);
    ctx.beginPath();
    ctx.moveTo(towerPoint.x, towerPoint.y);
    ctx.quadraticCurveTo((towerPoint.x + point.x) / 2, Math.min(towerPoint.y, point.y) - 36, point.x, point.y);
    ctx.stroke();
  }
  ctx.restore();

  // Landmark names and beacon flames.
  ctx.textAlign = "center";
  for (const place of LANDMARKS) {
    const point = mapPoint(rect, place.x, place.y);
    if (place.beacon) flameIcon(ctx, point.x, point.y - 4, 13, state.lit[place.id]);
    else {
      ctx.fillStyle = "#33402c";
      ctx.beginPath();
      ctx.arc(point.x, point.y, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff7e0";
      ctx.beginPath();
      ctx.arc(point.x, point.y, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    const label = state.revealed[place.id] ? place.name : "? ? ?";
    ctx.font = "bold 19px Georgia, serif";
    const width = ctx.measureText(label).width + 18;
    ctx.fillStyle = state.revealed[place.id] ? "rgba(255,247,224,0.94)" : "rgba(120,125,120,0.85)";
    ctx.beginPath();
    ctx.roundRect(point.x - width / 2, point.y + 8, width, 27, 13);
    ctx.fill();
    ctx.fillStyle = "#33402c";
    ctx.fillText(label, point.x, point.y + 28);
  }
  // Task diamond, waypoint and Wren.
  const task = activeTask(state);
  const taskPoint = mapPoint(rect, task.x, task.y);
  const pulse = 13 + Math.sin(time * 5) * 3;
  ctx.fillStyle = "#ff8c2e";
  ctx.save();
  ctx.translate(taskPoint.x, taskPoint.y);
  ctx.rotate(Math.PI / 4);
  ctx.fillRect(-pulse / 1.4, -pulse / 1.4, pulse * 1.42, pulse * 1.42);
  ctx.restore();
  if (state.waypoint) {
    const point = mapPoint(rect, state.waypoint.x, state.waypoint.y);
    ctx.strokeStyle = "#6a4fd0";
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(point.x, point.y, 15, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#6a4fd0";
    ctx.beginPath();
    ctx.moveTo(point.x, point.y - 34);
    ctx.lineTo(point.x + 10, point.y - 14);
    ctx.lineTo(point.x - 10, point.y - 14);
    ctx.closePath();
    ctx.fill();
  }
  const playerPoint = mapPoint(rect, state.player.x, state.player.y);
  ctx.save();
  ctx.translate(playerPoint.x, playerPoint.y);
  ctx.rotate(state.player.angle || 0);
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#177e89";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(15, 0);
  ctx.lineTo(-10, -9);
  ctx.lineTo(-5, 0);
  ctx.lineTo(-10, 9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = "#177e89";
  ctx.font = "bold 17px Georgia, serif";
  ctx.fillText("WREN", playerPoint.x, playerPoint.y - 22);

  // Title strip and legend under the parchment.
  panel(ctx, 330, 668, 620, 40);
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 18px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText("THE EMBERFALL ATLAS — click to set a waypoint · M to close", 640, 694);
}

export function fullMapClickToWorld(screenX, screenY) {
  const rect = FULL_MAP;
  if (screenX < rect.x || screenX > rect.x + rect.w || screenY < rect.y || screenY > rect.y + rect.h) {
    return null;
  }
  return {
    x: ((screenX - rect.x) / rect.w) * WORLD.width,
    y: ((screenY - rect.y) / rect.h) * WORLD.height,
  };
}

// --------------------------------------------------------------- status bar
const MODE_LABELS = {
  foot: "ON FOOT",
  cart: "SAIL-CART",
  skiff: "SKIFF",
};

export function drawStatusBar(ctx, state) {
  panel(ctx, 16, 604, 470, 100);
  ctx.textAlign = "left";
  ctx.fillStyle = "#ffb347";
  ctx.font = "bold 14px Georgia, serif";
  ctx.fillText("HOW WREN TRAVELS", 34, 630);
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 27px Georgia, serif";
  const speed = Math.round(state.speed / 10);
  ctx.fillText(`${MODE_LABELS[state.mode]}  ·  ${speed} m/s`, 34, 662);
  // Stamina bar (sprint on foot, sail trim in the cart).
  ctx.fillStyle = "rgba(255,247,224,0.25)";
  ctx.beginPath();
  ctx.roundRect(34, 676, 210, 13, 6);
  ctx.fill();
  ctx.fillStyle = state.stamina > 0.25 ? "#7ac74f" : "#e85d75";
  ctx.beginPath();
  ctx.roundRect(34, 676, 210 * Math.max(0, Math.min(1, state.stamina)), 13, 6);
  ctx.fill();
  ctx.fillStyle = "#e8dfc4";
  ctx.font = "15px Georgia, serif";
  ctx.fillText("stamina · Shift", 254, 688);
  // Time of day, weather and journey counters.
  const phase = dayPhaseName(state.timeOfDay);
  const weatherWord = state.weather.kind === "rain" ? "rain — roads slick"
    : state.weather.kind === "grey" ? "grey skies" : "clear skies";
  ctx.font = "bold 18px Georgia, serif";
  ctx.fillStyle = "#fff7e0";
  ctx.fillText(`${phase} · ${weatherWord}`, 316, 640);
  ctx.font = "15px Georgia, serif";
  ctx.fillStyle = "#e8dfc4";
  ctx.fillText(`${formatClock(state.elapsed)} · ${(state.distanceTravelled / 1000).toFixed(1)} km`, 316, 664);

  // Controls hint and the clickable sound button.
  panel(ctx, 742, 648, 414, 52);
  ctx.fillStyle = "#e8dfc4";
  ctx.font = "16px Georgia, serif";
  ctx.fillText("WASD move · E talk / hold to light · F vehicle · H help", 760, 680);
  panel(ctx, SOUND_BUTTON.x, SOUND_BUTTON.y, SOUND_BUTTON.w, SOUND_BUTTON.h,
    state.muted ? "rgba(90,40,40,0.9)" : "rgba(20,38,28,0.86)");
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 19px Georgia, serif";
  ctx.textAlign = "center";
  ctx.fillText(state.muted ? "🔇 OFF" : "🔊 ON", SOUND_BUTTON.x + SOUND_BUTTON.w / 2, SOUND_BUTTON.y + 33);
  ctx.textAlign = "left";
}

export function drawPrompt(ctx, state) {
  if (!state.prompt) return;
  ctx.font = "bold 21px Georgia, serif";
  const width = ctx.measureText(state.prompt).width + 44;
  panel(ctx, 640 - width / 2, 540, width, 46, "rgba(255,247,224,0.95)");
  ctx.fillStyle = "#33402c";
  ctx.textAlign = "center";
  ctx.fillText(state.prompt, 640, 570);
  ctx.textAlign = "left";
}

export function drawToast(ctx, state) {
  if (!state.toast || state.toastUntil <= state.elapsed) return;
  ctx.font = "bold 23px Georgia, serif";
  const width = ctx.measureText(state.toast).width + 52;
  panel(ctx, 640 - width / 2, 226, width, 52, "rgba(122,58,10,0.92)");
  ctx.fillStyle = "#fff7e0";
  ctx.textAlign = "center";
  ctx.fillText(state.toast, 640, 260);
  ctx.textAlign = "left";
}

// ------------------------------------------------------------------- screens
export function drawTitleScreen(ctx, state, time) {
  ctx.fillStyle = "rgba(14,30,22,0.45)";
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  panel(ctx, 290, 62, 700, 438, "rgba(20,38,28,0.92)");
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffb347";
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText("THE FLOODED VALLEY · ONE MAP · FIVE DARK BEACONS", 640, 112);
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 72px Georgia, serif";
  ctx.fillText("EMBERFALL", 640, 182);
  ctx.fillText("ATLAS", 640, 254);
  BEACONS.forEach((beacon, index) => {
    flameIcon(ctx, 520 + index * 60, 300, 17, state.lit[beacon.id]);
  });
  ctx.font = "21px Georgia, serif";
  ctx.fillStyle = "#e8dfc4";
  wrapText(ctx,
    "You are Wren, courier-cartographer. Cross the valley on foot, by sail-cart and by skiff; relight the five beacons in any order, then bring the finished atlas home to the Map Tower.",
    380, 348, 520, 28);
  ctx.font = "18px Georgia, serif";
  ctx.fillStyle = "#cfe0bd";
  ctx.fillText("WASD / arrows move · Shift sprint · E talk & hold to light · F vehicle", 640, 452);
  ctx.fillText("M full map (click = waypoint) · Q quest · H help · P pause · R restart", 640, 480);
  const pulse = 1 + Math.sin(time * 4) * 0.02;
  ctx.save();
  ctx.translate(640, START_BUTTON.y + START_BUTTON.h / 2);
  ctx.scale(pulse, pulse);
  ctx.fillStyle = "#ff8c2e";
  ctx.beginPath();
  ctx.roundRect(-START_BUTTON.w / 2, -START_BUTTON.h / 2, START_BUTTON.w, START_BUTTON.h, 16);
  ctx.fill();
  ctx.strokeStyle = "#fff7e0";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "bold 30px Georgia, serif";
  ctx.fillText("▶  START THE ROUTE", 0, 11);
  ctx.restore();
  ctx.textAlign = "left";
}

const HELP_ROWS = [
  ["W A S D / arrows", "walk, drive the sail-cart, sail the skiff"],
  ["Shift", "sprint on foot (drains stamina)"],
  ["E", "talk to valley folk · pick up atlas pages"],
  ["Hold E", "beside a dark beacon, until the ring fills"],
  ["F", "climb into / out of the sail-cart and the skiff"],
  ["M", "open or close the full atlas map"],
  ["Mouse click on map", "drop a waypoint marker for the HUD"],
  ["Q", "quest panel: full or compact"],
  ["H", "this help overlay"],
  ["P or Esc", "pause / resume"],
  ["R", "restart the whole route"],
  ["Sound button", "mute or unmute (bottom right, clickable)"],
];

export function drawHelpOverlay(ctx) {
  ctx.fillStyle = "rgba(12,24,18,0.66)";
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  panel(ctx, 300, 74, 680, 560, "rgba(20,38,28,0.95)");
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 38px Georgia, serif";
  ctx.fillText("How to cross the valley", 640, 132);
  ctx.textAlign = "left";
  HELP_ROWS.forEach(([key, meaning], index) => {
    const y = 182 + index * 36;
    ctx.fillStyle = "#ffd76a";
    ctx.font = "bold 20px Georgia, serif";
    ctx.fillText(key, 356, y);
    ctx.fillStyle = "#e8dfc4";
    ctx.font = "20px Georgia, serif";
    ctx.fillText(meaning, 590, y);
  });
  ctx.textAlign = "center";
  ctx.fillStyle = "#cfe0bd";
  ctx.font = "18px Georgia, serif";
  ctx.fillText("Rain slicks the dirt roads. Night is dark — your lantern and lit beacons light the way.  H to close.", 640, 612);
  ctx.textAlign = "left";
}

export function drawPauseOverlay(ctx) {
  ctx.fillStyle = "rgba(12,24,18,0.55)";
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  panel(ctx, 440, 252, 400, 196, "rgba(20,38,28,0.94)");
  ctx.textAlign = "center";
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 46px Georgia, serif";
  ctx.fillText("PAUSED", 640, 326);
  ctx.font = "20px Georgia, serif";
  ctx.fillStyle = "#e8dfc4";
  ctx.fillText("P or Esc to resume · R to restart", 640, 372);
  ctx.fillText("The valley waits, Wren.", 640, 404);
  ctx.textAlign = "left";
}

export function drawDialogue(ctx, state) {
  if (!state.dialogue) return;
  panel(ctx, 240, 470, 800, 128, "rgba(255,247,224,0.97)");
  ctx.textAlign = "left";
  ctx.fillStyle = "#b4552d";
  ctx.font = "bold 21px Georgia, serif";
  ctx.fillText(state.dialogue.name, 272, 508);
  ctx.fillStyle = "#33402c";
  ctx.font = "20px Georgia, serif";
  wrapText(ctx, state.dialogue.line, 272, 538, 736, 26);
  ctx.fillStyle = "#8a7a55";
  ctx.font = "15px Georgia, serif";
  ctx.fillText("E to close", 950, 586);
}

export function drawWinScreen(ctx, state) {
  ctx.fillStyle = "rgba(14,30,22,0.5)";
  ctx.fillRect(0, 0, SCREEN.width, SCREEN.height);
  panel(ctx, 330, 96, 620, 500, "rgba(20,38,28,0.94)");
  ctx.textAlign = "center";
  ctx.fillStyle = "#ffb347";
  ctx.font = "bold 20px Georgia, serif";
  ctx.fillText("THE ATLAS IS WHOLE AGAIN", 640, 152);
  ctx.fillStyle = "#fff7e0";
  ctx.font = "bold 58px Georgia, serif";
  ctx.fillText("VALLEY RELIT!", 640, 216);
  BEACONS.forEach((beacon, index) => {
    flameIcon(ctx, 520 + index * 60, 262, 18, true);
    void beacon;
  });
  const grade = atlasGrade(state);
  const pages = state.pagesTaken.filter(Boolean).length;
  ctx.font = "23px Georgia, serif";
  ctx.fillStyle = "#e8dfc4";
  ctx.fillText(`Route time  ${formatClock(state.elapsed)}`, 640, 330);
  ctx.fillText(`Distance travelled  ${(state.distanceTravelled / 1000).toFixed(2)} km`, 640, 368);
  ctx.fillText(`Beacons relit  5 / 5   ·   Atlas pages  ${pages} / 12`, 640, 406);
  ctx.fillStyle = "#ffd76a";
  ctx.font = "bold 84px Georgia, serif";
  ctx.fillText(grade.letter, 640, 506);
  ctx.font = "bold 24px Georgia, serif";
  ctx.fillText(grade.title, 640, 540);
  ctx.fillStyle = "#cfe0bd";
  ctx.font = "19px Georgia, serif";
  ctx.fillText("Press R to run the route again", 640, 578);
  ctx.textAlign = "left";
}
