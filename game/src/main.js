// Bannerfall: Ashes of the Vale — turn engine, input and campaign flow.
// A complete turn-based tactics game: initiative order, terrain, five hero
// classes with signature abilities, enemy AI and three maps that end.

import { BOARD_X, BOARD_Y, CLASSES, COLS, MAPS, ROWS, TILE, makeUnit, terrainAt } from './data.js';
import {
  aiChooseAction, attackTilesFrom, inRange, initiativeOrder, key, manhattan,
  pathTo, reachableTiles, resolveStrike, strikePreview, threatTiles, unitAt,
} from './rules.js';
import { drawBackdrop, drawBoard, drawEffects, drawUnit, tileCenter } from './render.js';
import { ABILITY_BTN, WAIT_BTN, drawBanner, drawEndScreen, drawHelp, drawSidePanel, drawTitle, drawTopBar } from './hud.js';
import { isMuted, setMuted, sfx } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const W = 1280;
const H = 720;
canvas.width = W;
canvas.height = H;

const state = {
  mode: 'title', mapIndex: 0, map: MAPS[0], units: [], order: [], turnIndex: 0,
  active: null, inspect: null, cursor: { x: 4, y: 3 }, hover: null,
  moveTiles: null, attackTiles: null, aoeTiles: null, healTiles: null,
  threatTiles: null, showThreat: false, abilityMode: false, hasMoved: false,
  critBonus: 0, preview: null, previewTarget: null, busy: false, help: false,
  round: 1, time: 0, log: [], floaters: [], particles: [], projectiles: [],
  banner: null, shake: 0, muted: false,
  stats: { rounds: 1, kills: 0, damage: 0, rating: '—' },
  carryHp: null,
};
window.__bannerfall = state;

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const alive = (team) => state.units.filter((u) => u.alive && u.team === team);

function logLine(text) {
  state.log.push(text);
  if (state.log.length > 30) state.log.shift();
  statusEl.textContent = text;
}

function showBanner(text, sub, color, span) {
  state.banner = { text, sub, color, span: span || 1.5, until: state.time + (span || 1.5) };
}

function addFloater(x, y, text, color, size) {
  const c = tileCenter(x, y);
  state.floaters.push({ x: c.x, y: c.y - 34, text, color, size: size || 24, life: 1.5 });
}

function burst(x, y, color, count, speed) {
  const c = tileCenter(x, y);
  for (let i = 0; i < count; i++) {
    const a = Math.random() * 6.29;
    const v = (speed || 90) * (0.35 + Math.random() * 0.85);
    state.particles.push({
      x: c.x, y: c.y - 8, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 55,
      size: 2 + Math.random() * 3.4, color, life: 0.55 + Math.random() * 0.5, maxLife: 1,
    });
  }
}

function setupMap(index, carryHp) {
  state.mapIndex = index;
  state.map = MAPS[index];
  state.units = [];
  for (const [cls, name, x, y] of state.map.heroes) {
    const u = makeUnit(cls, name, 'player', x, y);
    if (carryHp && carryHp[name]) u.hp = Math.min(u.maxHp, carryHp[name]);
    state.units.push(u);
  }
  for (const [cls, name, x, y] of state.map.enemies) {
    state.units.push(makeUnit(cls, name, 'enemy', x, y));
  }
  state.round = 1;
  state.stats.rounds = 1;
  state.log = [];
  state.floaters = [];
  state.particles = [];
  state.projectiles = [];
  state.abilityMode = false;
  state.preview = null;
  logLine(state.map.name + ' — ' + state.map.objective + '.');
  state.generation = (state.generation || 0) + 1;
  startRound(true);
  if (state.mode === 'title') {
    state.order = initiativeOrder(state.units);
    state.active = alive('player')[0];
    state.inspect = state.active;
    state.busy = false;
  }
}

function startRound(first) {
  state.order = initiativeOrder(state.units);
  state.turnIndex = 0;
  for (const u of state.units) u.acted = false;
  if (!first) {
    showBanner('ROUND ' + state.round, 'Fastest acts first — watch the rail', '#ffd76a', 1.3);
    logLine('— Round ' + state.round + ' begins —');
  }
  beginTurn();
}

