// Everything that sits on a maze cell and changes the run: light gems, coloured
// keys and the doors they open, portal pairs, spike traps. Items live in a Map
// keyed by "x,y" on the level state; a door is an item too, because it blocks
// the cell until its key is held.
import { KEY_COLORS } from './config.js';

export const ITEM_GEM = 'gem';
export const ITEM_KEY = 'key';
export const ITEM_DOOR = 'door';
export const ITEM_PORTAL = 'portal';
export const ITEM_TRAP = 'trap';

export function itemKey(x, y) {
  return `${x},${y}`;
}

export function makeGem(x, y) {
  return { kind: ITEM_GEM, x, y, color: KEY_COLORS.gold, taken: false };
}

export function makeKey(x, y, color) {
  return { kind: ITEM_KEY, x, y, color, taken: false };
}

export function makeDoor(x, y, color) {
  return { kind: ITEM_DOOR, x, y, color, taken: false };
}

export function makePortal(x, y, partner) {
  return { kind: ITEM_PORTAL, x, y, partner, color: '#b678ff', taken: false };
}

export function makeTrap(x, y) {
  return { kind: ITEM_TRAP, x, y, color: '#ff3d5e', taken: false };
}

/** The item on a cell, or null. */
export function itemAt(items, x, y) {
  return items.get(itemKey(x, y)) ?? null;
}

/**
 * Whether the player may step onto (x, y): a door cell stays shut until the
 * matching key is in the player's pocket.
 */
export function cellEnterable(state, x, y) {
  const item = itemAt(state.items, x, y);
  if (item !== null && item.kind === ITEM_DOOR && !item.taken) {
    return state.keys.has(item.color);
  }
  return true;
}

/**
 * What happens when the player arrives on a cell: gems and keys are pocketed,
 * doors swing open, portals jump the player to their partner. Returns a short
 * event name the caller turns into a sound and a toast, or null.
 */
export function collectOnArrival(state, x, y) {
  const item = itemAt(state.items, x, y);
  if (item === null || item.taken) return null;
  if (item.kind === ITEM_GEM) {
    item.taken = true;
    state.gems += 1;
    state.score += 100;
    return 'gem';
  }
  if (item.kind === ITEM_KEY) {
    item.taken = true;
    state.keys.add(item.color);
    return 'key';
  }
  if (item.kind === ITEM_DOOR) {
    item.taken = true;
    return 'door';
  }
  if (item.kind === ITEM_PORTAL) {
    const partner = item.partner;
    state.player.cx = partner.x;
    state.player.cy = partner.y;
    state.player.px = partner.x;
    state.player.py = partner.y;
    state.player.moving = false;
    state.player.autoPath = [];
    state.player.invulnerable = Math.max(state.player.invulnerable, 0.4);
    markExplored(state, partner.x, partner.y);
    return 'portal';
  }
  return null;
}

/** Mark a cell and its neighbours as seen, for the minimap. */
export function markExplored(state, x, y) {
  const { cols, rows } = state;
  for (let dy = -1; dy <= 1; dy += 1) {
    for (let dx = -1; dx <= 1; dx += 1) {
      const nx = x + dx;
      const ny = y + dy;
      if (nx >= 0 && ny >= 0 && nx < cols && ny < rows) state.explored[ny * cols + nx] = 1;
    }
  }
}
