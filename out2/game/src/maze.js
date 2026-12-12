// The maze itself: a deterministic recursive-backtracker carve over a grid of
// cells, plus the queries the rest of the game needs (is a cell open, how far
// is the exit, which cells are dead ends, the shortest path between two cells).
// Walls are 1, open floor is 0, in a row-major Uint8Array of cols * rows.
import { randomInt, shuffleInPlace } from './random.js';

export const WALL = 1;
export const FLOOR = 0;

export function cellIndex(cols, x, y) {
  return y * cols + x;
}

export function inBounds(cols, rows, x, y) {
  return x >= 0 && y >= 0 && x < cols && y < rows;
}

export function isOpen(walls, cols, rows, x, y) {
  return inBounds(cols, rows, x, y) && walls[cellIndex(cols, x, y)] === FLOOR;
}

/**
 * Carve a perfect maze (exactly one route between any two cells) of `cols` by
 * `rows` cells. Cols and rows are odd, so passages sit on odd coordinates and
 * walls on even ones. Returns the walls array.
 */
export function generateMaze(cols, rows, random) {
  const walls = new Uint8Array(cols * rows).fill(WALL);
  const stack = [{ x: 1, y: 1 }];
  walls[cellIndex(cols, 1, 1)] = FLOOR;
  const directions = [
    { dx: 2, dy: 0 },
    { dx: -2, dy: 0 },
    { dx: 0, dy: 2 },
    { dx: 0, dy: -2 },
  ];
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const options = [];
    for (const direction of shuffleInPlace(random, directions.slice())) {
      const nx = current.x + direction.dx;
      const ny = current.y + direction.dy;
      if (nx > 0 && ny > 0 && nx < cols - 1 && ny < rows - 1 && walls[cellIndex(cols, nx, ny)] === WALL) {
        options.push(direction);
      }
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const step = options[0];
    const betweenX = current.x + step.dx / 2;
    const betweenY = current.y + step.dy / 2;
    const nextX = current.x + step.dx;
    const nextY = current.y + step.dy;
    walls[cellIndex(cols, betweenX, betweenY)] = FLOOR;
    walls[cellIndex(cols, nextX, nextY)] = FLOOR;
    stack.push({ x: nextX, y: nextY });
  }
  // Knock a few extra openings in the walls so loops exist: a perfect maze has
  // only one route, and a loop or two makes wrong turns survivable, not fatal.
  const loops = Math.floor((cols * rows) / 220);
  for (let count = 0; count < loops; count += 1) {
    const x = randomInt(random, 1, cols - 2);
    const y = randomInt(random, 1, rows - 2);
    if (walls[cellIndex(cols, x, y)] === WALL) {
      const horizontal = isOpen(walls, cols, rows, x - 1, y) && isOpen(walls, cols, rows, x + 1, y);
      const vertical = isOpen(walls, cols, rows, x, y - 1) && isOpen(walls, cols, rows, x, y + 1);
      if (horizontal !== vertical) walls[cellIndex(cols, x, y)] = FLOOR;
    }
  }
  return walls;
}

/** Breadth-first distances from (sx, sy) over open cells; -1 where unreachable. */
export function bfsDistances(walls, cols, rows, sx, sy) {
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[cellIndex(cols, sx, sy)] = 0;
  const steps = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    const here = dist[cellIndex(cols, current.x, current.y)];
    for (const step of steps) {
      const nx = current.x + step.dx;
      const ny = current.y + step.dy;
      if (!isOpen(walls, cols, rows, nx, ny)) continue;
      if (dist[cellIndex(cols, nx, ny)] !== -1) continue;
      dist[cellIndex(cols, nx, ny)] = here + 1;
      queue.push({ x: nx, y: ny });
    }
  }
  return dist;
}

/**
 * The shortest path of cells from (sx, sy) to (tx, ty), doors and items
 * ignored: the maze walls are the only obstacle. Empty when unreachable.
 */
export function findPath(walls, cols, rows, sx, sy, tx, ty) {
  const dist = bfsDistances(walls, cols, rows, sx, sy);
  if (dist[cellIndex(cols, tx, ty)] === -1) return [];
  const path = [{ x: tx, y: ty }];
  let x = tx;
  let y = ty;
  const steps = [
    { dx: 1, dy: 0 },
    { dx: -1, dy: 0 },
    { dx: 0, dy: 1 },
    { dx: 0, dy: -1 },
  ];
  while (x !== sx || y !== sy) {
    const here = dist[cellIndex(cols, x, y)];
    let moved = false;
    for (const step of steps) {
      const nx = x + step.dx;
      const ny = y + step.dy;
      if (isOpen(walls, cols, rows, nx, ny) && dist[cellIndex(cols, nx, ny)] === here - 1) {
        x = nx;
        y = ny;
        path.push({ x, y });
        moved = true;
        break;
      }
    }
    if (!moved) return [];
  }
  path.reverse();
  return path;
}

/** Open neighbours of a cell (up/down/left/right, in that order). */
export function openNeighbours(walls, cols, rows, x, y) {
  const found = [];
  const steps = [
    { dx: 0, dy: -1 },
    { dx: 0, dy: 1 },
    { dx: -1, dy: 0 },
    { dx: 1, dy: 0 },
  ];
  for (const step of steps) {
    if (isOpen(walls, cols, rows, x + step.dx, y + step.dy)) found.push({ x: x + step.dx, y: y + step.dy });
  }
  return found;
}

/** True when the cell is open and has exactly one open neighbour: a dead end. */
export function isDeadEnd(walls, cols, rows, x, y) {
  return isOpen(walls, cols, rows, x, y) && openNeighbours(walls, cols, rows, x, y).length === 1;
}

/** Every open cell, in reading order. */
export function allOpenCells(walls, cols, rows) {
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      if (walls[cellIndex(cols, x, y)] === FLOOR) cells.push({ x, y });
    }
  }
  return cells;
}
