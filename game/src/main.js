// Bannerfall Tactics — main game flow: campaign state, mouse + keyboard
// input, player phase, enemy phase, abilities, overlays and screenshot staging.
// 18 unit types · 16 abilities · 8 terrain kinds · 6 campaign maps · weather ·
// relic drafts · Campaign / Skirmish / Endless / Daily modes · boss finale.

import { ABILITIES, UNIT_TYPES, HERO_ORDER, DEFAULT_SQUAD, RELICS } from "./data-units.js";
import { MAPS, WEATHER, terrainAt } from "./data-maps.js";
import {
  GRID_W, GRID_H, key, manhattan, inGrid, makeRng, unitAt, reachableTiles,
  pathTo, attackableFrom, crossTiles, lineTiles, tilesInRangeBand,
} from "./engine-grid.js";
import { forecastAttack, rollAttack, healUnit, gainXp, tickStatuses } from "./engine-combat.js";
import { planEnemyAction } from "./ai-enemy.js";
import { drawBoard, TILE } from "./render-board.js";
import {
  renderTopBar, renderForecast, renderUnitCard, renderTurnOrder,
  renderAbilityButtons, renderLog,
} from "./render-hud.js";
import { sfx, setMuted, isMuted } from "./audio-synth.js";

const canvas = document.getElementById("board");
const ctx = canvas.getContext("2d");
const overlay = document.getElementById("overlay");
const bannerEl = document.getElementById("banner");

const state = {
  mapIndex: 0, map: MAPS[0], units: [], turn: 1, phase: "title",
  difficulty: "normal", rng: makeRng(20261213), log: [], animScale: 1,
  stats: { kills: 0, heroesLost: 0, damage: 0, turns: 0 },
  heroProgress: null, mapStartProgress: null, waveSpawned: false,
  mode: "campaign", squad: [...DEFAULT_SQUAD], relics: [], wave: 1,
};
const view = {
  selected: null, inspect: null, activeUnit: null, hover: null, cursor: { x: 1, y: 4 },
  moveTiles: null, moveReach: null, attackTargets: [], abilityTiles: null,
  pathDots: null, forecastArrow: null, floats: [], particles: [], shake: 0,
};
let armedMode = null; // null | "attack" | "special"
let busy = false;
let undoSnapshot = null;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms * state.animScale));
const heroes = () => state.units.filter((u) => u.side === "player");
const foes = () => state.units.filter((u) => u.side === "enemy");
const aliveHeroes = () => heroes().filter((u) => u.hp > 0);
const aliveFoes = () => foes().filter((u) => u.hp > 0);

function log(html) {
  state.log.unshift(html);
  if (state.log.length > 40) state.log.pop();
  renderLog(state);
}

function floatText(unit, text, color = "#fff", size = 21) {
  view.floats.push({
    x: unit.px * TILE + 32, y: unit.py * TILE + 6,
    text, color, size, life: 1.25,
  });
}

function burst(unit, color, count = 14) {
  for (let i = 0; i < count; i++) {
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.5;
    view.particles.push({
      x: unit.px * TILE + 32, y: unit.py * TILE + 30,
      vx: Math.cos(angle) * (0.7 + Math.random() * 1.6),
      vy: Math.sin(angle) * (0.7 + Math.random() * 1.6) - 0.7,
      r: 2 + Math.random() * 3.4, color, life: 0.9,
    });
  }
}

async function showBanner(text, sub = "", ms = 950) {
  if (state.animScale < 0.05) return;
  bannerEl.innerHTML = `${text}${sub ? `<small>${sub}</small>` : ""}`;
  bannerEl.classList.remove("hidden");
  bannerEl.style.animation = "none";
  void bannerEl.offsetWidth;
  bannerEl.style.animation = "";
  await sleep(ms);
  bannerEl.classList.add("hidden");
}

// ---------- unit + map setup ----------
function createUnit(typeKey, x, y, progress) {
  const t = UNIT_TYPES[typeKey];
  const hard = state.difficulty === "hard" && t.side === "enemy";
  const relic = (id) => t.side === "player" && state.relics.includes(id);
  const endlessScale = state.mode === "endless" && t.side === "enemy"
    ? 1 + 0.12 * ((state.wave || 1) - 1) : 1;
  const level = progress ? progress.level : 1;
  const unit = {
    id: `${typeKey}-${x}-${y}-${Math.floor(state.rng() * 1e9)}`,
    type: typeKey, typeName: t.name, name: t.hero || t.name,
    side: t.side, silhouette: t.silhouette, color: t.color, desc: t.desc,
    x, y, px: x, py: y, level, xp: progress ? progress.xp : 0,
    maxHp: Math.round(t.hp * (hard ? 1.18 : 1) * endlessScale) + (level - 1) * 3
      + (relic("heart") ? 9 : 0),
    atk: t.atk + (hard ? 2 : 0) + (level - 1) + (relic("banner") ? 1 : 0)
      + (state.mode === "endless" && t.side === "enemy" ? Math.floor(((state.wave || 1) - 1) / 3) : 0),
    def: t.def + Math.floor((level - 1) / 2) + (relic("ironwood") ? 2 : 0),
    move: Math.max(3, t.move + (relic("swift") ? 1 : 0)
      - ((state.map.weather === "snow") ? 1 : 0)),
    range: [...t.range], speed: t.speed,
    crit: (t.crit || 10) + (relic("ember") ? 12 : 0),
    hitBonus: relic("focus") ? 8 : 0,
    ability: t.ability || null, abilityCd: 0,
    hex: !!t.hex, cleave: !!t.cleave, boss: !!t.boss, special: t.special || null,
    flying: typeKey === "wraith", potions: relic("flask") ? 2 : 1,
    acted: false, moved: false, flash: 0,
    status: { poison: 0, burn: 0, shield: relic("aegisrelic") ? 8 : 0,
      guard: 0, slow: 0, root: 0, rally: 0 },
  };
  unit.hp = progress && progress.hp != null
    ? Math.min(unit.maxHp, Math.max(1, progress.hp)) : unit.maxHp;
  return unit;
}

function captureProgress() {
  return heroes().map((u) => ({
    type: u.type, level: u.level, xp: u.xp,
    hp: u.hp > 0 ? Math.min(u.maxHp, u.hp + Math.round(u.maxHp * 0.65))
      : Math.round(u.maxHp * 0.5),
  }));
}

function loadMap(index, progress, mapOverride) {
  state.mapIndex = index;
  state.map = mapOverride || MAPS[index];
  state.turn = 1;
  state.phase = "player";
  state.waveSpawned = false;
  state.log = [];
  view.selected = null; view.inspect = null; view.activeUnit = null;
  view.floats = []; view.particles = [];
  armedMode = null; undoSnapshot = null;
  const prog = progress || state.squad.map((type) => ({ type, level: 1, xp: 0, hp: null }));
  state.mapStartProgress = prog.map((p) => ({ ...p, hp: null }));
  state.units = [
    ...state.map.heroes.map(([x, y], i) => createUnit(prog[i].type, x, y, prog[i])),
    ...state.map.enemies.map(([type, x, y]) => createUnit(type, x, y)),
  ];
  const w = WEATHER[state.map.weather || "clear"];
  log(`<b>${state.map.name}</b> ${w.icon} ${w.name} — ${w.desc} ${state.map.intro}`);
  refresh();
}

function startCampaign(seed = 20261213, difficulty = "normal", squad) {
  state.rng = makeRng(seed);
  state.difficulty = difficulty;
  state.mode = "campaign";
  state.relics = [];
  state.wave = 1;
  if (squad && squad.length === 6) state.squad = [...squad];
  state.stats = { kills: 0, heroesLost: 0, damage: 0, turns: 0 };
  overlay.classList.add("hidden");
  loadMap(0, null);
}

