// Bannerfall HUD: top bar, turn-order rail, unit card, damage preview,
// combat log and the title / victory / defeat screens.

import { CLASSES, terrainAt } from './data.js';
import { roundRect } from './render.js';
import { effectiveRange } from './rules.js';

export const PANEL_X = 820;
export const PANEL_W = 432;
export const ABILITY_BTN = { x: PANEL_X + 16, y: 556, w: 196, h: 46 };
export const WAIT_BTN = { x: PANEL_X + 220, y: 556, w: 196, h: 46 };

const INK = '#f3e9d2';
const DIM = '#b8a888';
const GOLD = '#ffd76a';

function panel(ctx, x, y, w, h, fill) {
  roundRect(ctx, x, y, w, h, 12);
  ctx.fillStyle = fill || 'rgba(38,29,20,0.92)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(190,150,90,0.45)';
  ctx.lineWidth = 1.6;
  ctx.stroke();
}

function label(ctx, text, x, y, color, size, align, weight) {
  ctx.fillStyle = color || INK;
  ctx.font = (weight || '700') + ' ' + (size || 15) + 'px system-ui, sans-serif';
  ctx.textAlign = align || 'left';
  ctx.fillText(text, x, y);
}

export function drawTopBar(ctx, state) {
  panel(ctx, 16, 12, 1248, 64, 'rgba(34,25,17,0.94)');
  label(ctx, '⚑ BANNERFALL', 36, 44, GOLD, 27, 'left', '900');
  label(ctx, 'Ashes of the Vale', 36, 66, DIM, 13.5);
  label(ctx, state.map.name, 430, 42, INK, 19, 'left', '800');
  label(ctx, 'Objective: ' + state.map.objective, 430, 64, DIM, 13.5);
  const foes = state.units.filter((u) => u.alive && u.team === 'enemy').length;
  const heroes = state.units.filter((u) => u.alive && u.team === 'player').length;
  label(ctx, 'ROUND ' + state.round, 1010, 42, INK, 19, 'center', '900');
  label(ctx, 'Heroes ' + heroes + '  ·  Enemies ' + foes, 1010, 64, DIM, 13.5, 'center');
  const phase = state.mode === 'victory' ? 'VICTORY'
    : state.mode === 'defeat' ? 'DEFEAT'
    : state.active && state.active.team === 'enemy' ? 'ENEMY TURN' : 'YOUR TURN';
  const color = phase === 'YOUR TURN' || phase === 'VICTORY' ? '#57c96b' : '#ff7a5c';
  roundRect(ctx, 1112, 24, 132, 40, 9);
  ctx.fillStyle = phase === 'YOUR TURN' ? 'rgba(46,110,62,0.9)' : 'rgba(120,40,28,0.9)';
  ctx.fill();
  label(ctx, phase, 1178, 50, '#fff', 16, 'center', '900');
  return color;
}

function drawTurnOrder(ctx, state) {
  label(ctx, 'TURN ORDER  ·  fastest acts first', PANEL_X + 16, 118, GOLD, 14, 'left', '900');
  const order = state.order.filter((u) => u.alive || u === state.active);
  const chipW = 62;
  const chipH = 46;
  order.slice(0, 12).forEach((u, i) => {
    const cx = PANEL_X + 14 + (i % 6) * (chipW + 6);
    const cy = 128 + Math.floor(i / 6) * (chipH + 7);
    const cls = CLASSES[u.cls];
    const isActive = u === state.active;
    ctx.save();
    if (u.acted && !isActive) ctx.globalAlpha = 0.45;
    roundRect(ctx, cx, cy, chipW, chipH, 8);
    ctx.fillStyle = u.team === 'player' ? 'rgba(40,70,120,0.92)' : 'rgba(110,42,34,0.92)';
    ctx.fill();
    ctx.strokeStyle = isActive ? GOLD : 'rgba(255,255,255,0.22)';
    ctx.lineWidth = isActive ? 3 : 1.4;
    ctx.stroke();
    ctx.fillStyle = cls.color;
    ctx.beginPath();
    ctx.arc(cx + 15, cy + 17, 10, 0, 6.29);
    ctx.fill();
    label(ctx, u.name[0], cx + 15, cy + 22, '#fff', 13, 'center', '900');
    const short = { 'Cinder Wolf': 'Wolf', 'Raider Bowman': 'Raider', Spearman: 'Spear', 'Ash Brute': 'Brute' }[u.name] || u.name;
    label(ctx, short, cx + 28, cy + 15, '#fff', 10.5, 'left', '800');
    label(ctx, 'SPD ' + u.spd, cx + 28, cy + 28, 'rgba(255,255,255,0.75)', 9.5);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    roundRect(ctx, cx + 6, cy + chipH - 10, chipW - 12, 5, 2.5);
    ctx.fill();
    ctx.fillStyle = u.hp / u.maxHp > 0.4 ? '#57c96b' : '#e05252';
    roundRect(ctx, cx + 6, cy + chipH - 10, (chipW - 12) * Math.max(0, u.hp / u.maxHp), 5, 2.5);
    ctx.fill();
    if (isActive) label(ctx, '▶', cx + chipW - 3, cy + 11, GOLD, 9, 'right', '900');
    ctx.restore();
  });
}