function refreshRanges() {
  const u = state.active;
  state.preview = null;
  state.previewTarget = null;
  if (!u || u.team !== 'player' || state.mode !== 'battle') {
    state.moveTiles = null;
    state.attackTiles = null;
    return;
  }
  state.moveTiles = state.hasMoved || state.abilityMode ? null : reachableTiles(state.map, state.units, u);
  state.attackTiles = attackTilesFrom(state.map, u, u.x, u.y);
  state.threatTiles = null;
  for (const foe of alive('enemy')) {
    const t = threatTiles(state.map, state.units, foe);
    if (!state.threatTiles) state.threatTiles = t;
    else for (const [k, v] of t) state.threatTiles.set(k, v);
  }
}

function beginTurn() {
  if (checkEnd()) return;
  while (state.turnIndex < state.order.length && !state.order[state.turnIndex].alive) state.turnIndex++;
  if (state.turnIndex >= state.order.length) {
    state.round++;
    state.stats.rounds = state.round;
    startRound(false);
    return;
  }
  const u = state.order[state.turnIndex];
  state.active = u;
  state.inspect = u;
  state.hasMoved = false;
  state.abilityMode = false;
  state.aoeTiles = null;
  state.healTiles = null;
  state.critBonus = 0;
  u.guarding = false;
  state.cursor = { x: u.x, y: u.y };
  const t = terrainAt(state.map, u.x, u.y);
  if (t && t.heal && u.hp < u.maxHp) {
    const healed = Math.min(t.heal, u.maxHp - u.hp);
    u.hp += healed;
    addFloater(u.x, u.y, '+' + healed + ' shrine', '#8fe89b', 19);
    logLine(u.name + ' rests at the Dawn Shrine (+' + healed + ' HP).');
    sfx.heal();
  }
  if (u.team === 'player') {
    state.busy = false;
    refreshRanges();
    logLine(u.name + "'s turn — move, strike, ability [Q] or wait.");
    sfx.turnPlayer();
  } else {
    state.moveTiles = null;
    state.attackTiles = null;
    state.preview = null;
    logLine(u.name + ' advances…');
    sfx.turnEnemy();
    enemyTurn(u);
  }
}

function endTurn() {
  if (state.active) state.active.acted = true;
  state.abilityMode = false;
  state.aoeTiles = null;
  state.healTiles = null;
  state.turnIndex++;
  if (!checkEnd()) beginTurn();
}

function checkEnd() {
  if (state.mode !== 'battle') return true;
  if (alive('enemy').length === 0) {
    state.mode = 'victory';
    state.busy = false;
    const standing = alive('player').length;
    state.stats.rating = standing === 5 && state.round <= 7 ? 'S — Flawless Banner'
      : standing >= 4 ? 'A — Banner Held High'
      : standing >= 3 ? 'B — Costly Victory' : 'C — Pyrrhic Dawn';
    logLine('Victory on ' + state.map.name + '!');
    sfx.victory();
    return true;
  }
  if (alive('player').length === 0) {
    state.mode = 'defeat';
    state.busy = false;
    logLine('The banner falls…');
    sfx.defeat();
    return true;
  }
  return false;
}

async function animateMove(unit, path) {
  state.busy = true;
  for (let i = 1; i < path.length; i++) {
    const from = path[i - 1];
    const to = path[i];
    const steps = 7;
    for (let s = 1; s <= steps; s++) {
      unit.px = from.x + (to.x - from.x) * (s / steps);
      unit.py = from.y + (to.y - from.y) * (s / steps) - Math.sin((s / steps) * Math.PI) * 0.09;
      await sleep(17);
    }
    unit.x = to.x;
    unit.y = to.y;
    unit.px = to.x;
    unit.py = to.y;
    sfx.step();
  }
  state.busy = false;
}

