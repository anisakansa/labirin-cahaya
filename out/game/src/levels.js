// One level of Labirin Cahaya: a seeded maze, the exit at the far end, and the
// things that change the route — coloured keys and the doors they open, portal
// pairs, spike traps and light gems. Doors never sit on the route to the exit,
// and every key sits in a dead end you can reach without a key, so a level is
// always finishable; the doors guard gem rooms off the main route.
import { BASE_SEED, LEVEL_TABLE, LIVES } from './config.js';
import { createSeededRandom, shuffleInPlace } from './random.js';
import {
  allOpenCells,
  bfsDistances,
  cellIndex,
  findPath,
  generateMaze,
  isDeadEnd,
  isOpen,
  openNeighbours,
} from './maze.js';
import {
  itemKey,
  makeDoor,
  makeGem,
  makeKey,
  makePortal,
  makeTrap,
} from './items.js';
import { createPlayer } from './player.js';

function farthestCell(dist, walls, cols, rows) {
  let best = { x: 1, y: 1 };
  let bestDist = -1;
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const d = dist[cellIndex(cols, x, y)];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return best;
}

function neighboursOf(cell) {
  return [
    { x: cell.x + 1, y: cell.y },
    { x: cell.x - 1, y: cell.y },
    { x: cell.x, y: cell.y + 1 },
    { x: cell.x, y: cell.y - 1 },
  ];
}

export function buildLevel(seed, levelIndex) {
  const table = LEVEL_TABLE[levelIndex];
  const random = createSeededRandom(BASE_SEED + seed * 131 + levelIndex * 7919);
  const { cols, rows } = table;
  const walls = generateMaze(cols, rows, random);
  const start = { x: 1, y: 1 };
  const dist = bfsDistances(walls, cols, rows, start.x, start.y);
  const exit = farthestCell(dist, walls, cols, rows);
  const solution = findPath(walls, cols, rows, start.x, start.y, exit.x, exit.y);
  const solutionSet = new Set(solution.map((cell) => itemKey(cell.x, cell.y)));

  const items = new Map();
  const used = new Set([itemKey(start.x, start.y), itemKey(exit.x, exit.y)]);
  function claim(x, y) {
    used.add(itemKey(x, y));
  }
  function freeOffPath(cell) {
    return isOpen(walls, cols, rows, cell.x, cell.y) && !solutionSet.has(itemKey(cell.x, cell.y)) && !used.has(itemKey(cell.x, cell.y));
  }

  const openCells = allOpenCells(walls, cols, rows);
  const deadEnds = shuffleInPlace(
    random,
    openCells.filter((cell) => isDeadEnd(walls, cols, rows, cell.x, cell.y) && !solutionSet.has(itemKey(cell.x, cell.y))),
  );

  // Keys in dead ends, each door guarding a gem room: the door sits on the
  // corridor that leads to a gem dead end, off the route to the exit.
  for (const color of table.keys) {
    const gemRoom = deadEnds.pop();
    if (gemRoom !== undefined) {
      const gem = makeGem(gemRoom.x, gemRoom.y);
      items.set(itemKey(gem.x, gem.y), gem);
      claim(gem.x, gem.y);
      const route = findPath(walls, cols, rows, start.x, start.y, gemRoom.x, gemRoom.y);
      for (let i = route.length - 2; i >= 1; i -= 1) {
        const cell = route[i];
        if (!solutionSet.has(itemKey(cell.x, cell.y)) && !used.has(itemKey(cell.x, cell.y))) {
          const door = makeDoor(cell.x, cell.y, color);
          items.set(itemKey(door.x, door.y), door);
          claim(door.x, door.y);
          break;
        }
      }
    }
    const keySpot = deadEnds.pop() ?? shuffleInPlace(random, openCells.filter(freeOffPath)).pop();
    if (keySpot !== undefined) {
      const key = makeKey(keySpot.x, keySpot.y, color);
      items.set(itemKey(key.x, key.y), key);
      claim(key.x, key.y);
    }
  }

  // Portal pairs: two far-apart open cells off the main route.
  const portalSpots = shuffleInPlace(random, openCells.filter(freeOffPath));
  for (let pair = 0; pair < table.portals; pair += 1) {
    const first = portalSpots.pop();
    let second = null;
    while (portalSpots.length > 0) {
      const candidate = portalSpots.pop();
      if (Math.abs(candidate.x - first.x) + Math.abs(candidate.y - first.y) > cols / 2) {
        second = candidate;
        break;
      }
    }
    if (first === undefined || second === null) break;
    const a = makePortal(first.x, first.y, second);
    const b = makePortal(second.x, second.y, first);
    items.set(itemKey(a.x, a.y), a);
    items.set(itemKey(b.x, b.y), b);
    claim(a.x, a.y);
    claim(b.x, b.y);
  }

  // Spike traps on open cells off the route, never next to the start.
  const trapSpots = shuffleInPlace(random, openCells.filter((cell) => freeOffPath(cell) && Math.abs(cell.x - start.x) + Math.abs(cell.y - start.y) > 3));
  for (let count = 0; count < table.traps && trapSpots.length > 0; count += 1) {
    const spot = trapSpots.pop();
    const trap = makeTrap(spot.x, spot.y);
    items.set(itemKey(trap.x, trap.y), trap);
    claim(trap.x, trap.y);
  }

  // Light gems: dead ends first (a reward for exploring), then open cells.
  let gemsLeft = table.gems - [...items.values()].filter((item) => item.kind === 'gem').length;
  for (const cell of deadEnds) {
    if (gemsLeft <= 0) break;
    if (used.has(itemKey(cell.x, cell.y))) continue;
    const gem = makeGem(cell.x, cell.y);
    items.set(itemKey(gem.x, gem.y), gem);
    claim(gem.x, gem.y);
    gemsLeft -= 1;
  }
  const gemSpots = shuffleInPlace(random, openCells.filter(freeOffPath));
  while (gemsLeft > 0 && gemSpots.length > 0) {
    const spot = gemSpots.pop();
    const gem = makeGem(spot.x, spot.y);
    items.set(itemKey(gem.x, gem.y), gem);
    claim(gem.x, gem.y);
    gemsLeft -= 1;
  }

  return {
    levelIndex,
    table,
    cols,
    rows,
    walls,
    start,
    exit,
    solution,
    items,
    bombs: table.bombs,
  };
}

