// Bannerfall rendering: the painted board, terrain and unit figures.
// Everything is drawn in code on canvas — no image assets.

import { BOARD_X, BOARD_Y, CLASSES, COLS, ROWS, TILE, terrainChar } from './data.js';
import { key } from './rules.js';

export const tileCenter = (x, y) => ({
  x: BOARD_X + x * TILE + TILE / 2,
  y: BOARD_Y + y * TILE + TILE / 2,
});

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function hash(x, y, salt) {
  let n = (x * 374761393 + y * 668265263 + (salt || 0) * 2246822519) >>> 0;
  n = (n ^ (n >> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >> 16)) >>> 0) / 4294967295;
}

export function drawBackdrop(ctx, w, h, time) {
  const sky = ctx.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#241a20');
  sky.addColorStop(0.45, '#1d1611');
  sky.addColorStop(1, '#120e0b');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, h);
  // Drifting embers behind the board.
  for (let i = 0; i < 42; i++) {
    const ex = (hash(i, 7) * w + time * (6 + hash(i, 3) * 14)) % w;
    const ey = h - ((hash(i, 11) * h + time * (10 + hash(i, 5) * 22)) % h);
    ctx.fillStyle = 'rgba(255,150,70,' + (0.10 + hash(i, 13) * 0.22) + ')';
    ctx.beginPath();
    ctx.arc(ex, ey, 1 + hash(i, 17) * 2, 0, 6.29);
    ctx.fill();
  }
}

function drawTileBase(ctx, ch, x, y) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const checker = (x + y) % 2 === 0;
  const palettes = {
    '.': checker ? ['#5d7d43', '#54743d'] : ['#55753e', '#4d6b38'],
    r: checker ? ['#8a7355', '#7d684c'] : ['#826c4f', '#756046'],
    F: checker ? ['#41663a', '#395c34'] : ['#3c6036', '#345430'],
    H: checker ? ['#7d7a58', '#716e4f'] : ['#757250', '#696647'],
    U: checker ? ['#6e6a63', '#625e58'] : ['#66625c', '#5a564f'],
    S: checker ? ['#7a7d5c', '#6e7152'] : ['#727556', '#666a4b'],
    B: checker ? ['#8d7a63', '#7f6e58'] : ['#85735c', '#776550'],
    W: checker ? ['#2e5d73', '#295468'] : ['#2a576e', '#254e62'],
    X: checker ? ['#4a444e', '#413c45'] : ['#443f48', '#3a363f'],
  };
  const [top, bottom] = palettes[ch] || palettes['.'];
  const g = ctx.createLinearGradient(px, py, px, py + TILE);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  ctx.fillStyle = g;
  ctx.fillRect(px, py, TILE, TILE);
}

function drawGrassTufts(ctx, x, y) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  ctx.strokeStyle = 'rgba(30,50,24,0.55)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 6; i++) {
    const gx = px + 6 + hash(x, y, i) * (TILE - 12);
    const gy = py + 10 + hash(y, x, i + 9) * (TILE - 16);
    ctx.beginPath();
    ctx.moveTo(gx, gy);
    ctx.lineTo(gx - 2.5, gy - 6);
    ctx.moveTo(gx + 3, gy);
    ctx.lineTo(gx + 4.5, gy - 7);
    ctx.stroke();
  }
  if (hash(x, y, 31) > 0.72) {
    ctx.fillStyle = hash(x, y, 32) > 0.5 ? '#e8d98a' : '#d98ab0';
    ctx.beginPath();
    ctx.arc(px + 12 + hash(x, y, 33) * 40, py + 14 + hash(x, y, 34) * 36, 2.2, 0, 6.29);
    ctx.fill();
  }
}

