// Enemy AI: every foe scores every tile it can reach against every hero it
// could hit from there — expected damage, kill value, terrain safety and
// how much return fire the tile invites. Shamans heal, wraiths hunt the
// wounded, and Warlord Vex cleaves when heroes crowd him.

import { terrainAt } from "./data-maps.js";
import { attackableFrom, manhattan, pathTo, reachableTiles } from "./engine-grid.js";
import { forecastAttack } from "./engine-combat.js";

function dangerAt(state, unit, x, y) {
  let danger = 0;
  for (const hero of state.units) {
    if (hero.hp <= 0 || hero.side !== "player") continue;
    const reach = hero.move + hero.range[1];
    if (manhattan(hero.x, hero.y, x, y) <= reach) {
      danger += Math.max(1, hero.atk - unit.def) * 0.32;
    }
  }
  return danger;
}

function heroValue(hero) {
  // Healers and artillery die first; a nearly-dead hero is worth finishing.
  let v = 10;
  if (hero.type === "cleric" || hero.type === "mage" || hero.type === "druid") v += 7;
  if (hero.type === "paladin") v += 5;
  if (hero.type === "archer") v += 4;
  v += (1 - hero.hp / hero.maxHp) * 14;
  return v;
}

export function planEnemyAction(state, unit) {
  const reach = reachableTiles(state, unit);
  const heroes = state.units.filter((u) => u.hp > 0 && u.side === "player");
  if (!heroes.length) return { kind: "wait", dest: { x: unit.x, y: unit.y }, path: [] };

  // Shaman: mend the most wounded ally in reach before hexing anyone.
  if (unit.hex) {
    const wounded = state.units
      .filter((u) => u.hp > 0 && u.side === "enemy" && u !== unit && u.hp < u.maxHp * 0.55)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (wounded) {
      for (const stop of reach.stops.values()) {
        if (manhattan(stop.x, stop.y, wounded.x, wounded.y) <= 3) {
          return { kind: "heal", target: wounded, dest: stop, path: pathTo(reach, unit, stop.x, stop.y) };
        }
      }
    }
  }

  let best = null;
  for (const stop of reach.stops.values()) {
    const terr = terrainAt(state.map, stop.x, stop.y);
    const safety = (terr ? terr.def * 1.6 + terr.cover * 0.08 : 0) - dangerAt(state, unit, stop.x, stop.y);
    const targets = attackableFrom(state, unit, stop.x, stop.y);
    for (const target of targets) {
      const f = forecastAttack(state, unit, target, stop.x, stop.y);
      const expected = (f.dmg * f.hit) / 100;
      let score = expected * 2.2 + heroValue(target) + safety;
      if (f.lethal) score += 60;
      if (f.counter) score -= (f.counter.dmg * f.counter.hit) / 100 * 1.1;
      if (unit.type === "wraith") score += (1 - target.hp / target.maxHp) * 22;
      if (unit.hex && target.status.poison === 0) score += 9; // hex value
      if (unit.special === "pounce"
          && manhattan(unit.x, unit.y, stop.x, stop.y) >= 3) score += 11; // pounce bonus
      if (unit.special === "drain" && unit.hp < unit.maxHp * 0.7) score += 8;
      if (unit.special === "frostnova" && target.status.slow === 0) score += 7;
      if (!best || score > best.score) {
        best = { kind: unit.hex ? "hex" : "attack", target, dest: stop, score,
          path: pathTo(reach, unit, stop.x, stop.y) };
      }
    }
    // Warlord cleave / Golem slam: beside 2+ heroes beats a single swing.
    if (unit.cleave || unit.special === "slam") {
      const adjacent = heroes.filter((h) => manhattan(stop.x, stop.y, h.x, h.y) === 1);
      if (adjacent.length >= 2) {
        const score = 34 + adjacent.length * 16 + safety;
        if (!best || score > best.score) {
          best = { kind: unit.special === "slam" ? "slam" : "cleave", targets: adjacent, dest: stop, score,
            path: pathTo(reach, unit, stop.x, stop.y) };
        }
      }
    }
  }
  if (best) return best;

  // No shot this turn: advance on the nearest hero, preferring safe ground
  // and tiles that threaten a hero next turn.
  let bestMove = null;
  for (const stop of reach.stops.values()) {
    const nearest = Math.min(...heroes.map((h) => manhattan(stop.x, stop.y, h.x, h.y)));
    const terr = terrainAt(state.map, stop.x, stop.y);
    const threatens = attackableFrom(state, unit, stop.x, stop.y).length > 0 ? 6 : 0;
    const score = -nearest * 3 + (terr ? terr.def * 1.4 : 0) + threatens
      - dangerAt(state, unit, stop.x, stop.y) * 0.5;
    if (!bestMove || score > bestMove.score) {
      bestMove = { kind: "move", dest: stop, score, path: pathTo(reach, unit, stop.x, stop.y) };
    }
  }
  return bestMove || { kind: "wait", dest: { x: unit.x, y: unit.y }, path: [] };
}
