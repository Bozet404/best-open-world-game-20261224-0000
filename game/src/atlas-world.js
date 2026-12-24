// atlas-world.js — the flooded valley itself: its size, landmarks, river,
// lake, bridges, dirt-road route network and the deterministic scatter of
// trees, rocks, flowers and houses that fill the open world. Everything in
// Emberfall Atlas that answers "where is it and can I walk there" lives here.

export const WORLD = { width: 3600, height: 2400 };

// ---------------------------------------------------------------- landmarks
// Ten named places spread over one traversable map. Five of them carry a
// beacon Wren must relight; the map tower is home and the final destination.
export const LANDMARKS = [
  { id: "tower", name: "Map Tower", x: 470, y: 2020, kind: "tower", beacon: false,
    blurb: "Home. The great valley map hangs here, dark where the beacons died." },
  { id: "market", name: "Market Town", x: 980, y: 1960, kind: "town", beacon: false,
    blurb: "Stalls, sail-carts and gossip. Every road south starts at the market cross." },
  { id: "windmill", name: "Windmill Hill", x: 600, y: 1280, kind: "windmill", beacon: true,
    blurb: "The old mill still turns. Its beacon crowned the hill for a hundred years." },
  { id: "pine", name: "Pinewood Beacon", x: 620, y: 560, kind: "pine", beacon: true,
    blurb: "A stone beacon among tall pines, watching the north-west woods." },
  { id: "terraces", name: "Terraced Fields", x: 1280, y: 1080, kind: "terraces", beacon: false,
    blurb: "Flood-water terraces stepped down the slope, gold and green in bands." },
  { id: "harbor", name: "Lake Harbor", x: 2380, y: 1330, kind: "harbor", beacon: false,
    blurb: "Docks and skiffs on the lake's west shore. Sail east to the lighthouse." },
  { id: "fishing", name: "Fishing Village", x: 2520, y: 2130, kind: "village", beacon: false,
    blurb: "Nets, smokehouses and the shore road east around the lake." },
  { id: "ruins", name: "Stone Ruins", x: 2380, y: 600, kind: "ruins", beacon: true,
    blurb: "Broken arches of the first map-makers. Their beacon stands in the court." },
  { id: "lighthouse", name: "Lighthouse Point", x: 3400, y: 1560, kind: "lighthouse", beacon: true,
    blurb: "The lake lighthouse. Reach it by skiff or by the long east shore road." },
  { id: "shrine", name: "Snow Shrine", x: 3080, y: 330, kind: "shrine", beacon: true,
    blurb: "A shrine in the snowfields. Its beacon is the highest light in the valley." },
];

export function landmarkById(id) {
  return LANDMARKS.find((place) => place.id === id) || null;
}

// -------------------------------------------------------------------- water
// The river runs from the north edge down into the lake; the lake fills the
// south-east. Both block walking and the sail-cart — cross by bridge or skiff.
export const RIVER = [
  [1780, -60], [1660, 420], [1830, 760], [1760, 1120], [2050, 1420], [2480, 1600],
];
export const LAKE = { x: 2880, y: 1720, rx: 560, ry: 370 };
export const BRIDGES = [
  { id: "north-bridge", name: "North Bridge", x: 1805, y: 762, angle: -0.12 },
  { id: "south-bridge", name: "South Bridge", x: 1905, y: 1270, angle: 0.62 },
];