// Skirmish / Daily / Endless: a seeded battlefield and enemy company drawn
// from the full roster — same seed, same battle, every time.
const SKIRMISH_POOL = ["grunt", "grunt", "crossbow", "wolf", "shaman", "cultist",
  "wraith", "brute", "frostwitch", "golem"];
function generateCompany(count) {
  const spots = [];
  for (let y = 0; y < GRID_H; y++) for (let x = 7; x < GRID_W; x++) spots.push([x, y]);
  const enemies = [];
  const used = new Set();
  for (let i = 0; i < count && spots.length; i++) {
    const type = SKIRMISH_POOL[Math.floor(state.rng() * SKIRMISH_POOL.length)];
    let spot = null;
    for (let tries = 0; tries < 24 && !spot; tries++) {
      const cand = spots[Math.floor(state.rng() * spots.length)];
      if (!used.has(key(cand[0], cand[1]))) spot = cand;
    }
    if (!spot) break;
    used.add(key(spot[0], spot[1]));
    enemies.push([type, spot[0], spot[1]]);
  }
  return enemies;
}

function startMode(mode, seed, difficulty = "normal", squad) {
  if (mode === "campaign") { startCampaign(seed, difficulty, squad); return; }
  state.rng = makeRng(seed);
  state.difficulty = difficulty;
  state.mode = mode;
  state.relics = [];
  state.wave = 1;
  if (squad && squad.length === 6) state.squad = [...squad];
  state.stats = { kills: 0, heroesLost: 0, damage: 0, turns: 0 };
  overlay.classList.add("hidden");
  const base = MAPS[Math.floor(state.rng() * (MAPS.length - 1))]; // never the throne
  const count = mode === "endless" ? 5 : 8;
  const map = { ...base, wave: undefined,
    objective: mode === "endless" ? "Survive the waves — how long can the Banner stand?"
      : mode === "daily" ? "Daily battle — same seed for everyone today"
      : "Skirmish — rout the Ashen company",
    intro: mode === "endless"
      ? "Waves keep coming, each stronger. Every wave you clear is score."
      : "A seeded Ashen company holds this ground. Rout them all.",
    enemies: generateCompany(count) };
  loadMap(MAPS.indexOf(base), null, map);
}

function spawnEndlessWave() {
  state.wave += 1;
  const count = Math.min(9, 4 + state.wave);
  const spots = [];
  for (let y = 0; y < GRID_H; y++) for (const x of [10, 11]) spots.push([x, y]);
  let spawned = 0;
  for (const [type] of generateCompany(count)) {
    const spot = spots.find(([x, y]) => !unitAt(state.units, x, y)
      && isFinite(terrainAt(state.map, x, y).cost));
    if (!spot) break;
    const unit = createUnit(type, spot[0], spot[1]);
    state.units.push(unit);
    burst(unit, "#ff6b5e", 14);
    spawned += 1;
  }
  log(`🌊 <b>Wave ${state.wave}!</b> ${spawned} more Ashen foes — stronger than the last.`);
  sfx.enemyBanner();
}

// ---------- view refresh ----------
function currentForecast() {
  const sel = view.selected;
  if (!sel || sel.side !== "player" || sel.acted || !view.hover) return null;
  const target = unitAt(state.units, view.hover.x, view.hover.y);
  if (!target || target.side !== "enemy") return null;
  if (armedMode === "special") {
    const ability = ABILITIES[sel.ability];
    if (ability.kind === "area" || ability.kind === "line") {
      const f = forecastAttack(state, sel, target);
      f.dmg = Math.max(1, Math.round(f.dmg * (ability.power || 1)));
      f.counter = null;
      f.lethal = f.dmg >= target.hp + target.status.shield;
      return { forecast: f, target, abilityName: ability.name };
    }
    return null;
  }
  if (view.attackTargets.includes(target)) {
    return { forecast: forecastAttack(state, sel, target), target, abilityName: null };
  }
  return null;
}

function abilityTargetTiles(unit) {
  const ability = ABILITIES[unit.ability];
  if (!ability.range) return [];
  const band = tilesInRangeBand(unit.x, unit.y, ability.range[0], ability.range[1]);
  if (ability.kind === "teleport") {
    return band.filter((t) => !unitAt(state.units, t.x, t.y)
      && isFinite(terrainAt(state.map, t.x, t.y).cost));
  }
  if (ability.kind === "ally") {
    return band.filter((t) => {
      const u = unitAt(state.units, t.x, t.y);
      return u && u.side === "player";
    });
  }
  return band;
}

function refresh() {
  renderTopBar(state);
  const sel = view.selected;
  view.moveTiles = null; view.moveReach = null;
  view.attackTargets = []; view.abilityTiles = null;
  view.pathDots = null; view.forecastArrow = null;
  if (sel && sel.side === "player" && !sel.acted && state.phase === "player" && !busy) {
    if (!sel.moved && armedMode !== "special") {
      view.moveReach = reachableTiles(state, sel);
      view.moveTiles = view.moveReach.stops;
      if (view.hover && view.moveTiles.has(key(view.hover.x, view.hover.y))) {
        view.pathDots = pathTo(view.moveReach, sel, view.hover.x, view.hover.y);
      }
    }
    view.attackTargets = attackableFrom(state, sel, sel.x, sel.y);
    if (armedMode === "special") {
      const ability = ABILITIES[sel.ability];
      const band = abilityTargetTiles(sel);
      if ((ability.kind === "area" || ability.kind === "line") && view.hover
          && band.some((t) => t.x === view.hover.x && t.y === view.hover.y)) {
        view.abilityTiles = ability.kind === "area"
          ? crossTiles(view.hover.x, view.hover.y)
          : lineTiles(sel.x, sel.y,
              Math.sign(view.hover.x - sel.x) || 0,
              Math.abs(view.hover.x - sel.x) >= Math.abs(view.hover.y - sel.y)
                ? 0 : Math.sign(view.hover.y - sel.y), 3);
        if (ability.kind === "line" && Math.abs(view.hover.x - sel.x) < Math.abs(view.hover.y - sel.y)) {
          view.abilityTiles = lineTiles(sel.x, sel.y, 0, Math.sign(view.hover.y - sel.y), 3);
        }
      } else {
        view.abilityTiles = band;
      }
    }
  }
  const fc = currentForecast();
  if (fc) view.forecastArrow = { from: sel, to: fc.target };
  renderForecast(state, fc ? fc.forecast : null, sel, fc ? fc.target : null,
    fc ? fc.abilityName : null);
  renderUnitCard(state, view.inspect || sel);
  renderTurnOrder(state, view.activeUnit || sel);
  renderAbilityButtons(state, sel, armedMode, onActionButton);
  document.getElementById("endTurnBtn").disabled =
    state.phase !== "player" || busy;
  document.getElementById("undoBtn").classList.toggle("hidden", !undoSnapshot || busy);
  renderLog(state);
}

function selectUnit(unit) {
  view.selected = unit;
  view.inspect = null;
  armedMode = null;
  undoSnapshot = null;
  if (unit) {
    view.cursor = { x: unit.x, y: unit.y };
    sfx.select();
  }
  refresh();
}

