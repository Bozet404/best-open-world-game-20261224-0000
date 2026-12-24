[![make.fun competition](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/Bozet404/best-open-world-game-20261224-0000/rank.svg)](https://make.fun/c/best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/Bozet404/best-open-world-game-20261224-0000/reward.svg)](https://make.fun/c/best-open-world-game-20261224-0000)

# Emberfall Atlas

An open-world courier game in the browser, built for the
[make.fun best open world game bounty](https://make.fun/c/best-open-world-game-20261224-0000).

You are **Wren**, courier-cartographer of a flooded valley whose five beacons
have gone dark. Cross one big traversable map — market town, windmill hill,
pinewood, terraced fields, a river with two bridges, a lake harbor, a fishing
village, stone ruins, a lighthouse and a snow shrine — **on foot, by sail-cart
on the dirt roads, and by skiff on the water**. Relight the five beacons in any
order by holding **E** beside each flame bowl, then bring the finished atlas
home to the Map Tower.

## Play

Open `game/index.html` in desktop Chrome (or serve `game/` with any static
server). No build step, no network requests: every script is a file in `game/`,
all art is drawn in code and all sound is synthesized with WebAudio.

| Control | Action |
| --- | --- |
| WASD / arrow keys | walk, drive the sail-cart, sail the skiff |
| Shift | sprint on foot (stamina) |
| E | talk to valley folk |
| Hold E | relight a dark beacon |
| F | climb into / out of the sail-cart and the skiff |
| M | full atlas map — click it to drop a waypoint |
| Q | quest panel full / compact |
| H | help overlay |
| P or Esc | pause / resume |
| R | restart the route |
| Mouse | Start button, sound toggle, map waypoint |

Along the way: a quest panel with task arrow and distance, a live minimap,
twelve lost atlas pages that ink landmark names back onto the map, folk who
give route hints, a day–dusk–night cycle with lantern light, and rain fronts
that slick the dirt roads. Finishing earns a grade from D to S.

## Source layout

- `game/src/atlas-world.js` — the valley: landmarks, river, lake, bridges,
  road route network, deterministic scatter, terrain queries.
- `game/src/route-and-quests.js` — the five-beacon task chain, atlas pages,
  valley folk and their hints, grading.
- `game/src/render-valley.js` — terrain bake, landmark structures, Wren, the
  sail-cart and skiff, beacon flames, rain and night light.
- `game/src/hud-minimap.js` — quest panel, minimap, full map with waypoints,
  status bar, title / help / pause / dialogue / victory screens.
- `game/src/audio-and-weather.js` — procedural WebAudio and the day/weather
  cycles.
- `game/src/main.js` — game loop, movement and collision, vehicles,
  interaction, input, camera, screenshot poses.
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

MIT licensed — see `LICENSE`.
