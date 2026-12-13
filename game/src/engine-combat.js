// Combat engine: the forecast the player sees before committing (damage,
// hit %, crit %, counterattack, and *why*), then the resolution itself.

import { terrainAt } from "./data-maps.js";
import { inRangeFrom, isFlanking } from "./engine-grid.js";

export function forecastAttack(state, attacker, defender, fromX = attacker.x, fromY = attacker.y) {
  const terr = terrainAt(state.map, defender.x, defender.y);
  const flank = isFlanking(state, attacker, defender);
  const hillBonus = attacker.range[1] > 1 && terrainAt(state.map, fromX, fromY)?.rangedBonus ? 2 : 0;
  const rally = attacker.status.rally > 0 ? 3 : 0;
  const raw = attacker.atk + hillBonus + rally + (flank ? 4 : 0);
  let dmg = Math.max(1, raw - defender.def - (terr ? terr.def : 0));
  if (defender.status.guard > 0) dmg = Math.max(1, Math.floor(dmg / 2));
  const dist = Math.abs(fromX - defender.x) + Math.abs(fromY - defender.y);
  const weather = state.map.weather || "clear";
  let weatherHit = 0;
  if (weather === "rain" && dist > 1) weatherHit = -10;
  if (weather === "fog" && dist > 2) weatherHit = -15;
  const hit = clamp(92 - (terr ? terr.cover : 0) + (flank ? 15 : 0) + weatherHit
    + (attacker.hitBonus || 0)
    - (defender.speed - attacker.speed) * 2, 45, 98);
  const crit = (attacker.crit || 10) + (weather === "ash" ? 10 : 0);
  const notes = [];
  if (flank) notes.push("FLANK +4 dmg, +15% hit");
  if (rally) notes.push("Rallied +3 dmg");
  if (weatherHit) notes.push(`${weather === "rain" ? "Rain" : "Fog"} ${weatherHit}% hit`);
  if (weather === "ash") notes.push("Ashstorm +10% crit");
  if (hillBonus) notes.push("High ground +2 dmg");
  if (terr && terr.cover) notes.push(`${terr.name} cover -${terr.cover}% hit`);
  if (defender.status.guard > 0) notes.push("Guarding: damage halved");
  if (defender.status.shield > 0) notes.push(`Shield absorbs ${defender.status.shield}`);
  // Counterattack: only if the defender survives and can reach the attacker.
  let counter = null;
  if (dmg < defender.hp + defender.status.shield &&
      inRangeFrom(state, defender, defender.x, defender.y, { x: fromX, y: fromY })) {
    const aTerr = terrainAt(state.map, fromX, fromY);
    // Counterattacks strike at half strength: attacking first matters,
    // but standing in range of three foes still punishes greed.
    let cd = Math.max(1, Math.ceil(
      (defender.atk - attacker.def - (aTerr ? aTerr.def : 0)) / 2));
    if (attacker.status.guard > 0) cd = Math.max(1, Math.floor(cd / 2));
    const chit = clamp(88 - (aTerr ? aTerr.cover : 0)
      - (attacker.speed - defender.speed) * 2, 50, 95);
    counter = { dmg: cd, hit: chit };
  }
  return { dmg, hit, crit, flank, notes, counter,
    lethal: dmg >= defender.hp + defender.status.shield };
}

export function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

// Applies damage through shield first. Returns what actually happened so the
// UI can float numbers and the log can explain every point.
export function applyDamage(state, target, amount) {
  let left = amount;
  let absorbed = 0;
  if (target.status.shield > 0) {
    absorbed = Math.min(target.status.shield, left);
    target.status.shield -= absorbed;
    left -= absorbed;
  }
  target.hp = Math.max(0, target.hp - left);
  return { dealt: left, absorbed, killed: target.hp <= 0 };
}

export function rollAttack(state, attacker, defender, forecast, power = 1) {
  const roll = state.rng() * 100;
  if (roll >= forecast.hit) {
    return { hit: false, why: missReason(state, defender, forecast) };
  }
  const crit = state.rng() * 100 < forecast.crit;
  const base = Math.round(forecast.dmg * power);
  const dmg = crit ? Math.round(base * 1.5) : base;
  const result = applyDamage(state, defender, dmg);
  return { hit: true, crit, dmg, ...result };
}

function missReason(state, defender, forecast) {
  const terr = terrainAt(state.map, defender.x, defender.y);
  if (terr && terr.cover >= 15) return `lost in the ${terr.name.toLowerCase()} cover`;
  if (terr && terr.cover > 0) return `deflected by the ${terr.name.toLowerCase()}`;
  if (defender.speed >= 10) return "too quick to pin down";
  return "the blow went wide";
}

export function healUnit(unit, amount) {
  const before = unit.hp;
  unit.hp = Math.min(unit.maxHp, unit.hp + amount);
  return unit.hp - before;
}

export function gainXp(state, unit, amount, events) {
  if (unit.side !== "player" || unit.hp <= 0) return;
  unit.xp += amount;
  while (unit.xp >= 100) {
    unit.xp -= 100;
    unit.level += 1;
    unit.maxHp += 3; unit.hp = Math.min(unit.maxHp, unit.hp + 6);
    unit.atk += 1;
    if (unit.level % 2 === 0) unit.def += 1;
    events.push({ type: "levelup", unit });
  }
}

// Start-of-phase upkeep: poison, burn, fort healing, status countdowns.
export function tickStatuses(state, side, events) {
  for (const u of state.units) {
    if (u.hp <= 0 || u.side !== side) continue;
    if (u.status.poison > 0) {
      const r = applyDamage(state, u, 3);
      events.push({ type: "dot", unit: u, amount: 3, label: "☠ poison", killed: r.killed });
      u.status.poison -= 1;
    }
    if (u.hp > 0 && u.status.burn > 0) {
      const r = applyDamage(state, u, 3);
      events.push({ type: "dot", unit: u, amount: 3, label: "🔥 burn", killed: r.killed });
      u.status.burn -= 1;
    }
    if (u.hp > 0) {
      const terr = terrainAt(state.map, u.x, u.y);
      if (terr && terr.heal && u.hp < u.maxHp) {
        const healed = healUnit(u, terr.heal);
        if (healed > 0) events.push({ type: "heal", unit: u, amount: healed, label: terr.name.toLowerCase() });
      }
    }
    if (u.status.guard > 0) u.status.guard -= 1;
    if (u.status.slow > 0) u.status.slow -= 1;
    if (u.status.root > 0) u.status.root -= 1;
    if (u.status.rally > 0) u.status.rally -= 1;
    if (u.abilityCd > 0) u.abilityCd -= 1;
  }
}