// ---------- combat resolution ----------
function onUnitDeath(unit, killer) {
  burst(unit, unit.side === "player" ? "#57b6ff" : "#ff9d5c", 22);
  floatText(unit, unit.boss ? "☠ VEX FALLS!" : "☠ FALLEN", "#ff6b5e", 24);
  sfx.death();
  if (unit.side === "enemy") {
    state.stats.kills += 1;
    log(`☠ <b>${unit.name}</b> is defeated${killer ? ` by ${killer.name}` : ""}!`);
    if (killer && killer.side === "player") {
      const events = [];
      gainXp(state, killer, unit.boss ? 80 : 40, events);
      for (const e of events) {
        floatText(e.unit, `⭐ LEVEL ${e.unit.level}!`, "#ffd97a", 24);
        log(`⭐ <b>${e.unit.name}</b> reaches level ${e.unit.level} (+ATK, +HP)!`);
        sfx.levelup();
      }
    }
  } else {
    state.stats.heroesLost += 1;
    log(`💔 <b>${unit.name} the ${unit.typeName}</b> has fallen!`);
  }
}

async function resolveStrike(attacker, defender, options = {}) {
  const forecast = forecastAttack(state, attacker, defender);
  if (options.flat) forecast.dmg += options.flat;
  const result = rollAttack(state, attacker, defender, forecast, options.power || 1);
  defender.flash = 0.8;
  if (!result.hit) {
    floatText(defender, "MISS", "#cfe9ff", 22);
    log(`${attacker.name} attacks ${defender.name} — <b>miss!</b> ${result.why} (${forecast.hit}% to hit).`);
    sfx.miss();
    await sleep(420);
    return result;
  }
  if (attacker.side === "player") state.stats.damage += result.dealt;
  view.shake = result.crit ? 7 : 3.5;
  burst(defender, result.crit ? "#ffd97a" : "#ff9d5c", result.crit ? 20 : 12);
  floatText(defender,
    result.crit ? `CRIT ${result.dmg}!` : `-${result.dealt}${result.absorbed ? ` 🛡${result.absorbed}` : ""}`,
    result.crit ? "#ffd97a" : "#fff", result.crit ? 27 : 22);
  log(`${attacker.name}${options.label ? ` (${options.label})` : ""} hits ${defender.name} for <b>${result.dealt}</b>${result.crit ? " — CRITICAL!" : ""}${result.absorbed ? ` (${result.absorbed} absorbed by shield)` : ""}. ${defender.name} HP ${defender.hp}/${defender.maxHp}.`);
  if (result.crit) sfx.crit(); else sfx.hit();
  await sleep(460);
  if (result.killed) onUnitDeath(defender, attacker);
  return result;
}

async function doAttack(attacker, defender) {
  busy = true; refresh();
  const forecast = forecastAttack(state, attacker, defender);
  const result = await resolveStrike(attacker, defender);
  if (!result.killed && forecast.counter && defender.hp > 0) {
    await sleep(220);
    log(`↩ ${defender.name} counterattacks!`);
    await resolveStrike(defender, attacker);
  }
  busy = false;
  if (attacker.side === "player") finishAction(attacker);
  else refresh();
  checkEnd();
}

async function animateMove(unit, path) {
  if (!path || !path.length) return;
  sfx.move();
  for (const step of path) {
    const sx = unit.px, sy = unit.py;
    const frames = Math.max(1, Math.round(9 * state.animScale));
    for (let i = 1; i <= frames; i++) {
      unit.px = sx + ((step.x - sx) * i) / frames;
      unit.py = sy + ((step.y - sy) * i) / frames;
      await sleep(16);
    }
    unit.x = step.x; unit.y = step.y;
    unit.px = step.x; unit.py = step.y;
  }
}

function finishAction(unit) {
  unit.acted = true;
  armedMode = null;
  undoSnapshot = null;
  if (checkEnd()) { refresh(); return; }
  const next = aliveHeroes().find((u) => !u.acted);
  view.selected = next || null;
  view.inspect = null;
  if (next) view.cursor = { x: next.x, y: next.y };
  else log("All heroes have acted — press <b>END TURN</b> (E) when ready.");
  refresh();
}

// ---------- abilities ----------
async function executeSpecial(unit, tile) {
  const ability = ABILITIES[unit.ability];
  busy = true; armedMode = null; refresh();
  unit.abilityCd = ability.cd;
  if (ability.kind === "self") { // Shield Wall
    const allies = heroes().filter((u) => u.hp > 0
      && manhattan(u.x, u.y, unit.x, unit.y) <= 1);
    for (const ally of allies) {
      ally.status.shield += 10;
      floatText(ally, "🛡 +10", "#8fd0ff", 20);
      burst(ally, "#8fd0ff", 8);
    }
    unit.status.guard = Math.max(unit.status.guard, 1);
    log(`🛡 <b>${unit.name}</b> raises a Shield Wall — ${allies.length} hero${allies.length > 1 ? "es" : ""} shielded!`);
    sfx.shield();
    await sleep(480);
  } else if (ability.kind === "area") {
    const tiles = crossTiles(tile.x, tile.y);
    const targets = foes().filter((u) => u.hp > 0
      && tiles.some((t) => t.x === u.x && t.y === u.y));
    log(`${ability.icon} <b>${unit.name}</b> unleashes ${ability.name} on ${targets.length} foe${targets.length === 1 ? "" : "s"}!`);
    if (unit.ability === "fireball") sfx.fire(); else sfx.hit();
    if (unit.ability === "entangle") sfx.shield();
    view.shake = 5;
    for (const t of tiles) {
      view.particles.push({
        x: t.x * TILE + 32, y: t.y * TILE + 32, vx: 0, vy: -1.4,
        r: 13, color: unit.ability === "fireball" ? "#ff9d3c"
          : unit.ability === "entangle" ? "#7ed957" : "#d7dee9", life: 0.7,
      });
    }
    await sleep(300);
    for (const target of targets) {
      const r = await resolveStrike(unit, target, { power: ability.power, label: ability.name });
      if (r.hit && unit.ability === "fireball" && target.hp > 0) {
        if (state.map.weather === "rain") {
          floatText(target, "🌧 NO BURN", "#8fd0ff", 16);
        } else {
          target.status.burn = 2;
          floatText(target, "🔥 BURNING", "#ff9d3c", 17);
        }
      }
      if (r.hit && unit.ability === "entangle" && target.hp > 0) {
        target.status.root = 1;
        floatText(target, "🌿 ROOTED", "#7ed957", 17);
        log(`🌿 ${target.name} is rooted — it cannot move next turn!`);
      }
    }
  } else if (ability.kind === "ally") { // Mend / Aegis Blessing
    const target = unitAt(state.units, tile.x, tile.y);
    if (unit.ability === "aegis") {
      const healed = healUnit(target, 10);
      target.status.shield += 12;
      target.status.rally = 2;
      floatText(target, `✨ +${healed} 🛡12 ⚑`, "#ffd97a", 20);
      burst(target, "#ffd97a", 16);
      log(`✨ <b>${unit.name}</b> blesses ${target.name}: +${healed} HP, 12 shield, rallied +3 ATK!`);
    } else {
      const healed = healUnit(target, 16);
      target.status.poison = 0; target.status.burn = 0;
      floatText(target, `✚ +${healed}`, "#9fe8a9", 23);
      burst(target, "#9fe8a9", 14);
      log(`✚ <b>${unit.name}</b> mends ${target.name} for ${healed} HP and cleanses all afflictions.`);
    }
    sfx.heal();
    await sleep(480);
  } else if (ability.kind === "teleport") { // Shadowstep
    burst(unit, "#b07fe8", 16);
    unit.x = tile.x; unit.y = tile.y; unit.px = tile.x; unit.py = tile.y;
    unit.moved = true;
    burst(unit, "#f28bb4", 16);
    floatText(unit, "🌑 SHADOWSTEP", "#f28bb4", 18);
    log(`🌑 <b>${unit.name}</b> shadowsteps behind the line — and can still strike!`);
    sfx.select();
    busy = false;
    armedMode = "attack";
    refresh();
    return; // does not end the hero's turn
  } else if (ability.kind === "line") { // Piercing Charge
    const dx = Math.abs(tile.x - unit.x) >= Math.abs(tile.y - unit.y)
      ? Math.sign(tile.x - unit.x) : 0;
    const dy = dx === 0 ? Math.sign(tile.y - unit.y) : 0;
    const tiles = lineTiles(unit.x, unit.y, dx, dy, 3);
    const targets = foes().filter((u) => u.hp > 0
      && tiles.some((t) => t.x === u.x && t.y === u.y));
    log(`🔱 <b>${unit.name}</b> charges — Piercing Charge through ${targets.length} foe${targets.length === 1 ? "" : "s"}!`);
    sfx.hit();
    await sleep(260);
    for (const target of targets) {
      await resolveStrike(unit, target, { power: ability.power, label: ability.name });
    }
  }
  busy = false;
  finishAction(unit);
}