// --------------------------------------------------------------------- roads
// Dirt roads join every landmark into one visible route network. The
// sail-cart is far faster on them, and the full map draws them as the route.
export const ROADS = [
  [[470, 2020], [700, 2000], [980, 1960]],                                    // tower - market
  [[980, 1960], [760, 1640], [600, 1280]],                                    // market - windmill
  [[600, 1280], [560, 900], [620, 560]],                                      // windmill - pinewood
  [[620, 560], [980, 760], [1280, 1080]],                                     // pinewood - terraces
  [[600, 1280], [950, 1180], [1280, 1080]],                                   // windmill - terraces
  [[980, 1960], [1120, 1600], [1280, 1080]],                                  // market - terraces
  [[1280, 1080], [1560, 860], [1805, 762], [2100, 700], [2380, 600]],         // terraces - north bridge - ruins
  [[1280, 1080], [1520, 1220], [1905, 1270], [2180, 1310], [2380, 1330]],     // terraces - south bridge - harbor
  [[980, 1960], [1450, 2050], [1900, 2100], [2520, 2130]],                    // market - fishing village
  [[2520, 2130], [3050, 2200], [3380, 1920], [3400, 1560]],                   // fishing - lighthouse shore road
  [[2380, 1330], [2400, 950], [2380, 600]],                                   // harbor - ruins
  [[2380, 600], [2720, 430], [3080, 330]],                                    // ruins - snow shrine
  [[3080, 330], [3300, 820], [3400, 1560]],                                   // shrine - lighthouse east road
];

// The sailing route across the lake, drawn dashed on the map.
export const SAIL_ROUTE = [[2380, 1400], [2720, 1560], [3080, 1620], [3340, 1580]];

// ------------------------------------------------------------------ geometry
export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function distanceToSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lengthSq = dx * dx + dy * dy;
  let t = lengthSq === 0 ? 0 : ((px - ax) * dx + (py - ay) * dy) / lengthSq;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

export function distanceToPolyline(px, py, points) {
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i += 1) {
    const d = distanceToSegment(px, py, points[i][0], points[i][1], points[i + 1][0], points[i + 1][1]);
    if (d < best) best = d;
  }
  return best;
}

export function onBridge(x, y) {
  return BRIDGES.some((bridge) => distance(x, y, bridge.x, bridge.y) < 128);
}

export function isWater(x, y) {
  if (onBridge(x, y)) return false;
  const lakeDx = (x - LAKE.x) / LAKE.rx;
  const lakeDy = (y - LAKE.y) / LAKE.ry;
  if (lakeDx * lakeDx + lakeDy * lakeDy < 1) return true;
  return distanceToPolyline(x, y, RIVER) < 88;
}

export function isRoad(x, y) {
  return ROADS.some((road) => distanceToPolyline(x, y, road) < 36);
}

export function isSnowfield(x, y) {
  return x > 2480 && y < 660 && (x - 2480) / 1120 + (660 - y) / 660 > 0.55;
}

export function nearestLand(x, y) {
  if (!isWater(x, y)) return { x, y };
  for (let radius = 24; radius <= 420; radius += 24) {
    for (let step = 0; step < 24; step += 1) {
      const angle = (step / 24) * Math.PI * 2;
      const nx = x + Math.cos(angle) * radius;
      const ny = y + Math.sin(angle) * radius;
      if (nx > 40 && ny > 40 && nx < WORLD.width - 40 && ny < WORLD.height - 40 && !isWater(nx, ny)) {
        return { x: nx, y: ny };
      }
    }
  }
  return { x, y };
}

