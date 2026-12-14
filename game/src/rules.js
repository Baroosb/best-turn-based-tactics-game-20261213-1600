// Bannerfall rules: movement ranges, combat maths, damage preview and enemy AI.
// Pure functions over the battle state, so the preview the player reads is
// exactly the maths the attack resolves with.

import { COLS, ROWS, terrainAt } from './data.js';

export const key = (x, y) => x + ',' + y;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);

export function unitAt(units, x, y) {
  return units.find((u) => u.alive && u.x === x && u.y === y) || null;
}

export function effectiveRange(map, unit) {
  const t = terrainAt(map, unit.x, unit.y);
  const bonus = t && t.high && unit.maxRange > 1 ? 1 : 0;
  return { min: unit.minRange, max: unit.maxRange + bonus };
}

export function inRange(map, attacker, ax, ay, tx, ty) {
  const t = terrainAt(map, ax, ay);
  const bonus = t && t.high && attacker.maxRange > 1 ? 1 : 0;
  const d = manhattan(ax, ay, tx, ty);
  return d >= attacker.minRange && d <= attacker.maxRange + bonus;
}

// Dijkstra over terrain costs; enemies block, allies may be passed through
// but not stopped on. Returns a Map of "x,y" -> {x, y, cost, from}.
export function reachableTiles(map, units, unit) {
  const seen = new Map();
  const start = { x: unit.x, y: unit.y, cost: 0, from: null };
  seen.set(key(unit.x, unit.y), start);
  const frontier = [start];
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (nx < 0 || ny < 0 || nx >= COLS || ny >= ROWS) continue;
      const t = terrainAt(map, nx, ny);
      if (!t || !t.pass) continue;
      const occupant = unitAt(units, nx, ny);
      if (occupant && occupant.team !== unit.team) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const k = key(nx, ny);
      if (seen.has(k) && seen.get(k).cost <= cost) continue;
      const node = { x: nx, y: ny, cost, from: key(cur.x, cur.y) };
      seen.set(k, node);
      frontier.push(node);
    }
  }
  // Cannot end a move on an ally's tile.
  for (const [k, node] of [...seen]) {
    const occupant = unitAt(units, node.x, node.y);
    if (occupant && occupant.id !== unit.id) seen.delete(k);
  }
  return seen;
}

export function pathTo(reachable, x, y) {
  const path = [];
  let node = reachable.get(key(x, y));
  while (node) {
    path.unshift({ x: node.x, y: node.y });
    node = node.from ? reachable.get(node.from) : null;
  }
  return path;
}

// Every tile the unit could strike from where it stands (red overlay),
// plus the wider threat zone it could strike after moving.
export function attackTilesFrom(map, unit, ax, ay) {
  const tiles = [];
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      if (inRange(map, unit, ax, ay, x, y)) tiles.push({ x, y });
    }
  }
  return tiles;
}

export function threatTiles(map, units, unit) {
  const threat = new Map();
  for (const node of reachableTiles(map, units, unit).values()) {
    for (const t of attackTilesFrom(map, unit, node.x, node.y)) {
      threat.set(key(t.x, t.y), t);
    }
  }
  return threat;
}

export function guardBonus(units, defender) {
  if (defender.guarding) return 5;
  const knight = units.find((u) => u.alive && u.team === defender.team
    && u.cls === 'knight' && u.guarding && u.id !== defender.id
    && manhattan(u.x, u.y, defender.x, defender.y) === 1);
  return knight ? 3 : 0;
}

export function flankedByAlly(units, attacker, defender) {
  return units.some((u) => u.alive && u.team === attacker.team && u.id !== attacker.id
    && manhattan(u.x, u.y, defender.x, defender.y) === 1);
}

