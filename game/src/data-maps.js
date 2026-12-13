// Bannerfall Tactics campaign: 3 hand-built 12x9 maps, 6 terrain kinds,
// a reinforcement wave on map 2 and the Warlord boss on map 3.
// Terrain letters: . plain  F forest  H hill  W river  T fort  R ruins

export const TERRAIN = {
  ".": { name: "Plain", cost: 1, def: 0, cover: 0 },
  F: { name: "Forest", cost: 2, def: 2, cover: 15 },
  H: { name: "Hill", cost: 2, def: 1, cover: 5, rangedBonus: 1 },
  W: { name: "River", cost: Infinity, def: 0, cover: 0 },
  T: { name: "Fort", cost: 1, def: 3, cover: 10, heal: 3 },
  R: { name: "Ruins", cost: 2, def: 2, cover: 10 },
};

export const MAPS = [
  {
    name: "Ember Ford",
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
    // one bridge over the river column: the ford every plan must fight for
    bridges: [[7, 4]],
    heroes: [[1, 3], [0, 5], [1, 6], [0, 2], [2, 4], [1, 1]],
    enemies: [
      ["grunt", 8, 3], ["grunt", 9, 5], ["crossbow", 10, 2],
      ["grunt", 8, 6], ["shaman", 10, 6], ["crossbow", 9, 1],
    ],
  },
  {
    name: "Thornwood Ambush",
    objective: "Survive the ambush · wave turn 4",
    intro: "The Thornwood swallows sound. Wraiths drift through the trees and a second wave crashes in on turn 4. Hold the fort!",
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
    name: "The Ashen Throne",
    objective: "Defeat Warlord Vex (10 foes)",
    intro: "Vex waits on his fort-throne, ringed by brutes and hexers. Break the ring, flank the Warlord, and end the Ashen Court.",
    rows: [
      "..F..HH..F..",
      ".H...TT...H.",
      "....FTTF....",
      ".R...FF...R.",
      "..F..RR..F..",
      "H....FF....H",
      ".F..R..R..F.",
      "..H..FF..H..",
      ".F...TT...F.",
    ],
    bridges: [],
    heroes: [[4, 7], [3, 8], [5, 8], [6, 8], [7, 7], [8, 8]],
    enemies: [
      ["warlord", 6, 1], ["brute", 4, 2], ["brute", 8, 2], ["shaman", 5, 0],
      ["crossbow", 2, 1], ["crossbow", 10, 1], ["wraith", 3, 4], ["wraith", 9, 4],
      ["grunt", 5, 3], ["grunt", 7, 3],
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