async function onActionButton(actionId) {
  const unit = view.selected;
  if (!unit || busy || state.phase !== "player" || unit.acted) return;
  if (actionId === "attack") {
    armedMode = armedMode === "attack" ? null : "attack";
    log(armedMode ? `⚔ ${unit.name}: click a red-ringed enemy — the forecast shows damage, hit % and counter first.`
      : "Attack cancelled.");
    refresh();
  } else if (actionId === "special") {
    const ability = ABILITIES[unit.ability];
    if (ability.kind === "self") { await executeSpecial(unit, { x: unit.x, y: unit.y }); return; }
    armedMode = armedMode === "special" ? null : "special";
    log(armedMode ? `${ability.icon} <b>${ability.name}</b>: ${ability.desc} Click a gold tile.`
      : `${ability.name} cancelled.`);
    refresh();
  } else if (actionId === "guard") {
    unit.status.guard = 1;
    floatText(unit, "🧱 GUARD", "#cfe9ff", 19);
    log(`🧱 <b>${unit.name}</b> guards — damage taken halved until next turn.`);
    sfx.shield();
    finishAction(unit);
  } else if (actionId === "potion") {
    unit.potions -= 1;
    const healed = healUnit(unit, 14);
    floatText(unit, `🧪 +${healed}`, "#9fe8a9", 21);
    log(`🧪 <b>${unit.name}</b> drinks a potion (+${healed} HP).`);
    sfx.heal();
    finishAction(unit);
  } else if (actionId === "wait") {
    log(`✓ ${unit.name} waits.`);
    finishAction(unit);
  }
}

// ---------- input ----------
async function clickTile(tile) {
  if (busy || state.phase !== "player" || !overlay.classList.contains("hidden")) return;
  view.cursor = { ...tile };
  const clicked = unitAt(state.units, tile.x, tile.y);
  const sel = view.selected;
  if (armedMode === "special" && sel) {
    const band = abilityTargetTiles(sel);
    if (band.some((t) => t.x === tile.x && t.y === tile.y)) {
      await executeSpecial(sel, tile);
    } else {
      log("That tile is out of ability range — gold tiles are valid targets. Esc cancels.");
      refresh();
    }
    return;
  }
  if (sel && clicked && clicked.side === "enemy" && view.attackTargets.includes(clicked)) {
    await doAttack(sel, clicked);
    return;
  }
  if (sel && !sel.moved && !sel.acted && view.moveTiles
      && view.moveTiles.has(key(tile.x, tile.y))
      && !(tile.x === sel.x && tile.y === sel.y)) {
    busy = true;
    undoSnapshot = { unit: sel, x: sel.x, y: sel.y };
    const path = pathTo(view.moveReach, sel, tile.x, tile.y);
    refresh();
    await animateMove(sel, path);
    sel.moved = true;
    busy = false;
    const targets = attackableFrom(state, sel, sel.x, sel.y);
    log(`${sel.name} moves to ${terrainAt(state.map, sel.x, sel.y).name.toLowerCase()}${targets.length ? ` — ${targets.length} foe${targets.length > 1 ? "s" : ""} in attack range!` : ""}. Undo (Esc) or choose an action.`);
    refresh();
    return;
  }
  if (clicked && clicked.side === "player") { selectUnit(clicked); return; }
  if (clicked && clicked.side === "enemy") {
    view.inspect = clicked;
    log(`👁 ${clicked.name} — ${clicked.desc}`);
    refresh();
    return;
  }
  view.inspect = null;
  refresh();
}

canvas.addEventListener("mousemove", (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * GRID_W);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * GRID_H);
  if (inGrid(x, y) && (!view.hover || view.hover.x !== x || view.hover.y !== y)) {
    view.hover = { x, y };
    refresh();
  }
});
canvas.addEventListener("mouseleave", () => { view.hover = null; refresh(); });
canvas.addEventListener("click", (event) => {
  const rect = canvas.getBoundingClientRect();
  const x = Math.floor(((event.clientX - rect.left) / rect.width) * GRID_W);
  const y = Math.floor(((event.clientY - rect.top) / rect.height) * GRID_H);
  if (inGrid(x, y)) clickTile({ x, y });
});

document.addEventListener("keydown", (event) => {
  const k = event.key.toLowerCase();
  if (k === "m") { toggleMute(); return; }
  if (k === "h") { showHelp(); return; }
  if (!overlay.classList.contains("hidden")) {
    if (k === "enter" || k === " ") {
      const btn = overlay.querySelector(".bigBtn");
      if (btn) btn.click();
    }
    return;
  }
  if (busy || state.phase !== "player") return;
  const dirs = { arrowup: [0, -1], w: [0, -1], arrowdown: [0, 1], s: [0, 1],
    arrowleft: [-1, 0], a: [-1, 0], arrowright: [1, 0], d: [1, 0] };
  if (dirs[k]) {
    view.cursor.x = Math.max(0, Math.min(GRID_W - 1, view.cursor.x + dirs[k][0]));
    view.cursor.y = Math.max(0, Math.min(GRID_H - 1, view.cursor.y + dirs[k][1]));
    view.hover = { ...view.cursor };
    refresh();
    event.preventDefault();
  } else if (k === "enter" || k === " ") {
    clickTile({ ...view.cursor });
    event.preventDefault();
  } else if (k === "tab") {
    const ready = aliveHeroes().filter((u) => !u.acted);
    if (ready.length) {
      const idx = ready.indexOf(view.selected);
      selectUnit(ready[(idx + 1) % ready.length]);
    }
    event.preventDefault();
  } else if (k === "e") {
    endTurn();
  } else if (k === "escape") {
    if (armedMode) { armedMode = null; refresh(); }
    else if (undoSnapshot) undoMove();
    else selectUnit(null);
  } else if (["1", "2", "3", "4", "5"].includes(k)) {
    onActionButton(["attack", "special", "guard", "potion", "wait"][Number(k) - 1]);
  }
});

function undoMove() {
  if (!undoSnapshot || busy) return;
  const { unit, x, y } = undoSnapshot;
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  unit.moved = false;
  undoSnapshot = null;
  log(`↩ ${unit.name} takes the move back.`);
  refresh();
}

document.getElementById("endTurnBtn").addEventListener("click", () => endTurn());
document.getElementById("undoBtn").addEventListener("click", undoMove);
document.getElementById("helpBtn").addEventListener("click", showHelp);
document.getElementById("muteBtn").addEventListener("click", toggleMute);

function toggleMute() {
  setMuted(!isMuted());
  document.getElementById("muteBtn").textContent = isMuted() ? "✕" : "♪";
}

// ---------- phases ----------
function applyTickEvents(events) {
  for (const e of events) {
    if (e.type === "dot") {
      floatText(e.unit, `${e.label} -${e.amount}`, e.label.includes("poison") ? "#9fe87f" : "#ff9d3c", 17);
      log(`${e.label} bites ${e.unit.name} for ${e.amount} (HP ${e.unit.hp}/${e.unit.maxHp}).`);
      if (e.killed) onUnitDeath(e.unit, null);
    } else if (e.type === "heal") {
      floatText(e.unit, `✚ +${e.amount}`, "#9fe8a9", 16);
    }
  }
}