async function fireProjectile(from, to, color) {
  const a = tileCenter(from.x, from.y);
  const b = tileCenter(to.x, to.y);
  const pr = { x: a.x, y: a.y - 18, vx: 0, vy: 0, color };
  state.projectiles.push(pr);
  const steps = 11;
  for (let s = 1; s <= steps; s++) {
    const t = s / steps;
    pr.x = a.x + (b.x - a.x) * t;
    pr.y = a.y - 18 + (b.y - 18 - (a.y - 18)) * t - Math.sin(t * Math.PI) * 26;
    pr.vx = (b.x - a.x) * 4;
    pr.vy = (b.y - a.y) * 4;
    await sleep(17);
  }
  state.projectiles = state.projectiles.filter((p) => p !== pr);
}

async function applyDamage(attacker, defender, result) {
  if (!result.hit) {
    addFloater(defender.x, defender.y, 'MISS', '#cfd8e3', 23);
    logLine(attacker.name + ' → ' + defender.name + ': ' + result.why + '.');
    sfx.miss();
    return;
  }
  defender.hp -= result.damage;
  defender.flash = 0.8;
  state.shake = result.crit ? 7 : 3.5;
  addFloater(defender.x, defender.y,
    (result.crit ? 'CRIT ' : '') + '-' + result.damage,
    result.crit ? '#ffd76a' : '#ff8a70', result.crit ? 30 : 25);
  burst(defender.x, defender.y, result.crit ? '#ffd76a' : '#ff7a5c', result.crit ? 26 : 15);
  if (attacker.team === 'player') state.stats.damage += result.damage;
  logLine(attacker.name + ' hits ' + defender.name + ' for ' + result.damage
    + (result.crit ? ' — critical!' : '') + ' (' + Math.max(0, defender.hp) + ' HP left).');
  if (result.crit) sfx.crit(); else sfx.hit();
  if (defender.hp <= 0 && defender.alive) {
    defender.alive = false;
    defender.deathFade = 1;
    burst(defender.x, defender.y, '#e8dcc0', 30, 120);
    addFloater(defender.x, defender.y, 'FALLEN', '#f3e9d2', 21);
    logLine(defender.name + ' has fallen!');
    if (defender.team === 'enemy') state.stats.kills++;
    sfx.death();
  }
}

async function doAttack(attacker, defender, opts = {}) {
  state.busy = true;
  state.preview = null;
  const ranged = manhattan(attacker.x, attacker.y, defender.x, defender.y) > 1;
  if (ranged) {
    if (attacker.cls === 'mage' || attacker.cls === 'hexer') sfx.magic(); else sfx.bow();
    await fireProjectile(attacker, defender,
      attacker.cls === 'mage' ? '#ff9a3c' : attacker.cls === 'hexer' ? '#d98aff' : '#ffe9b0');
  } else {
    sfx.swing();
    const dx = Math.sign(defender.x - attacker.x) * 15;
    const dy = Math.sign(defender.y - attacker.y) * 11;
    attacker.lungeX = dx;
    attacker.lungeY = dy;
    await sleep(150);
    attacker.lungeX = 0;
    attacker.lungeY = 0;
  }
  const result = resolveStrike(state.map, state.units, attacker, defender, opts, Math.random);
  await applyDamage(attacker, defender, result);
  await sleep(430);
  // Counterattack: a living defender in range answers at reduced strength.
  if (!opts.noCounter && defender.alive && attacker.alive
    && inRange(state.map, defender, defender.x, defender.y, attacker.x, attacker.y)) {
    const counter = resolveStrike(state.map, state.units, defender, attacker, {}, Math.random);
    if (counter.hit) counter.damage = Math.max(1, Math.round(counter.damage * 0.6));
    logLine(defender.name + ' counterattacks!');
    sfx.swing();
    await sleep(220);
    await applyDamage(defender, attacker, counter);
    await sleep(380);
  }
  state.busy = false;
}

