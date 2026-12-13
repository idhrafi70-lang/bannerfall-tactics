// HUD renderer: combat forecast card, unit card, turn-order chips,
// ability buttons and the battle log. DOM, so every number stays crisp.

import { ABILITIES, RELICS } from "./data-units.js";
import { WEATHER } from "./data-maps.js";
import { terrainAt } from "./data-maps.js";

const el = (id) => document.getElementById(id);

export function renderTopBar(state) {
  const modeLabel = state.mode === "campaign" ? `Map ${state.mapIndex + 1}/6`
    : state.mode === "endless" ? `Endless · Wave ${state.wave || 1}`
    : state.mode === "daily" ? "Daily Battle" : "Skirmish";
  const w = WEATHER[state.map.weather || "clear"];
  el("mapTitle").textContent = `${modeLabel} · ${state.map.name} · ${w.icon} ${w.name}`;
  const badge = el("turnBadge");
  const phaseText = state.phase === "player" ? "YOUR PHASE"
    : state.phase === "enemy" ? "ENEMY PHASE" : state.phase.toUpperCase();
  badge.textContent = `TURN ${state.turn} · ${phaseText}`;
  badge.classList.toggle("enemy", state.phase === "enemy");
  const foes = state.units.filter((u) => u.hp > 0 && u.side === "enemy").length;
  const relics = (state.relics || []).map((r) => RELICS[r].icon).join(" ");
  el("objective").textContent = `${state.map.objective} · ${foes} foe${foes === 1 ? "" : "s"} left${relics ? ` · ${relics}` : ""}`;
}

export function renderForecast(state, forecast, attacker, defender, abilityName) {
  const body = el("forecastBody");
  if (!forecast || !attacker || !defender) {
    body.innerHTML = "Hover an enemy in range to preview damage, hit chance and the counterattack before you commit.";
    return;
  }
  const terr = terrainAt(state.map, defender.x, defender.y);
  const counter = forecast.counter
    ? `<div class="counter">↩ Counter: ${forecast.counter.dmg} dmg · ${forecast.counter.hit}% hit</div>`
    : `<div class="note">✓ No counterattack</div>`;
  const lethal = forecast.lethal ? `<div class="note">☠ LETHAL — this kills ${defender.name}!</div>` : "";
  const notes = forecast.notes.length
    ? `<div class="note">${forecast.notes.join(" · ")}</div>` : "";
  body.innerHTML = `
    <div class="vs"><span>${attacker.name}${abilityName ? ` · ${abilityName}` : ""}</span><span>➜</span>
    <span>${defender.name} (${terr.name})</span></div>
    <div class="nums">
      <div class="num"><b>${forecast.dmg}</b><span>DAMAGE</span></div>
      <div class="num"><b>${forecast.hit}%</b><span>HIT</span></div>
      <div class="num"><b>${forecast.crit}%</b><span>CRIT ×1.5</span></div>
      <div class="num"><b>${defender.hp}→${Math.max(0, defender.hp + defender.status.shield - forecast.dmg)}</b><span>FOE HP</span></div>
    </div>${counter}${lethal}${notes}`;
}

