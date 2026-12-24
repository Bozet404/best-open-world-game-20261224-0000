// render-valley.js — all of Emberfall Atlas's drawing: the pre-rendered
// valley terrain (grass, snow, terraces, river, lake, roads, bridges), the
// landmark structures, trees and houses, Wren the courier, the valley folk,
// the sail-cart and skiff, beacon flames, labels, rain and night light.

import {
  WORLD, LANDMARKS, RIVER, LAKE, BRIDGES, ROADS, MARKET_STALLS,
  seededRandom, distance,
} from "./atlas-world.js";
import { BEACONS } from "./route-and-quests.js";

const FLOWER_COLORS = ["#e85d75", "#f2c14e", "#ffffff", "#b388eb"];

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function strokePolyline(ctx, points, width, color, dash) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.setLineDash(dash || []);
  ctx.beginPath();
  ctx.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i][0], points[i][1]);
  ctx.stroke();
  ctx.setLineDash([]);
}

// ------------------------------------------------------------- terrain bake
// The whole 3600x2400 valley is painted once onto an offscreen canvas; each
// frame then blits the camera's slice, which keeps the game fast and lets
// the minimap and full map reuse the same painting as a real map.
export function bakeTerrain(details) {
  const canvas = document.createElement("canvas");
  canvas.width = WORLD.width;
  canvas.height = WORLD.height;
  const ctx = canvas.getContext("2d");
  const random = seededRandom(99173);

  // Meadow base with soft patchwork.
  const meadow = ctx.createLinearGradient(0, 0, WORLD.width, WORLD.height);
  meadow.addColorStop(0, "#79b657");
  meadow.addColorStop(0.5, "#8fc463");
  meadow.addColorStop(1, "#74ad52");
  ctx.fillStyle = meadow;
  ctx.fillRect(0, 0, WORLD.width, WORLD.height);
  const patchColors = ["#86bd5c", "#93c96a", "#7ab354", "#a4cf74", "#6ea64c"];
  for (let i = 0; i < 420; i += 1) {
    ellipse(ctx, random() * WORLD.width, random() * WORLD.height,
      90 + random() * 260, 60 + random() * 170, patchColors[Math.floor(random() * patchColors.length)]);
  }

  // Crop fields near the terraces and market.
  const fieldColors = ["#e3c46a", "#cfe08a", "#e8d28a", "#b7d977"];
  for (let i = 0; i < 26; i += 1) {
    const nearTerraces = i < 15;
    const x = nearTerraces ? 980 + random() * 640 : 620 + random() * 900;
    const y = nearTerraces ? 760 + random() * 640 : 1620 + random() * 420;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate((random() - 0.5) * 0.5);
    ctx.fillStyle = fieldColors[Math.floor(random() * fieldColors.length)];
    ctx.fillRect(-120, -64, 240, 128);
    ctx.strokeStyle = "rgba(120,90,40,0.35)";
    ctx.lineWidth = 3;
    for (let row = -48; row <= 48; row += 16) {
      ctx.beginPath();
      ctx.moveTo(-120, row);
      ctx.lineTo(120, row);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Terraced bands stepping down toward the river.
  for (let band = 0; band < 7; band += 1) {
    ctx.strokeStyle = band % 2 ? "#a8d46e" : "#e6cf7e";
    ctx.lineWidth = 34;
    ctx.beginPath();
    ctx.arc(1280, 1080, 130 + band * 52, Math.PI * 0.15, Math.PI * 1.25);
    ctx.stroke();
  }

  // Snowfields and mountain shoulders in the north-east.
  const snow = ctx.createLinearGradient(2400, 0, WORLD.width, 700);
  snow.addColorStop(0, "rgba(240,248,255,0)");
  snow.addColorStop(0.45, "rgba(240,248,255,0.85)");
  snow.addColorStop(1, "#f4faff");
  ctx.fillStyle = snow;
  ctx.beginPath();
  ctx.moveTo(2380, 0);
  ctx.lineTo(WORLD.width, 0);
  ctx.lineTo(WORLD.width, 760);
  ctx.lineTo(3150, 620);
  ctx.lineTo(2720, 520);
  ctx.lineTo(2480, 300);
  ctx.closePath();
  ctx.fill();
  for (let i = 0; i < 16; i += 1) {
    const x = 2620 + random() * 900;
    const y = 60 + random() * 480;
    const size = 90 + random() * 150;
    ctx.fillStyle = "#8fa3b8";
    ctx.beginPath();
    ctx.moveTo(x - size, y + size * 0.7);
    ctx.lineTo(x, y - size);
    ctx.lineTo(x + size, y + size * 0.7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.moveTo(x - size * 0.34, y - size * 0.42);
    ctx.lineTo(x, y - size);
    ctx.lineTo(x + size * 0.34, y - size * 0.42);
    ctx.lineTo(x + size * 0.12, y - size * 0.3);
    ctx.lineTo(x, y - size * 0.44);
    ctx.lineTo(x - size * 0.14, y - size * 0.3);
    ctx.closePath();
    ctx.fill();
  }

  // Sandy banks, then the water itself.
  strokePolyline(ctx, RIVER, 226, "#e8d29a");
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx + 46, LAKE.ry + 40, "#e8d29a");
  const lakeGradient = ctx.createRadialGradient(LAKE.x - 140, LAKE.y - 110, 80, LAKE.x, LAKE.y, LAKE.rx);
  lakeGradient.addColorStop(0, "#5fc4d8");
  lakeGradient.addColorStop(0.65, "#2f9ec4");
  lakeGradient.addColorStop(1, "#1f7fae");
  ellipse(ctx, LAKE.x, LAKE.y, LAKE.rx, LAKE.ry, lakeGradient);
  strokePolyline(ctx, RIVER, 176, "#35a6c9");
  strokePolyline(ctx, RIVER, 120, "#4db8d6");
  // Water sparkle.
  ctx.fillStyle = "rgba(255,255,255,0.5)";
  for (let i = 0; i < 240; i += 1) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random());
    const x = LAKE.x + Math.cos(angle) * LAKE.rx * radius;
    const y = LAKE.y + Math.sin(angle) * LAKE.ry * radius;
    ctx.fillRect(x, y, 14 + random() * 26, 3);
  }
  for (let i = 0; i < 90; i += 1) {
    const segment = Math.floor(random() * (RIVER.length - 1));
    const t = random();
    const x = RIVER[segment][0] + (RIVER[segment + 1][0] - RIVER[segment][0]) * t + (random() - 0.5) * 90;
    const y = RIVER[segment][1] + (RIVER[segment + 1][1] - RIVER[segment][1]) * t + (random() - 0.5) * 90;
    ctx.fillRect(x, y, 12 + random() * 22, 3);
  }

  // Town plazas and landmark grounds.
  ellipse(ctx, 980, 1960, 300, 215, "#e2c491");
  ellipse(ctx, 2520, 2130, 255, 180, "#dfc08c");
  ellipse(ctx, 2380, 1330, 245, 175, "#dfc08c");
  ellipse(ctx, 470, 2020, 190, 150, "#e6cc9c");
  ellipse(ctx, 2380, 600, 250, 185, "#cfc4a8");
  ellipse(ctx, 600, 1280, 210, 160, "#9cc96a");
  ellipse(ctx, 620, 560, 190, 150, "#6ea653");

  // Dirt roads: dark edge, pale centre, dashed middle line — the route.
  for (const road of ROADS) strokePolyline(ctx, road, 62, "#b98d55");
  for (const road of ROADS) strokePolyline(ctx, road, 48, "#e0bd82");
  for (const road of ROADS) strokePolyline(ctx, road, 5, "rgba(146,104,58,0.65)", [26, 30]);

  // Bridges: plank decks with rails over the river crossings.
  for (const bridge of BRIDGES) {
    ctx.save();
    ctx.translate(bridge.x, bridge.y);
    ctx.rotate(bridge.angle);
    ctx.fillStyle = "#8a5a33";
    ctx.fillRect(-150, -42, 300, 84);
    ctx.fillStyle = "#a9743f";
    for (let plank = -144; plank < 150; plank += 24) ctx.fillRect(plank, -40, 18, 80);
    ctx.fillStyle = "#6e4525";
    ctx.fillRect(-150, -50, 300, 10);
    ctx.fillRect(-150, 40, 300, 10);
    for (let post = -140; post <= 140; post += 40) {
      ctx.fillRect(post, -56, 9, 20);
      ctx.fillRect(post, 36, 9, 20);
    }
    ctx.restore();
  }

  // Docks reaching into the lake.
  const docks = [[2440, 1406, 0.35], [2560, 2022, -0.5], [3330, 1586, Math.PI]];
  for (const [x, y, angle] of docks) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = "#8a5a33";
    ctx.fillRect(0, -22, 190, 44);
    ctx.fillStyle = "#a9743f";
    for (let plank = 6; plank < 190; plank += 26) ctx.fillRect(plank, -20, 19, 40);
    ctx.restore();
  }

  // Flowers, rocks and shoreline reeds.
  for (const flower of details.flowers) {
    ctx.fillStyle = FLOWER_COLORS[flower.hue];
    ctx.beginPath();
    ctx.arc(flower.x, flower.y, flower.size, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const rock of details.rocks) {
    ctx.save();
    ctx.translate(rock.x, rock.y);
    ctx.rotate(rock.angle);
    ctx.fillStyle = "#9aa5a1";
    ctx.beginPath();
    ctx.ellipse(0, 0, rock.size, rock.size * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#b7c0bb";
    ctx.beginPath();
    ctx.ellipse(-rock.size * 0.25, -rock.size * 0.22, rock.size * 0.5, rock.size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.strokeStyle = "#4e8c4a";
  ctx.lineWidth = 3;
  for (const reed of details.reeds) {
    ctx.beginPath();
    ctx.moveTo(reed.x, reed.y);
    ctx.quadraticCurveTo(reed.x + reed.lean * 14, reed.y - reed.size * 0.6, reed.x + reed.lean * 22, reed.y - reed.size);
    ctx.stroke();
  }
  return canvas;
}

// ------------------------------------------------------------------ buildings
export function drawHouse(ctx, house) {
  ctx.save();
  ctx.translate(house.x, house.y);
  ellipse(ctx, 6, house.h * 0.52, house.w * 0.58, 16, "rgba(40,60,30,0.28)");
  ctx.fillStyle = house.wall;
  ctx.fillRect(-house.w / 2, -house.h / 2, house.w, house.h);
  ctx.fillStyle = house.roof;
  ctx.beginPath();
  ctx.moveTo(-house.w / 2 - 12, -house.h / 2 + 4);
  ctx.lineTo(0, -house.h / 2 - 38);
  ctx.lineTo(house.w / 2 + 12, -house.h / 2 + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "rgba(0,0,0,0.16)";
  ctx.beginPath();
  ctx.moveTo(0, -house.h / 2 - 38);
  ctx.lineTo(house.w / 2 + 12, -house.h / 2 + 4);
  ctx.lineTo(0, -house.h / 2 + 4);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#6e4525";
  ctx.fillRect(-11, house.h / 2 - 36, 22, 36);
  ctx.fillStyle = "#ffe9a8";
  ctx.fillRect(-house.w / 2 + 12, -8, 16, 16);
  ctx.fillRect(house.w / 2 - 28, -8, 16, 16);
  ctx.strokeStyle = "#6e4525";
  ctx.lineWidth = 3;
  ctx.strokeRect(-house.w / 2 + 12, -8, 16, 16);
  ctx.strokeRect(house.w / 2 - 28, -8, 16, 16);
  ctx.restore();
}

export function drawStall(ctx, stall) {
  ctx.save();
  ctx.translate(stall.x, stall.y);
  ellipse(ctx, 4, 34, 58, 13, "rgba(40,60,30,0.28)");
  ctx.fillStyle = "#8a5a33";
  ctx.fillRect(-48, -6, 96, 38);
  ctx.fillStyle = "#f3e2c2";
  ctx.fillRect(-48, -14, 96, 12);
  for (let i = 0; i < 6; i += 1) {
    ctx.fillStyle = i % 2 ? "#ffffff" : stall.color;
    ctx.beginPath();
    ctx.moveTo(-58 + i * 20, -16);
    ctx.lineTo(-48 + i * 20, -52);
    ctx.lineTo(-28 + i * 20, -52);
    ctx.lineTo(-38 + i * 20, -16);
    ctx.closePath();
    ctx.fill();
  }
  const goods = ["#e85d75", "#f2c14e", "#7ac74f", "#e8873a"];
  for (let i = 0; i < 8; i += 1) {
    ctx.fillStyle = goods[i % goods.length];
    ctx.beginPath();
    ctx.arc(-36 + i * 11, 2 + (i % 2) * 9, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawTree(ctx, tree) {
  ctx.save();
  ctx.translate(tree.x, tree.y);
  ellipse(ctx, 5, 8, tree.size * 0.72, tree.size * 0.24, "rgba(40,60,30,0.30)");
  ctx.fillStyle = "#6e4525";
  ctx.fillRect(-4, -tree.size * 0.34, 8, tree.size * 0.42);
  if (tree.pine) {
    const greens = ["#2f6b3a", "#357a42", "#2a5f34"];
    for (let layer = 0; layer < 3; layer += 1) {
      const width = tree.size * (1.05 - layer * 0.26);
      const baseY = -tree.size * (0.22 + layer * 0.5);
      ctx.fillStyle = greens[(layer + Math.floor(tree.shade * 3)) % 3];
      ctx.beginPath();
      ctx.moveTo(-width / 2, baseY);
      ctx.lineTo(0, baseY - tree.size * 0.95);
      ctx.lineTo(width / 2, baseY);
      ctx.closePath();
      ctx.fill();
    }
  } else {
    const greens = ["#4e9e4a", "#5cae52", "#439144"];
    ctx.fillStyle = greens[Math.floor(tree.shade * 3) % 3];
    ctx.beginPath();
    ctx.arc(0, -tree.size * 0.82, tree.size * 0.62, 0, Math.PI * 2);
    ctx.arc(-tree.size * 0.42, -tree.size * 0.55, tree.size * 0.42, 0, Math.PI * 2);
    ctx.arc(tree.size * 0.42, -tree.size * 0.55, tree.size * 0.42, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath();
    ctx.arc(-tree.size * 0.2, -tree.size * 1.02, tree.size * 0.3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// -------------------------------------------------------- landmark structures
function drawMapTower(ctx, place, state, time) {
  ctx.save();
  ctx.translate(place.x, place.y);
  ellipse(ctx, 8, 66, 92, 22, "rgba(40,60,30,0.30)");
  ctx.fillStyle = "#cfc4a8";
  ctx.fillRect(-46, -190, 92, 256);
  ctx.fillStyle = "#b8ab8c";
  for (let row = 0; row < 8; row += 1) ctx.fillRect(-46, -178 + row * 32, 92, 5);
  ctx.fillStyle = "#38618c";
  ctx.beginPath();
  ctx.moveTo(-62, -190);
  ctx.lineTo(0, -268);
  ctx.lineTo(62, -190);
  ctx.closePath();
  ctx.fill();
  const lit = Object.values(state.lit).filter(Boolean).length;
  ctx.fillStyle = lit === 5 ? "#ffd76a" : "#ffe9a8";
  ctx.beginPath();
  ctx.arc(0, -150, 17, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#6e4525";
  ctx.lineWidth = 4;
  ctx.stroke();
  // The great map banner, filling with light as beacons are relit.
  ctx.fillStyle = "#f7ecd4";
  ctx.fillRect(-34, -112, 68, 86);
  ctx.strokeStyle = "#8a5a33";
  ctx.lineWidth = 3;
  ctx.strokeRect(-34, -112, 68, 86);
  ctx.strokeStyle = "#b98d55";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-24, -40);
  ctx.quadraticCurveTo(-4, -84, 22, -96);
  ctx.stroke();
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i < lit ? "#ff9d2e" : "#c9bfa5";
    ctx.beginPath();
    ctx.arc(-22 + i * 11, -96 + (i % 2) * 18, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = "#6e4525";
  ctx.fillRect(-14, 18, 28, 48);
  ctx.fillStyle = "#d64545";
  const wave = Math.sin(time * 3) * 5;
  ctx.beginPath();
  ctx.moveTo(0, -268);
  ctx.lineTo(44, -256 + wave);
  ctx.lineTo(0, -242);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawWindmill(ctx, place, time) {
  ctx.save();
  ctx.translate(place.x, place.y);
  ellipse(ctx, 8, 62, 84, 20, "rgba(40,60,30,0.30)");
  ctx.fillStyle = "#f3e2c2";
  ctx.beginPath();
  ctx.moveTo(-52, 66);
  ctx.lineTo(-34, -128);
  ctx.lineTo(34, -128);
  ctx.lineTo(52, 66);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#a03d3d";
  ctx.beginPath();
  ctx.moveTo(-46, -128);
  ctx.lineTo(0, -182);
  ctx.lineTo(46, -128);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#6e4525";
  ctx.fillRect(-13, 24, 26, 42);
  ctx.fillStyle = "#ffe9a8";
  ctx.fillRect(-26, -76, 18, 22);
  ctx.fillRect(10, -40, 18, 22);
  ctx.save();
  ctx.translate(0, -142);
  ctx.rotate(time * 0.55);
  for (let blade = 0; blade < 4; blade += 1) {
    ctx.save();
    ctx.rotate((blade * Math.PI) / 2);
    ctx.fillStyle = "#f7ecd4";
    ctx.strokeStyle = "#8a5a33";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(15, -104);
    ctx.lineTo(40, -104);
    ctx.lineTo(10, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = "#6e4525";
  ctx.beginPath();
  ctx.arc(0, 0, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.restore();
}

function drawLighthouse(ctx, place, state, time) {
  ctx.save();
  ctx.translate(place.x, place.y);
  ellipse(ctx, 8, 70, 80, 20, "rgba(40,60,30,0.30)");
  for (let band = 0; band < 5; band += 1) {
    ctx.fillStyle = band % 2 ? "#d64545" : "#ffffff";
    const topWidth = 30 - band * 2.4;
    const bottomWidth = 30 - (band - 1) * 2.4;
    const y = -190 + band * 52;
    ctx.beginPath();
    ctx.moveTo(-topWidth, y);
    ctx.lineTo(topWidth, y);
    ctx.lineTo(bottomWidth, y + 52);
    ctx.lineTo(-bottomWidth, y + 52);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#33414e";
  ctx.fillRect(-30, -222, 60, 34);
  const lit = state.lit.lighthouse;
  ctx.fillStyle = lit ? "#ffd76a" : "#9fb4c0";
  ctx.fillRect(-19, -216, 38, 22);
  ctx.fillStyle = "#33414e";
  ctx.beginPath();
  ctx.moveTo(-38, -222);
  ctx.lineTo(0, -258);
  ctx.lineTo(38, -222);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    const sweep = Math.sin(time * 0.7) * 0.55;
    const gradient = ctx.createLinearGradient(0, -205, -430, -205 + Math.tan(sweep) * -430);
    gradient.addColorStop(0, "rgba(255,215,106,0.5)");
    gradient.addColorStop(1, "rgba(255,215,106,0)");
    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.moveTo(0, -205);
    ctx.lineTo(-440, -205 - 92 + sweep * -300);
    ctx.lineTo(-440, -205 + 92 + sweep * -300);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#6e4525";
  ctx.fillRect(-12, 26, 24, 44);
  ctx.restore();
}

function drawShrine(ctx, place, time) {
  ctx.save();
  ctx.translate(place.x, place.y);
  ellipse(ctx, 6, 58, 96, 20, "rgba(70,90,110,0.28)");
  ctx.fillStyle = "#e8eef4";
  ctx.fillRect(-86, 30, 172, 18);
  ctx.fillRect(-66, 12, 132, 18);
  ctx.fillStyle = "#b03a3a";
  ctx.fillRect(-72, -96, 16, 128);
  ctx.fillRect(56, -96, 16, 128);
  ctx.fillRect(-96, -128, 192, 18);
  ctx.fillRect(-80, -82, 160, 12);
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(-96, -138, 192, 11);
  ctx.fillStyle = "#f3e2c2";
  ctx.fillRect(-38, -58, 76, 74);
  ctx.fillStyle = "#38618c";
  ctx.beginPath();
  ctx.moveTo(-52, -58);
  ctx.lineTo(0, -98);
  ctx.lineTo(52, -58);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.moveTo(-52, -58);
  ctx.lineTo(0, -98);
  ctx.lineTo(52, -58);
  ctx.lineTo(30, -58);
  ctx.lineTo(0, -84);
  ctx.lineTo(-30, -58);
  ctx.closePath();
  ctx.fill();
  const glow = 0.65 + Math.sin(time * 4) * 0.2;
  ctx.fillStyle = `rgba(255,183,71,${glow})`;
  ctx.beginPath();
  ctx.arc(-64, -52, 8, 0, Math.PI * 2);
  ctx.arc(64, -52, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRuins(ctx, place) {
  ctx.save();
  ctx.translate(place.x, place.y);
  ellipse(ctx, 8, 62, 150, 26, "rgba(40,60,30,0.26)");
  ctx.fillStyle = "#b8ab8c";
  const columns = [[-130, 30, 120], [-78, 44, 168], [84, 40, 150], [136, 26, 96], [-20, 52, 74]];
  for (const [x, y, height] of columns) {
    ctx.fillRect(x - 17, y - height, 34, height);
    ctx.fillRect(x - 24, y - height - 14, 48, 15);
    ctx.fillRect(x - 24, y - 8, 48, 12);
    ctx.fillStyle = "rgba(90,80,55,0.35)";
    ctx.fillRect(x + 6, y - height, 7, height);
    ctx.fillStyle = "#b8ab8c";
  }
  ctx.strokeStyle = "#a99a7a";
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.arc(0, -46, 108, Math.PI * 1.08, Math.PI * 1.72);
  ctx.stroke();
  ctx.fillStyle = "#8f8266";
  ctx.save();
  ctx.translate(52, 58);
  ctx.rotate(0.5);
  ctx.fillRect(-46, -13, 92, 26);
  ctx.restore();
  ctx.restore();
}

function drawHarborCrane(ctx, place, time) {
  ctx.save();
  ctx.translate(place.x - 60, place.y - 66);
  ctx.strokeStyle = "#6e4525";
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(0, 96);
  ctx.lineTo(0, -92);
  ctx.lineTo(128, -92);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(0, -40);
  ctx.lineTo(96, -92);
  ctx.stroke();
  const sway = Math.sin(time * 1.4) * 7;
  ctx.strokeStyle = "#4a3722";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(112, -92);
  ctx.lineTo(112 + sway, -26);
  ctx.stroke();
  ctx.fillStyle = "#b98d55";
  ctx.fillRect(88 + sway, -26, 48, 38);
  ctx.strokeStyle = "#8a5a33";
  ctx.strokeRect(88 + sway, -26, 48, 38);
  ctx.restore();
  // Crates and barrels on the quay.
  ctx.fillStyle = "#b98d55";
  ctx.fillRect(place.x + 92, place.y + 26, 42, 36);
  ctx.fillRect(place.x + 140, place.y + 34, 34, 30);
  ctx.fillStyle = "#8a5a33";
  ctx.beginPath();
  ctx.ellipse(place.x - 128, place.y + 52, 17, 22, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawLandmarkStructure(ctx, place, state, time) {
  if (place.kind === "tower") drawMapTower(ctx, place, state, time);
  else if (place.kind === "windmill") drawWindmill(ctx, place, time);
  else if (place.kind === "lighthouse") drawLighthouse(ctx, place, state, time);
  else if (place.kind === "shrine") drawShrine(ctx, place, time);
  else if (place.kind === "ruins") drawRuins(ctx, place);
  else if (place.kind === "harbor") drawHarborCrane(ctx, place, time);
  else if (place.kind === "pine") {
    drawTree(ctx, { x: place.x - 66, y: place.y + 26, size: 74, pine: true, shade: 0.2 });
    drawTree(ctx, { x: place.x + 72, y: place.y + 34, size: 62, pine: true, shade: 0.7 });
  } else if (place.kind === "terraces") {
    // A scarecrow keeps watch over the bands.
    ctx.save();
    ctx.translate(place.x + 96, place.y + 62);
    ctx.strokeStyle = "#6e4525";
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 44);
    ctx.lineTo(0, -42);
    ctx.moveTo(-34, -22);
    ctx.lineTo(34, -30);
    ctx.stroke();
    ctx.fillStyle = "#d97c2b";
    ctx.fillRect(-17, -34, 34, 44);
    ctx.fillStyle = "#f2c14e";
    ctx.beginPath();
    ctx.arc(0, -52, 14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillRect(-24, -62, 48, 7);
    ctx.restore();
  }
}

// --------------------------------------------------------------------- beacon
export function drawBeacon(ctx, beacon, state, time) {
  const lit = state.lit[beacon.id];
  ctx.save();
  ctx.translate(beacon.bowlX, beacon.bowlY);
  ellipse(ctx, 4, 30, 52, 14, "rgba(40,60,30,0.32)");
  // Stone pedestal and flame bowl.
  ctx.fillStyle = "#a99a7a";
  ctx.beginPath();
  ctx.moveTo(-26, 30);
  ctx.lineTo(-17, -26);
  ctx.lineTo(17, -26);
  ctx.lineTo(26, 30);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = "#8f8266";
  ctx.fillRect(-26, 18, 52, 12);
  ctx.fillStyle = "#4a3722";
  ctx.beginPath();
  ctx.ellipse(0, -30, 34, 13, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#6e4525";
  ctx.beginPath();
  ctx.ellipse(0, -34, 27, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  // Banner pole: grey while dark, bright ember-orange once lit.
  ctx.strokeStyle = "#6e4525";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(40, 30);
  ctx.lineTo(40, -86);
  ctx.stroke();
  const wave = Math.sin(time * 4 + beacon.x) * 4;
  ctx.fillStyle = lit ? "#ff8c2e" : "#8d99a6";
  ctx.beginPath();
  ctx.moveTo(40, -86);
  ctx.lineTo(86, -76 + wave);
  ctx.lineTo(40, -62);
  ctx.closePath();
  ctx.fill();
  if (lit) {
    const flicker = 1 + Math.sin(time * 11 + beacon.y) * 0.12;
    const glow = ctx.createRadialGradient(0, -58, 4, 0, -58, 120);
    glow.addColorStop(0, "rgba(255,190,80,0.55)");
    glow.addColorStop(1, "rgba(255,140,46,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, -58, 120, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ff8c2e";
    ctx.beginPath();
    ctx.moveTo(-17, -36);
    ctx.quadraticCurveTo(-20, -78 * flicker, 0, -104 * flicker);
    ctx.quadraticCurveTo(20, -78 * flicker, 17, -36);
    ctx.quadraticCurveTo(0, -26, -17, -36);
    ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.beginPath();
    ctx.moveTo(-9, -36);
    ctx.quadraticCurveTo(-9, -62 * flicker, 0, -78 * flicker);
    ctx.quadraticCurveTo(9, -62 * flicker, 9, -36);
    ctx.quadraticCurveTo(0, -29, -9, -36);
    ctx.fill();
    ctx.fillStyle = "#fff3c4";
    for (let spark = 0; spark < 6; spark += 1) {
      const rise = ((time * 34 + spark * 23) % 66);
      ctx.globalAlpha = 1 - rise / 66;
      ctx.beginPath();
      ctx.arc(Math.sin(time * 3 + spark * 2.4) * 13, -48 - rise, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else {
    // Cold ash and a wisp of smoke: clearly a task waiting.
    ctx.fillStyle = "#cfd6da";
    ctx.beginPath();
    ctx.ellipse(0, -36, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "rgba(230,238,242,0.55)";
    for (let puff = 0; puff < 3; puff += 1) {
      const rise = ((time * 16 + puff * 19) % 52);
      ctx.beginPath();
      ctx.arc(Math.sin(time * 1.6 + puff * 2.1) * 8, -46 - rise, 6 + rise * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Lighting progress ring while E is held.
  if (state.lighting && state.lighting.id === beacon.id) {
    ctx.strokeStyle = "rgba(30,40,30,0.45)";
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.arc(0, -58, 52, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = "#ffb347";
    ctx.beginPath();
    ctx.arc(0, -58, 52, -Math.PI / 2, -Math.PI / 2 + state.lighting.progress * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------- people & vehicles
export function drawCourier(ctx, person, time, options) {
  const opts = options || {};
  const scale = opts.scale || 1;
  ctx.save();
  ctx.translate(person.x, person.y);
  ctx.scale(scale, scale);
  ellipse(ctx, 3, 26, 24, 8, "rgba(40,60,30,0.35)");
  const walking = person.moving;
  const stride = walking ? Math.sin(person.walkPhase) * 11 : 0;
  const bob = walking ? Math.abs(Math.sin(person.walkPhase)) * 3 : Math.sin(time * 2 + person.x) * 1.2;
  ctx.translate(0, -bob);
  const facing = person.facing || 1;
  ctx.scale(facing, 1);
  // Legs and boots.
  ctx.strokeStyle = "#4a3722";
  ctx.lineWidth = 8;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(-4, 8);
  ctx.lineTo(-4 + stride, 26);
  ctx.moveTo(5, 8);
  ctx.lineTo(5 - stride, 26);
  ctx.stroke();
  // Coat.
  ctx.fillStyle = opts.coat || "#177e89";
  ctx.beginPath();
  ctx.moveTo(-15, 14);
  ctx.quadraticCurveTo(-17, -18, -8, -28);
  ctx.lineTo(10, -28);
  ctx.quadraticCurveTo(18, -16, 15, 14);
  ctx.quadraticCurveTo(0, 20, -15, 14);
  ctx.fill();
  ctx.fillStyle = "rgba(255,255,255,0.18)";
  ctx.fillRect(-15, 6, 30, 5);
  // Map tube across the back.
  ctx.save();
  ctx.rotate(-0.6);
  ctx.fillStyle = "#e8d9ae";
  roundRectPath(ctx, -26, -22, 12, 38, 6);
  ctx.fill();
  ctx.fillStyle = "#b4552d";
  ctx.fillRect(-26, -22, 12, 7);
  ctx.restore();
  // Arms; the front hand carries the lantern.
  ctx.strokeStyle = opts.coat || "#177e89";
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.moveTo(-9, -20);
  ctx.lineTo(-16 - stride * 0.5, 2);
  ctx.moveTo(10, -20);
  ctx.lineTo(19, -2);
  ctx.stroke();
  ctx.fillStyle = "#f2c297";
  ctx.beginPath();
  ctx.arc(19, -1, 5, 0, Math.PI * 2);
  ctx.fill();
  if (opts.lantern) {
    ctx.strokeStyle = "#4a3722";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(19, -1);
    ctx.lineTo(24, 6);
    ctx.stroke();
    ctx.fillStyle = "#33414e";
    roundRectPath(ctx, 16, 6, 16, 20, 3);
    ctx.fill();
    ctx.fillStyle = "#ffd76a";
    ctx.fillRect(20, 10, 8, 12);
  }
  // Head, hair, hat and scarf.
  ctx.fillStyle = "#f2c297";
  ctx.beginPath();
  ctx.arc(1, -40, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = opts.hair || "#5d3a1a";
  ctx.beginPath();
  ctx.arc(-2, -44, 12, Math.PI * 0.85, Math.PI * 1.95);
  ctx.fill();
  ctx.fillStyle = opts.hat || "#e8a13a";
  ctx.beginPath();
  ctx.ellipse(1, -50, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(1, -51, 11, Math.PI, 0);
  ctx.fill();
  ctx.fillStyle = "#d64545";
  ctx.fillRect(-9, -30, 21, 8);
  const scarfWave = Math.sin(time * 6 + person.y) * 3;
  ctx.beginPath();
  ctx.moveTo(-9, -28);
  ctx.lineTo(-26, -18 + scarfWave);
  ctx.lineTo(-24, -8 + scarfWave);
  ctx.lineTo(-8, -20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function drawSailCart(ctx, cart, time, occupied) {
  ctx.save();
  ctx.translate(cart.x, cart.y);
  const tilt = Math.sin(time * 7) * (cart.moving ? 0.02 : 0.004);
  ctx.rotate(tilt);
  ellipse(ctx, 4, 34, 74, 16, "rgba(40,60,30,0.34)");
  const facing = cart.facing || 1;
  ctx.scale(facing, 1);
  // Wheels with spokes, turning with travel.
  for (const wheelX of [-42, 42]) {
    ctx.save();
    ctx.translate(wheelX, 22);
    ctx.rotate(cart.wheelAngle || 0);
    ctx.strokeStyle = "#5d3a1a";
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(0, 0, 21, 0, Math.PI * 2);
    ctx.stroke();
    ctx.lineWidth = 4;
    for (let spoke = 0; spoke < 4; spoke += 1) {
      const angle = (spoke * Math.PI) / 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle) * 19, Math.sin(angle) * 19);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Cart bed, crates and the map chest.
  ctx.fillStyle = "#8a5a33";
  roundRectPath(ctx, -64, -16, 128, 34, 7);
  ctx.fill();
  ctx.fillStyle = "#a9743f";
  ctx.fillRect(-64, -16, 128, 10);
  ctx.fillStyle = "#b98d55";
  ctx.fillRect(-56, -40, 36, 26);
  ctx.strokeStyle = "#8a5a33";
  ctx.lineWidth = 3;
  ctx.strokeRect(-56, -40, 36, 26);
  ctx.fillStyle = "#38618c";
  roundRectPath(ctx, 24, -38, 34, 24, 4);
  ctx.fill();
  ctx.fillStyle = "#ffd76a";
  ctx.fillRect(37, -30, 8, 9);
  // Mast and the big cream sail with an ember sun.
  ctx.strokeStyle = "#6e4525";
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(-2, -14);
  ctx.lineTo(-2, -138);
  ctx.stroke();
  const billow = 14 + Math.sin(time * 2.6) * 5 + (cart.moving ? 12 : 0);
  ctx.fillStyle = "#fdf3d8";
  ctx.beginPath();
  ctx.moveTo(-2, -136);
  ctx.quadraticCurveTo(58 + billow, -92, 52, -34);
  ctx.lineTo(-2, -34);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = "#d9c491";
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = "#ff8c2e";
  ctx.beginPath();
  ctx.arc(24, -84, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = "#ff8c2e";
  ctx.lineWidth = 4;
  for (let ray = 0; ray < 8; ray += 1) {
    const angle = (ray / 8) * Math.PI * 2 + time * 0.4;
    ctx.beginPath();
    ctx.moveTo(24 + Math.cos(angle) * 19, -84 + Math.sin(angle) * 19);
    ctx.lineTo(24 + Math.cos(angle) * 26, -84 + Math.sin(angle) * 26);
    ctx.stroke();
  }
  ctx.fillStyle = "#d64545";
  ctx.beginPath();
  ctx.moveTo(-2, -138);
  ctx.lineTo(30, -130 + Math.sin(time * 5) * 3);
  ctx.lineTo(-2, -120);
  ctx.closePath();
  ctx.fill();
  if (occupied) {
    drawCourier(ctx, { x: -34, y: -34, facing: 1, moving: false, walkPhase: 0 }, time, { scale: 0.92, lantern: false });
  }
  ctx.restore();
}

export function drawSkiff(ctx, skiff, time, occupied) {
  ctx.save();
  ctx.translate(skiff.x, skiff.y);
  const bob = Math.sin(time * 2.2 + skiff.x * 0.01) * 3;
  ctx.translate(0, bob);
  ctx.rotate(Math.sin(time * 1.7) * 0.03);
  ellipse(ctx, 0, 30, 76, 15, "rgba(20,70,90,0.35)");
  if (skiff.moving) {
    ctx.strokeStyle = "rgba(255,255,255,0.65)";
    ctx.lineWidth = 4;
    for (let wake = 0; wake < 3; wake += 1) {
      ctx.beginPath();
      ctx.ellipse(-skiff.facing * (52 + wake * 26), 24, 22 + wake * 13, 7 + wake * 3, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.scale(skiff.facing || 1, 1);
  // Hull.
  ctx.fillStyle = "#7a4a26";
  ctx.beginPath();
  ctx.moveTo(-68, -6);
  ctx.lineTo(74, -6);
  ctx.quadraticCurveTo(58, 30, 18, 36);
  ctx.lineTo(-38, 36);
  ctx.quadraticCurveTo(-62, 24, -68, -6);
  ctx.fill();
  ctx.fillStyle = "#a9743f";
  ctx.fillRect(-68, -14, 142, 10);
  ctx.fillStyle = "#5d3a1a";
  ctx.fillRect(-44, 2, 18, 8);
  ctx.fillRect(22, 2, 18, 8);
  // Mast, striped sail and lantern at the stern.
  ctx.strokeStyle = "#6e4525";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(4, -10);
  ctx.lineTo(4, -118);
  ctx.stroke();
  const billow = 10 + Math.sin(time * 3) * 4 + (skiff.moving ? 10 : 0);
  for (let stripe = 0; stripe < 4; stripe += 1) {
    ctx.fillStyle = stripe % 2 ? "#fdf3d8" : "#2e7fb8";
    const top = -116 + stripe * 24;
    ctx.beginPath();
    ctx.moveTo(4, top);
    ctx.quadraticCurveTo(44 + billow, top + 12, 40, top + 24);
    ctx.lineTo(4, top + 24);
    ctx.closePath();
    ctx.fill();
  }
  ctx.fillStyle = "#33414e";
  roundRectPath(ctx, -66, -34, 15, 19, 3);
  ctx.fill();
  ctx.fillStyle = "#ffd76a";
  ctx.fillRect(-62, -30, 7, 11);
  if (occupied) {
    drawCourier(ctx, { x: -26, y: -26, facing: 1, moving: false, walkPhase: 0 }, time, { scale: 0.92, lantern: false });
  }
  ctx.restore();
}

// --------------------------------------------------------------------- labels
export function drawLabel(ctx, x, y, text, options) {
  const opts = options || {};
  ctx.save();
  ctx.font = `bold ${opts.size || 25}px Georgia, serif`;
  const width = ctx.measureText(text).width + 26;
  const height = (opts.size || 25) + 15;
  ctx.fillStyle = opts.background || "rgba(24,42,30,0.78)";
  roundRectPath(ctx, x - width / 2, y - height / 2, width, height, height / 2);
  ctx.fill();
  ctx.strokeStyle = opts.border || "rgba(255,233,168,0.85)";
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = opts.color || "#fff7e0";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x, y + 1);
  ctx.restore();
  return width;
}

// ------------------------------------------------------------------ the frame
// Draws the world through the camera. Entities are depth-sorted by their
// ground line so Wren walks behind tree crowns and in front of houses.
export function drawWorld(ctx, state, assets, view, time) {
  ctx.save();
  ctx.scale(view.scale, view.scale);
  ctx.translate(-view.x, -view.y);
  ctx.drawImage(assets.terrain, view.x - 80, view.y - 80, view.width + 160, view.height + 160,
    view.x - 80, view.y - 80, view.width + 160, view.height + 160);

  const inView = (x, y, margin) => x > view.x - margin && x < view.x + view.width + margin
    && y > view.y - margin && y < view.y + view.height + margin;

  // Lost atlas pages glint on the ground until collected.
  state.pages.forEach((page, index) => {
    if (state.pagesTaken[index] || !inView(page.x, page.y, 80)) return;
    const pulse = 1 + Math.sin(time * 4 + index) * 0.14;
    ctx.save();
    ctx.translate(page.x, page.y);
    ctx.scale(pulse, pulse);
    ctx.fillStyle = "rgba(255,215,106,0.4)";
    ctx.beginPath();
    ctx.arc(0, 0, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#fff7e0";
    roundRectPath(ctx, -14, -18, 28, 36, 3);
    ctx.fill();
    ctx.strokeStyle = "#b98d55";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.strokeStyle = "#8a5a33";
    ctx.beginPath();
    ctx.moveTo(-8, -8);
    ctx.quadraticCurveTo(0, -14, 8, -6);
    ctx.moveTo(-8, 2);
    ctx.lineTo(8, 2);
    ctx.moveTo(-8, 10);
    ctx.lineTo(4, 10);
    ctx.stroke();
    ctx.restore();
  });

  // The waypoint marker the player clicked onto the full map.
  if (state.waypoint && inView(state.waypoint.x, state.waypoint.y, 90)) {
    ctx.save();
    ctx.translate(state.waypoint.x, state.waypoint.y);
    ctx.strokeStyle = "#6a4fd0";
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + Math.sin(time * 4) * 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#6a4fd0";
    ctx.beginPath();
    ctx.moveTo(0, -58);
    ctx.lineTo(15, -30);
    ctx.lineTo(-15, -30);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  const drawables = [];
  for (const house of assets.houses) {
    if (inView(house.x, house.y, 190)) drawables.push({ y: house.y + 34, draw: () => drawHouse(ctx, house) });
  }
  for (const stall of MARKET_STALLS) {
    if (inView(stall.x, stall.y, 150)) drawables.push({ y: stall.y + 34, draw: () => drawStall(ctx, stall) });
  }
  for (const tree of assets.trees) {
    if (inView(tree.x, tree.y, 170)) drawables.push({ y: tree.y + 8, draw: () => drawTree(ctx, tree) });
  }
  for (const place of LANDMARKS) {
    if (inView(place.x, place.y, 330)) {
      drawables.push({ y: place.y + 62, draw: () => drawLandmarkStructure(ctx, place, state, time) });
    }
  }
  for (const beacon of BEACONS) {
    if (inView(beacon.bowlX, beacon.bowlY, 240)) {
      drawables.push({ y: beacon.bowlY + 30, draw: () => drawBeacon(ctx, beacon, state, time) });
    }
  }
  for (const folk of state.folk) {
    if (!inView(folk.x, folk.y, 120)) continue;
    drawables.push({
      y: folk.y + 26,
      draw: () => {
        drawCourier(ctx, folk, time, { coat: folk.color, hat: folk.hat, scale: 0.94, lantern: false });
        if (distance(folk.x, folk.y, state.player.x, state.player.y) < 230) {
          drawLabel(ctx, folk.x, folk.y - 86, folk.name, { size: 19, background: "rgba(255,247,224,0.92)", color: "#33402c", border: "#b98d55" });
        }
      },
    });
  }
  if (inView(state.cart.x, state.cart.y, 220)) {
    drawables.push({
      y: state.cart.y + 34,
      draw: () => drawSailCart(ctx, state.cart, time, state.mode === "cart"),
    });
  }
  if (inView(state.skiff.x, state.skiff.y, 220)) {
    drawables.push({
      y: state.skiff.y + 34,
      draw: () => drawSkiff(ctx, state.skiff, time, state.mode === "skiff"),
    });
  }
  if (state.mode === "foot") {
    drawables.push({
      y: state.player.y + 26,
      draw: () => drawCourier(ctx, state.player, time, { lantern: true, scale: 1.06 }),
    });
  }
  drawables.sort((a, b) => a.y - b.y);
  for (const item of drawables) item.draw();

  // Landmark name plates: always for revealed places, and for any place
  // Wren is close enough to read the signpost of.
  for (const place of LANDMARKS) {
    if (!inView(place.x, place.y, 260)) continue;
    const near = distance(place.x, place.y, state.player.x, state.player.y) < 780;
    if (!state.revealed[place.id] && !near) continue;
    const labelY = place.kind === "lighthouse" || place.kind === "tower" ? place.y - 292
      : place.kind === "windmill" ? place.y - 232 : place.y - 158;
    const isBeacon = place.beacon;
    const lit = isBeacon && state.lit[place.id];
    drawLabel(ctx, place.x, labelY, `${lit ? "🔥 " : isBeacon ? "◇ " : ""}${place.name}`, {
      size: 26,
      background: lit ? "rgba(122,58,10,0.88)" : "rgba(24,42,30,0.82)",
    });
  }
  for (const bridge of BRIDGES) {
    if (inView(bridge.x, bridge.y, 220)) {
      drawLabel(ctx, bridge.x, bridge.y - 96, bridge.name, { size: 21 });
    }
  }
  ctx.restore();
}

// Rain streaks and the night wash with lantern light, in screen space.
export function drawAtmosphere(ctx, state, view, time, width, height) {
  const darkness = state.darkness;
  if (darkness > 0.03) {
    ctx.save();
    ctx.fillStyle = `rgba(18,26,58,${darkness * 0.52})`;
    ctx.fillRect(0, 0, width, height);
    ctx.globalCompositeOperation = "lighter";
    const lanternX = (state.player.x - view.x) * view.scale;
    const lanternY = (state.player.y - view.y) * view.scale;
    const lantern = ctx.createRadialGradient(lanternX, lanternY, 8, lanternX, lanternY, 230);
    lantern.addColorStop(0, `rgba(255,190,90,${darkness * 0.5})`);
    lantern.addColorStop(1, "rgba(255,190,90,0)");
    ctx.fillStyle = lantern;
    ctx.beginPath();
    ctx.arc(lanternX, lanternY, 230, 0, Math.PI * 2);
    ctx.fill();
    for (const beacon of BEACONS) {
      if (!state.lit[beacon.id]) continue;
      const bx = (beacon.bowlX - view.x) * view.scale;
      const by = (beacon.bowlY - view.y) * view.scale;
      if (bx < -220 || by < -220 || bx > width + 220 || by > height + 220) continue;
      const glow = ctx.createRadialGradient(bx, by, 6, bx, by, 200);
      glow.addColorStop(0, `rgba(255,160,60,${darkness * 0.55})`);
      glow.addColorStop(1, "rgba(255,160,60,0)");
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(bx, by, 200, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  if (state.weather.kind === "rain" && state.weather.strength > 0.05) {
    ctx.save();
    ctx.fillStyle = `rgba(90,110,140,${0.16 * state.weather.strength})`;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = `rgba(220,238,255,${0.55 * state.weather.strength})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    const random = seededRandom(Math.floor(time * 9) + 5);
    for (let drop = 0; drop < 150; drop += 1) {
      const x = random() * (width + 80) - 40;
      const y = random() * height;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 7, y + 26);
    }
    ctx.stroke();
    ctx.restore();
  } else if (state.weather.kind === "grey") {
    ctx.fillStyle = `rgba(100,115,135,${0.13 * state.weather.strength})`;
    ctx.fillRect(0, 0, width, height);
  }
}
