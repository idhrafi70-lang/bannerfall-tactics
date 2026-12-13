// Bannerfall Tactics campaign v2: 6 hand-built 12x9 maps, 8 terrain kinds,
// weather on every map (rain / fog / snow / ashstorm really change the
// forecast), reinforcement waves, and the Warlord boss finale.
// Terrain: . plain  F forest  H hill  W river  T fort  R ruins  S swamp  V village

export const TERRAIN = {
  ".": { name: "Plain", cost: 1, def: 0, cover: 0 },
  F: { name: "Forest", cost: 2, def: 2, cover: 15 },
  H: { name: "Hill", cost: 2, def: 1, cover: 5, rangedBonus: 1 },
  W: { name: "River", cost: Infinity, def: 0, cover: 0 },
  T: { name: "Fort", cost: 1, def: 3, cover: 10, heal: 3 },
  R: { name: "Ruins", cost: 2, def: 2, cover: 10 },
  S: { name: "Swamp", cost: 3, def: 0, cover: 5 },
  V: { name: "Village", cost: 1, def: 2, cover: 10, heal: 5 },
};

// Weather is a real rule, shown in the top bar and priced into every forecast.
export const WEATHER = {
  clear: { name: "Clear", icon: "☀", desc: "No weather effect." },
  rain: { name: "Rain", icon: "🌧", desc: "Ranged attacks -10% hit. Burning cannot take hold." },
  fog: { name: "Fog", icon: "🌫", desc: "Shots beyond range 2: -15% hit." },
  snow: { name: "Snow", icon: "❄", desc: "Deep snow: every unit -1 MOVE (min 3)." },
  ash: { name: "Ashstorm", icon: "🌋", desc: "Embers in the air: +10% crit for everyone." },
};

