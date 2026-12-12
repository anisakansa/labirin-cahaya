// The screenshot scenes behind ?shot=start|play|end|victory. Each one plays the
// real rules forward from a fresh run, steered by the shortest path to the
// exit, so the frame is what a real game looks like and the same seed always
// gives the same frame. No screenshot is staged by hand.
import { LEVEL_PAR_SECONDS, LEVEL_POINTS } from './config.js';
import { ITEM_GEM } from './items.js';
import { findPath } from './maze.js';
import { queueDirection, updatePlayer } from './player.js';

const STEP = 1 / 60;
const MAX_FRAMES = 40000;

/**
 * Walk the player toward `target` one cell at a time, following the shortest
 * path, advancing the clock as it goes. Returns 'exit' when the player reaches
 * the exit mid-walk (the caller then loads the next level), 'arrived' when the
 * target cell is reached, or 'stuck' when the path runs out.
 */
function walkToward(state, target, onLevelComplete) {
  let frames = 0;
  while ((state.player.cx !== target.x || state.player.cy !== target.y) && frames < MAX_FRAMES) {
    if (!state.player.moving) {
      const path = findPath(state.walls, state.cols, state.rows, state.player.cx, state.player.cy, target.x, target.y);
      if (path.length < 2) return 'stuck';
      const next = path[1];
      queueDirection(state, next.x - state.player.cx, next.y - state.player.cy);
    }
    const event = updatePlayer(state, STEP);
    state.elapsed += STEP;
    state.levelElapsed += STEP;
    frames += 1;
    if (event === 'exit') {
      onLevelComplete(state);
      return 'exit';
    }
    if (event === 'gameover') return 'gameover';
  }
  return 'arrived';
}

/**
 * Stage the named scene on a fresh run and return the screen to draw over it.
 * `api` is the two run transitions main.js owns: what happens when a level is
 * finished, and the totals a finished run shows.
 */
export function stageShot(name, state, api) {
  if (name === 'play') {
    const target = state.solution[Math.floor(state.solution.length * 0.45)];
    walkToward(state, target, () => {});
    return { screen: 'play' };
  }
  if (name === 'end') {
    api.loadLevel(state, 1);
    const target = state.solution[Math.floor(state.solution.length * 0.88)];
    walkToward(state, target, () => {});
    return { screen: 'play' };
  }
  if (name === 'victory') {
    const onExit = (finished) => {
      finished.score += LEVEL_POINTS + Math.max(0, Math.round((LEVEL_PAR_SECONDS - finished.levelElapsed) * 2));
      if (finished.levelIndex < 3) api.loadLevel(finished, finished.levelIndex + 1);
    };
    for (let level = 0; level < 4; level += 1) {
      // Detour for the gems close to the route, the way a real player would,
      // before heading for the exit.
      let advanced = false;
      for (const item of [...state.items.values()]) {
        if (item.kind !== ITEM_GEM || item.taken) continue;
        const route = findPath(state.walls, state.cols, state.rows, state.player.cx, state.player.cy, item.x, item.y);
        if (route.length >= 2 && route.length <= 26) {
          if (walkToward(state, item, onExit) === 'exit') {
            advanced = true;
            break;
          }
        }
      }
      if (advanced) continue;
      const result = walkToward(state, state.exit, onExit);
      if (result !== 'exit' && level < 3) break;
      if (result === 'exit' && level === 3) break;
    }
    api.finishRun(state);
    return { screen: 'victory' };
  }
  return { screen: 'title' };
}