function drawTree(ctx, cx, cy, s, tone) {
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(cx - 2.4 * s, cy + 6 * s, 4.8 * s, 10 * s);
  const layers = [
    [17, 4, tone], [14, -5, '#2f5c33'], [10.5, -13, '#3a6e3e'], [6.5, -20, '#47824a'],
  ];
  for (const [r, dy, color] of layers) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(cx, cy + dy * s, r * s, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = 'rgba(255,190,90,0.5)';
  ctx.beginPath();
  ctx.arc(cx - 6 * s, cy - 16 * s, 2.4 * s, 0, 6.29);
  ctx.fill();
}

function drawTerrainFeature(ctx, ch, x, y, time) {
  const px = BOARD_X + x * TILE;
  const py = BOARD_Y + y * TILE;
  const cx = px + TILE / 2;
  const cy = py + TILE / 2;
  if (ch === '.' || ch === 'S') drawGrassTufts(ctx, x, y);
  if (ch === 'F') {
    drawGrassTufts(ctx, x, y);
    drawTree(ctx, cx - 13, cy + 8, 0.92, '#274f2c');
    drawTree(ctx, cx + 14, cy + 4, 1.05, '#2b5730');
    drawTree(ctx, cx + 1, cy - 8, 0.8, '#315f35');
  }
  if (ch === 'H') {
    ctx.strokeStyle = 'rgba(60,56,36,0.65)';
    ctx.lineWidth = 2.4;
    for (const r of [24, 16, 8]) {
      ctx.beginPath();
      ctx.ellipse(cx, cy + 12, r, r * 0.52, 0, Math.PI * 1.05, Math.PI * 1.95);
      ctx.stroke();
    }
    ctx.fillStyle = '#9a9576';
    ctx.beginPath();
    ctx.moveTo(cx - 14, cy + 12);
    ctx.lineTo(cx, cy - 16);
    ctx.lineTo(cx + 14, cy + 12);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c9c4a4';
    ctx.beginPath();
    ctx.moveTo(cx - 5, cy - 6);
    ctx.lineTo(cx, cy - 16);
    ctx.lineTo(cx + 5, cy - 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 16);
    ctx.lineTo(cx + 10, cy - 12);
    ctx.lineTo(cx, cy - 8);
    ctx.closePath();
    ctx.fill();
  }
  if (ch === 'W') {
    ctx.strokeStyle = 'rgba(170,220,240,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      const wy = py + 16 + i * 17;
      const wob = Math.sin(time * 2 + x * 1.7 + i * 2.1) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + wob, wy);
      ctx.quadraticCurveTo(px + 22 + wob, wy - 5, px + 34 + wob, wy);
      ctx.quadraticCurveTo(px + 46 + wob, wy + 5, px + 56 + wob, wy);
      ctx.stroke();
    }
  }
  if (ch === 'B') {
    ctx.fillStyle = 'rgba(40,30,20,0.35)';
    ctx.fillRect(px, py + 4, TILE, 5);
    ctx.fillRect(px, py + TILE - 9, TILE, 5);
    ctx.strokeStyle = 'rgba(50,38,24,0.7)';
    ctx.lineWidth = 2;
    for (let i = 1; i < 4; i++) {
      ctx.beginPath();
      ctx.moveTo(px + i * 16, py + 6);
      ctx.lineTo(px + i * 16, py + TILE - 6);
      ctx.stroke();
    }
    ctx.fillStyle = '#6e5a42';
    ctx.fillRect(px + 2, py + 2, 6, TILE - 4);
    ctx.fillRect(px + TILE - 8, py + 2, 6, TILE - 4);
  }
  if (ch === 'U') {
    ctx.fillStyle = '#8d8880';
    ctx.fillRect(cx - 20, cy - 18, 9, 34);
    ctx.fillRect(cx + 12, cy - 8, 9, 24);
    ctx.fillStyle = '#a39d94';
    ctx.fillRect(cx - 23, cy - 23, 15, 7);
    ctx.fillRect(cx + 9, cy - 13, 15, 7);
    ctx.fillStyle = 'rgba(40,38,34,0.5)';
    ctx.beginPath();
    ctx.ellipse(cx + 2, cy + 19, 20, 6, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#7c766d';
    ctx.save();
    ctx.translate(cx - 4, cy + 14);
    ctx.rotate(0.5);
    ctx.fillRect(-11, -4, 22, 8);
    ctx.restore();
  }
  if (ch === 'S') {
    const glow = 0.55 + Math.sin(time * 2.4) * 0.18;
    const rg = ctx.createRadialGradient(cx, cy, 2, cx, cy, 30);
    rg.addColorStop(0, 'rgba(255,224,150,' + glow + ')');
    rg.addColorStop(1, 'rgba(255,224,150,0)');
    ctx.fillStyle = rg;
    ctx.fillRect(px, py, TILE, TILE);
    ctx.fillStyle = '#cfc4a8';
    ctx.beginPath();
    ctx.ellipse(cx, cy + 14, 19, 7, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#e6dcc0';
    ctx.fillRect(cx - 4, cy - 20, 8, 32);
    ctx.beginPath();
    ctx.arc(cx, cy - 24, 7, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath();
    ctx.arc(cx, cy - 24, 3.4, 0, 6.29);
    ctx.fill();
  }
  if (ch === 'X') {
    ctx.fillStyle = '#5a545f';
    ctx.fillRect(px + 3, py + 8, TILE - 6, TILE - 12);
    ctx.fillStyle = '#6a636f';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 5 + i * 15, py + 2, 10, 10);
    ctx.strokeStyle = 'rgba(24,20,28,0.65)';
    ctx.lineWidth = 1.6;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(px + 6, py + 24 + i * 14);
      ctx.lineTo(px + TILE - 6, py + 24 + i * 14);
      ctx.stroke();
    }
    ctx.fillStyle = '#2c2830';
    ctx.fillRect(cx - 5, py + 26, 10, 16);
  }
  if (ch === 'r') {
    ctx.fillStyle = 'rgba(60,48,32,0.4)';
    for (let i = 0; i < 5; i++) {
      ctx.beginPath();
      ctx.ellipse(px + 10 + hash(x, y, i + 40) * 44, py + 10 + hash(y, x, i + 50) * 44,
        5 + hash(x, y, i + 60) * 5, 3.5, hash(x, y, i) * 3, 0, 6.29);
      ctx.fill();
    }
  }
}