async function enemyTurn(enemy) {
  const generation = state.generation;
  state.busy = true;
  await sleep(620);
  if (generation !== state.generation) return;
  if (state.mode !== 'battle' || !enemy.alive) { state.busy = false; return; }
  const choice = aiChooseAction(state.map, state.units, enemy);
  if (choice.moveTo.x !== enemy.x || choice.moveTo.y !== enemy.y) {
    const reachable = reachableTiles(state.map, state.units, enemy);
    await animateMove(enemy, pathTo(reachable, choice.moveTo.x, choice.moveTo.y));
  }
  state.inspect = enemy;
  if (choice.target && choice.target.alive
    && inRange(state.map, enemy, enemy.x, enemy.y, choice.target.x, choice.target.y)) {
    state.cursor = { x: choice.target.x, y: choice.target.y };
    await doAttack(enemy, choice.target);
  } else {
    logLine(enemy.name + ' takes position and waits.');
    await sleep(320);
  }
  state.busy = false;
  endTurn();
}

function startAbility() {
  const u = state.active;
  if (!u || u.team !== 'player' || state.busy || u.abilityUsed) { sfx.denied(); return; }
  if (u.cls === 'knight') {
    u.guarding = true;
    u.abilityUsed = true;
    addFloater(u.x, u.y, 'SHIELDWALL', '#ffd76a', 20);
    burst(u.x, u.y, '#ffd76a', 16, 70);
    logLine(u.name + ' raises Shieldwall: +5 DEF, adjacent allies +3 DEF.');
    sfx.guard();
    endTurn();
    return;
  }
  state.abilityMode = !state.abilityMode;
  state.aoeTiles = null;
  state.healTiles = null;
  if (state.abilityMode && u.cls === 'cleric') {
    state.healTiles = alive('player')
      .filter((a) => manhattan(u.x, u.y, a.x, a.y) <= 2)
      .map((a) => ({ x: a.x, y: a.y }));
  }
  if (state.abilityMode && u.cls === 'rogue') {
    state.moveTiles = new Map();
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const t = terrainAt(state.map, x, y);
        if (t && t.pass && manhattan(u.x, u.y, x, y) <= 4 && !unitAt(state.units, x, y)) {
          state.moveTiles.set(key(x, y), { x, y, cost: 0, from: null });
        }
      }
    }
  }
  if (!state.abilityMode) refreshRanges();
  else { state.preview = null; }
  sfx.select();
}

async function castNova(mage, tx, ty) {
  state.busy = true;
  state.abilityMode = false;
  mage.abilityUsed = true;
  sfx.magic();
  await fireProjectile(mage, { x: tx, y: ty }, '#ff9a3c');
  burst(tx, ty, '#ff9a3c', 44, 150);
  burst(tx, ty, '#ffd76a', 26, 100);
  state.shake = 8;
  addFloater(tx, ty, 'EMBER NOVA', '#ffb03c', 24);
  logLine(mage.name + ' unleashes Ember Nova!');
  const caught = state.units.filter((u) => u.alive
    && Math.abs(u.x - tx) <= 1 && Math.abs(u.y - ty) <= 1);
  for (const victim of caught) {
    const p = strikePreview(state.map, state.units, mage, victim);
    await applyDamage(mage, victim, { hit: true, damage: p.damage, crit: false, preview: p, why: 'Nova' });
  }
  state.aoeTiles = null;
  await sleep(520);
  state.busy = false;
  endTurn();
}

