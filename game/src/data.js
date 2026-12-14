// Bannerfall data: terrain, unit classes and the three campaign maps.
// Every name, class and map here is original to this game.

export const COLS = 12;
export const ROWS = 9;
export const TILE = 64;
export const BOARD_X = 28;
export const BOARD_Y = 92;

export const TERRAIN = {
  '.': { name: 'Vale Grass', cost: 1, def: 0, evade: 0, pass: true },
  'r': { name: 'Old Road', cost: 1, def: 0, evade: 0, pass: true },
  'F': { name: 'Emberwood', cost: 2, def: 2, evade: 15, pass: true },
  'H': { name: 'High Ground', cost: 2, def: 1, evade: 10, pass: true, high: true },
  'U': { name: 'Broken Ruin', cost: 2, def: 3, evade: 20, pass: true },
  'S': { name: 'Dawn Shrine', cost: 1, def: 1, evade: 5, pass: true, heal: 6 },
  'B': { name: 'Stone Bridge', cost: 1, def: 0, evade: 0, pass: true },
  'W': { name: 'Ashwater', cost: 99, def: 0, evade: 0, pass: false },
  'X': { name: 'Keep Wall', cost: 99, def: 0, evade: 0, pass: false },
};

export const CLASSES = {
  knight: {
    title: 'Banner-Knight', hp: 36, atk: 11, def: 5, move: 4, spd: 6,
    minRange: 1, maxRange: 1, color: '#4f8ff7', dark: '#274b8f', accent: '#ffd76a',
    ability: 'Shieldwall', abilityText: '+5 DEF self, +3 DEF adjacent allies',
    weapon: 'Oathblade',
  },
  archer: {
    title: 'Vale Archer', hp: 24, atk: 10, def: 2, move: 5, spd: 9,
    minRange: 2, maxRange: 3, color: '#53c46a', dark: '#2c6e3e', accent: '#e8f7c9',
    ability: 'Piercing Volley', abilityText: 'Shot ignores all DEF and terrain cover',
    weapon: 'Yew Longbow',
  },
  mage: {
    title: 'Ember Mage', hp: 22, atk: 13, def: 1, move: 4, spd: 7,
    minRange: 1, maxRange: 2, color: '#e0643c', dark: '#8f3418', accent: '#ffc46b',
    ability: 'Ember Nova', abilityText: 'Blast a 3x3 area at range 2, friend or foe',
    weapon: 'Cinder Staff',
  },
  cleric: {
    title: 'Dawn Cleric', hp: 27, atk: 8, def: 3, move: 4, spd: 5,
    minRange: 1, maxRange: 1, color: '#f2d38a', dark: '#a97e35', accent: '#fff6dd',
    ability: 'Mend', abilityText: 'Restore 13 HP to an ally within 2 tiles',
    weapon: 'Dawn Mace',
  },
  rogue: {
    title: 'Ash Rogue', hp: 26, atk: 10, def: 2, move: 6, spd: 11,
    minRange: 1, maxRange: 1, color: '#9a6ee8', dark: '#55338f', accent: '#d9c8ff',
    ability: 'Shadowstrike', abilityText: 'Teleport up to 4 tiles, then strike with +35% crit',
    weapon: 'Twin Fangs',
  },
  brute: {
    title: 'Ash Brute', hp: 38, atk: 12, def: 3, move: 4, spd: 4,
    minRange: 1, maxRange: 1, color: '#c04a4a', dark: '#6e2424', accent: '#ffb08a',
    ability: 'Crush', abilityText: 'Heavy axe blows', weapon: 'Cinder Axe',
  },
  spearman: {
    title: 'Spearman', hp: 29, atk: 10, def: 4, move: 4, spd: 6,
    minRange: 1, maxRange: 1, color: '#b85c38', dark: '#6e3418', accent: '#ffd2a8',
    ability: 'Brace', abilityText: 'Holds the line', weapon: 'Ash Spear',
  },
  hexer: {
    title: 'Hexer', hp: 22, atk: 12, def: 1, move: 4, spd: 7,
    minRange: 1, maxRange: 2, color: '#8e4a9e', dark: '#4c2456', accent: '#f0b8ff',
    ability: 'Hexbolt', abilityText: 'Dark magic at range', weapon: 'Hex Rod',
  },
  raider: {
    title: 'Raider Bowman', hp: 23, atk: 9, def: 2, move: 5, spd: 8,
    minRange: 2, maxRange: 3, color: '#a84a5e', dark: '#5e2433', accent: '#ffc4d0',
    ability: 'Ambush', abilityText: 'Arrows from the treeline', weapon: 'Raider Bow',
  },
  wolf: {
    title: 'Cinder Wolf', hp: 20, atk: 9, def: 1, move: 7, spd: 12,
    minRange: 1, maxRange: 1, color: '#7a6a5e', dark: '#453a31', accent: '#ff9a5c',
    ability: 'Rend', abilityText: 'Fast, and hunts the wounded', weapon: 'Fangs',
  },
  warlord: {
    title: 'Ashen Warlord', hp: 46, atk: 14, def: 5, move: 4, spd: 6,
    minRange: 1, maxRange: 1, color: '#d43a2e', dark: '#701a12', accent: '#ffd76a',
    ability: 'Dread Aura', abilityText: 'The banner must fall', weapon: 'Gravebrand',
  },
};