export function drawBoard(ctx, state) {
  const { map, time } = state;
  // Board frame with a carved-wood feel.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 26;
  ctx.shadowOffsetY = 8;
  roundRect(ctx, BOARD_X - 12, BOARD_Y - 12, COLS * TILE + 24, ROWS * TILE + 24, 14);
  ctx.fillStyle = '#3a2a1c';
  ctx.fill();
  ctx.restore();
  roundRect(ctx, BOARD_X - 12, BOARD_Y - 12, COLS * TILE + 24, ROWS * TILE + 24, 14);
  ctx.strokeStyle = '#8a6a42';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTileBase(ctx, terrainChar(map, x, y), x, y);
  }
  drawOverlays(ctx, state);
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) drawTerrainFeature(ctx, terrainChar(map, x, y), x, y, time);
  }
  // Grid lines, readable but never hiding the art.
  ctx.strokeStyle = 'rgba(18,24,14,0.38)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let x = 0; x <= COLS; x++) {
    ctx.moveTo(BOARD_X + x * TILE, BOARD_Y);
    ctx.lineTo(BOARD_X + x * TILE, BOARD_Y + ROWS * TILE);
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.moveTo(BOARD_X, BOARD_Y + y * TILE);
    ctx.lineTo(BOARD_X + COLS * TILE, BOARD_Y + y * TILE);
  }
  ctx.stroke();
  drawRangeFrames(ctx, state);
}

function fillTile(ctx, x, y, style, inset) {
  const i = inset || 2;
  ctx.fillStyle = style;
  roundRect(ctx, BOARD_X + x * TILE + i, BOARD_Y + y * TILE + i, TILE - i * 2, TILE - i * 2, 7);
  ctx.fill();
}

function drawOverlays(ctx, state) {
  const pulse = 0.5 + Math.sin(state.time * 4.2) * 0.14;
  if (state.threatTiles && state.showThreat) {
    for (const t of state.threatTiles.values()) fillTile(ctx, t.x, t.y, 'rgba(200,60,50,0.13)', 3);
  }
  if (state.moveTiles) {
    for (const node of state.moveTiles.values()) {
      if (state.active && node.x === state.active.x && node.y === state.active.y) continue;
      fillTile(ctx, node.x, node.y, 'rgba(80,160,255,' + (0.17 + pulse * 0.07) + ')');
      ctx.fillStyle = 'rgba(220,240,255,0.85)';
      ctx.beginPath();
      ctx.arc(BOARD_X + node.x * TILE + TILE / 2, BOARD_Y + node.y * TILE + TILE / 2, 3.2, 0, 6.29);
      ctx.fill();
    }
  }
  if (state.attackTiles) {
    for (const t of state.attackTiles) {
      if (state.moveTiles && state.moveTiles.has(key(t.x, t.y))) continue;
      fillTile(ctx, t.x, t.y, 'rgba(235,70,55,' + (0.16 + pulse * 0.08) + ')', 4);
    }
  }
  if (state.aoeTiles) {
    for (const t of state.aoeTiles) fillTile(ctx, t.x, t.y, 'rgba(255,140,40,' + (0.42 + pulse * 0.16) + ')');
  }
  if (state.healTiles) {
    for (const t of state.healTiles) fillTile(ctx, t.x, t.y, 'rgba(90,230,140,' + (0.30 + pulse * 0.12) + ')');
  }
}

