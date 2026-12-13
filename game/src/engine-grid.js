// Grid engine: terrain-cost movement (Dijkstra), attack ranges, line of sight,
// flanking checks and seeded randomness. Pure functions over the battle state.

import { terrainAt } from "./data-maps.js";

export const GRID_W = 12;
export const GRID_H = 9;
export const key = (x, y) => `${x},${y}`;
export const manhattan = (ax, ay, bx, by) => Math.abs(ax - bx) + Math.abs(ay - by);
export const inGrid = (x, y) => x >= 0 && y >= 0 && x < GRID_W && y < GRID_H;

export function makeRng(seed) {
  let s = (seed >>> 0) || 1;
  return function next() {
    s |= 0; s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function unitAt(units, x, y) {
  return units.find((u) => u.hp > 0 && u.x === x && u.y === y) || null;
}

// Effective move points: slow status and difficulty already folded into unit.move.
export function movePoints(unit) {
  if (unit.status.root > 0) return 0; // Entangle: rooted units cannot move
  return Math.max(1, unit.move - (unit.status.slow > 0 ? 2 : 0));
}

// Dijkstra over terrain costs. Enemies block passage; allies can be passed
// through but not stopped on. Wraiths fly: every tile costs 1, rivers included.
export function reachableTiles(state, unit) {
  const budget = movePoints(unit);
  const dist = new Map([[key(unit.x, unit.y), 0]]);
  const prev = new Map();
  const queue = [[0, unit.x, unit.y]];
  while (queue.length) {
    queue.sort((a, b) => a[0] - b[0]);
    const [d, x, y] = queue.shift();
    if (d > dist.get(key(x, y))) continue;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (!inGrid(nx, ny)) continue;
      const terr = terrainAt(state.map, nx, ny);
      let cost = terr.cost;
      if (unit.flying) cost = 1;
      if (!isFinite(cost)) continue;
      const occupant = unitAt(state.units, nx, ny);
      if (occupant && occupant.side !== unit.side) continue; // cannot pass enemies
      const nd = d + cost;
      if (nd > budget) continue;
      if (nd < (dist.get(key(nx, ny)) ?? Infinity)) {
        dist.set(key(nx, ny), nd);
        prev.set(key(nx, ny), key(x, y));
        queue.push([nd, nx, ny]);
      }
    }
  }
  const stops = new Map();
  for (const [k, d] of dist) {
    const [x, y] = k.split(",").map(Number);
    const occupant = unitAt(state.units, x, y);
    if (occupant && occupant !== unit) continue; // cannot stop on anyone
    stops.set(k, { x, y, cost: d });
  }
  return { stops, prev };
}

export function pathTo(reach, unit, tx, ty) {
  const path = [];
  let cur = key(tx, ty);
  const start = key(unit.x, unit.y);
  let guard = 0;
  while (cur !== start && guard++ < 60) {
    const [x, y] = cur.split(",").map(Number);
    path.unshift({ x, y });
    cur = reach.prev.get(cur);
    if (!cur) return [{ x: tx, y: ty }];
  }
  return path;
}

// Attack range from a tile: hills extend ranged weapons by 1.
export function rangeFrom(state, unit, x, y) {
  const terr = terrainAt(state.map, x, y);
  let [lo, hi] = unit.range;
  if (hi > 1 && terr && terr.rangedBonus) hi += terr.rangedBonus;
  return [lo, hi];
}

export function inRangeFrom(state, unit, x, y, target) {
  const [lo, hi] = rangeFrom(state, unit, x, y);
  const d = manhattan(x, y, target.x, target.y);
  return d >= lo && d <= hi && hasLineOfSight(state, x, y, target.x, target.y);
}

// Forest and ruins block ranged sight; melee always connects.
export function hasLineOfSight(state, ax, ay, bx, by) {
  if (manhattan(ax, ay, bx, by) <= 1) return true;
  const steps = Math.max(Math.abs(bx - ax), Math.abs(by - ay)) * 2;
  for (let i = 1; i < steps; i++) {
    const x = Math.round(ax + ((bx - ax) * i) / steps);
    const y = Math.round(ay + ((by - ay) * i) / steps);
    if ((x === ax && y === ay) || (x === bx && y === by)) continue;
    const letter = state.map.rows[y] && state.map.rows[y][x];
    if (letter === "F") return false;
  }
  return true;
}

export function attackableFrom(state, unit, x, y) {
  return state.units.filter(
    (u) => u.hp > 0 && u.side !== unit.side && inRangeFrom(state, unit, x, y, u),
  );
}

// A flank: one of the attacker's allies stands beside the defender,
// so the defender cannot face both ways. +4 damage, +15% hit.
export function isFlanking(state, attacker, defender) {
  return state.units.some(
    (u) => u.hp > 0 && u !== attacker && u.side === attacker.side &&
      manhattan(u.x, u.y, defender.x, defender.y) === 1,
  );
}

export function crossTiles(x, y) {
  return [[x, y], [x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]]
    .filter(([cx, cy]) => inGrid(cx, cy))
    .map(([cx, cy]) => ({ x: cx, y: cy }));
}

export function lineTiles(x, y, dx, dy, length) {
  const tiles = [];
  for (let i = 1; i <= length; i++) {
    const tx = x + dx * i, ty = y + dy * i;
    if (!inGrid(tx, ty)) break;
    tiles.push({ x: tx, y: ty });
  }
  return tiles;
}

export function tilesInRangeBand(cx, cy, lo, hi) {
  const tiles = [];
  for (let y = 0; y < GRID_H; y++) {
    for (let x = 0; x < GRID_W; x++) {
      const d = manhattan(cx, cy, x, y);
      if (d >= lo && d <= hi) tiles.push({ x, y });
    }
  }
  return tiles;
}