function statPill(ctx, x, y, text, color) {
  ctx.font = '800 13.5px system-ui, sans-serif';
  const w = ctx.measureText(text).width + 18;
  roundRect(ctx, x, y, w, 24, 7);
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + 16.5, color || INK, 13.5, 'center', '800');
  return w + 7;
}

function drawUnitCard(ctx, state) {
  const u = state.inspect || state.active;
  panel(ctx, PANEL_X + 14, 238, PANEL_W - 28, 112, 'rgba(48,37,24,0.94)');
  if (!u) return;
  const cls = CLASSES[u.cls];
  ctx.fillStyle = cls.color;
  ctx.beginPath();
  ctx.arc(PANEL_X + 48, 272, 21, 0, 6.29);
  ctx.fill();
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.4;
  ctx.stroke();
  label(ctx, u.name[0], PANEL_X + 48, 280, '#fff', 21, 'center', '900');
  label(ctx, u.name, PANEL_X + 80, 266, '#fff', 21, 'left', '900');
  label(ctx, cls.title + '  ·  ' + cls.weapon, PANEL_X + 80, 287, DIM, 13.5);
  label(ctx, u.team === 'player' ? 'YOUR HERO' : 'ENEMY', PANEL_X + PANEL_W - 30, 266,
    u.team === 'player' ? '#7ab8ff' : '#ff8a70', 12.5, 'right', '900');
  const range = effectiveRange(state.map, u);
  let x = PANEL_X + 30;
  const y = 300;
  x += statPill(ctx, x, y, 'HP ' + u.hp + '/' + u.maxHp, '#8fe89b');
  x += statPill(ctx, x, y, 'ATK ' + u.atk, '#ffb08a');
  x += statPill(ctx, x, y, 'DEF ' + u.def, '#9ec9ff');
  x += statPill(ctx, x, y, 'MOVE ' + u.move, '#d9c8ff');
  statPill(ctx, x, y, 'RANGE ' + range.min + '–' + range.max, GOLD);
  label(ctx, '★ ' + cls.ability + ': ' + cls.abilityText, PANEL_X + 30, 342, '#ffe1a0', 12.5);
}

function drawPreviewOrTerrain(ctx, state) {
  panel(ctx, PANEL_X + 14, 360, PANEL_W - 28, 104, 'rgba(30,24,18,0.94)');
  const p = state.preview;
  if (p && state.previewTarget) {
    const a = state.active;
    const d = state.previewTarget;
    label(ctx, '⚔ DAMAGE PREVIEW', PANEL_X + 30, 386, '#ff9a7a', 14.5, 'left', '900');
    label(ctx, a.name + '  →  ' + d.name, PANEL_X + PANEL_W - 30, 386, INK, 14.5, 'right', '800');
    label(ctx, p.damage + ' dmg', PANEL_X + 30, 420, '#fff', 26, 'left', '900');
    label(ctx, p.hit + '% hit', PANEL_X + 150, 420, '#8fe89b', 21, 'left', '900');
    label(ctx, p.crit + '% crit', PANEL_X + 258, 420, GOLD, 21, 'left', '900');
    const counter = p.counter > 0 && !p.kills ? 'Counter: ' + p.counter + ' dmg back' : 'No counterattack';
    label(ctx, (p.kills ? '☠ LETHAL — ' : '') + counter + '  ·  ' + p.coverNote,
      PANEL_X + 30, 446, p.kills ? '#ff8a70' : DIM, 13.5);
    return;
  }
  if (state.abilityMode && state.active) {
    const cls = CLASSES[state.active.cls];
    label(ctx, '★ ' + cls.ability.toUpperCase(), PANEL_X + 30, 388, GOLD, 16, 'left', '900');
    label(ctx, cls.abilityText, PANEL_X + 30, 414, INK, 14.5);
    label(ctx, 'Click a highlighted tile or unit.  Esc cancels.', PANEL_X + 30, 440, DIM, 13.5);
    return;
  }
  const cur = state.cursor;
  const t = cur ? terrainAt(state.map, cur.x, cur.y) : null;
  label(ctx, 'TERRAIN', PANEL_X + 30, 386, GOLD, 14, 'left', '900');
  if (t) {
    label(ctx, t.name, PANEL_X + 30, 414, '#fff', 19, 'left', '900');
    const bits = [];
    bits.push(t.pass ? 'Move cost ' + t.cost : 'Impassable');
    if (t.def) bits.push('+' + t.def + ' DEF');
    if (t.evade) bits.push('+' + t.evade + ' evade');
    if (t.high) bits.push('+1 range for bows & magic');
    if (t.heal) bits.push('Heals ' + t.heal + ' HP at turn start');
    label(ctx, bits.join('  ·  '), PANEL_X + 30, 440, DIM, 13.5);
  }
  if (state.active && state.active.team === 'player' && !state.busy) {
    label(ctx, state.hasMoved
      ? 'Click a red-framed enemy to strike, or Wait.'
      : 'Blue tiles: move.  Red frames: strike now.  Hover a foe for the preview.',
      PANEL_X + 30, 386, GOLD, 12.5, 'right', '700');
  }
}