// ------------------------------------------------------- deterministic scatter
// A tiny seeded generator so the valley is the same on every visit and in
// every screenshot, with no assets to load.
export function seededRandom(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clearOfRoutes(x, y, margin) {
  if (isWater(x, y)) return false;
  if (ROADS.some((road) => distanceToPolyline(x, y, road) < margin)) return false;
  return LANDMARKS.every((place) => distance(x, y, place.x, place.y) > 120);
}

export function scatterTrees() {
  const random = seededRandom(20261224);
  const trees = [];
  // The pinewood: a dense forest in the north-west.
  for (let i = 0; i < 900 && trees.length < 340; i += 1) {
    const x = 120 + random() * 1250;
    const y = 90 + random() * 980;
    const density = 1 - distance(x, y, 620, 560) / 950;
    if (random() > density + 0.18) continue;
    if (!clearOfRoutes(x, y, 58)) continue;
    trees.push({ x, y, size: 30 + random() * 30, pine: random() < 0.82, shade: random() });
  }
  // Scattered broadleaf trees over the rest of the valley.
  for (let i = 0; i < 1400 && trees.length < 640; i += 1) {
    const x = 80 + random() * (WORLD.width - 160);
    const y = 80 + random() * (WORLD.height - 160);
    if (isSnowfield(x, y) && random() < 0.8) continue;
    if (!clearOfRoutes(x, y, 54)) continue;
    trees.push({ x, y, size: 26 + random() * 26, pine: random() < 0.3, shade: random() });
  }
  trees.sort((a, b) => a.y - b.y);
  return trees;
}

export function scatterDetails() {
  const random = seededRandom(777001);
  const flowers = [];
  const rocks = [];
  const reeds = [];
  for (let i = 0; i < 2600 && flowers.length < 900; i += 1) {
    const x = 60 + random() * (WORLD.width - 120);
    const y = 60 + random() * (WORLD.height - 120);
    if (!clearOfRoutes(x, y, 44) || isSnowfield(x, y)) continue;
    flowers.push({ x, y, hue: Math.floor(random() * 4), size: 3 + random() * 4 });
  }
  for (let i = 0; i < 700 && rocks.length < 190; i += 1) {
    const x = 60 + random() * (WORLD.width - 120);
    const y = 60 + random() * (WORLD.height - 120);
    if (!clearOfRoutes(x, y, 48)) continue;
    rocks.push({ x, y, size: 9 + random() * 22, angle: random() * Math.PI });
  }
  for (let i = 0; i < 900 && reeds.length < 260; i += 1) {
    const angle = random() * Math.PI * 2;
    const x = LAKE.x + Math.cos(angle) * LAKE.rx * (0.97 + random() * 0.08);
    const y = LAKE.y + Math.sin(angle) * LAKE.ry * (0.97 + random() * 0.1);
    if (onBridge(x, y)) continue;
    reeds.push({ x, y, size: 14 + random() * 18, lean: random() - 0.5 });
  }
  return { flowers, rocks, reeds };
}

// Houses cluster around the towns; each is a solid circle for walking.
export function scatterHouses() {
  const random = seededRandom(424242);
  const houses = [];
  const clusters = [
    { x: 980, y: 1960, count: 11, spread: 260, roof: "#b4552d" },   // market town
    { x: 2520, y: 2130, count: 8, spread: 230, roof: "#7a4a63" },    // fishing village
    { x: 2380, y: 1330, count: 7, spread: 220, roof: "#38618c" },    // lake harbor
    { x: 1280, y: 1080, count: 4, spread: 300, roof: "#8c6a2f" },    // terrace farmhouses
    { x: 620, y: 560, count: 3, spread: 240, roof: "#5d4a2f" },      // pinewood cabins
    { x: 600, y: 1280, count: 3, spread: 220, roof: "#a03d3d" },     // windmill cottages
  ];
  for (const cluster of clusters) {
    let placed = 0;
    for (let i = 0; i < 220 && placed < cluster.count; i += 1) {
      const angle = random() * Math.PI * 2;
      const radius = 105 + random() * cluster.spread;
      const x = cluster.x + Math.cos(angle) * radius;
      const y = cluster.y + Math.sin(angle) * radius * 0.72;
      if (isWater(x, y) || isRoad(x, y)) continue;
      if (houses.some((house) => distance(x, y, house.x, house.y) < 118)) continue;
      houses.push({
        x, y,
        w: 74 + random() * 34,
        h: 58 + random() * 26,
        roof: cluster.roof,
        wall: ["#f3e2c2", "#ecd9b8", "#f7ecd4", "#e8d3ae"][Math.floor(random() * 4)],
        solid: 44,
      });
      placed += 1;
    }
  }
  houses.sort((a, b) => a.y - b.y);
  return houses;
}

// Market stalls around the market cross, drawn bright for the cover shot.
export const MARKET_STALLS = [
  { x: 880, y: 1868, color: "#d64545" },
  { x: 1010, y: 1852, color: "#2e7fb8" },
  { x: 1128, y: 1888, color: "#e8a13a" },
  { x: 862, y: 2048, color: "#3f9e63" },
  { x: 1086, y: 2056, color: "#8a5fb0" },
];