function drawRangeFrames(ctx, state) {
  const pulse = 0.6 + Math.sin(state.time * 4.2) * 0.3;
  if (state.attackTiles) {
    ctx.strokeStyle = 'rgba(255,90,70,' + pulse + ')';
    ctx.lineWidth = 2.6;
    for (const t of state.attackTiles) {
      const foe = state.units.find((u) => u.alive && u.x === t.x && u.y === t.y
        && state.active && u.team !== state.active.team);
      if (!foe) continue;
      roundRect(ctx, BOARD_X + t.x * TILE + 3, BOARD_Y + t.y * TILE + 3, TILE - 6, TILE - 6, 8);
      ctx.stroke();
    }
  }
  if (state.active && state.active.alive) {
    const c = tileCenter(state.active.px, state.active.py);
    ctx.strokeStyle = state.active.team === 'player' ? '#ffd76a' : '#ff6a55';
    ctx.lineWidth = 3;
    const r = 27 + Math.sin(state.time * 4.2) * 2;
    for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      ctx.beginPath();
      ctx.moveTo(c.x + sx * r, c.y + sy * r - sy * 11);
      ctx.lineTo(c.x + sx * r, c.y + sy * r);
      ctx.lineTo(c.x + sx * r - sx * 11, c.y + sy * r);
      ctx.stroke();
    }
  }
  if (state.cursor && state.mode !== 'title') {
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = 2.4;
    roundRect(ctx, BOARD_X + state.cursor.x * TILE + 2, BOARD_Y + state.cursor.y * TILE + 2, TILE - 4, TILE - 4, 8);
    ctx.stroke();
  }
}

// --- Unit figures: one distinct silhouette per class, drawn in code. ---

function bodyBase(ctx, c, s, color, dark) {
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 21 * s, 17 * s, 6 * s, 0, 0, 6.29);
  ctx.fill();
  const g = ctx.createLinearGradient(c.x, c.y - 20 * s, c.x, c.y + 22 * s);
  g.addColorStop(0, color);
  g.addColorStop(1, dark);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(c.x - 13 * s, c.y + 21 * s);
  ctx.quadraticCurveTo(c.x - 15 * s, c.y - 4 * s, c.x - 7 * s, c.y - 13 * s);
  ctx.lineTo(c.x + 7 * s, c.y - 13 * s);
  ctx.quadraticCurveTo(c.x + 15 * s, c.y - 4 * s, c.x + 13 * s, c.y + 21 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,10,0.55)';
  ctx.lineWidth = 1.6 * s;
  ctx.stroke();
}

function head(ctx, c, s, skin) {
  ctx.fillStyle = skin || '#e8b98d';
  ctx.beginPath();
  ctx.arc(c.x, c.y - 19 * s, 8.4 * s, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,14,10,0.4)';
  ctx.lineWidth = 1.2 * s;
  ctx.stroke();
  ctx.fillStyle = '#2b2018';
  ctx.beginPath();
  ctx.arc(c.x - 3 * s, c.y - 19 * s, 1.25 * s, 0, 6.29);
  ctx.arc(c.x + 3 * s, c.y - 19 * s, 1.25 * s, 0, 6.29);
  ctx.fill();
}