function drawLog(ctx, state) {
  panel(ctx, PANEL_X + 14, 472, PANEL_W - 28, 72, 'rgba(24,19,14,0.92)');
  label(ctx, 'BATTLE LOG', PANEL_X + 30, 492, DIM, 11.5, 'left', '900');
  state.log.slice(-3).forEach((line, i) => {
    label(ctx, line, PANEL_X + 30, 509 + i * 15, i === state.log.slice(-3).length - 1 ? INK : DIM, 12.5);
  });
}

function drawButtons(ctx, state) {
  const canAct = state.active && state.active.team === 'player' && !state.busy
    && state.mode === 'battle';
  const cls = state.active ? CLASSES[state.active.cls] : null;
  const abilityReady = canAct && !state.active.abilityUsed;
  roundRect(ctx, ABILITY_BTN.x, ABILITY_BTN.y, ABILITY_BTN.w, ABILITY_BTN.h, 10);
  ctx.fillStyle = state.abilityMode ? '#8a5a18' : abilityReady ? '#6e4a14' : 'rgba(70,58,42,0.7)';
  ctx.fill();
  ctx.strokeStyle = abilityReady ? GOLD : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, '★ ' + (cls ? cls.ability : 'Ability') + '  [Q]',
    ABILITY_BTN.x + ABILITY_BTN.w / 2, ABILITY_BTN.y + 29,
    abilityReady ? '#ffe9b0' : DIM, 15.5, 'center', '900');
  roundRect(ctx, WAIT_BTN.x, WAIT_BTN.y, WAIT_BTN.w, WAIT_BTN.h, 10);
  ctx.fillStyle = canAct ? '#2e5a3a' : 'rgba(70,58,42,0.7)';
  ctx.fill();
  ctx.strokeStyle = canAct ? '#57c96b' : 'rgba(255,255,255,0.18)';
  ctx.lineWidth = 2;
  ctx.stroke();
  label(ctx, 'Wait / End Turn  [Space]', WAIT_BTN.x + WAIT_BTN.w / 2, WAIT_BTN.y + 29,
    canAct ? '#d8ffd8' : DIM, 15.5, 'center', '900');
  label(ctx, 'Mouse: move & strike · WASD + Enter · T: threat zone',
    PANEL_X + PANEL_W / 2, 626, DIM, 12.5, 'center');
  label(ctx, 'H: help · M: sound ' + (state.muted ? 'off' : 'on') + ' · R: restart map',
    PANEL_X + PANEL_W / 2, 646, DIM, 12.5, 'center');
}

export function drawSidePanel(ctx, state) {
  panel(ctx, PANEL_X, 92, PANEL_W, 576, 'rgba(28,21,15,0.94)');
  drawTurnOrder(ctx, state);
  drawUnitCard(ctx, state);
  drawPreviewOrTerrain(ctx, state);
  drawLog(ctx, state);
  drawButtons(ctx, state);
}

