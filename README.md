# ⚑ Bannerfall Tactics — 12 unit types, 8 abilities, 3 campaign maps, boss finale

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/idhrafi70-lang/bannerfall-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/idhrafi70-lang/bannerfall-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

A complete, original turn-based tactics game in the browser. Lead **6 heroes**
(Knight, Archer, Pyromancer, Cleric, Rogue, Lancer) against **6 enemy classes**
(Ash Grunt, Crossbowman, Hex Shaman, Cinder Brute, Pale Wraith and the boss
**Warlord Vex**) across **3 campaign maps**: Ember Ford, the Thornwood Ambush
(with a turn-4 reinforcement wave) and The Ashen Throne.

## Depth you can see

- **Grid + movement + ranges**: terrain-cost pathfinding (blue tiles), attack
  ranges with red corner rings, gold ability areas, dashed forecast arrow.
- **Combat forecast before you commit**: damage, hit %, crit %, counterattack
  (half strength), and *why* — flank, high ground, forest cover, guard, shield.
- **8 abilities**: Shield Wall, Arrow Volley, Fireball (Burning), Mend
  (cleanse), Shadowstep, Piercing Charge, Guard, Potion — each on cooldown.
- **6 terrain kinds**: plain, forest (+2 DEF, 15% cover), hill (+1 DEF, ranged
  +1 range), river (impassable except flying Wraiths), fort (+3 DEF, heals),
  ruins (+2 DEF), plus the one bridge every Ember Ford plan must fight for.
- **Positioning matters**: flanking adds +4 damage and +15% hit; ranged units
  cannot shoot point-blank; forests block line of sight.
- **Enemy AI** scores every reachable tile: expected damage, kill value,
  target priority (healers/artillery first), terrain safety and return fire.
  Shamans heal or hex (poison + slow), Wraiths hunt the wounded, Vex cleaves
  everyone beside him.
- **Campaign**: XP and level-ups mid-battle, heroes mend between maps,
  fallen heroes return at 40% HP, victory rank S/A/B/C, Normal + Hard.
- **Polish**: distinct vector silhouettes per class, HP/shield bars, status
  icons, floating damage, particles, turn banners, battle log that explains
  every miss, synthesized WebAudio SFX, full keyboard play.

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

Source is split by job: `data-units.js` (12 classes, 8 abilities),
`data-maps.js` (3 maps, 6 terrains), `engine-grid.js` (movement/LOS/flank),
`engine-combat.js` (forecast/resolution/status), `ai-enemy.js`,
`render-board.js`, `render-hud.js`, `audio-synth.js`, `main.js` (flow/input).

MIT licensed. Built for the make.fun
[best turn-based tactics game](https://make.fun/c/best-turn-based-tactics-game-20261213-1600)
bounty.