function sword(ctx, c, s, angle, blade) {
  ctx.save();
  ctx.translate(c.x + 14 * s, c.y + 2 * s);
  ctx.rotate(angle);
  ctx.fillStyle = blade || '#dfe6ee';
  ctx.beginPath();
  ctx.moveTo(-2 * s, 0);
  ctx.lineTo(2 * s, 0);
  ctx.lineTo(1.2 * s, -26 * s);
  ctx.lineTo(0, -31 * s);
  ctx.lineTo(-1.2 * s, -26 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#8a6a42';
  ctx.fillRect(-5 * s, -1 * s, 10 * s, 3 * s);
  ctx.fillRect(-1.6 * s, 2 * s, 3.2 * s, 7 * s);
  ctx.restore();
}

function bow(ctx, c, s, color) {
  ctx.save();
  ctx.translate(c.x + 13 * s, c.y - 4 * s);
  ctx.strokeStyle = color;
  ctx.lineWidth = 3 * s;
  ctx.beginPath();
  ctx.arc(0, 0, 17 * s, -1.25, 1.25);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(240,240,230,0.85)';
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(Math.cos(-1.25) * 17 * s, Math.sin(-1.25) * 17 * s);
  ctx.lineTo(Math.cos(1.25) * 17 * s, Math.sin(1.25) * 17 * s);
  ctx.stroke();
  ctx.restore();
}

function staff(ctx, c, s, orb, glow) {
  ctx.strokeStyle = '#5e4126';
  ctx.lineWidth = 3.4 * s;
  ctx.beginPath();
  ctx.moveTo(c.x + 14 * s, c.y + 20 * s);
  ctx.lineTo(c.x + 17 * s, c.y - 24 * s);
  ctx.stroke();
  if (glow) {
    const rg = ctx.createRadialGradient(c.x + 17 * s, c.y - 28 * s, 1, c.x + 17 * s, c.y - 28 * s, 15 * s);
    rg.addColorStop(0, glow);
    rg.addColorStop(1, 'rgba(255,160,60,0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(c.x + 17 * s, c.y - 28 * s, 15 * s, 0, 6.29);
    ctx.fill();
  }
  ctx.fillStyle = orb;
  ctx.beginPath();
  ctx.arc(c.x + 17 * s, c.y - 28 * s, 5.4 * s, 0, 6.29);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.arc(c.x + 15 * s, c.y - 30 * s, 1.8 * s, 0, 6.29);
  ctx.fill();
}

function shield(ctx, c, s, color, emblem) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(c.x - 20 * s, c.y - 8 * s);
  ctx.lineTo(c.x - 6 * s, c.y - 8 * s);
  ctx.lineTo(c.x - 6 * s, c.y + 8 * s);
  ctx.quadraticCurveTo(c.x - 6 * s, c.y + 18 * s, c.x - 13 * s, c.y + 21 * s);
  ctx.quadraticCurveTo(c.x - 20 * s, c.y + 18 * s, c.x - 20 * s, c.y + 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#d9c9a0';
  ctx.lineWidth = 1.8 * s;
  ctx.stroke();
  ctx.fillStyle = emblem;
  ctx.beginPath();
  ctx.moveTo(c.x - 13 * s, c.y - 3 * s);
  ctx.lineTo(c.x - 10 * s, c.y + 4 * s);
  ctx.lineTo(c.x - 16 * s, c.y + 4 * s);
  ctx.closePath();
  ctx.fill();
}

const FIGURE = {
  knight(ctx, c, s, cls) {
    bodyBase(ctx, c, s, cls.color, cls.dark);
    ctx.fillStyle = '#c8d2de';
    ctx.fillRect(c.x - 8 * s, c.y - 11 * s, 16 * s, 12 * s);
    head(ctx, c, s);
    ctx.fillStyle = '#aeb9c8';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 21 * s, 9 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#e0643c';
    ctx.beginPath();
    ctx.moveTo(c.x - 2 * s, c.y - 30 * s);
    ctx.quadraticCurveTo(c.x + 10 * s, c.y - 34 * s, c.x + 12 * s, c.y - 24 * s);
    ctx.quadraticCurveTo(c.x + 4 * s, c.y - 27 * s, c.x - 2 * s, c.y - 24 * s);
    ctx.closePath();
    ctx.fill();
    shield(ctx, c, s, '#2e5aa8', '#ffd76a');
    sword(ctx, c, s, 0.5);
  },
  archer(ctx, c, s, cls) {
    bodyBase(ctx, c, s, cls.color, cls.dark);
    head(ctx, c, s);
    ctx.fillStyle = '#2c6e3e';
    ctx.beginPath();
    ctx.moveTo(c.x - 10 * s, c.y - 12 * s);
    ctx.quadraticCurveTo(c.x, c.y - 34 * s, c.x + 10 * s, c.y - 12 * s);
    ctx.quadraticCurveTo(c.x, c.y - 18 * s, c.x - 10 * s, c.y - 12 * s);
    ctx.fill();
    ctx.strokeStyle = '#6e4a26';
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(c.x - 9 * s, c.y - 8 * s);
    ctx.lineTo(c.x + 8 * s, c.y + 12 * s);
    ctx.stroke();
    bow(ctx, c, s, '#7a5228');
  },
  mage(ctx, c, s, cls) {
    bodyBase(ctx, c, s, cls.color, cls.dark);
    ctx.fillStyle = '#ffc46b';
    ctx.beginPath();
    ctx.moveTo(c.x, c.y - 4 * s);
    ctx.lineTo(c.x + 4 * s, c.y + 8 * s);
    ctx.lineTo(c.x - 4 * s, c.y + 8 * s);
    ctx.closePath();
    ctx.fill();
    head(ctx, c, s);
    ctx.fillStyle = '#7a2e14';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 25 * s, 15 * s, 4.4 * s, 0, 0, 6.29);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(c.x - 8 * s, c.y - 25 * s);
    ctx.quadraticCurveTo(c.x - 2 * s, c.y - 46 * s, c.x + 7 * s, c.y - 44 * s);
    ctx.quadraticCurveTo(c.x + 4 * s, c.y - 34 * s, c.x + 8 * s, c.y - 25 * s);
    ctx.closePath();
    ctx.fill();
    staff(ctx, c, s, '#ff9a3c', 'rgba(255,150,60,0.55)');
  },
  cleric(ctx, c, s, cls) {
    bodyBase(ctx, c, s, '#f4e3b2', cls.dark);
    ctx.fillStyle = '#fff6dd';
    ctx.fillRect(c.x - 3 * s, c.y - 10 * s, 6 * s, 26 * s);
    head(ctx, c, s, '#c98d5e');
    ctx.strokeStyle = '#ffd76a';
    ctx.lineWidth = 2.6 * s;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 31 * s, 9 * s, 3.2 * s, 0, 0, 6.29);
    ctx.stroke();
    ctx.fillStyle = '#a97e35';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 23 * s, 8.6 * s, Math.PI * 1.02, Math.PI * 1.98);
    ctx.fill();
    staff(ctx, c, s, '#ffe9a8', 'rgba(255,230,160,0.5)');
  },
  rogue(ctx, c, s, cls) {
    bodyBase(ctx, c, s, cls.color, cls.dark);
    ctx.fillStyle = 'rgba(40,24,70,0.85)';
    ctx.beginPath();
    ctx.moveTo(c.x - 14 * s, c.y + 21 * s);
    ctx.quadraticCurveTo(c.x - 20 * s, c.y - 6 * s, c.x - 8 * s, c.y - 14 * s);
    ctx.lineTo(c.x - 4 * s, c.y + 21 * s);
    ctx.closePath();
    ctx.fill();
    head(ctx, c, s, '#d9a878');
    ctx.fillStyle = '#3d2566';
    ctx.beginPath();
    ctx.moveTo(c.x - 10 * s, c.y - 11 * s);
    ctx.quadraticCurveTo(c.x - 4 * s, c.y - 33 * s, c.x + 9 * s, c.y - 27 * s);
    ctx.quadraticCurveTo(c.x + 11 * s, c.y - 16 * s, c.x + 9 * s, c.y - 11 * s);
    ctx.quadraticCurveTo(c.x, c.y - 17 * s, c.x - 10 * s, c.y - 11 * s);
    ctx.fill();
    ctx.fillStyle = '#241640';
    ctx.fillRect(c.x - 8 * s, c.y - 16 * s, 16 * s, 5 * s);
    sword(ctx, c, s, 0.9, '#e6dcff');
    ctx.save();
    ctx.translate(c.x - 15 * s, c.y + 6 * s);
    ctx.rotate(-0.8);
    ctx.fillStyle = '#e6dcff';
    ctx.beginPath();
    ctx.moveTo(-1.6 * s, 0); ctx.lineTo(1.6 * s, 0); ctx.lineTo(0, -17 * s);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  brute(ctx, c, s, cls) {
    bodyBase(ctx, c, s, cls.color, cls.dark);
    ctx.fillStyle = '#8f8f96';
    ctx.fillRect(c.x - 11 * s, c.y - 12 * s, 22 * s, 9 * s);
    head(ctx, c, s, '#c98d6a');
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 3.4 * s;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(c.x + dir * 7 * s, c.y - 25 * s);
      ctx.quadraticCurveTo(c.x + dir * 16 * s, c.y - 30 * s, c.x + dir * 17 * s, c.y - 19 * s);
      ctx.stroke();
    }
    ctx.save();
    ctx.translate(c.x + 16 * s, c.y + 4 * s);
    ctx.rotate(0.55);
    ctx.strokeStyle = '#5e4126';
    ctx.lineWidth = 4 * s;
    ctx.beginPath(); ctx.moveTo(0, 12 * s); ctx.lineTo(0, -20 * s); ctx.stroke();
    ctx.fillStyle = '#c8ccd4';
    ctx.beginPath();
    ctx.moveTo(0, -22 * s);
    ctx.quadraticCurveTo(17 * s, -18 * s, 15 * s, -2 * s);
    ctx.quadraticCurveTo(7 * s, -8 * s, 0, -6 * s);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  },
  spearman(ctx, c, s, cls) {
    bodyBase(ctx, c, s, cls.color, cls.dark);
    head(ctx, c, s);
    ctx.fillStyle = '#7d7d85';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 21 * s, 9.4 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(c.x - 9.4 * s, c.y - 22 * s, 18.8 * s, 3 * s);
    shield(ctx, c, s, '#8a4a2a', '#ffd2a8');
    ctx.strokeStyle = '#6e4a26';
    ctx.lineWidth = 3.2 * s;
    ctx.beginPath();
    ctx.moveTo(c.x + 15 * s, c.y + 21 * s);
    ctx.lineTo(c.x + 18 * s, c.y - 30 * s);
    ctx.stroke();
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.moveTo(c.x + 14.5 * s, c.y - 29 * s);
    ctx.lineTo(c.x + 18 * s, c.y - 40 * s);
    ctx.lineTo(c.x + 21.5 * s, c.y - 29 * s);
    ctx.closePath();
    ctx.fill();
  },
  hexer(ctx, c, s, cls) {
    bodyBase(ctx, c, s, cls.color, cls.dark);
    head(ctx, c, s, '#d9c8e8');
    ctx.fillStyle = '#f0e6f7';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 19 * s, 7.6 * s, 9 * s, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#2c1438';
    ctx.beginPath();
    ctx.ellipse(c.x - 3 * s, c.y - 20 * s, 1.7 * s, 2.6 * s, 0, 0, 6.29);
    ctx.ellipse(c.x + 3 * s, c.y - 20 * s, 1.7 * s, 2.6 * s, 0, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#4c2456';
    ctx.beginPath();
    ctx.moveTo(c.x - 11 * s, c.y - 13 * s);
    ctx.quadraticCurveTo(c.x, c.y - 36 * s, c.x + 11 * s, c.y - 13 * s);
    ctx.quadraticCurveTo(c.x, c.y - 19 * s, c.x - 11 * s, c.y - 13 * s);
    ctx.fill();
    staff(ctx, c, s, '#d98aff', 'rgba(200,120,255,0.5)');
  },
  raider(ctx, c, s, cls) {
    bodyBase(ctx, c, s, cls.color, cls.dark);
    head(ctx, c, s, '#d9a878');
    ctx.fillStyle = '#5e2433';
    ctx.beginPath();
    ctx.moveTo(c.x - 10 * s, c.y - 12 * s);
    ctx.quadraticCurveTo(c.x, c.y - 33 * s, c.x + 10 * s, c.y - 12 * s);
    ctx.quadraticCurveTo(c.x, c.y - 18 * s, c.x - 10 * s, c.y - 12 * s);
    ctx.fill();
    ctx.fillStyle = '#2b2018';
    ctx.fillRect(c.x - 8 * s, c.y - 15 * s, 16 * s, 4.6 * s);
    bow(ctx, c, s, '#4a3220');
  },
  wolf(ctx, c, s, cls) {
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y + 17 * s, 20 * s, 6 * s, 0, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = cls.dark;
    ctx.lineWidth = 4.6 * s;
    for (const [lx, ly] of [[-12, 8], [-5, 10], [8, 10], [15, 8]]) {
      ctx.beginPath();
      ctx.moveTo(c.x + lx * s, c.y + 2 * s);
      ctx.lineTo(c.x + lx * s, c.y + (ly + 9) * s);
      ctx.stroke();
    }
    const g = ctx.createLinearGradient(c.x, c.y - 14 * s, c.x, c.y + 10 * s);
    g.addColorStop(0, '#8d7c6c');
    g.addColorStop(1, cls.dark);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 2 * s, 20 * s, 11 * s, 0, 0, 6.29);
    ctx.fill();
    ctx.strokeStyle = '#5e4f42';
    ctx.lineWidth = 5 * s;
    ctx.beginPath();
    ctx.moveTo(c.x - 18 * s, c.y - 6 * s);
    ctx.quadraticCurveTo(c.x - 28 * s, c.y - 14 * s, c.x - 26 * s, c.y - 2 * s);
    ctx.stroke();
    ctx.fillStyle = '#7d6c5e';
    ctx.beginPath();
    ctx.moveTo(c.x + 12 * s, c.y - 12 * s);
    ctx.lineTo(c.x + 26 * s, c.y - 6 * s);
    ctx.lineTo(c.x + 27 * s, c.y + 1 * s);
    ctx.lineTo(c.x + 14 * s, c.y + 3 * s);
    ctx.closePath();
    ctx.fill();
    for (const dir of [0, 1]) {
      ctx.fillStyle = '#5e4f42';
      ctx.beginPath();
      ctx.moveTo(c.x + (12 + dir * 7) * s, c.y - 11 * s);
      ctx.lineTo(c.x + (14 + dir * 7) * s, c.y - 20 * s);
      ctx.lineTo(c.x + (18 + dir * 7) * s, c.y - 10 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#ffb03c';
    ctx.beginPath();
    ctx.arc(c.x + 19 * s, c.y - 7 * s, 2 * s, 0, 6.29);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.moveTo(c.x + 22 * s, c.y);
    ctx.lineTo(c.x + 24 * s, c.y + 5 * s);
    ctx.lineTo(c.x + 26 * s, c.y);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,120,50,0.8)';
    ctx.lineWidth = 2 * s;
    ctx.beginPath();
    ctx.moveTo(c.x - 8 * s, c.y - 11 * s);
    ctx.quadraticCurveTo(c.x, c.y - 15 * s, c.x + 9 * s, c.y - 11 * s);
    ctx.stroke();
  },
  warlord(ctx, c, s, cls) {
    ctx.fillStyle = '#701a12';
    ctx.beginPath();
    ctx.moveTo(c.x - 16 * s, c.y - 12 * s);
    ctx.quadraticCurveTo(c.x - 24 * s, c.y + 12 * s, c.x - 18 * s, c.y + 23 * s);
    ctx.lineTo(c.x + 2 * s, c.y + 23 * s);
    ctx.lineTo(c.x - 2 * s, c.y - 12 * s);
    ctx.closePath();
    ctx.fill();
    bodyBase(ctx, c, s, '#4a444e', '#2c2830');
    ctx.fillStyle = '#6a636f';
    ctx.fillRect(c.x - 10 * s, c.y - 12 * s, 20 * s, 13 * s);
    ctx.strokeStyle = '#d43a2e';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(c.x - 6 * s, c.y - 9 * s);
    ctx.lineTo(c.x + 6 * s, c.y + 1 * s);
    ctx.stroke();
    head(ctx, c, s, '#c98d6a');
    ctx.fillStyle = '#3a363f';
    ctx.beginPath();
    ctx.arc(c.x, c.y - 21 * s, 9.6 * s, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffd76a';
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + i * 4.4 * s - 2 * s, c.y - 27 * s);
      ctx.lineTo(c.x + i * 4.4 * s, c.y - (33 - Math.abs(i) * 2) * s);
      ctx.lineTo(c.x + i * 4.4 * s + 2 * s, c.y - 27 * s);
      ctx.closePath();
      ctx.fill();
    }
    ctx.strokeStyle = '#e8dcc0';
    ctx.lineWidth = 3.6 * s;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(c.x + dir * 8 * s, c.y - 24 * s);
      ctx.quadraticCurveTo(c.x + dir * 18 * s, c.y - 28 * s, c.x + dir * 19 * s, c.y - 16 * s);
      ctx.stroke();
    }
    sword(ctx, c, s, 0.35, '#f0d9b0');
    shield(ctx, c, s, '#701a12', '#ffd76a');
  },
};