export function drawBanner(ctx, state) {
  if (!state.banner || state.time > state.banner.until) return;
  const remain = state.banner.until - state.time;
  const age = state.banner.span - remain;
  const alpha = Math.min(1, remain / 0.35, age / 0.18);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  roundRect(ctx, 190, 248, 460, 92, 16);
  ctx.fillStyle = 'rgba(20,14,10,0.88)';
  ctx.fill();
  ctx.strokeStyle = state.banner.color;
  ctx.lineWidth = 3;
  ctx.stroke();
  label(ctx, state.banner.text, 420, 290, state.banner.color, 34, 'center', '900');
  if (state.banner.sub) label(ctx, state.banner.sub, 420, 320, INK, 16, 'center');
  ctx.restore();
}

function overlay(ctx, title, titleColor, lines, footer) {
  ctx.fillStyle = 'rgba(10,8,6,0.72)';
  ctx.fillRect(0, 0, 1280, 720);
  const footerY = 282 + lines.length * 31 + 38;
  const height = footerY + 40 - 108;
  panel(ctx, 300, 108, 680, height, 'rgba(36,27,18,0.97)');
  ctx.strokeStyle = GOLD;
  ctx.lineWidth = 2.6;
  roundRect(ctx, 300, 108, 680, height, 12);
  ctx.stroke();
  label(ctx, '⚑', 640, 176, GOLD, 44, 'center', '900');
  label(ctx, title, 640, 232, titleColor, 46, 'center', '900');
  lines.forEach((line, i) => {
    label(ctx, line.text, 640, 282 + i * 31, line.color || INK, line.size || 17.5, 'center', line.weight || '700');
  });
  label(ctx, footer, 640, footerY, GOLD, 19, 'center', '900');
}

export function drawTitle(ctx, state) {
  overlay(ctx, 'BANNERFALL', GOLD, [
    { text: 'Ashes of the Vale — a turn-based tactics campaign', color: DIM },
    { text: 'Five heroes. Three maps. One banner to raise again.', size: 19 },
    { text: 'Units act in speed order — watch the turn-order rail.' },
    { text: 'Blue tiles are moves, red frames are strikes in range.' },
    { text: 'Forest, ruins and high ground change every plan:' },
    { text: 'cover raises evade, hills extend bow and magic range.' },
    { text: 'Hover any enemy to read the exact damage preview', },
    { text: 'before you commit — hit, crit and counter included.' },
    { text: 'Each hero carries one signature ability [Q].', color: '#ffe1a0' },
  ], 'Click or press Enter to begin Map 1');
}

export function drawHelp(ctx) {
  overlay(ctx, 'HOW TO PLAY', GOLD, [
    { text: 'Your active hero glows gold. Click a blue tile to move.', size: 16.5 },
    { text: 'Click a red-framed enemy to strike; hover for the preview.', size: 16.5 },
    { text: 'Q: signature ability   ·   Space: wait / end turn', size: 16.5 },
    { text: 'Arrows or WASD move the cursor, Enter confirms.', size: 16.5 },
    { text: 'T toggles the red enemy-threat zone. M mutes. R restarts.', size: 16.5 },
    { text: 'Defenders counterattack if you stand in their range.', size: 16.5 },
    { text: 'Bows cannot strike adjacent foes. Shrines heal.', size: 16.5 },
    { text: 'Win all three maps to raise the banner of the Vale.', size: 16.5, color: '#ffe1a0' },
  ], 'Press H or Esc to return to battle');
}

export function drawEndScreen(ctx, state) {
  const s = state.stats;
  if (state.mode === 'victory') {
    const final = state.mapIndex >= 2;
    overlay(ctx, final ? 'THE BANNER RISES' : 'VICTORY', '#8fe89b', [
      { text: final ? 'Varg has fallen. The Vale is free again.' : state.map.name + ' is yours.', size: 19 },
      { text: 'Rounds fought: ' + s.rounds + '    Enemies defeated: ' + s.kills },
      { text: 'Damage dealt: ' + s.damage + '    Heroes standing: '
        + state.units.filter((u) => u.alive && u.team === 'player').length + ' / 5' },
      { text: 'Campaign rating: ' + s.rating, color: GOLD, size: 24, weight: '900' },
      { text: final ? 'Thank you for playing Bannerfall.' : 'Your heroes recover 40% HP and march on.', color: DIM },
    ], final ? 'Press R to play the campaign again' : 'Click or press Enter for the next map');
  } else {
    overlay(ctx, 'THE BANNER FALLS', '#ff8a70', [
      { text: 'Your heroes were overrun on ' + state.map.name + '.', size: 19 },
      { text: 'Rounds fought: ' + s.rounds + '    Enemies defeated: ' + s.kills },
      { text: 'Use cover, high ground and the damage preview —', color: DIM },
      { text: 'never trade blows you have not read first.', color: DIM },
    ], 'Press R or click to retry this map');
  }
}
