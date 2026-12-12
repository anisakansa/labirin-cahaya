// Boot and the one loop: input is read every frame, the player advances in
// fixed 1/60 s steps, and the renderer paints what is there. The game moves
// between six screens: title, play, paused, level-clear, victory and game over.
//
// ?seed=N fixes the mazes. ?shot=start|play|end|victory (with &seed=N) stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BASE_SEED, BEST_KEY, CELL, HUD_HEIGHT, LEVEL_PAR_SECONDS, LEVEL_POINTS, LEVEL_TABLE, STEP } from './config.js';
import { createRun, loadLevelInto } from './levels.js';
import { findPath } from './maze.js';
import { followPath, queueDirection, updatePlayer, useBomb } from './player.js';
import {
  ACTION_BOMB,
  ACTION_CONFIRM,
  ACTION_MUTE,
  ACTION_PAUSE,
  ACTION_RESTART,
  createInput,
} from './input.js';
import {
  cameraFor,
  createRenderer,
  SCREEN_CLEAR,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_VICTORY,
} from './render.js';
import { stageShot } from './shots.js';
import {
  isMuted,
  playBomb,
  playBump,
  playDoor,
  playGameOver,
  playGem,
  playKey,
  playLevelClear,
  playMove,
  playPortal,
  playTrap,
  playVictory,
  toggleMuted,
  unlockAudio,
} from './audio.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : BASE_SEED;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
const state = createRun(seed);

const view = {
  screen: SCREEN_TITLE,
  best: 0,
  totalLevels: LEVEL_TABLE.length,
  toast: null,
  toastAge: 99,
  clearTime: 0,
  clearSteps: 0,
  clearGems: 0,
  clearScore: 0,
  totalTime: 0,
  totalSteps: 0,
  totalGems: 0,
  totalScore: 0,
};

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function showToast(message) {
  view.toast = message;
  view.toastAge = 0;
}

function announce(message) {
  status.textContent = message;
}

function newRun() {
  const fresh = createRun(seed);
  Object.assign(state, fresh);
  state.player = fresh.player;
  view.screen = SCREEN_TITLE;
  view.toast = null;
  announce('Labirin Cahaya. Press Enter or click to start.');
}

function startLevel() {
  view.screen = SCREEN_PLAY;
  announce(`Level ${state.levelIndex + 1}. Find the golden portal.`);
}

function completeLevel() {
  const bonus = LEVEL_POINTS + Math.max(0, Math.round((LEVEL_PAR_SECONDS - state.levelElapsed) * 2));
  state.score += bonus;
  view.clearTime = state.levelElapsed;
  view.clearSteps = state.steps;
  view.clearGems = state.gems;
  view.clearScore = state.score;
  playLevelClear();
  if (state.levelIndex >= LEVEL_TABLE.length - 1) {
    finishRun();
    return;
  }
  view.screen = SCREEN_CLEAR;
  announce(`Level ${state.levelIndex + 1} clear. Score ${state.score}.`);
}

function finishRun() {
  view.totalTime = state.elapsed;
  view.totalSteps = state.steps;
  view.totalGems = state.gems;
  view.totalScore = state.score;
  if (state.score > view.best) {
    view.best = state.score;
    saveBest(view.best);
  }
  view.screen = SCREEN_VICTORY;
  playVictory();
  announce(`Victory! Score ${state.score} in ${state.elapsed} seconds.`);
}

function endRun() {
  view.screen = SCREEN_OVER;
  playGameOver();
  announce(`Game over. Score ${state.score}.`);
}

function handleEvent(event) {
  if (event === null) return;
  if (event === 'gem') {
    playGem();
    showToast('Permata cahaya! +100');
  } else if (event === 'key') {
    playKey();
    showToast('Kunci didapat — pintu sewarna terbuka!');
  } else if (event === 'door') {
    playDoor();
    showToast('Pintu terbuka!');
  } else if (event === 'portal') {
    playPortal();
    showToast('Portal! Kamu berpindah tempat.');
  } else if (event === 'trap') {
    playTrap();
    showToast(`Jebakan duri! +${5} detik, 1 nyawa hilang.`);
  } else if (event === 'exit') {
    completeLevel();
  } else if (event === 'gameover') {
    endRun();
  }
}