let nextId = 1;
export function makeUnit(cls, name, team, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, team, x, y,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def,
    move: c.move, spd: c.spd, minRange: c.minRange, maxRange: c.maxRange,
    alive: true, acted: false, guarding: false, abilityUsed: false,
    px: x, py: y, flash: 0, lungeX: 0, lungeY: 0, bobSeed: Math.random() * 6.28,
  };
}

export const HEROES = [
  ['rogue', 'Kes', 1, 7],
  ['archer', 'Wren', 1, 2],
  ['mage', 'Ilya', 2, 4],
  ['knight', 'Bram', 2, 5],
  ['cleric', 'Noor', 1, 5],
];

export const MAPS = [
  {
    name: 'Map 1 · The Vale Gate',
    objective: 'Defeat the raiding party holding the gate',
    rows: [
      '....FF....F.',
      '.FF....HH...',
      '....rr..H.F.',
      '..F.rr...F..',
      '....rr.U....',
      '.F..rr...FF.',
      '....rr..U...',
      '..HH.rr...F.',
      '....FF....F.',
    ],
    heroes: HEROES,
    enemies: [
      ['wolf', 'Cinder Wolf', 9, 1],
      ['raider', 'Raider Bowman', 10, 2],
      ['spearman', 'Spearman', 8, 4],
      ['brute', 'Ash Brute', 9, 5],
      ['hexer', 'Hexer', 10, 6],
      ['spearman', 'Spearman', 8, 7],
    ],
  },
  {
    name: 'Map 2 · Sunken Shrine',
    objective: 'Cross the ashwater and break the shrine guard',
    rows: [
      '...F.WW..F..',
      '.H...WW..HH.',
      '....FWW.....',
      '..F..BB..U..',
      '.....BB.S...',
      '.U...WW..F..',
      '....FWW.....',
      '.HH..WW..F..',
      '...F.WW...H.',
    ],
    heroes: [
      ['rogue', 'Kes', 1, 7],
      ['archer', 'Wren', 1, 1],
      ['mage', 'Ilya', 2, 4],
      ['knight', 'Bram', 3, 4],
      ['cleric', 'Noor', 1, 4],
    ],
    enemies: [
      ['wolf', 'Cinder Wolf', 8, 0],
      ['raider', 'Raider Bowman', 10, 1],
      ['hexer', 'Hexer', 9, 3],
      ['brute', 'Ash Brute', 8, 4],
      ['spearman', 'Spearman', 7, 5],
      ['raider', 'Raider Bowman', 10, 7],
      ['wolf', 'Cinder Wolf', 8, 8],
    ],
  },
  {
    name: 'Map 3 · The Ashen Keep',
    objective: 'Slay Varg, the Ashen Warlord, and raise the banner',
    rows: [
      'XX..F....FXX',
      'X....UU....X',
      '...F....F...',
      '.H...SS...H.',
      '....F..F....',
      '..U......U..',
      '.F...rr...F.',
      '....HrrH....',
      '...F.rr..F..',
    ],
    heroes: [
      ['rogue', 'Kes', 4, 8],
      ['archer', 'Wren', 3, 7],
      ['mage', 'Ilya', 5, 8],
      ['knight', 'Bram', 6, 7],
      ['cleric', 'Noor', 7, 8],
    ],
    enemies: [
      ['warlord', 'Varg', 6, 1],
      ['hexer', 'Hexer', 4, 2],
      ['raider', 'Raider Bowman', 8, 2],
      ['brute', 'Ash Brute', 5, 3],
      ['spearman', 'Spearman', 7, 3],
      ['wolf', 'Cinder Wolf', 2, 4],
      ['wolf', 'Cinder Wolf', 9, 4],
    ],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return null;
  return TERRAIN[map.rows[y][x]];
}

export function terrainChar(map, x, y) {
  return map.rows[y][x];
}