async function playerClickTile(x, y) {
  const u = state.active;
  if (!u || u.team !== 'player' || state.busy || state.mode !== 'battle') return;
  state.cursor = { x, y };
  const clicked = unitAt(state.units, x, y);
  if (clicked) state.inspect = clicked;

  if (state.abilityMode) {
    if (u.cls === 'archer' && clicked && clicked.team === 'enemy'
      && inRange(state.map, u, u.x, u.y, x, y)) {
      u.abilityUsed = true;
      state.abilityMode = false;
      logLine(u.name + ' fires a Piercing Volley — cover and armour ignored!');
      await doAttack(u, clicked, { pierce: true });
      endTurn();
      return;
    }
    if (u.cls === 'mage' && manhattan(u.x, u.y, x, y) <= 2 && manhattan(u.x, u.y, x, y) >= 1) {
      await castNova(u, x, y);
      return;
    }
    if (u.cls === 'cleric' && clicked && clicked.team === 'player'
      && manhattan(u.x, u.y, x, y) <= 2) {
      u.abilityUsed = true;
      state.abilityMode = false;
      state.healTiles = null;
      const healed = Math.min(13, clicked.maxHp - clicked.hp);
      clicked.hp += healed;
      addFloater(clicked.x, clicked.y, '+' + healed + ' Mend', '#8fe89b', 23);
      burst(clicked.x, clicked.y, '#8fe89b', 20, 70);
      logLine(u.name + ' mends ' + clicked.name + ' (+' + healed + ' HP).');
      sfx.heal();
      await sleep(420);
      endTurn();
      return;
    }
    if (u.cls === 'rogue' && state.moveTiles && state.moveTiles.has(key(x, y))) {
      u.abilityUsed = true;
      state.abilityMode = false;
      burst(u.x, u.y, '#9a6ee8', 22, 90);
      u.x = x; u.y = y; u.px = x; u.py = y;
      burst(x, y, '#d9c8ff', 22, 90);
      addFloater(x, y, 'SHADOWSTEP', '#d9c8ff', 19);
      logLine(u.name + ' shadowsteps — next strike +35% crit.');
      state.critBonus = 35;
      state.hasMoved = true;
      sfx.magic();
      refreshRanges();
      return;
    }
    sfx.denied();
    return;
  }

  // Strike an enemy in range from where the hero stands.
  if (clicked && clicked.team === 'enemy' && inRange(state.map, u, u.x, u.y, x, y)) {
    await doAttack(u, clicked, { critBonus: state.critBonus });
    endTurn();
    return;
  }
  // Move along the blue tiles.
  if (!state.hasMoved && state.moveTiles && state.moveTiles.has(key(x, y))
    && !(x === u.x && y === u.y)) {
    const path = pathTo(state.moveTiles, x, y);
    await animateMove(u, path);
    state.hasMoved = true;
    logLine(u.name + ' moves — strike a red-framed foe, use [Q], or wait.');
    sfx.move();
    refreshRanges();
    return;
  }
  if (clicked && clicked.team === 'player' && clicked !== u) {
    logLine(clicked.name + ' — ' + CLASSES[clicked.cls].title + ', HP ' + clicked.hp + '/' + clicked.maxHp + '.');
    sfx.select();
    return;
  }
  sfx.denied();
}

function updatePreview() {
  state.preview = null;
  state.previewTarget = null;
  state.aoeTiles = null;
  const u = state.active;
  if (!u || u.team !== 'player' || state.mode !== 'battle' || state.busy) return;
  const spot = state.hover || state.cursor;
  if (!spot) return;
  if (state.abilityMode && u.cls === 'mage'
    && manhattan(u.x, u.y, spot.x, spot.y) <= 2 && manhattan(u.x, u.y, spot.x, spot.y) >= 1) {
    state.aoeTiles = [];
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const tx = spot.x + dx;
        const ty = spot.y + dy;
        if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) state.aoeTiles.push({ x: tx, y: ty });
      }
    }
    return;
  }
  // Hovering a blue move tile previews the strike zone from there.
  if (!state.hasMoved && !state.abilityMode && state.moveTiles && state.moveTiles.has(key(spot.x, spot.y))) {
    state.attackTiles = attackTilesFrom(state.map, u, spot.x, spot.y);
  } else if (!state.abilityMode) {
    state.attackTiles = attackTilesFrom(state.map, u, u.x, u.y);
  }
  const foe = unitAt(state.units, spot.x, spot.y);
  if (foe && foe.team === 'enemy' && inRange(state.map, u, u.x, u.y, foe.x, foe.y)) {
    state.previewTarget = foe;
    state.preview = strikePreview(state.map, state.units, u, foe,
      { pierce: state.abilityMode && u.cls === 'archer', critBonus: state.critBonus });
    state.inspect = foe;
  }
}