export function renderUnitCard(state, unit) {
  const title = el("unitCardTitle");
  const body = el("unitCardBody");
  if (!unit) {
    title.textContent = "UNIT";
    body.innerHTML = "Click a blue hero. Blue tiles = movement, red rings = attack range, gold = ability area.";
    return;
  }
  const terr = terrainAt(state.map, unit.x, unit.y);
  const range = unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}-${unit.range[1]}`;
  const ability = unit.ability ? ABILITIES[unit.ability] : null;
  const status = [
    unit.status.poison > 0 ? `☠ poison ${unit.status.poison}` : "",
    unit.status.burn > 0 ? `🔥 burn ${unit.status.burn}` : "",
    unit.status.shield > 0 ? `🛡 shield ${unit.status.shield}` : "",
    unit.status.guard > 0 ? "🧱 guarding" : "",
    unit.status.slow > 0 ? "🐌 slowed" : "",
    unit.status.root > 0 ? "🌿 rooted" : "",
    unit.status.rally > 0 ? "⚑ rallied +3 ATK" : "",
  ].filter(Boolean).join(" · ");
  title.textContent = unit.side === "player"
    ? `${unit.name} the ${unit.typeName} · Lv${unit.level}`
    : `${unit.name} · ${unit.typeName}`;
  body.innerHTML = `
    <div class="hpBar"><div class="hpFill ${unit.side}" style="width:${Math.max(0, (unit.hp / unit.maxHp) * 100)}%"></div></div>
    <div class="statRow">
      <div>${unit.hp}/${unit.maxHp} <span>HP</span></div>
      <div>${unit.atk} <span>ATK</span></div>
      <div>${unit.def} <span>DEF</span></div>
      <div>${unit.move} <span>MOVE</span></div>
      <div>${range} <span>RNG</span></div>
    </div>
    <div>Standing on <b>${terr.name}</b>${terr.def ? ` (+${terr.def} DEF)` : ""}${terr.cover ? ` · ${terr.cover}% cover` : ""}
    ${unit.side === "player" ? ` · XP ${unit.xp}/100` : ""}</div>
    ${ability ? `<div>${ability.icon} <b>${ability.name}</b>${unit.abilityCd > 0 ? ` (ready in ${unit.abilityCd})` : ""} — ${ability.desc}</div>` : ""}
    ${status ? `<div>${status}</div>` : ""}
    <div style="color:#a9bde8">${unit.desc}</div>`;
}

export function renderTurnOrder(state, activeUnit) {
  const wrap = el("turnOrder");
  const ordered = [...state.units].filter((u) => u.hp > 0)
    .sort((a, b) => (a.side === b.side ? b.speed - a.speed : a.side === "player" ? -1 : 1));
  wrap.innerHTML = ordered.map((u) => {
    const cls = ["orderChip", u.side === "enemy" ? "enemy" : "",
      u.acted ? "done" : "", u === activeUnit ? "active" : ""].join(" ");
    return `<span class="${cls}">${u.acted ? "✓ " : ""}${u.name}</span>`;
  }).join("");
  const heroesLeft = state.units.filter((u) => u.side === "player" && u.hp > 0 && !u.acted).length;
  el("phaseNote").textContent = state.phase === "player"
    ? `${heroesLeft} hero${heroesLeft === 1 ? "" : "es"} still to act — then the enemy phase.`
    : state.phase === "enemy" ? "The Ashen Court moves…" : "";
}

export function renderAbilityButtons(state, unit, armedMode, onAction) {
  const wrap = el("abilityButtons");
  wrap.innerHTML = "";
  const chip = el("selectedChip");
  if (!unit || state.phase !== "player" || unit.acted) {
    chip.innerHTML = state.phase === "enemy" ? "Enemy phase<small>The Ashen Court moves…</small>"
      : "Select a hero<small>Blue tiles show movement</small>";
    return;
  }
  chip.innerHTML = `${unit.name} the ${unit.typeName}<small>${unit.moved ? "Moved — now act" : "Move, then act"} · HP ${unit.hp}/${unit.maxHp}</small>`;
  const special = ABILITIES[unit.ability];
  const buttons = [
    { id: "attack", label: "⚔ Attack", sub: `range ${unit.range.join("-")}`, disabled: false },
    { id: "special", label: `${special.icon} ${special.name}`,
      sub: unit.abilityCd > 0 ? `ready in ${unit.abilityCd} turn${unit.abilityCd > 1 ? "s" : ""}` : "special ability",
      disabled: unit.abilityCd > 0 },
    { id: "guard", label: "🧱 Guard", sub: "halve damage taken", disabled: false },
    { id: "potion", label: "🧪 Potion", sub: unit.potions > 0 ? `heal 14 · ${unit.potions} left` : "none left",
      disabled: unit.potions <= 0 || unit.hp >= unit.maxHp },
    { id: "wait", label: "✓ Wait", sub: "end this hero", disabled: false },
  ];
  buttons.forEach((b, i) => {
    const btn = document.createElement("button");
    btn.className = "actBtn" + (armedMode === b.id ? " armed" : "");
    btn.innerHTML = `${i + 1} · ${b.label}<small>${b.sub}</small>`;
    btn.disabled = b.disabled;
    btn.addEventListener("click", () => onAction(b.id));
    wrap.appendChild(btn);
  });
}

export function renderLog(state) {
  el("battleLog").innerHTML = state.log.slice(0, 9)
    .map((line) => `<div>${line}</div>`).join("");
  el("logStrip").innerHTML = state.log[0] || "";
  const status = el("status");
  if (status) status.textContent = (state.log[0] || "").replace(/<[^>]+>/g, "");
}
