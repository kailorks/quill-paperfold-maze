# Quill & the Paperfold Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/kailorks/quill-paperfold-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/kailorks/quill-paperfold-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An entry for make.fun's [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty.

A candlelit mapping maze for the desktop browser. Quill, a round ink-blot cartographer with a red quill
feather, walks eight folded-paper floors by candlelight. The map inks itself in as the candle reveals
corridors. The red exit door is stamped on the map from the start, but the way there is not. Find the brass key, open
the gate and beat the clock and par.

- **A maze you can see**: raised ink walls on cream paper, soft fog over the unmapped dark, a candle whose
  reach shrinks as its oil runs low.
- **A way out, marked**: a vermilion beacon over the exit shows even through fog, an edge marker points to it
  when it is off screen, and it is stamped on the map.
- **A map that fills as you go**: the parchment map (and the big atlas, `M`) inks every tile the candle has
  touched, Quill's trail, seen pickups, the gate, and dead ends (pencilled when seen, chalked red when walked).
- **A run that is timed and counted**: floor clock and run clock, moves against par, wrong turns (dead ends
  walked into: each one gutters the candle), share of the floor mapped, stars per floor, and best times kept in the browser.
- **Tools that change the route**: the pickaxe (`E`, or click a wall beside Quill) breaks an inner wall; the
  compass (`Q`) inks the true route ahead for a few seconds; inkwells refill the candle; and **fold levers**
  refold the paper itself: standing folds lie flat into shortcuts and flat folds stand up to close old loops
  (only loop passages ever close, so a floor stays solvable either way).
- **A wrong turn costs something**: walking into a dead end gutters the candle; **ink smudges** drift
  through deeper floors, lean toward Quill's light, and a touch stuns Quill, burns oil and smears the map
  around the hit blank again. Stars ask for par pace, few wrong turns and no smudge hits.
- **Harder for a reason**: floors grow from 7x5 to 20x12 rooms (loops are trimmed so the exit is never
  closer than the floor's size promises), lock the exit behind a gate whose key hides in a deep dead end, add
  fold levers from floor 4 and more smudges each floor, and give a smaller candle that burns faster. A banner
  over the maze lists each floor's rules.

## Controls

Arrow keys / WASD move (hold to keep walking) · click a mapped tile to walk there · `E` / Space pickaxe ·
`Q` compass · `M` big map · `R` restart floor · Enter next floor.

## Run it

```
node serve.ts            # http://localhost:8080
node tools/playtest.mjs  # real-key play-test in headless Chrome
node tools/shoot.mjs     # renders screenshots/ from the game's own ?shot= scenes
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

No library, image or sound file: the maze, Quill, the map and every sound (Web Audio) are made at run time.
Source in `game/src/`, one job per file: `maze-generator.js`, `floor-plans.js`, `pathfinding.js`,
`line-of-sight.js`, `run-state.js`, `fold-levers.js`, `ink-smudges.js`, `maze-renderer.js`, `paper-texture.js`,
`floor-doodles.js`, `minimap.js`, `hud-panel.js`, `screens.js`, `sound-effects.js`, `particles.js`,
`input.js`, `scene-shots.js`, `main.js`.

MIT licensed.