function nextMapOrRestart() {
  if (state.mode === 'victory' && state.mapIndex < MAPS.length - 1) {
    const carry = {};
    for (const h of alive('player')) carry[h.name] = h.hp + Math.round(h.maxHp * 0.4);
    state.mode = 'battle';
    setupMap(state.mapIndex + 1, carry);
    showBanner(state.map.name.toUpperCase(), state.map.objective, '#ffd76a', 1.8);
  } else if (state.mode === 'victory') {
    state.stats = { rounds: 1, kills: 0, damage: 0, rating: '—' };
    state.mode = 'battle';
    setupMap(0, null);
  } else if (state.mode === 'defeat') {
    state.mode = 'battle';
    setupMap(state.mapIndex, null);
  }
}

function toGameCoords(event) {
  const rect = canvas.getBoundingClientRect();
  const scale = Math.min(rect.width / W, rect.height / H);
  const ox = (rect.width - W * scale) / 2;
  const oy = (rect.height - H * scale) / 2;
  return {
    x: (event.clientX - rect.left - ox) / scale,
    y: (event.clientY - rect.top - oy) / scale,
  };
}

function tileFromPoint(p) {
  const x = Math.floor((p.x - BOARD_X) / TILE);
  const y = Math.floor((p.y - BOARD_Y) / TILE);
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return { x, y };
}

canvas.addEventListener('pointermove', (event) => {
  const tile = tileFromPoint(toGameCoords(event));
  state.hover = tile;
  if (tile && state.mode === 'battle' && !state.busy) state.cursor = tile;
});

canvas.addEventListener('pointerdown', (event) => {
  const p = toGameCoords(event);
  if (state.help) { state.help = false; return; }
  if (state.mode === 'title') {
    state.mode = 'battle';
    setupMap(0, null);
    showBanner('MAP 1 · THE VALE GATE', 'Defeat the raiding party', '#ffd76a', 1.7);
    sfx.turnPlayer();
    return;
  }
  if (state.mode === 'victory' || state.mode === 'defeat') { nextMapOrRestart(); return; }
  if (p.x >= ABILITY_BTN.x && p.x <= ABILITY_BTN.x + ABILITY_BTN.w
    && p.y >= ABILITY_BTN.y && p.y <= ABILITY_BTN.y + ABILITY_BTN.h) {
    startAbility();
    return;
  }
  if (p.x >= WAIT_BTN.x && p.x <= WAIT_BTN.x + WAIT_BTN.w
    && p.y >= WAIT_BTN.y && p.y <= WAIT_BTN.y + WAIT_BTN.h) {
    if (state.active && state.active.team === 'player' && !state.busy) {
      logLine(state.active.name + ' waits.');
      endTurn();
    }
    return;
  }
  const tile = tileFromPoint(p);
  if (tile) playerClickTile(tile.x, tile.y);
});

window.addEventListener('keydown', (event) => {
  const k = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) event.preventDefault();
  if (state.help && (k === 'h' || k === 'escape')) { state.help = false; return; }
  if (state.mode === 'title' && (k === 'enter' || k === ' ')) {
    state.mode = 'battle';
    setupMap(0, null);
    showBanner('MAP 1 · THE VALE GATE', 'Defeat the raiding party', '#ffd76a', 1.7);
    return;
  }
  if ((state.mode === 'victory' || state.mode === 'defeat') && (k === 'enter' || k === 'r')) {
    nextMapOrRestart();
    return;
  }
  if (k === 'h') { state.help = true; return; }
  if (k === 'm') { state.muted = !isMuted(); setMuted(state.muted); return; }
  if (k === 't') { state.showThreat = !state.showThreat; logLine('Enemy threat zone ' + (state.showThreat ? 'shown (red wash).' : 'hidden.')); return; }
  if (k === 'r' && state.mode === 'battle') { setupMap(state.mapIndex, null); return; }
  if (k === 'escape' && state.abilityMode) {
    state.abilityMode = false;
    state.aoeTiles = null;
    state.healTiles = null;
    refreshRanges();
    return;
  }
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1], arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k]) {
    state.cursor = {
      x: Math.max(0, Math.min(COLS - 1, state.cursor.x + dirs[k][0])),
      y: Math.max(0, Math.min(ROWS - 1, state.cursor.y + dirs[k][1])),
    };
    state.hover = state.cursor;
    const u = unitAt(state.units, state.cursor.x, state.cursor.y);
    if (u) state.inspect = u;
    return;
  }
  if (k === 'enter') { playerClickTile(state.cursor.x, state.cursor.y); return; }
  if (k === 'q') { startAbility(); return; }
  if (k === ' ' && state.active && state.active.team === 'player' && !state.busy && state.mode === 'battle') {
    logLine(state.active.name + ' waits.');
    endTurn();
  }
});

