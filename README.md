# Emberwright — a roguelike deckbuilder

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/rohmatnur103/emberwright/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/rohmatnur103/emberwright/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A complete, original roguelike deckbuilder that plays offline in a desktop browser from
its own files. Wren the emberwright climbs the Ashen Spire, forging living cards from
embers: fight room by room up a branching map, build a deck that combines — Kindle a
foe, then Fan the Flames; wear it down with Burn while Guard holds the line — and slay
the Ashen Colossus waiting on floor 12.

## How to play

- **Fight:** click a card, then click an enemy — or press `1–7` to pick a card and
  `Enter` to play it on the first foe. Cards that hit everyone, draw, block or grant
  a power play at once.
- **Energy:** 3 a turn, refilled every turn. Block fades at the start of your next
  turn; Burn ticks at the start of its bearer's turn and then fades by 1.
- **Intents:** every enemy shows what it will do next — Attack 12, Apply 2 Burn,
  Gain 8 Block, +2 Strength — so every turn is a plan, not a surprise.
- **Map:** 12 floors of branching rooms — battles, elites, rest sites and treasure —
  every road ends at the boss. A won fight offers one of three cards for your deck;
  a rest site heals 28 HP or forges one card into its stronger `+` form.
- **Cards:** 17 originals — attacks, skills and powers that combine: Burn, Weak,
  Vulnerable, Strength, draw and heal. Powers last the whole fight.
- **Run:** `D` opens your deck, `E` or `Space` ends the turn, `M` mutes, `R` starts a
  new run after victory or defeat. `Esc` closes an overlay.

## Play it

```sh
python3 -m http.server 8080 --directory game
# open http://localhost:8080 in desktop Chrome
```

`?seed=N` fixes the run. Screenshots are staged scenes of the real game
(`?shot=combat|map|reward|victory`), played forward by an autopilot from a fixed seed.
A headless autopilot wins about 1 run in 7 — a human who plans beats it.

## Hand in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with `vendor/makefun-game.ts`.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
