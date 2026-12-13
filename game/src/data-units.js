// Bannerfall Tactics roster: 6 hero classes, 6 enemy classes (incl. the boss),
// and the 8 abilities every hero can combine with positioning and terrain.

export const ABILITIES = {
  shieldwall: { name: "Shield Wall", icon: "🛡", cd: 3, kind: "self",
    desc: "Self + adjacent allies gain a 10 HP shield; you Guard." },
  volley: { name: "Arrow Volley", icon: "🏹", cd: 3, kind: "area", range: [2, 4], power: 0.65,
    desc: "Rain arrows on a cross (range 2-4): 65% damage to all inside." },
  fireball: { name: "Fireball", icon: "🔥", cd: 3, kind: "area", range: [1, 3], power: 0.8,
    desc: "Blast a cross (range 1-3): 80% damage and Burning (3/turn)." },
  mend: { name: "Mend", icon: "✚", cd: 2, kind: "ally", range: [0, 3],
    desc: "Heal an ally in range 3 for 16 and cleanse poison/burn." },
  shadowstep: { name: "Shadowstep", icon: "🌑", cd: 3, kind: "teleport", range: [1, 4],
    desc: "Teleport up to 4 tiles, then still attack. Backstabs crit hard." },
  pierce: { name: "Piercing Charge", icon: "🔱", cd: 3, kind: "line", range: [1, 3], power: 0.85,
    desc: "Spear through a 3-tile line: 85% damage to every enemy in it." },
  guard: { name: "Guard", icon: "🧱", cd: 0, kind: "self",
    desc: "Brace: halve all damage taken until your next turn." },
  potion: { name: "Potion", icon: "🧪", cd: 0, kind: "self",
    desc: "Drink a field potion: restore 14 HP. One per hero per map." },
};

// silhouette drives the vector drawing in render-board.js so classes read at a glance.
export const UNIT_TYPES = {
  // ---- the six heroes of the Banner ----
  knight: { name: "Knight", hero: "Bram", side: "player", silhouette: "knight", color: "#4f8ff7",
    hp: 42, atk: 12, def: 5, move: 4, range: [1, 1], speed: 5, ability: "shieldwall",
    desc: "Armoured anchor. Shield Wall turns a chokepoint into a fortress." },
  archer: { name: "Archer", hero: "Wren", side: "player", silhouette: "archer", color: "#57c785",
    hp: 28, atk: 12, def: 2, move: 5, range: [2, 3], speed: 8, ability: "volley",
    desc: "Range 2-3, +1 from a hill. Volley punishes enemies who clump." },
  mage: { name: "Pyromancer", hero: "Sella", side: "player", silhouette: "mage", color: "#b07fe8",
    hp: 26, atk: 14, def: 1, move: 4, range: [1, 2], speed: 6, ability: "fireball",
    desc: "Fragile artillery. Fireball sets whole crosses Burning." },
  cleric: { name: "Cleric", hero: "Odric", side: "player", silhouette: "cleric", color: "#f2d06b",
    hp: 30, atk: 9, def: 3, move: 4, range: [1, 2], speed: 6, ability: "mend",
    desc: "Mend keeps the line alive and washes poison away." },
  rogue: { name: "Rogue", hero: "Pip", side: "player", silhouette: "rogue", color: "#f28bb4",
    hp: 29, atk: 13, def: 2, move: 6, range: [1, 1], speed: 10, ability: "shadowstep", crit: 25,
    desc: "Fastest feet on the field. Flanks and backstabs crit for 25%." },
  lancer: { name: "Lancer", hero: "Tomas", side: "player", silhouette: "lancer", color: "#5cc8d7",
    hp: 35, atk: 13, def: 3, move: 6, range: [1, 1], speed: 7, ability: "pierce",
    desc: "Long spear, longer charge. Piercing Charge skewers a whole line." },
  // ---- the six enemy classes of the Ashen Court ----
  grunt: { name: "Ash Grunt", side: "enemy", silhouette: "grunt", color: "#c6503f",
    hp: 24, atk: 8, def: 2, move: 4, range: [1, 1], speed: 5,
    desc: "Axe infantry. Dangerous in a mob, soft alone." },
  crossbow: { name: "Crossbowman", side: "enemy", silhouette: "crossbow", color: "#d97b4f",
    hp: 20, atk: 9, def: 1, move: 4, range: [2, 3], speed: 6,
    desc: "Bolts from range 2-3. Rush him: he cannot shoot point-blank." },
  shaman: { name: "Hex Shaman", side: "enemy", silhouette: "shaman", color: "#9a5fd0",
    hp: 21, atk: 8, def: 1, move: 4, range: [1, 2], speed: 6, hex: true,
    desc: "Heals his allies, or hexes your heroes with poison." },
  brute: { name: "Cinder Brute", side: "enemy", silhouette: "brute", color: "#a83a32",
    hp: 38, atk: 12, def: 4, move: 3, range: [1, 1], speed: 3,
    desc: "A walking siege engine. Kite him, flank him, burn him." },
  wraith: { name: "Pale Wraith", side: "enemy", silhouette: "wraith", color: "#cfd8ff",
    hp: 20, atk: 10, def: 1, move: 6, range: [1, 1], speed: 11,
    desc: "Drifts over rivers and ruins alike, hunting your weakest hero." },
  warlord: { name: "Warlord Vex", side: "enemy", silhouette: "warlord", color: "#ffcf4d", boss: true,
    hp: 68, atk: 14, def: 5, move: 4, range: [1, 1], speed: 7, cleave: true,
    desc: "The Ashen Court's champion. His cleave hits everyone beside him." },
};

export const HERO_ORDER = ["knight", "archer", "mage", "cleric", "rogue", "lancer"];

export function describeUnitType(typeKey) {
  const t = UNIT_TYPES[typeKey];
  const range = t.range[0] === t.range[1] ? `${t.range[0]}` : `${t.range[0]}-${t.range[1]}`;
  return `${t.name} · HP ${t.hp} · ATK ${t.atk} · DEF ${t.def} · MOVE ${t.move} · RNG ${range}`;
}