// --- Screenshot scenes: seeded real battle states, rendered by this code. ---

function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp) unit.hp = hp;
}
const byName = (name) => state.units.find((u) => u.name === name);
const byCls = (cls, n) => state.units.filter((u) => u.cls === cls)[n || 0];

function shotCover() {
  state.mode = 'battle';
  setupMap(0, null);
  state.generation++;
  state.round = 3;
  state.stats.rounds = 3;
  place(byName('Wren'), 5, 3, 21);
  place(byName('Bram'), 5, 5, 28);
  place(byName('Ilya'), 4, 5, 19);
  place(byName('Noor'), 4, 6, 27);
  place(byName('Kes'), 6, 6, 22);
  place(byCls('raider'), 7, 2, 16);
  place(byCls('spearman', 0), 7, 4, 18);
  place(byCls('brute'), 8, 5, 30);
  place(byCls('hexer'), 9, 4, 22);
  place(byCls('wolf'), 8, 7, 12);
  place(byCls('spearman', 1), 7, 7, 24);
  state.order = initiativeOrder(state.units);
  state.active = byName('Wren');
  state.turnIndex = state.order.indexOf(state.active);
  state.inspect = byCls('raider');
  for (const u of state.units) u.acted = u.spd > 9;
  state.busy = false;
  state.hasMoved = false;
  refreshRanges();
  state.cursor = { x: 7, y: 2 };
  state.hover = state.cursor;
  updatePreview();
  state.log = [
    'Kes shadowsteps behind the spearman!',
    'Bram raises Shieldwall beside Ilya.',
    "Wren's turn — hover a foe to read the damage preview.",
  ];
  showBanner('', '', '#ffd76a', 0);
  state.banner = null;
}

function shotNova() {
  state.mode = 'battle';
  setupMap(1, null);
  state.generation++;
  state.round = 2;
  place(byName('Ilya'), 6, 4, 22);
  place(byName('Bram'), 5, 4, 31);
  place(byName('Wren'), 4, 3, 24);
  place(byName('Noor'), 4, 5, 25);
  place(byName('Kes'), 6, 3, 20);
  place(byCls('brute'), 8, 4, 34);
  place(byCls('spearman'), 7, 5, 29);
  place(byCls('hexer'), 9, 3, 22);
  place(byCls('raider', 0), 10, 2, 23);
  place(byCls('wolf', 0), 8, 6, 17);
  place(byCls('raider', 1), 10, 7, 23);
  place(byCls('wolf', 1), 9, 8, 20);
  state.order = initiativeOrder(state.units);
  state.active = byName('Ilya');
  state.turnIndex = state.order.indexOf(state.active);
  state.inspect = byName('Ilya');
  state.busy = false;
  state.abilityMode = true;
  state.cursor = { x: 8, y: 4 };
  state.hover = state.cursor;
  refreshRanges();
  state.abilityMode = true;
  updatePreview();
  state.log = [
    'The shrine guard holds the far bank.',
    'Bram crosses the bridge under arrow fire.',
    'Ilya channels Ember Nova — 3x3 blast, friend or foe.',
  ];
  state.banner = null;
}