async function endTurn() {
  if (busy || state.phase !== "player" || !overlay.classList.contains("hidden")) return;
  busy = true;
  state.phase = "enemy";
  view.selected = null; view.inspect = null; armedMode = null; undoSnapshot = null;
  for (const u of foes()) { u.acted = false; u.moved = false; }
  refresh();
  sfx.enemyBanner();
  await showBanner("ENEMY PHASE", "The Ashen Court moves", 800);
  const events = [];
  tickStatuses(state, "enemy", events);
  applyTickEvents(events);
  refresh();
  if (checkEnd()) { busy = false; refresh(); return; }
  const order = aliveFoes().sort((a, b) => b.speed - a.speed);
  for (const unit of order) {
    if (unit.hp <= 0 || aliveHeroes().length === 0) continue;
    view.activeUnit = unit;
    refresh();
    await sleep(240);
    const plan = planEnemyAction(state, unit);
    const pounceTiles = plan.path ? plan.path.length : 0;
    if (plan.path && plan.path.length) await animateMove(unit, plan.path);
    unit.moved = true;
    if (plan.kind === "attack" && plan.target.hp > 0) {
      const forecast = forecastAttack(state, unit, plan.target);
      const pounce = unit.special === "pounce" && pounceTiles >= 3;
      if (pounce) log(`🐺 <b>${unit.name} pounces</b> (+5 damage)!`);
      const result = await resolveStrike(unit, plan.target,
        pounce ? { flat: 5, label: "Pounce" } : {});
      if (result.hit && unit.special === "drain" && result.dealt > 0 && unit.hp > 0) {
        const drained = healUnit(unit, Math.ceil(result.dealt / 2));
        if (drained > 0) {
          floatText(unit, `🩸 +${drained}`, "#ff6b9d", 18);
          log(`🩸 ${unit.name} drains ${drained} HP from ${plan.target.name}!`);
        }
      }
      if (result.hit && unit.special === "frostnova" && plan.target.hp > 0) {
        plan.target.status.slow = Math.max(plan.target.status.slow, 1);
        floatText(plan.target, "❄ SLOWED", "#a8e6ff", 17);
        log(`❄ ${plan.target.name} is chilled — Frost Nova slows them!`);
      }
      if (!result.killed && forecast.counter && plan.target.hp > 0) {
        await sleep(200);
        log(`↩ ${plan.target.name} counterattacks!`);
        await resolveStrike(plan.target, unit);
      }
    } else if (plan.kind === "hex" && plan.target.hp > 0) {
      const result = await resolveStrike(unit, plan.target, { label: "hex" });
      if (result.hit && plan.target.hp > 0) {
        plan.target.status.poison = 2;
        plan.target.status.slow = 1;
        floatText(plan.target, "☠ POISONED", "#9fe87f", 18);
        log(`☠ ${plan.target.name} is poisoned and slowed by the hex!`);
      }
    } else if (plan.kind === "heal" && plan.target.hp > 0) {
      const healed = healUnit(plan.target, 12);
      floatText(plan.target, `✚ +${healed}`, "#9fe8a9", 20);
      burst(plan.target, "#9fe8a9", 10);
      log(`✚ The Hex Shaman mends ${plan.target.name} for ${healed} HP.`);
      sfx.heal();
      await sleep(440);
    } else if (plan.kind === "cleave" || plan.kind === "slam") {
      log(plan.kind === "slam"
        ? `🪨 <b>The Stone Golem slams</b> the ground — everyone beside it!`
        : `⚔ <b>Warlord Vex cleaves</b> everyone beside him!`);
      view.shake = 8;
      sfx.crit();
      for (const target of plan.targets) {
        if (target.hp > 0) await resolveStrike(unit, target,
          { power: 0.8, label: plan.kind === "slam" ? "Slam" : "Cleave" });
      }
    } else if (plan.kind === "move") {
      log(`${unit.name} advances…`);
      await sleep(160);
    }
    unit.acted = true;
    refresh();
    if (checkEnd()) break;
  }
  view.activeUnit = null;
  busy = false;
  if (state.phase === "over") { refresh(); return; }
  // ---- next player turn ----
  state.turn += 1;
  state.stats.turns += 1;
  state.phase = "player";
  for (const u of heroes()) { u.acted = false; u.moved = false; }
  const pEvents = [];
  tickStatuses(state, "player", pEvents);
  applyTickEvents(pEvents);
  if (state.map.wave && !state.waveSpawned && state.turn >= state.map.wave.turn) {
    state.waveSpawned = true;
    for (const [type, x, y] of state.map.wave.spawns) {
      let sx = x, sy = y;
      if (unitAt(state.units, sx, sy)) { sx = Math.max(0, x - 1); }
      if (unitAt(state.units, sx, sy)) { sy = Math.min(GRID_H - 1, y + 1); }
      const unit = createUnit(type, sx, sy);
      state.units.push(unit);
      burst(unit, "#ff6b5e", 16);
    }
    log("🌊 <b>Reinforcements!</b> Two more Ashen foes crash into the Thornwood!");
    sfx.enemyBanner();
    await showBanner("REINFORCEMENTS!", "A second Ashen wave arrives", 1000);
  }
  sfx.banner();
  await showBanner(`TURN ${state.turn}`, "Your phase — blue tiles move, red rings attack", 750);
  const first = aliveHeroes()[0];
  if (first) selectUnit(first);
  refresh();
  checkEnd();
}

function checkEnd() {
  if (state.phase === "over" || state.phase === "title") return state.phase === "over";
  if (aliveHeroes().length === 0) {
    state.phase = "over";
    sfx.defeat();
    showDefeat();
    return true;
  }
  if (aliveFoes().length === 0) {
    if (state.mode === "endless") {
      spawnEndlessWave();
      refresh();
      return false;
    }
    state.phase = "over";
    if (state.mode !== "campaign" || state.mapIndex >= MAPS.length - 1) {
      sfx.victory();
      showVictory();
    } else {
      sfx.victory();
      showMapClear();
    }
    return true;
  }
  return false;
}

// ---------- overlays ----------
function showOverlay(html) {
  overlay.innerHTML = html;
  overlay.classList.remove("hidden");
}