/** Cells around the start that count as seen when a level opens. */
export function startingExplored(level) {
  const explored = new Uint8Array(level.cols * level.rows);
  for (const cell of [{ x: 1, y: 1 }, ...openNeighbours(level.walls, level.cols, level.rows, 1, 1), ...neighboursOf({ x: 1, y: 1 })]) {
    if (cell.x >= 0 && cell.y >= 0 && cell.x < level.cols && cell.y < level.rows) explored[cellIndex(level.cols, cell.x, cell.y)] = 1;
  }
  return explored;
}

/** A fresh run: level 1 built, the player at its start, the clock at zero. */
export function createRun(seed) {
  const level = buildLevel(seed, 0);
  return {
    seed,
    levelIndex: 0,
    cols: level.cols,
    rows: level.rows,
    walls: level.walls,
    start: level.start,
    exit: level.exit,
    solution: level.solution,
    items: level.items,
    explored: startingExplored(level),
    player: createPlayer(level.start),
    keys: new Set(),
    gems: 0,
    lives: LIVES,
    bombs: level.bombs,
    steps: 0,
    elapsed: 0,
    levelElapsed: 0,
    score: 0,
  };
}

/**
 * Swap the run into another level, keeping the run totals (score, gems, steps,
 * time, lives) and resetting the per-level things (keys, bombs, the clock).
 */
export function loadLevelInto(state, levelIndex) {
  const level = buildLevel(state.seed, levelIndex);
  state.levelIndex = levelIndex;
  state.cols = level.cols;
  state.rows = level.rows;
  state.walls = level.walls;
  state.start = level.start;
  state.exit = level.exit;
  state.solution = level.solution;
  state.items = level.items;
  state.explored = startingExplored(level);
  state.player = createPlayer(level.start);
  state.keys = new Set();
  state.bombs = level.bombs;
  state.levelElapsed = 0;
}
