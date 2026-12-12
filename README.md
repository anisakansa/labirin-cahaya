[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/anisakansa/labirin-cahaya/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/anisakansa/labirin-cahaya/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

# Labirin Cahaya

A complete, original maze game that plays offline in a desktop browser from
static files — built for the [make.fun best maze game bounty](https://make.fun/bounty/best-maze-game-20261212-1200).

Find the golden portal at the end of each maze. The minimap fills in as you
explore, and every run is timed and counted in steps.

## How to play

- **Move:** WASD or arrow keys — or click any maze cell to walk the shortest
  path there.
- **Goal:** reach the glowing golden portal to finish the level. 4 levels,
  each bigger and harder than the last.
- **Light gems:** collect them for +100 points each; they hide in dead ends.
- **Coloured keys & doors:** a key opens every door of its colour. Doors
  guard gem rooms off the main route.
- **Portals:** step on one to jump to its partner across the maze.
- **Spike traps:** stepping on one costs a life and adds 5 seconds. 3 lives.
- **Bombs (B):** blast a wall in front of you to open a shortcut (limited).
- **P** pause · **R** restart level · **M** mute · **Enter** confirm.

Sounds are synthesized with WebAudio — no audio files, no network requests.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Hand it in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the vendored make.fun library. The mazes are
generated from a fixed seed per level, so the same seed always builds the
same run and the screenshots are reproducible.

## Structure

| File | Job |
| --- | --- |
| `game/index.html` | The page: canvas + status line |
| `game/src/config.js` | Tuning numbers, palette, level table |
| `game/src/random.js` | Seeded RNG (mulberry32) |
| `game/src/maze.js` | Maze generation + BFS pathfinding |
| `game/src/levels.js` | Level building: exit, keys, doors, portals, traps, gems |
| `game/src/items.js` | Item types and what happens on pickup |
| `game/src/player.js` | Grid movement, click-to-walk, bombs, traps |
| `game/src/input.js` | Keyboard and mouse |
| `game/src/render.js` | Canvas: maze, HUD, minimap, screens |
| `game/src/audio.js` | WebAudio sound effects |
| `game/src/shots.js` | Screenshot scenes (real play, autopilot) |
| `game/src/main.js` | Boot, game loop, screen state machine |
| `main.ts` | The hand-in program |
| `serve.ts` | Local static server for development |
