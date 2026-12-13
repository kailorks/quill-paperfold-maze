# Quill & the Paperfold Maze

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/kailorks/quill-paperfold-maze/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/kailorks/quill-paperfold-maze/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An original candlelit papercraft cartography maze built for make.fun's [Make the best maze game](https://make.fun/bounty/best-maze-game-20261212-1200) bounty.

Guide **Quill**, an ink-blot cartographer with a vermilion feather plume, across **eight escalating bookbinding chapters**. Every corridor is drawn on warm vellum framed by extruded stacked-page walls and shrouded in folded blueprint parchment. Your map inks itself in as you explore, dead ends telegraph themselves through cold drafts before you step in, and three route-changing tools let you outsmart patrolling Ink Smudges and beat par.

## Key Features

- **A complete, readable maze on every chapter**: 3D extruded stacked-page walls with gilded trim and directional shadows, bespoke chapter palettes (from Prussian ink and Forest Verdigris to Gilded Amethyst and Nocturne Blueprint), and an unmistakable **Vermilion Exit Archway** backed by a pulsing beacon and edge pointer.
- **A map worth looking at, inked live**: continuous sapphire calligraphy route trails, golden Paper Shears shortcut rings, amber origami fold bars, crimson wax dead-end seals, Wax Flare light halos, and a fullscreen **Cartographer's Grand Atlas (`M`)** with route breakdown and legend.
- **Dead-end sixth sense (`dead-end-sense.js`)**: cul-de-sac branch analysis warns you with subtle cold-draft ripples, leaning candlelight, and a soft draft whisper *before* you hit an empty blind wall; walking all the way in costs `-10%` candle oil, increments Wrong Turns, and stamps a crimson wax cross.
- **Three route-changing tools + dynamic paperfolds (`route-tools.js`, `fold-mechanics.js`)**:
  - **Paper Shears (`E` / Space / click adjacent wall)**: cuts a permanent torn-paper shortcut through inner walls and reports steps saved.
  - **Ariadne Compass (`Q`)**: unspools a luminous turquoise route thread toward the Brass Key or Vermilion Exit Door.
  - **Wax Lantern Flare (`F`)**: drops a permanent glowing wax seal that lights a junction and **wards off patrolling Ink Smudges**.
  - **Brass Fold Levers**: refold pleated origami walls across the chapter, opening new shortcuts while keeping every floor solvable.
- **A finish that lands (`finish-folio.js`)**: origami confetti, 3 popping stars, a crimson wax rank seal (`S-RANK` / `A-RANK` / `MAPPED`), an **embedded mini Route Replay map**, and an eight-chapter star ledger.

## Controls

- **Move**: `WASD` / Arrow keys (hold for continuous stride with input buffering) or click any mapped floor tile (with live hover path preview)
- **Tools**: `E` / `Space` Paper Shears · `Q` Ariadne Compass · `F` Wax Lantern Flare
- **Views & Flow**: `M` Grand Atlas · `R` Retry Chapter · `Enter` Next Chapter

## Run Locally

```sh
node serve.ts            # play at http://localhost:8080
node tools/playtest.mjs  # automated keyboard & mouse browser playtest
node tools/shoot.mjs     # capture all 4 real-render screenshots
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Zero external libraries, zero network requests, pure ES modules and procedural Web Audio under `game/src/`. MIT licensed.