function showTitle() {
  state.phase = "title";
  let mode = "campaign";
  let difficulty = "normal";
  const squad = new Set(state.squad);
  showOverlay(`
    <h1>⚑ BANNERFALL</h1>
    <h2>18 unit types · 16 abilities · 6 campaign maps · weather · relics</h2>
    <p>Pick <b>6 of 8 heroes</b>, draft a <b>relic</b> after every map, and fight
    through rain, fog, snow and ash to <b>Warlord Vex</b> — or test the squad in
    Skirmish, Endless waves, or today's Daily battle.</p>
    <div class="diffRow" id="modeRow">
      <button class="diffBtn on" data-mode="campaign">⚔ Campaign · 6 maps</button>
      <button class="diffBtn" data-mode="skirmish">🎲 Skirmish</button>
      <button class="diffBtn" data-mode="endless">🌊 Endless</button>
      <button class="diffBtn" data-mode="daily">📅 Daily</button>
    </div>
    <div class="squadRow" id="squadRow"></div>
    <div class="diffRow">
      <button class="diffBtn on" id="diffNormal">Normal</button>
      <button class="diffBtn" id="diffHard">☠ Hard (foes +18% HP, +2 ATK)</button>
    </div>
    <button class="bigBtn" id="startBtn">▶ RAISE THE BANNER</button>
    <p class="rosterLine">Mouse or keyboard · Tab next hero · 1–5 actions · E end turn · Esc undo · H help</p>`);
  const squadRow = document.getElementById("squadRow");
  const renderSquad = () => {
    squadRow.innerHTML = HERO_ORDER.map((type) => {
      const t = UNIT_TYPES[type];
      const on = squad.has(type);
      return `<button class="squadChip${on ? " on" : ""}" data-type="${type}"
        title="${t.desc}">${on ? "✓ " : ""}${t.hero}<small>${t.name} · ${ABILITIES[t.ability].icon} ${ABILITIES[t.ability].name}</small></button>`;
    }).join("");
    for (const chip of squadRow.querySelectorAll(".squadChip")) {
      chip.addEventListener("click", () => {
        const type = chip.dataset.type;
        if (squad.has(type)) { if (squad.size > 1) squad.delete(type); }
        else if (squad.size < 6) squad.add(type);
        renderSquad();
      });
    }
    document.getElementById("startBtn").disabled = squad.size !== 6;
    document.getElementById("startBtn").textContent = squad.size === 6
      ? "▶ RAISE THE BANNER" : `Pick ${6 - squad.size} more hero${6 - squad.size === 1 ? "" : "es"}`;
  };
  renderSquad();
  for (const btn of document.querySelectorAll("#modeRow .diffBtn")) {
    btn.addEventListener("click", () => {
      mode = btn.dataset.mode;
      for (const b of document.querySelectorAll("#modeRow .diffBtn")) b.classList.toggle("on", b === btn);
    });
  }
  const normal = document.getElementById("diffNormal");
  const hard = document.getElementById("diffHard");
  normal.addEventListener("click", () => {
    difficulty = "normal"; normal.classList.add("on"); hard.classList.remove("on");
  });
  hard.addEventListener("click", () => {
    difficulty = "hard"; hard.classList.add("on"); normal.classList.remove("on");
  });
  document.getElementById("startBtn").addEventListener("click", async () => {
    const picked = HERO_ORDER.filter((t) => squad.has(t));
    const today = new Date();
    const dailySeed = today.getFullYear() * 10000 + (today.getMonth() + 1) * 100 + today.getDate();
    const seed = mode === "daily" ? dailySeed
      : 20261213 + Math.floor(Math.random() * 100000);
    startMode(mode, seed, difficulty, picked);
    sfx.banner();
    await showBanner(state.map.name.toUpperCase(), state.map.objective, 1100);
    const first = aliveHeroes()[0];
    if (first) selectUnit(first);
  });
  refresh();
}

function showHelp() {
  const wasTitle = state.phase === "title";
  showOverlay(`
    <h1 style="font-size:40px">HOW TO PLAY</h1>
    <p style="text-align:left">
    <b>Your phase:</b> click a hero — blue tiles are movement (terrain costs apply),
    red rings are foes in attack range. Hover a foe for the <b>combat forecast</b>:
    damage, hit %, crit % and the counterattack, before you commit.<br><br>
    <b>Depth:</b> 8 heroes (field 6), 16 abilities, flanking +4 damage/+15% hit,
    8 terrains (forest cover, hills, forts, villages, swamps, rivers) and
    <b>weather</b> — rain blunts ranged shots and fire, fog hides long shots,
    snow slows everyone, ashstorms raise crits. Draft a <b>relic</b> after
    each campaign map; beware wolf pounces, cultist drain, golem slams and
    frost-witch slows.<br><br>
    <b>Modes:</b> Campaign (6 maps, boss last), Skirmish (seeded company),
    Endless (escalating waves), Daily (same seed all day). Heroes level up
    and mend between maps; lose if all fall.<br><br>
    <b>Keys:</b> Arrows/WASD cursor · Enter confirm · Tab next hero ·
    1–5 actions · E end turn · Esc cancel/undo · M mute.</p>
    <button class="bigBtn" id="closeHelp">✓ BACK TO BATTLE</button>`);
  document.getElementById("closeHelp").addEventListener("click", () => {
    if (wasTitle) showTitle();
    else { overlay.classList.add("hidden"); refresh(); }
  });
}

function showMapClear() {
  const progress = captureProgress();
  state.heroProgress = progress;
  const pool = Object.keys(RELICS).filter((id) => !state.relics.includes(id));
  const offers = [];
  while (offers.length < Math.min(3, pool.length)) {
    const pick = pool[Math.floor(state.rng() * pool.length)];
    if (!offers.includes(pick)) offers.push(pick);
  }
  showOverlay(`
    <h1>🏆 MAP CLEARED!</h1>
    <h2>${state.map.name} is yours — turn ${state.turn}</h2>
    <p>Your heroes rest and mend. <b>Draft a relic</b> for the road ahead, then march to
    <b>${MAPS[state.mapIndex + 1].name}</b> — ${MAPS[state.mapIndex + 1].intro}</p>
    <div class="relicRow">
      ${offers.map((id) => `<button class="bigBtn relicBtn" data-relic="${id}">
        ${RELICS[id].icon} ${RELICS[id].name}<small>${RELICS[id].desc}</small></button>`).join("")}
    </div>
    <p class="rosterLine">${heroes().map((u) => `${u.name} Lv${u.level}`).join(" · ")}
    ${state.relics.length ? ` · Relics: ${state.relics.map((r) => RELICS[r].icon).join(" ")}` : ""}</p>`);
  for (const btn of overlay.querySelectorAll(".relicBtn")) {
    btn.addEventListener("click", async () => {
      state.relics.push(btn.dataset.relic);
      overlay.classList.add("hidden");
      loadMap(state.mapIndex + 1, progress);
      log(`${RELICS[btn.dataset.relic].icon} <b>Relic drafted: ${RELICS[btn.dataset.relic].name}</b> — ${RELICS[btn.dataset.relic].desc}`);
      sfx.levelup();
      await showBanner(`MAP ${state.mapIndex + 1} · ${state.map.name.toUpperCase()}`,
        state.map.objective, 1100);
      const first = aliveHeroes()[0];
      if (first) selectUnit(first);
    });
  }
  refresh();
}

function campaignRating() {
  const score = state.stats.turns + state.stats.heroesLost * 6;
  return score <= 44 ? "S" : score <= 58 ? "A" : score <= 76 ? "B" : "C";
}

function showVictory() {
  const titles = {
    campaign: ["👑 THE BANNER FLIES!", "Warlord Vex has fallen — the Ashen Court is broken"],
    skirmish: ["🏆 SKIRMISH WON!", "The Ashen company is routed"],
    daily: ["📅 DAILY BATTLE WON!", "Today's seeded company is routed — come back tomorrow"],
    endless: ["🌊 ENDLESS CLEARED!", "The waves break against the Banner"],
  };
  const [head, sub] = titles[state.mode] || titles.campaign;
  showOverlay(`
    <h1>${head}</h1>
    <h2>${sub}</h2>
    <div class="statGrid">
      <div><b>${state.stats.turns + state.turn}</b>turns</div>
      <div><b>${state.stats.kills}</b>foes routed</div>
      <div><b>${aliveHeroes().length}/${state.squad.length}</b>heroes standing</div>
      <div><b>${state.mode === "campaign" ? campaignRating() : state.relics.length}</b>${state.mode === "campaign" ? "campaign rank" : "relics"}</div>
    </div>
    <p class="rosterLine">${heroes().map((u) => `${u.name} the ${u.typeName} Lv${u.level}`).join(" · ")}
    ${state.relics.length ? `<br>Relics: ${state.relics.map((r) => `${RELICS[r].icon} ${RELICS[r].name}`).join(" · ")}` : ""}</p>
    <button class="bigBtn" id="againBtn">↻ PLAY AGAIN</button>`);
  document.getElementById("againBtn").addEventListener("click", () => {
    overlay.classList.add("hidden");
    state.mode = "campaign"; state.relics = [];
    loadMap(0, null);
    showTitle();
  });
  refresh();
}

