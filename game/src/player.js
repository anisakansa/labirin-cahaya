// The player: a glowing orb that glides from cell to cell. Movement is queued
// one cell at a time so a held key keeps walking and a mouse click walks a
// whole path; arriving on a cell collects what is there, trips traps, or
// reaches the exit. Nothing here draws or listens to keys — input.js does that.
import { CELL, MOVE_SECONDS, TRAP_INVULNERABLE, TRAP_PENALTY_SECONDS } from './config.js';
import { cellIndex, isOpen } from './maze.js';
import { cellEnterable, collectOnArrival, itemAt, ITEM_TRAP, markExplored } from './items.js';

export function createPlayer(start) {
  return {
    cx: start.x,
    cy: start.y,
    px: start.x,
    py: start.y,
    fromX: start.x,
    fromY: start.y,
    toX: start.x,
    toY: start.y,
    moveT: 1,
    moving: false,
    facing: { dx: 1, dy: 0 },
    buffered: null,
    autoPath: [],
    invulnerable: 0,
    trail: [],
  };
}

/** Pixel centre of a cell, for the renderer. */
export function cellCentre(cell) {
  return { x: cell * CELL + CELL / 2, y: cell * CELL + CELL / 2 };
}

/** Can the player step from (x, y) one cell in (dx, dy)? Walls and shut doors say no. */
export function canStep(state, x, y, dx, dy) {
  const nx = x + dx;
  const ny = y + dy;
  if (!isOpen(state.walls, state.cols, state.rows, nx, ny)) return false;
  return cellEnterable(state, nx, ny);
}

/** Begin a glide to the next cell, or return false when the way is shut. */
export function beginStep(state, dx, dy) {
  const player = state.player;
  if (player.moving) return false;
  if (!canStep(state, player.cx, player.cy, dx, dy)) return false;
  player.facing = { dx, dy };
  player.fromX = player.cx;
  player.fromY = player.cy;
  player.toX = player.cx + dx;
  player.toY = player.cy + dy;
  player.moveT = 0;
  player.moving = true;
  return true;
}

/** What happens when a glide lands on its cell. Returns an event name or null. */
function arrive(state) {
  const player = state.player;
  player.cx = player.toX;
  player.cy = player.toY;
  player.px = player.cx;
  player.py = player.cy;
  player.moving = false;
  player.moveT = 1;
  state.steps += 1;
  markExplored(state, player.cx, player.cy);
  player.trail.push({ x: player.cx, y: player.cy, life: 0.5 });
  if (player.trail.length > 10) player.trail.shift();

  const trap = itemAt(state.items, player.cx, player.cy);
  if (trap !== null && trap.kind === ITEM_TRAP && player.invulnerable <= 0) {
    state.lives -= 1;
    state.elapsed += TRAP_PENALTY_SECONDS;
    player.invulnerable = TRAP_INVULNERABLE;
    player.cx = state.start.x;
    player.cy = state.start.y;
    player.px = state.start.x;
    player.py = state.start.y;
    player.autoPath = [];
    return state.lives <= 0 ? 'gameover' : 'trap';
  }
  const event = collectOnArrival(state, player.cx, player.cy);
  if (player.cx === state.exit.x && player.cy === state.exit.y) return 'exit';
  return event;
}

/**
 * Advance the glide by dt seconds. Returns an event name when something
 * happened on arrival, or null. The auto-path (from a mouse click) feeds the
 * next step by itself; a buffered key direction is tried when it runs out.
 */
export function updatePlayer(state, dt) {
  const player = state.player;
  if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
  for (const dot of player.trail) dot.life -= dt;
  player.trail = player.trail.filter((dot) => dot.life > 0);
  if (!player.moving) {
    let next = null;
    if (player.autoPath.length > 0) next = player.autoPath.shift();
    else if (player.buffered !== null) {
      next = player.buffered;
      player.buffered = null;
    }
    if (next !== null) {
      if (!beginStep(state, next.dx, next.dy)) player.autoPath = [];
    }
    return null;
  }
  player.moveT += dt / MOVE_SECONDS;
  const t = Math.min(1, player.moveT);
  player.px = player.fromX + (player.toX - player.fromX) * t;
  player.py = player.fromY + (player.toY - player.fromY) * t;
  if (player.moveT >= 1) return arrive(state);
  return null;
}

/**
 * Queue a direction from the keyboard. When the player is mid-glide it is
 * buffered for the next cell; a held key re-queues every frame, so holding a
 * direction walks on.
 */
export function queueDirection(state, dx, dy) {
  const player = state.player;
  if (!player.moving) {
    if (!beginStep(state, dx, dy)) {
      // A wall: remember the wish briefly so turning a corner still works.
      player.buffered = { dx, dy };
    }
  } else {
    player.buffered = { dx, dy };
  }
}

/** Walk the given path of cells (from a mouse click), dropping the cell we stand on. */
export function followPath(state, path) {
  const player = state.player;
  const steps = path.filter((cell) => !(cell.x === player.cx && cell.y === player.cy));
  player.autoPath = steps.map((cell, index) => {
    const from = index === 0 ? { x: player.cx, y: player.cy } : steps[index - 1];
    return { dx: cell.x - from.x, dy: cell.y - from.y };
  });
}

/**
 * Blast the wall in front of the player with a bomb: it becomes floor, the
 * minimap learns it, and the run gets a shortcut. Returns true when a wall
 * was actually blasted.
 */
export function useBomb(state) {
  const player = state.player;
  if (state.bombs <= 0 || player.moving) return false;
  const wx = player.cx + player.facing.dx;
  const wy = player.cy + player.facing.dy;
  if (wx <= 0 || wy <= 0 || wx >= state.cols - 1 || wy >= state.rows - 1) return false;
  if (state.walls[cellIndex(state.cols, wx, wy)] !== 1) return false;
  state.walls[cellIndex(state.cols, wx, wy)] = 0;
  state.bombs -= 1;
  state.score = Math.max(0, state.score - 25);
  markExplored(state, wx, wy);
  return true;
}