function shotEnemy() {
  state.mode = 'battle';
  setupMap(0, null);
  state.generation++;
  state.round = 2;
  place(byName('Bram'), 6, 5, 19);
  place(byName('Wren'), 4, 3, 24);
  place(byName('Ilya'), 4, 5, 16);
  place(byName('Noor'), 3, 6, 27);
  place(byName('Kes'), 6, 7, 22);
  place(byCls('brute'), 7, 5, 30);
  place(byCls('spearman', 0), 7, 4, 21);
  place(byCls('raider'), 8, 2, 16);
  place(byCls('hexer'), 9, 6, 22);
  place(byCls('wolf'), 7, 7, 12);
  place(byCls('spearman', 1), 8, 7, 24);
  state.order = initiativeOrder(state.units);
  state.active = byCls('brute');
  state.turnIndex = state.order.indexOf(state.active);
  state.inspect = byName('Bram');
  for (const u of state.units) u.acted = u.spd > 4;
  state.moveTiles = null;
  state.attackTiles = null;
  state.cursor = { x: 6, y: 5 };
  state.hover = null;
  state.busy = true;
  state.floaters = [
    { x: tileCenter(6, 5).x, y: tileCenter(6, 5).y - 40, text: '-9', color: '#ff8a70', size: 27, life: 99 },
    { x: tileCenter(7, 5).x + 8, y: tileCenter(7, 5).y - 62, text: 'counter -4', color: '#ffd76a', size: 17, life: 99 },
  ];
  state.log = [
    "Wren hits Raider Bowman for 8 (16 HP left).",
    'Ash Brute hits Bram for 9 (19 HP left).',
    'Bram counterattacks for 4. Shieldwall blunted the blow.',
  ];
  state.banner = { text: 'ENEMY TURN', sub: 'The Ash Brute swings its cinder axe', color: '#ff7a5c', span: 99, until: 99 };
}

function shotVictory() {
  state.mode = 'battle';
  setupMap(2, null);
  state.generation++;
  state.round = 6;
  place(byName('Bram'), 6, 3, 24);
  place(byName('Wren'), 4, 4, 18);
  place(byName('Ilya'), 5, 5, 15);
  place(byName('Noor'), 7, 5, 27);
  place(byName('Kes'), 7, 3, 20);
  for (const foe of alive('enemy')) { foe.alive = false; foe.hp = 0; foe.deathFade = 0; }
  state.order = initiativeOrder(state.units);
  state.active = byName('Bram');
  state.inspect = byName('Bram');
  state.stats = { rounds: 6, kills: 19, damage: 214, rating: 'S — Flawless Banner' };
  state.mode = 'victory';
  state.moveTiles = null;
  state.attackTiles = null;
  state.log = ['Varg has fallen!', 'The banner of the Vale rises again.'];
  state.banner = null;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot === 'cover') shotCover();
else if (shot === 'nova') shotNova();
else if (shot === 'enemy') shotEnemy();
else if (shot === 'victory') shotVictory();
else setupMap(0, null);
  state.generation++;

let lastTs = performance.now();
function frame(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;
  state.time += dt;
  for (const f of state.floaters) { f.y -= dt * 34; f.life -= dt; }
  state.floaters = state.floaters.filter((f) => f.life > 0);
  for (const p of state.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 190 * dt;
    p.life -= dt;
  }
  state.particles = state.particles.filter((p) => p.life > 0);
  for (const u of state.units) {
    if (u.flash > 0) u.flash -= dt * 2.4;
    if (!u.alive && u.deathFade > 0) u.deathFade -= dt * 0.8;
  }
  if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 26);
  updatePreview();

  ctx.save();
  if (state.shake > 0) {
    ctx.translate((Math.random() - 0.5) * state.shake, (Math.random() - 0.5) * state.shake);
  }
  drawBackdrop(ctx, W, H, state.time);
  drawTopBar(ctx, state);
  drawBoard(ctx, state);
  const sorted = state.units.slice().sort((a, b) => a.py - b.py);
  for (const u of sorted) drawUnit(ctx, state, u);
  drawEffects(ctx, state);
  drawSidePanel(ctx, state);
  drawBanner(ctx, state);
  if (state.mode === 'title') drawTitle(ctx, state);
  if (state.mode === 'victory' || state.mode === 'defeat') drawEndScreen(ctx, state);
  if (state.help) drawHelp(ctx);
  ctx.restore();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
