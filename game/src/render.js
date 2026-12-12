// Everything the eye sees: the maze with its camera, the glowing exit, keys,
// doors, portals, traps and gems, the HUD (timer, steps, level, keys, lives,
// bombs), the minimap that fills as you explore, toasts, and the title,
// pause, level-clear, victory and game-over screens. No rules live here.
import { CELL, HUD_HEIGHT, KEY_COLORS, PALETTE, VIEW } from './config.js';
import { cellIndex } from './maze.js';
import { ITEM_DOOR, ITEM_GEM, ITEM_KEY, ITEM_PORTAL, ITEM_TRAP, itemAt } from './items.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_CLEAR = 'clear';
export const SCREEN_VICTORY = 'victory';
export const SCREEN_OVER = 'over';

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(total / 60);
  const rest = total % 60;
  return `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

/**
 * Where the maze camera sits, in world pixels, and at what zoom. During play
 * the camera follows the player at 1:1; on the title screen it pulls back so
 * the whole maze fits the screen behind the title panel.
 */
export function cameraFor(state, screen) {
  const worldW = state.cols * CELL;
  const worldH = state.rows * CELL;
  const viewW = VIEW.width;
  const viewH = VIEW.height - HUD_HEIGHT;
  if (screen === SCREEN_TITLE) {
    const scale = Math.min(viewW / worldW, viewH / worldH);
    return { x: (worldW - viewW / scale) / 2, y: (worldH - viewH / scale) / 2, scale };
  }
  const px = state.player.px * CELL + CELL / 2;
  const py = state.player.py * CELL + CELL / 2;
  let x = 0;
  let y = 0;
  if (worldW > viewW) x = Math.min(Math.max(0, px - viewW / 2), worldW - viewW);
  else x = (worldW - viewW) / 2;
  if (worldH > viewH) y = Math.min(Math.max(0, py - viewH / 2), worldH - viewH);
  else y = (worldH - viewH) / 2;
  return { x, y, scale: 1 };
}

function drawDiamond(ctx, x, y, radius, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - radius);
  ctx.lineTo(x + radius, y);
  ctx.lineTo(x, y + radius);
  ctx.lineTo(x - radius, y);
  ctx.closePath();
  ctx.fill();
}

function drawHeart(ctx, x, y, size, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y + size * 0.9);
  ctx.bezierCurveTo(x - size * 1.2, y, x - size * 0.5, y - size, x, y - size * 0.25);
  ctx.bezierCurveTo(x + size * 0.5, y - size, x + size * 1.2, y, x, y + size * 0.9);
  ctx.fill();
}

function drawKeyShape(ctx, x, y, size, color) {
  ctx.strokeStyle = color;
  ctx.fillStyle = color;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(x - size * 0.25, y, size * 0.45, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(x + size * 0.15, y);
  ctx.lineTo(x + size, y);
  ctx.moveTo(x + size * 0.6, y);
  ctx.lineTo(x + size * 0.6, y + size * 0.45);
  ctx.moveTo(x + size * 0.9, y);
  ctx.lineTo(x + size * 0.9, y + size * 0.45);
  ctx.stroke();
}

/** The maze in world coordinates (the caller sets the camera transform). */
function drawMaze(ctx, state, now) {
  for (let y = 0; y < state.rows; y += 1) {
    for (let x = 0; x < state.cols; x += 1) {
      const px = x * CELL;
      const py = y * CELL;
      const wall = state.walls[cellIndex(state.cols, x, y)] === 1;
      if (wall) {
        ctx.fillStyle = PALETTE.wall;
        ctx.fillRect(px, py, CELL, CELL);
        // A lit top edge where the wall meets open floor: walls read instantly.
        if (y > 0 && state.walls[cellIndex(state.cols, x, y - 1)] === 0) {
          ctx.fillStyle = PALETTE.wallTop;
          ctx.fillRect(px, py, CELL, 4);
        }
        if (x > 0 && state.walls[cellIndex(state.cols, x - 1, y)] === 0) {
          ctx.fillStyle = PALETTE.wallEdge;
          ctx.fillRect(px, py, 3, CELL);
        }
      } else {
        ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
        ctx.fillRect(px, py, CELL, CELL);
      }
    }
  }

  // The golden exit: a pulsing portal worth finding.
  const exitPx = state.exit.x * CELL + CELL / 2;
  const exitPy = state.exit.y * CELL + CELL / 2;
  const pulse = 0.5 + 0.5 * Math.sin(now * 3);
  const glow = ctx.createRadialGradient(exitPx, exitPy, 2, exitPx, exitPy, CELL * (0.9 + pulse * 0.35));
  glow.addColorStop(0, 'rgba(255, 211, 77, 0.85)');
  glow.addColorStop(0.5, 'rgba(255, 211, 77, 0.25)');
  glow.addColorStop(1, 'rgba(255, 211, 77, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(exitPx - CELL, exitPy - CELL, CELL * 2, CELL * 2);
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.arc(exitPx, exitPy, 9 + pulse * 2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = PALETTE.exitRing;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(exitPx, exitPy, 13 + pulse * 3, 0, Math.PI * 2);
  ctx.stroke();

  // Items, only where they still sit.
  for (const item of state.items.values()) {
    if (item.taken) continue;
    const ix = item.x * CELL + CELL / 2;
    const iy = item.y * CELL + CELL / 2;
    if (item.kind === ITEM_GEM) {
      const bob = Math.sin(now * 2 + item.x) * 2;
      drawDiamond(ctx, ix, iy + bob, 8, PALETTE.gem);
      ctx.fillStyle = 'rgba(255,255,255,0.85)';
      ctx.fillRect(ix - 1, iy + bob - 4, 2, 2);
    } else if (item.kind === ITEM_KEY) {
      drawKeyShape(ctx, ix, iy, 9, KEY_COLORS[item.color]);
    } else if (item.kind === ITEM_DOOR) {
      ctx.fillStyle = KEY_COLORS[item.color];
      ctx.fillRect(ix - 13, iy - 13, 26, 26);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(ix - 13, iy - 13, 26, 5);
      ctx.fillStyle = '#10142a';
      ctx.fillRect(ix - 3, iy - 2, 6, 4);
    } else if (item.kind === ITEM_PORTAL) {
      const spin = now * 1.5 + item.x;
      ctx.strokeStyle = PALETTE.portal;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(ix, iy, 11, spin, spin + Math.PI * 1.4);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ix, iy, 6, spin + Math.PI, spin + Math.PI * 2.2);
      ctx.stroke();
    } else if (item.kind === ITEM_TRAP) {
      ctx.fillStyle = PALETTE.trap;
      for (let spike = -1; spike <= 1; spike += 1) {
        ctx.beginPath();
        ctx.moveTo(ix + spike * 9 - 4, iy + 8);
        ctx.lineTo(ix + spike * 9, iy - 8);
        ctx.lineTo(ix + spike * 9 + 4, iy + 8);
        ctx.closePath();
        ctx.fill();
      }
    }
  }
}

function drawPlayer(ctx, state, now) {
  const player = state.player;
  for (const dot of player.trail) {
    const tx = dot.x * CELL + CELL / 2;
    const ty = dot.y * CELL + CELL / 2;
    ctx.globalAlpha = Math.max(0, dot.life) * 0.7;
    ctx.fillStyle = PALETTE.playerTrail;
    ctx.beginPath();
    ctx.arc(tx, ty, 6, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const px = player.px * CELL + CELL / 2;
  const py = player.py * CELL + CELL / 2;
  const blink = player.invulnerable > 0 && Math.floor(now * 10) % 2 === 0;
  if (!blink) {
    const glow = ctx.createRadialGradient(px, py, 2, px, py, 26);
    glow.addColorStop(0, 'rgba(78, 240, 224, 0.6)');
    glow.addColorStop(1, 'rgba(78, 240, 224, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(px - 26, py - 26, 52, 52);
    ctx.fillStyle = PALETTE.player;
    ctx.beginPath();
    ctx.arc(px, py, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#0b0e1a';
    ctx.beginPath();
    ctx.arc(px + player.facing.dx * 4, py + player.facing.dy * 4, 4, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawHud(ctx, state, view) {
  ctx.fillStyle = PALETTE.hud;
  ctx.fillRect(0, 0, VIEW.width, HUD_HEIGHT);
  ctx.fillStyle = PALETTE.hudBorder;
  ctx.fillRect(0, HUD_HEIGHT - 2, VIEW.width, 2);

  ctx.textBaseline = 'middle';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LABIRIN CAHAYA', 18, 24);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(`LEVEL ${state.levelIndex + 1}/${view.totalLevels}`, 18, 48);

  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`WAKTU ${formatTime(state.elapsed)}`, 470, 26);
  ctx.fillText(`LANGKAH ${state.steps}`, 700, 26);
  ctx.fillStyle = PALETTE.muted;
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / panah bergerak  •  klik sel untuk jalan  •  B bom  •  P jeda', 585, 50);

  ctx.textAlign = 'right';
  let x = VIEW.width - 18;
  ctx.fillStyle = PALETTE.text;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText(`${state.gems}`, x, 26);
  drawDiamond(ctx, x - 34, 26, 8, PALETTE.gem);
  x -= 64;
  for (const color of ['red', 'blue', 'gold']) {
    if (state.keys.has(color)) {
      drawKeyShape(ctx, x, 26, 8, KEY_COLORS[color]);
      x -= 30;
    }
  }
  x -= 8;
  for (let life = 0; life < 3; life += 1) {
    drawHeart(ctx, x, 26, 9, life < state.lives ? '#ff5a6e' : '#3a3350');
    x -= 26;
  }
  ctx.fillStyle = PALETTE.bomb;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`BOM ${state.bombs}`, x - 6, 26);
}

function drawMinimap(ctx, state) {
  const mapW = state.cols * CELL;
  const mapH = state.rows * CELL;
  const scale = Math.min(216 / mapW, 132 / mapH);
  const width = Math.floor(mapW * scale);
  const height = Math.floor(mapH * scale);
  const x0 = VIEW.width - width - 14;
  const y0 = HUD_HEIGHT + 12;
  ctx.fillStyle = 'rgba(10, 13, 24, 0.88)';
  ctx.fillRect(x0 - 6, y0 - 6, width + 12, height + 26);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x0 - 6, y0 - 6, width + 12, height + 26);
  for (let y = 0; y < state.rows; y += 1) {
    for (let x = 0; x < state.cols; x += 1) {
      if (state.explored[cellIndex(state.cols, x, y)] !== 1) continue;
      ctx.fillStyle = state.walls[cellIndex(state.cols, x, y)] === 1 ? '#4a5a8a' : '#2a3358';
      ctx.fillRect(x0 + x * CELL * scale, y0 + y * CELL * scale, Math.ceil(CELL * scale), Math.ceil(CELL * scale));
    }
  }
  ctx.fillStyle = PALETTE.exit;
  ctx.beginPath();
  ctx.arc(x0 + state.exit.x * CELL * scale + (CELL * scale) / 2, y0 + state.exit.y * CELL * scale + (CELL * scale) / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(x0 + state.player.px * CELL * scale + (CELL * scale) / 2, y0 + state.player.py * CELL * scale + (CELL * scale) / 2, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.muted;
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PETA', x0 + width / 2, y0 + height + 12);
}

function drawToast(ctx, view) {
  if (view.toast === null || view.toastAge > 2.2) return;
  const alpha = view.toastAge > 1.6 ? Math.max(0, 1 - (view.toastAge - 1.6) / 0.6) : 1;
  ctx.globalAlpha = alpha;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.textAlign = 'center';
  const width = ctx.measureText(view.toast).width + 36;
  ctx.fillStyle = 'rgba(16, 20, 42, 0.92)';
  ctx.fillRect((VIEW.width - width) / 2, HUD_HEIGHT + 14, width, 40);
  ctx.strokeStyle = PALETTE.gold;
  ctx.lineWidth = 1;
  ctx.strokeRect((VIEW.width - width) / 2, HUD_HEIGHT + 14, width, 40);
  ctx.fillStyle = PALETTE.text;
  ctx.fillText(view.toast, VIEW.width / 2, HUD_HEIGHT + 35);
  ctx.globalAlpha = 1;
}

function drawPanel(ctx, title, lines, footnote, dim = 0.72) {
  ctx.fillStyle = `rgba(5, 7, 16, ${dim})`;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const width = 640;
  const height = 150 + lines.length * 38 + (footnote === null ? 0 : 56);
  const x0 = (VIEW.width - width) / 2;
  const y0 = (VIEW.height - height) / 2;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(x0, y0, width, height);
  ctx.strokeStyle = PALETTE.panelBorder;
  ctx.lineWidth = 2;
  ctx.strokeRect(x0, y0, width, height);
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.gold;
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(title, VIEW.width / 2, y0 + 62);
  ctx.fillStyle = PALETTE.text;
  ctx.font = '21px system-ui, sans-serif';
  lines.forEach((line, index) => {
    ctx.fillText(line, VIEW.width / 2, y0 + 116 + index * 38);
  });
  if (footnote !== null) {
    ctx.fillStyle = PALETTE.muted;
    ctx.font = 'bold 18px system-ui, sans-serif';
    ctx.fillText(footnote, VIEW.width / 2, y0 + height - 30);
  }
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function draw(state, view, now) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    const camera = cameraFor(state, view.screen);
    ctx.save();
    ctx.translate(0, HUD_HEIGHT);
    ctx.scale(camera.scale, camera.scale);
    ctx.translate(-camera.x, -camera.y);
    drawMaze(ctx, state, now);
    drawPlayer(ctx, state, now);
    ctx.restore();
    drawHud(ctx, state, view);
    drawMinimap(ctx, state);
    drawToast(ctx, view);

    if (view.screen === SCREEN_TITLE) {
      drawPanel(
        ctx,
        'LABIRIN CAHAYA',
        [
          'Cari portal emas di ujung labirin — peta terisi saat kamu menjelajah.',
          'Kumpulkan permata cahaya, buka pintu dengan kunci warna,',
          'lewat portal, dan hindari jebakan duri. Bom (B) membuka jalan baru.',
          `Skor terbaik: ${view.best}   •   4 level, makin besar makin sulit`,
        ],
        'TEKAN ENTER ATAU KLIK UNTUK MULAI',
        0.45,
      );
    } else if (view.screen === SCREEN_PAUSED) {
      drawPanel(ctx, 'JEDA', ['Istirahat sebentar — labirin menunggu.', `Waktu ${formatTime(state.elapsed)}  •  Langkah ${state.steps}`], 'TEKAN P UNTUK LANJUT');
    } else if (view.screen === SCREEN_CLEAR) {
      drawPanel(
        ctx,
        `LEVEL ${state.levelIndex + 1} SELESAI!`,
        [`Waktu level: ${formatTime(view.clearTime)}  •  Langkah: ${view.clearSteps}`, `Permata: ${view.clearGems}  •  Skor: ${view.clearScore}`],
        'TEKAN ENTER — LEVEL BERIKUTNYA',
      );
    } else if (view.screen === SCREEN_VICTORY) {
      drawPanel(
        ctx,
        'KAMU MENEMUKAN CAHAYA!',
        [
          `Waktu total: ${formatTime(view.totalTime)}  •  Langkah: ${view.totalSteps}`,
          `Permata cahaya: ${view.totalGems}  •  SKOR AKHIR: ${view.totalScore}`,
          `Skor terbaik: ${view.best}`,
        ],
        'TEKAN ENTER UNTUK MAIN LAGI',
      );
    } else if (view.screen === SCREEN_OVER) {
      drawPanel(
        ctx,
        'GAME OVER',
        [`Jebakan menghabiskan 3 nyawamu di level ${state.levelIndex + 1}.`, `Waktu ${formatTime(state.elapsed)}  •  Langkah ${state.steps}  •  Skor ${state.score}`],
        'TEKAN ENTER UNTUK COBA LAGI',
      );
    }
  }

  return { draw };
}