function showDefeat() {
  showOverlay(`
    <h1>💀 THE BANNER FALLS</h1>
    <h2>${state.mode === "endless"
      ? `The Banner stood for ${state.wave} wave${state.wave === 1 ? "" : "s"} and routed ${state.stats.kills} foes`
      : `Your heroes were routed on ${state.map.name}, turn ${state.turn}`}</h2>
    <p>Hold forests and forts, flank instead of charging head-on,
    and read the forecast — a counterattack you can see is one you can avoid.</p>
    <button class="bigBtn" id="retryBtn">↻ RETRY ${state.map.name.toUpperCase()}</button>
    <button class="bigBtn" id="restartBtn" style="font-size:17px">Restart campaign</button>`);
  document.getElementById("retryBtn").addEventListener("click", async () => {
    overlay.classList.add("hidden");
    if (state.mode === "endless") state.wave = 1;
    loadMap(state.mapIndex, state.mapStartProgress,
      state.mode === "campaign" ? undefined : state.map);
    const first = aliveHeroes()[0];
    if (first) selectUnit(first);
  });
  document.getElementById("restartBtn").addEventListener("click", () => {
    overlay.classList.add("hidden");
    state.mode = "campaign"; state.relics = []; state.wave = 1;
    loadMap(0, null);
    showTitle();
  });
  refresh();
}

// ---------- render loop ----------
let lastTime = performance.now();
function frame(now) {
  const dt = Math.min(50, now - lastTime);
  lastTime = now;
  for (const f of view.floats) { f.y -= dt * 0.045; f.life -= dt / 1250; }
  view.floats = view.floats.filter((f) => f.life > 0);
  for (const p of view.particles) {
    p.x += p.vx * dt * 0.09; p.y += p.vy * dt * 0.09; p.vy += dt * 0.0022;
    p.life -= dt / 900;
  }
  view.particles = view.particles.filter((p) => p.life > 0);
  for (const u of state.units) if (u.flash > 0) u.flash = Math.max(0, u.flash - dt / 380);
  if (view.shake > 0) view.shake = Math.max(0, view.shake - dt * 0.03);
  drawBoard(ctx, state, view, now);
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (real game state, posed mid-battle) ----------
function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp != null) unit.hp = hp;
  return unit;
}
const byType = (type) => state.units.find((u) => u.type === type);
const foesOfType = (type) => state.units.filter((u) => u.type === type);

function stageShot(name) {
  state.animScale = 1;
  const squadShot = ["knight", "archer", "mage", "druid", "rogue", "paladin"];
  if (name === "cover") {
    // Sunken Chapel in the rain: new heroes, cultists, swamp, village, forecast.
    startCampaign(4242, "normal", squadShot);
    state.relics = ["banner", "aegisrelic"];
    loadMap(2, squadShot.map((type) => ({ type, level: 3, xp: 40, hp: null })));
    state.turn = 4;
    place(byType("knight"), 5, 5, 36);
    place(byType("archer"), 4, 4, 27);
    place(byType("mage"), 3, 6, 24);
    place(byType("druid"), 6, 6, 29);
    place(byType("rogue"), 7, 3, 26);
    place(byType("paladin"), 5, 7, 34);
    const cultists = foesOfType("cultist");
    place(cultists[0], 6, 3, 15);
    place(cultists[1], 7, 2, 22);
    const grunts = foesOfType("grunt");
    place(grunts[0], 4, 3, 18);
    place(grunts[1], 8, 4, 24);
    place(byType("shaman"), 6, 1, 21);
    const wolves = foesOfType("wolf");
    place(wolves[0], 2, 4, 19);
    place(wolves[1], 9, 5, 13);
    place(byType("crossbow"), 6, 0, 20);
    byType("knight").status.shield = 12;
    byType("knight").status.rally = 2;
    byType("rogue").status.poison = 1;
    state.log = [
      "🌧 <b>Rain:</b> Wren's shot slips -10% — but Pip flanks the cultist (+4 dmg, +15% hit). Forecast says <b>no counter</b>!",
      "✨ Serah's Aegis: Bram shielded 12 and rallied +3 ATK. ⚑ Banner of Dawn drafted.",
      "🌿 Moss can Entangle the cross — rooted foes cannot move. Soul Cultists drain HP!",
    ];
    selectUnit(byType("archer"));
    view.hover = { x: 6, y: 3 };
    view.cursor = { x: 6, y: 3 };
    refresh();
  } else if (name === "ability") {
    // Frostfall Pass in snow: Entangle gold cross over golem + grunts.
    startCampaign(777, "normal", squadShot);
    state.relics = ["banner", "swift", "heart"];
    loadMap(3, squadShot.map((type) => ({ type, level: 4, xp: 20, hp: null })));
    state.turn = 5;
    place(byType("knight"), 5, 5, 40);
    place(byType("archer"), 3, 5, 29);
    place(byType("mage"), 4, 7, 27);
    place(byType("druid"), 5, 4, 31);
    place(byType("rogue"), 7, 5, 28);
    place(byType("paladin"), 6, 6, 36);
    place(byType("golem"), 6, 3, 39);
    const grunts = foesOfType("grunt");
    place(grunts[0], 5, 3, 17);
    place(grunts[1], 7, 3, 24);
    const witches = foesOfType("frostwitch");
    place(witches[0], 5, 1, 21);
    place(witches[1], 8, 2, 14);
    place(foesOfType("crossbow")[0], 2, 2, 20);
    place(foesOfType("crossbow")[1], 9, 3, 11);
    place(byType("wolf"), 9, 5, 19);
    byType("rogue").status.slow = 1;
    state.log = [
      "🌿 <b>Moss</b> aims Entangle: gold cross roots the golem AND both grunts — no Slam, no move!",
      "❄ Snow: everyone -1 MOVE. Frost Witches slow from range 3 — Pip is already chilled.",
      "🥾 Swift Boots + ❤ Heartstone relics drafted. Wave of wolves lands turn 5!",
    ];
    selectUnit(byType("druid"));
    armedMode = "special";
    view.hover = { x: 6, y: 3 };
    view.cursor = { x: 6, y: 3 };
    refresh();
  } else if (name === "boss") {
    startCampaign(9001, "normal", squadShot);
    state.relics = ["banner", "ironwood", "ember", "aegisrelic", "focus"];
    loadMap(5, squadShot.map((type) => ({ type, level: 5, xp: 60, hp: null })));
    state.turn = 6;
    place(byType("knight"), 5, 3, 42);
    place(byType("archer"), 3, 4, 29);
    place(byType("mage"), 4, 6, 26);
    place(byType("druid"), 7, 5, 30);
    place(byType("rogue"), 6, 2, 29);
    place(byType("paladin"), 7, 1, 37);
    place(byType("warlord"), 6, 1, 48);
    const brutes = foesOfType("brute");
    place(brutes[0], 4, 2, 28);
    place(brutes[1], 8, 2, 36);
    place(byType("shaman"), 5, 0, 14);
    place(byType("cultist"), 7, 0, 18);
    place(foesOfType("crossbow")[0], 2, 1, 20);
    place(foesOfType("crossbow")[1], 9, 1, 11);
    place(foesOfType("wraith")[0], 2, 5, 19);
    place(foesOfType("wraith")[1], 9, 5, 9);
    place(byType("golem"), 6, 4, 41);
    byType("warlord").status.burn = 1;
    byType("knight").status.shield = 8;
    state.log = [
      "👑 <b>Warlord Vex</b> at 48/76 HP, Burning under the ashstorm (+10% crit) — Pip flanks the throne!",
      "⚠ Vex cleaves everyone beside him; the golem slams. Spread out or Guard.",
      "⚑ Five relics drafted across 6 maps. One more push ends the Ashen Court.",
    ];
    selectUnit(byType("rogue"));
    view.hover = { x: 6, y: 1 };
    view.cursor = { x: 6, y: 1 };
    refresh();
  } else if (name === "victory") {
    stageShot("boss");
    for (const foe of foes()) foe.hp = 0;
    state.stats = { kills: 52, heroesLost: 1, damage: 918, turns: 38 };
    state.phase = "over";
    showVictory();
    refresh();
  }
}

