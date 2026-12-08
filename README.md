# Harbour Cup: Road to the Final

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bal-mond/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bal-mond/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

A complete 5-a-side soccer tournament game that plays offline in a desktop
browser. Pick one of eight original harbour clubs, survive the group stage,
win the semi-final, and lift the Harbour Cup in a floodlit final.

## What is in the game

- **Tournament mode** — group stage with live tables and simulated results,
  then semi-final and final, with a trophy presentation for the champions.
- **Set pieces** — corners, free kicks, goal kicks and penalties, plus a
  penalty shootout that decides a drawn knockout tie.
- **Skill moves** — sprint burst (with stamina), through-balls and chip shots.
- **Three AI tiers** — Amateur, Pro and Legend, with visibly different keeper
  behaviour: Amateur keepers stay rooted, Pro keepers dive, Legend keepers
  dive early and parry shots wide.
- **Presentation** — a live commentary ticker, a crowd that swells after
  goals, a dynamic camera that zooms into attacks, day / dusk / night match
  variants, goal particles, screen shake, slow-motion goals and a rippling net.
- **Complete matches** — pitch, two goals, two teams, a ball, a scoreboard
  and a clock, with kickoffs, half time, full time and a match that ends.

## How to play

Move: WASD or arrow keys. Shoot: SPACE. Chip shot: C. Pass: X.
Through-ball: Z. Sprint: SHIFT. Pause: P. Mute: M. Mouse: menus and
set-piece kicks. Seeded mode: add `?seed=7` to the URL.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No network requests,
no build step — the game is plain static files under `game/`, and every
sound is synthesised with WebAudio.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` (Node 22, standard library only) copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with the
vendored make.fun library.