function runShot(name) {
  const api = {
    loadLevel: (runState, index) => loadLevelInto(runState, index),
    finishRun: (runState) => {
      view.totalTime = runState.elapsed;
      view.totalSteps = runState.steps;
      view.totalGems = runState.gems;
      view.totalScore = runState.score;
      if (runState.score > view.best) view.best = runState.score;
    },
  };
  const scene = stageShot(name, state, api);
  view.screen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(state, view, performance.now() / 1000);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  view.best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function screenPointToCell(point) {
    // Undo the camera and the HUD: maze pixels start below the HUD bar, and
    // the camera shifts the world when the maze is larger than the screen.
    const camera = cameraFor(state, view.screen);
    const worldX = point.x / camera.scale + camera.x;
    const worldY = (point.y - HUD_HEIGHT) / camera.scale + camera.y;
    return { x: Math.floor(worldX / CELL), y: Math.floor(worldY / CELL) };
  }

  function handleClick(point) {
    if (point === null) return;
    if (view.screen !== SCREEN_PLAY) {
      if (view.screen === SCREEN_TITLE) startLevel();
      return;
    }
    const cell = screenPointToCell(point);
    if (cell.x < 0 || cell.y < 0 || cell.x >= state.cols || cell.y >= state.rows) return;
    const path = findPath(state.walls, state.cols, state.rows, state.player.cx, state.player.cy, cell.x, cell.y);
    if (path.length >= 2) followPath(state, path);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      toggleMuted();
      showToast(isMuted() ? 'Suara mati' : 'Suara hidup');
    }
    if (actions & ACTION_RESTART && view.screen === SCREEN_PLAY) {
      loadLevelInto(state, state.levelIndex);
      showToast('Level diulang dari awal');
      return;
    }
    if (actions & ACTION_BOMB && view.screen === SCREEN_PLAY) {
      if (useBomb(state)) {
        playBomb();
        showToast('Bom! Dinding runtuh — jalan baru terbuka.');
      } else {
        playBump();
      }
      return;
    }
    if (actions & ACTION_PAUSE && view.screen === SCREEN_PLAY) {
      view.screen = SCREEN_PAUSED;
      announce('Paused.');
      return;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && view.screen === SCREEN_PAUSED) {
      view.screen = SCREEN_PLAY;
      announce('Playing.');
      return;
    }
    if (actions & ACTION_CONFIRM && view.screen === SCREEN_TITLE) startLevel();
    else if (actions & ACTION_CONFIRM && view.screen === SCREEN_CLEAR) {
      loadLevelInto(state, state.levelIndex + 1);
      startLevel();
    } else if (actions & ACTION_CONFIRM && (view.screen === SCREEN_VICTORY || view.screen === SCREEN_OVER)) {
      newRun();
      startLevel();
    }
  }

  function step() {
    const direction = input.direction();
    if (direction !== null) queueDirection(state, direction.dx, direction.dy);
    const event = updatePlayer(state, STEP);
    if (event === 'gem' || event === 'key' || event === 'door' || event === 'portal') playMove();
    handleEvent(event);
    state.elapsed += STEP;
    state.levelElapsed += STEP;
    view.toastAge += STEP;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    unlockAudio();
    handleActions();
    handleClick(input.takeClick());
    if (view.screen === SCREEN_PLAY) {
      while (accumulator >= STEP) {
        step();
        accumulator -= STEP;
        if (view.screen !== SCREEN_PLAY) break;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(state, view, now / 1000);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && view.screen === SCREEN_PLAY) {
      view.screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Labirin Cahaya. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) {
  view.best = readBest();
  runShot(shot);
} else {
  runGame();
}
