# ⚑ Bannerfall Tactics — 18 unit types, 16 abilities, 6 maps, weather, relics, 4 modes

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/idhrafi70-lang/bannerfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/idhrafi70-lang/bannerfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game in the browser. Pick **6 of 8
heroes** (Knight, Archer, Pyromancer, Cleric, Rogue, Lancer, Druid, Paladin)
and fight **10 enemy classes** (Ash Grunt, Crossbowman, Hex Shaman, Cinder
Brute, Pale Wraith, Ash Wolf, Soul Cultist, Stone Golem, Frost Witch and the
boss **Warlord Vex**) across a **6-map campaign**: Ember Ford, Thornwood
Ambush, Sunken Chapel, Frostfall Pass, The Ashen Gate and The Ashen Throne.

## Depth you can see

- **4 modes**: Campaign (6 maps, boss finale), Skirmish (seeded enemy
  company), Endless (escalating waves, survive for score) and Daily (same
  seeded battle all day). Normal + Hard.
- **Squad building + relic drafts**: field any 6 of 8 heroes; after each
  campaign map draft 1 of 3 relics (8 total: +ATK, +DEF, +MOVE, +HP, +crit,
  starting shield, second potion, +hit) — permanent squad-wide modifiers.
- **16 abilities**: 8 hero signatures (Shield Wall, Arrow Volley, Fireball,
  Mend, Shadowstep, Piercing Charge, Entangle roots, Aegis Blessing), Guard
  and Potion for everyone, and 6 enemy specials the AI really uses — shaman
  Hex, Vex's Cleave, wolf Pounce (+5 from 3+ tiles), cultist Soul Drain,
  golem Slam, frost-witch Frost Nova slow.
- **Weather on every map**: rain (ranged -10% hit, no Burning), fog (long
  shots -15%), snow (everyone -1 MOVE), ashstorm (+10% crit) — priced into
  the forecast and drawn over the board.
- **8 terrain kinds**: plain, forest, hill, river, fort, ruins, swamp
  (cost 3) and village (heals 5), plus the Ember Ford bridge.
- **Combat forecast before you commit**: damage, hit %, crit %, counterattack
  and *why* — flank, high ground, cover, guard, shield, rally, weather.
- **Positioning matters**: flanking +4 damage/+15% hit; ranged units cannot
  shoot point-blank; forests block line of sight; rooted foes cannot move.
- **Enemy AI** scores every reachable tile: expected damage, kill value,
  target priority, terrain safety, return fire — and uses its specials.
- **Campaign**: XP and level-ups, heroes mend between maps, fallen heroes
  return, victory rank S/A/B/C. Autoplay QA: campaign won 5/5 seeds,
  passive play loses, endless falls around wave 3.
- **Polish**: distinct vector silhouettes for all 18 classes, HP/shield
  bars, status icons, floating damage, particles, weather effects, turn
  banners, a battle log that explains every miss, synthesized WebAudio
  SFX, full keyboard play, zero network requests.

## Play

Static files, no build step, no network. Serve the folder and open the game:

```sh
node serve.ts          # then open http://localhost:8080
# or any static server pointed at game/
```

Mouse: select → move → attack. Keyboard: arrows/WASD cursor, Enter confirm,
Tab next hero, 1–5 actions, E end turn, Esc cancel/undo, H help, M mute.

## Hand-in

`main.ts` copies `game/` and `screenshots/` to `/output` (or
`$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with the vendored
`vendor/makefun-game.ts`, exactly as the kit starter does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source is split by job: `data-units.js` (18 classes, 16 abilities, 8
relics), `data-maps.js` (6 maps, 8 terrains, weather), `engine-grid.js`
(movement/LOS/flank), `engine-combat.js` (forecast/resolution/status),
`ai-enemy.js`, `render-board.js`, `render-hud.js`, `audio-synth.js`,
`main.js` (modes/squad/relics/flow/input).

MIT licensed. Built for the make.fun
[best turn-based tactics game](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
bounty.