// ---------- automated playtest hooks (QA only, no UI) ----------
function heroPlan(unit) {
  const reach = reachableTiles(state, unit);
  let best = null;
  for (const stop of reach.stops.values()) {
    for (const target of attackableFrom(state, unit, stop.x, stop.y)) {
      const f = forecastAttack(state, unit, target, stop.x, stop.y);
      let score = (f.dmg * f.hit) / 100 * 2.2 + (f.lethal ? 60 : 0)
        + (1 - target.hp / target.maxHp) * 12;
      if (f.counter) score -= (f.counter.dmg * f.counter.hit) / 100;
      // do not end the turn surrounded: count foes who can reach this tile
      const threats = aliveFoes().filter((foe) => foe !== target
        && manhattan(foe.x, foe.y, stop.x, stop.y) <= foe.move + foe.range[1]).length;
      score -= Math.max(0, threats - 1) * 5;
      const terr = terrainAt(state.map, stop.x, stop.y);
      if (terr) score += terr.def * 1.5;
      if (!best || score > best.score) best = { stop, target, score, reach };
    }
  }
  return best;
}

// Autoplay uses the same abilities a player would: Mend the wounded,
// Shield Wall when foes close in, area blasts on clumps, Pierce on lines.
async function trySpecial(unit) {
  if (unit.abilityCd > 0 || unit.acted) return false;
  const ability = ABILITIES[unit.ability];
  selectUnit(unit);
  if (ability.kind === "ally") {
    const hurt = aliveHeroes()
      .filter((u) => u.hp < u.maxHp * 0.6
        && manhattan(u.x, u.y, unit.x, unit.y) <= ability.range[1])
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) { await executeSpecial(unit, { x: hurt.x, y: hurt.y }); return true; }
    return false;
  }
  if (ability.kind === "self") {
    const alliesNear = aliveHeroes()
      .filter((u) => manhattan(u.x, u.y, unit.x, unit.y) <= 1).length;
    const foesNear = aliveFoes()
      .filter((u) => manhattan(u.x, u.y, unit.x, unit.y) <= 5).length;
    if (alliesNear >= 2 && foesNear >= 2) {
      await executeSpecial(unit, { x: unit.x, y: unit.y });
      return true;
    }
    return false;
  }
  if (ability.kind === "area") {
    let bestTile = null, bestCount = 1;
    for (const tile of abilityTargetTiles(unit)) {
      const cross = crossTiles(tile.x, tile.y);
      const count = aliveFoes()
        .filter((u) => cross.some((t) => t.x === u.x && t.y === u.y)).length;
      if (count > bestCount) { bestCount = count; bestTile = tile; }
    }
    if (bestTile) { await executeSpecial(unit, bestTile); return true; }
    return false;
  }
  if (ability.kind === "line") {
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const tiles = lineTiles(unit.x, unit.y, dx, dy, 3);
      const count = aliveFoes()
        .filter((u) => tiles.some((t) => t.x === u.x && t.y === u.y)).length;
      if (count >= 2) {
        await executeSpecial(unit, tiles[0]);
        return true;
      }
    }
    return false;
  }
  return false;
}

async function autoPlay(maxRounds = 90) {
  state.animScale = 0.001;
  let rounds = 0;
  while (rounds++ < maxRounds) {
    if (!overlay.classList.contains("hidden")) {
      const btn = overlay.querySelector(".bigBtn");
      if (!btn || /PLAY AGAIN|RETRY|RESTART/i.test(btn.textContent)) break;
      btn.click();
      await sleep(30);
      continue;
    }
    if (state.phase === "over") break;
    if (state.phase !== "player") { await sleep(30); continue; }
    const actingOrder = [...aliveHeroes()].sort((a, b) =>
      (a.type === "cleric" ? -1 : 0) - (b.type === "cleric" ? -1 : 0));
    for (const unit of actingOrder) {
      if (unit.acted || unit.hp <= 0 || state.phase !== "player") continue;
      if (unit.hp < unit.maxHp * 0.35 && unit.potions > 0) {
        selectUnit(unit);
        await onActionButton("potion");
        continue;
      }
      if (await trySpecial(unit)) continue;
      const plan = heroPlan(unit);
      if (plan) {
        selectUnit(unit);
        if (plan.stop.x !== unit.x || plan.stop.y !== unit.y) {
          busy = true;
          await animateMove(unit, pathTo(plan.reach, unit, plan.stop.x, plan.stop.y));
          unit.moved = true;
          busy = false;
        }
        if (plan.target.hp > 0) await doAttack(unit, plan.target);
        else if (!unit.acted) finishAction(unit);
      } else {
        // advance toward nearest foe
        const reach = reachableTiles(state, unit);
        const targets = aliveFoes();
        if (!targets.length) break;
        let bestStop = null, bestScore = -Infinity;
        for (const stop of reach.stops.values()) {
          const nearest = Math.min(...targets.map((t) => manhattan(stop.x, stop.y, t.x, t.y)));
          const terr = terrainAt(state.map, stop.x, stop.y);
          const score = -nearest * 3 + (terr ? terr.def : 0);
          if (score > bestScore) { bestScore = score; bestStop = stop; }
        }
        selectUnit(unit);
        if (bestStop && (bestStop.x !== unit.x || bestStop.y !== unit.y)) {
          busy = true;
          await animateMove(unit, pathTo(reach, unit, bestStop.x, bestStop.y));
          unit.moved = true;
          busy = false;
        }
        const now = attackableFrom(state, unit, unit.x, unit.y)[0];
        if (now) await doAttack(unit, now);
        else if (!unit.acted) finishAction(unit);
      }
      if (state.phase === "over") break;
    }
    if (state.phase === "player" && overlay.classList.contains("hidden")) {
      await endTurn();
    }
  }
  return summary();
}

async function passivePlay(maxRounds = 40) {
  state.animScale = 0.001;
  let rounds = 0;
  while (rounds++ < maxRounds && state.phase === "player"
      && overlay.classList.contains("hidden")) {
    await endTurn();
  }
  return summary();
}

function summary() {
  return {
    phase: state.phase, map: state.mapIndex + 1, turn: state.turn,
    mode: state.mode, wave: state.wave, relics: [...state.relics],
    squad: [...state.squad], weather: state.map.weather,
    heroesAlive: aliveHeroes().length, foesAlive: aliveFoes().length,
    stats: { ...state.stats },
    overlay: overlay.classList.contains("hidden") ? null
      : overlay.querySelector("h1")?.textContent || "overlay",
  };
}

window.Bannerfall = {
  start: (seed, difficulty, squad) => { startCampaign(seed, difficulty, squad); return summary(); },
  startMode: (mode, seed, difficulty, squad) => { startMode(mode, seed, difficulty, squad); return summary(); },
  autoPlay, passivePlay, summary, stageShot,
  setAnimScale: (v) => { state.animScale = v; },
};

// ---------- boot ----------
const params = new URLSearchParams(location.search);
loadMap(0, null);
if (params.get("shot")) {
  stageShot(params.get("shot"));
} else {
  showTitle();
}
requestAnimationFrame(frame);
