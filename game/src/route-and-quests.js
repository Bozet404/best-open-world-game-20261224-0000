// route-and-quests.js — the task chain of Emberfall Atlas: five beacons to
// relight in any order, the return to the map tower, the lost atlas pages
// that reveal landmark names, and the valley folk whose talk gives directions.

import { LANDMARKS, landmarkById, distance } from "./atlas-world.js";

// The five beacon sites, in the order the atlas lists them (any order works).
export const BEACONS = LANDMARKS.filter((place) => place.beacon).map((place) => ({
  id: place.id,
  name: place.name,
  x: place.x,
  y: place.y,
  // The flame bowl sits a little south of the landmark structure itself.
  bowlX: place.x,
  bowlY: place.y + 74,
}));

export const LIGHT_SECONDS = 2.2; // hold E this long beside a dark beacon

// Twelve lost atlas pages. Picking one up reveals the nearest landmark name
// that is still blank on the map, so exploring literally completes the atlas.
export const ATLAS_PAGES = [
  { x: 760, y: 1760 }, { x: 430, y: 980 }, { x: 940, y: 470 },
  { x: 1500, y: 820 }, { x: 2050, y: 980 }, { x: 2620, y: 760 },
  { x: 3220, y: 620 }, { x: 2140, y: 1760 }, { x: 1640, y: 2240 },
  { x: 2920, y: 2260 }, { x: 1240, y: 1420 }, { x: 3460, y: 1120 },
];

// Valley folk. Each wanders a small round near home and, talked to with E,
// gives a route hint toward a beacon, a vehicle or a shortcut.
export const FOLK = [
  { id: "mara", name: "Mara the stallkeeper", home: [980, 1906], color: "#c23b4e", hat: "#f2c14e",
    line: "Wren! The sail-cart by my stall is yours — F to climb in. It flies on the dirt roads, and the road north-west climbs to Windmill Hill." },
  { id: "tomas", name: "Tomas the miller", home: [668, 1348], color: "#38618c", hat: "#e8e3d5",
    line: "Hold E by a dark beacon until the ring fills and the flame catches. My mill beacon is just up the hill — mind the rain, it slicks the roads." },
  { id: "pine", name: "Old Pine", home: [700, 640], color: "#2f6b3a", hat: "#5d4a2f",
    line: "Pinewood's beacon stands north of my cabin. Lost atlas pages hide all over the valley — each one inks a landmark name back onto your map." },
  { id: "sella", name: "Sella the terrace farmer", home: [1352, 1146], color: "#d97c2b", hat: "#f7ecd4",
    line: "From the terraces, the north road crosses North Bridge to the Stone Ruins, and the south road crosses South Bridge to Lake Harbor. Bridges or a skiff — the river lets no one walk it." },
  { id: "bram", name: "Bram the ferryman", home: [2446, 1396], color: "#27567e", hat: "#d64545",
    line: "Take my skiff at the dock — F to board, F again to step ashore. Sail the dashed route east and you'll reach Lighthouse Point dry-shod." },
  { id: "ines", name: "Ines the net-mender", home: [2462, 2066], color: "#7a4a63", hat: "#f2c14e",
    line: "The shore road east of the village winds all the way to the lighthouse, if you'd rather keep your feet on land. Long way round, pretty though." },
  { id: "ruin", name: "Keeper Yara", home: [2452, 668], color: "#6b5b95", hat: "#e8e3d5",
    line: "The ruins beacon is in the court. When all five burn, Wren, come home to the Map Tower and the atlas will be whole again." },
  { id: "snow", name: "Pilgrim Fen", home: [3012, 402], color: "#4a7a8c", hat: "#ffffff",
    line: "Cold up here, but the shrine beacon sees the whole valley. Press M any time for the full map, and click it to drop a waypoint." },
];

// Which task is active right now: the nearest dark beacon, or the tower once
// every beacon burns. The quest panel, arrow and map marker all read this.
export function activeTask(state) {
  const dark = BEACONS.filter((beacon) => !state.lit[beacon.id]);
  if (dark.length === 0) {
    const tower = landmarkById("tower");
    return {
      kind: "return",
      id: "tower",
      title: "Return to the Map Tower",
      detail: "All five beacons burn. Bring the finished atlas home.",
      x: tower.x,
      y: tower.y,
    };
  }
  let nearest = dark[0];
  let best = Infinity;
  for (const beacon of dark) {
    const d = distance(state.player.x, state.player.y, beacon.bowlX, beacon.bowlY);
    if (d < best) {
      best = d;
      nearest = beacon;
    }
  }
  return {
    kind: "beacon",
    id: nearest.id,
    title: `Relight the ${nearest.name} beacon`,
    detail: "Stand by the flame bowl and hold E until the ring fills.",
    x: nearest.bowlX,
    y: nearest.bowlY,
  };
}

export function litCount(state) {
  return BEACONS.filter((beacon) => state.lit[beacon.id]).length;
}

// A page reveals the closest landmark whose name is still blank on the map.
export function revealNearestLandmark(state, x, y) {
  let candidate = null;
  let best = Infinity;
  for (const place of LANDMARKS) {
    if (state.revealed[place.id]) continue;
    const d = distance(x, y, place.x, place.y);
    if (d < best) {
      best = d;
      candidate = place;
    }
  }
  if (candidate) state.revealed[candidate.id] = true;
  return candidate;
}

export function formatClock(seconds) {
  const whole = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

// The win grade: swift, thorough couriers earn the atlas's highest mark.
export function atlasGrade(state) {
  const pages = state.pagesTaken.filter(Boolean).length;
  let score = 100;
  score -= Math.max(0, (state.elapsed - 240) / 12);
  score += pages * 1.5;
  if (score >= 96) return { letter: "S", title: "Master Cartographer" };
  if (score >= 84) return { letter: "A", title: "Beacon Courier" };
  if (score >= 68) return { letter: "B", title: "Valley Wayfinder" };
  if (score >= 50) return { letter: "C", title: "Road Walker" };
  return { letter: "D", title: "Still Learning the Roads" };
}

export function compassWord(angle) {
  const words = ["east", "south-east", "south", "south-west", "west", "north-west", "north", "north-east"];
  const index = Math.round(((angle % (Math.PI * 2)) + Math.PI * 2) / (Math.PI / 4)) % 8;
  return words[index];
}