export const MAPS = [
  {
    name: "Ember Ford", weather: "clear",
    objective: "Rout the raiders (6 foes)",
    intro: "Raiders hold the far bank. Cross at the bridge or the shallows, use the forest cover, and rout all 6 foes.",
    rows: [
      "....FF.W..H.",
      ".FF....W..F.",
      "....H..W....",
      "..F....W.FF.",
      "....RR.W....",
      ".H.....W..T.",
      "....F..W....",
      "..FF...W.H..",
      "......FW....",
    ],
    bridges: [[7, 4]],
    heroes: [[1, 3], [0, 5], [1, 6], [0, 2], [2, 4], [1, 1]],
    enemies: [
      ["grunt", 8, 3], ["grunt", 9, 5], ["crossbow", 10, 2],
      ["grunt", 8, 6], ["shaman", 10, 6], ["crossbow", 9, 1],
    ],
  },
  {
    name: "Thornwood Ambush", weather: "fog",
    objective: "Survive the ambush · wave turn 4",
    intro: "Fog swallows the Thornwood — long shots go astray. Wraiths drift through the trees and a second wave crashes in on turn 4. Hold the fort!",
    rows: [
      "FF...H..FF..",
      ".F.F....F.T.",
      "..F..RR...F.",
      "H....FF..F..",
      "...F....H...",
      ".T..F..F..FF",
      "..F....R....",
      ".FF.H....F..",
      "....F..FF.H.",
    ],
    bridges: [],
    heroes: [[1, 4], [0, 3], [1, 6], [0, 5], [2, 4], [1, 2]],
    enemies: [
      ["grunt", 8, 2], ["wraith", 9, 4], ["crossbow", 10, 1], ["grunt", 8, 6],
      ["shaman", 10, 7], ["wraith", 7, 7], ["brute", 10, 4],
    ],
    wave: { turn: 4, spawns: [["grunt", 11, 0], ["wraith", 11, 8]] },
  },
  {
    name: "Sunken Chapel", weather: "rain",
    objective: "Cleanse the chapel (8 foes)",
    intro: "Rain hammers the flooded chapel. Ranged shots slip (-10% hit), fire will not burn — and Soul Cultists drink the wounded. Root them in the swamp with Entangle.",
    rows: [
      "..F..SS..F..",
      ".V...SS...V.",
      "....R..R....",
      ".S..FTTF..S.",
      "..S..RR..S..",
      ".F..S..S..F.",
      "....F..F....",
      ".H...VV...H.",
      "..F......F..",
    ],
    bridges: [],
    heroes: [[4, 8], [3, 7], [5, 8], [6, 8], [7, 7], [8, 8]],
    enemies: [
      ["cultist", 5, 2], ["cultist", 6, 2], ["grunt", 4, 3], ["grunt", 7, 3],
      ["shaman", 6, 1], ["wolf", 2, 4], ["wolf", 9, 4], ["crossbow", 6, 0],
    ],
  },
  {
    name: "Frostfall Pass", weather: "snow",
    objective: "Break the frost line (8 foes)",
    intro: "Snow chokes the pass: everyone moves 1 slower. Frost Witches slow you further from the ridge — close fast, or Entangle the golem before its Slam.",
    rows: [
      ".H..F..F..H.",
      "..F.H..H.F..",
      ".F...TT...F.",
      "H..F....F..H",
      "...H.RR.H...",
      ".F..F..F..F.",
      "..H......H..",
      ".V..F..F..V.",
      "..F......F..",
    ],
    bridges: [],
    heroes: [[4, 8], [3, 7], [5, 8], [6, 8], [7, 7], [8, 8]],
    enemies: [
      ["frostwitch", 5, 1], ["frostwitch", 7, 1], ["golem", 6, 3],
      ["grunt", 4, 3], ["grunt", 8, 3], ["crossbow", 2, 2],
      ["crossbow", 9, 2], ["wolf", 10, 5],
    ],
    wave: { turn: 5, spawns: [["wolf", 0, 0], ["wolf", 11, 0]] },
  },
  {
    name: "The Ashen Gate", weather: "ash",
    objective: "Force the gate (9 foes)",
    intro: "An ashstorm rages at the gate — embers make every crit likelier (+10%). Brutes and a golem hold the choke; volley and fireball the clump, then charge.",
    rows: [
      "..F..TT..F..",
      ".H...TT...H.",
      "....F..F....",
      ".R..FTTF..R.",
      "..F..RR..F..",
      ".S...FF...S.",
      "..F.S..S.F..",
      ".H...VV...H.",
      "..F......F..",
    ],
    bridges: [],
    heroes: [[4, 8], [3, 7], [5, 8], [6, 8], [7, 7], [8, 8]],
    enemies: [
      ["golem", 6, 3], ["brute", 4, 3], ["brute", 8, 3], ["cultist", 5, 1],
      ["shaman", 7, 1], ["crossbow", 2, 2], ["crossbow", 9, 2],
      ["wolf", 3, 5], ["wolf", 8, 5],
    ],
  },
  {
    name: "The Ashen Throne", weather: "ash",
    objective: "Defeat Warlord Vex (10 foes)",
    intro: "Vex waits on his fort-throne under falling ash, ringed by brutes and hexers. Break the ring, flank the Warlord, and end the Ashen Court.",
    rows: [
      "..F..HH..F..",
      ".H...TT...H.",
      "....FTTF....",
      ".R...FF...R.",
      "H...RFFR...H",
      ".F...FF...F.",
      "..F..RR..F..",
      ".H...FF...H.",
      "..F..TT..F..",
    ],
    bridges: [],
    heroes: [[4, 8], [3, 7], [5, 8], [6, 8], [7, 7], [8, 8]],
    enemies: [
      ["warlord", 6, 1], ["brute", 4, 2], ["brute", 8, 2], ["shaman", 5, 0],
      ["cultist", 7, 0], ["crossbow", 2, 1], ["crossbow", 9, 1],
      ["wraith", 3, 4], ["wraith", 8, 4], ["golem", 6, 3],
    ],
  },
];

export function terrainAt(map, x, y) {
  if (x < 0 || y < 0 || x >= 12 || y >= 9) return null;
  if (map.bridges.some(([bx, by]) => bx === x && by === y)) {
    return { name: "Bridge", cost: 1, def: 0, cover: 0, bridge: true };
  }
  return TERRAIN[map.rows[y][x]];
}

export function terrainLetter(map, x, y) {
  if (map.bridges.some(([bx, by]) => bx === x && by === y)) return "=";
  return map.rows[y][x];
}