export function drawUnit(ctx, state, unit) {
  if (!unit.alive && unit.deathFade <= 0) return;
  const cls = CLASSES[unit.cls];
  const bob = Math.sin(state.time * 2.6 + unit.bobSeed) * 1.4;
  const c = tileCenter(unit.px, unit.py);
  c.x += unit.lungeX || 0;
  c.y += (unit.lungeY || 0) + bob * 0.4;
  const s = unit.cls === 'warlord' || unit.cls === 'brute' ? 1.12 : 1;
  ctx.save();
  if (!unit.alive) ctx.globalAlpha = Math.max(0, unit.deathFade);
  if (unit.acted && state.active !== unit && unit.team === 'player') ctx.globalAlpha *= 0.72;
  // Team ring under the figure.
  ctx.strokeStyle = unit.team === 'player' ? 'rgba(90,170,255,0.95)' : 'rgba(255,90,70,0.95)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(c.x, c.y + 22, 19, 7.5, 0, 0, 6.29);
  ctx.stroke();
  if (unit.guarding) {
    ctx.strokeStyle = 'rgba(255,215,106,0.85)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(c.x, c.y - 2, 27, Math.PI * 0.15, Math.PI * 0.85, true);
    ctx.stroke();
  }
  FIGURE[unit.cls](ctx, c, s, cls);
  if (unit.flash > 0) {
    ctx.globalAlpha = Math.min(0.75, unit.flash);
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.ellipse(c.x, c.y - 4, 19, 27, 0, 0, 6.29);
    ctx.fill();
    ctx.globalAlpha = 1;
  }
  ctx.restore();
  if (!unit.alive) return;
  // HP bar with numbers, readable at a glance.
  const bw = 46;
  const bx = c.x - bw / 2;
  const by = c.y + 27;
  ctx.fillStyle = 'rgba(12,10,8,0.78)';
  roundRect(ctx, bx - 2, by - 2, bw + 4, 13, 4);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#57c96b' : frac > 0.25 ? '#e8b84a' : '#e05252';
  if (frac > 0) {
    roundRect(ctx, bx, by, bw * frac, 5, 2.5);
    ctx.fill();
  }
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 9.5px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(unit.hp + '/' + unit.maxHp, c.x, by + 13.5);
}

export function drawEffects(ctx, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, 6.29);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const pr of state.projectiles) {
    ctx.strokeStyle = pr.color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pr.x - pr.vx * 0.03, pr.y - pr.vy * 0.03);
    ctx.lineTo(pr.x, pr.y);
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(pr.x, pr.y, 3, 0, 6.29);
    ctx.fill();
  }
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
    ctx.font = '900 ' + f.size + 'px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(20,12,8,0.85)';
    ctx.strokeText(f.text, f.x, f.y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y);
  }
  ctx.globalAlpha = 1;
}