// The one source of truth for a strike: preview panel and resolution both read it.
export function strikePreview(map, units, attacker, defender, opts = {}) {
  const t = terrainAt(map, defender.x, defender.y);
  const terrainDef = opts.pierce ? 0 : (t ? t.def : 0);
  const terrainEvade = opts.pierce ? 0 : (t ? t.evade : 0);
  const defTotal = (opts.pierce ? 0 : defender.def) + terrainDef + guardBonus(units, defender);
  const damage = Math.max(1, attacker.atk - defTotal);
  const speedEdge = (defender.spd - attacker.spd) * 2;
  const hit = Math.max(55, Math.min(98, 92 - terrainEvade - speedEdge));
  let crit = 10;
  if (attacker.cls === 'rogue' && flankedByAlly(units, attacker, defender)) crit = 40;
  if (opts.critBonus) crit += opts.critBonus;
  const counter = defender.alive && inRange(map, defender, defender.x, defender.y, attacker.x, attacker.y)
    ? Math.max(1, Math.round((defender.atk - attacker.def) * 0.6))
    : 0;
  return {
    damage, hit, crit, counter,
    terrainName: t ? t.name : '',
    terrainDef, terrainEvade,
    kills: damage >= defender.hp,
    coverNote: terrainEvade > 0 ? t.name + ' cover +' + terrainEvade + ' evade' : 'open ground, no cover',
  };
}

export function resolveStrike(map, units, attacker, defender, opts, rng) {
  const p = strikePreview(map, units, attacker, defender, opts);
  const roll = rng() * 100;
  if (roll >= p.hit) {
    return { hit: false, damage: 0, crit: false, preview: p, why: 'Missed — ' + p.coverNote };
  }
  const crit = rng() * 100 < p.crit;
  const variance = Math.floor(rng() * 3) - 1;
  const damage = Math.max(1, Math.round((p.damage + variance) * (crit ? 1.6 : 1)));
  return { hit: true, damage, crit, preview: p, why: crit ? 'Critical hit!' : 'Hit' };
}

// Enemy brain: score every reachable tile against every hero it could strike
// from there, favouring kills, wounded heroes, clerics and good cover, then
// fall back to advancing on the nearest hero when nothing is in reach.
export function aiChooseAction(map, units, enemy) {
  const heroes = units.filter((u) => u.alive && u.team === 'player');
  const reachable = reachableTiles(map, units, enemy);
  let best = null;
  for (const node of reachable.values()) {
    const t = terrainAt(map, node.x, node.y);
    const cover = (t ? t.def * 2 + t.evade / 8 : 0);
    for (const hero of heroes) {
      if (!inRange(map, enemy, node.x, node.y, hero.x, hero.y)) continue;
      const ghost = { ...enemy, x: node.x, y: node.y };
      const p = strikePreview(map, units, ghost, hero);
      let score = p.damage * (p.hit / 100) * 3 + cover;
      if (p.kills) score += 60;
      if (hero.hp <= hero.maxHp * 0.4) score += 14;
      if (hero.cls === 'cleric') score += 10;
      if (hero.cls === 'mage' || hero.cls === 'archer') score += 6;
      score -= p.counter * 0.8;
      if (enemy.cls === 'wolf' && hero.hp < enemy.hp) score += 8;
      if (!best || score > best.score) {
        best = { score, moveTo: { x: node.x, y: node.y }, target: hero };
      }
    }
  }
  if (best) return best;
  // Advance: reachable tile that closes most on the nearest hero, cover breaks ties.
  let advance = { moveTo: { x: enemy.x, y: enemy.y }, target: null, score: -Infinity };
  for (const node of reachable.values()) {
    const nearest = Math.min(...heroes.map((h) => manhattan(node.x, node.y, h.x, h.y)));
    const t = terrainAt(map, node.x, node.y);
    const score = -nearest * 4 + (t ? t.def * 1.5 + t.evade / 10 : 0);
    if (score > advance.score) advance = { moveTo: { x: node.x, y: node.y }, target: null, score };
  }
  return advance;
}

export function initiativeOrder(units) {
  return units
    .filter((u) => u.alive)
    .slice()
    .sort((a, b) => b.spd - a.spd || (a.team === b.team ? a.id - b.id : a.team === 'player' ? -1 : 1));
}
