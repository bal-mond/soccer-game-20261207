# Harbour Cup: Night of Legends

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bal-mond/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bal-mond/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Five-a-side soccer under the floodlights — an original game built for the
make.fun "Make the best soccer game" bounty. Harbour Rovers chase the cup
through a group stage, semi-finals and a final on the Old Quay.

## What is in the game

- **Harbour Cup tournament** — 8 original clubs in two groups of four, then
  semi-finals and a final. Tables update live; win a match and the bracket moves.
- **Penalty shootout mode** — standalone, with keeper mind-games (the keeper
  commits early and sometimes reads you wrong) and sudden death. A drawn
  knockout tie is settled the same way.
- **Ratings, stamina and substitutions** — every player has pace, shooting and
  stamina. Sprinting drains stamina, tired players slow down (a ring under
  their number shows it), and fresh subs (B key / SUB button) change a game.
- **Weather** — sunny, golden dusk, rain and floodlit night. Rain makes the
  pitch slick: the ball slides further, spray kicks up on hard kicks.
- **Golden-goal extra time** — a level knockout tie goes to golden goal, then
  to penalties.
- **Match highlights reel** — every goal is logged and replayed after the
  final whistle, before the confetti trophy lift.
- **Smarter keepers** — they position by the shooter's angle to the goal
  mouth and dive with parry rebounds: a saved shot drops loose, not caught.
- **Touch controls** — a virtual stick plus PASS / SHOOT / SKILL / SUB
  buttons, alongside keyboard (WASD, Space shoot, X pass, C skill, Shift
  sprint) and mouse (click to shoot toward a point).
- **Atmosphere** — chants, drums, a goal horn and a crowd that swells, waving
  flags, floodlight glow, striped pitch, netted goals and kit numbers.
- **Seeded mode** — `?seed=N` replays the same match; `?shot=` scenes are
  frozen, deterministic renders used for the screenshots.

## Play

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network requests, no libraries — plain static files under
`game/`. All sounds are synthesised with WebAudio.

## Files

- `game/index.html` — the page, touch UI included
- `game/src/main.js` — screens, tournament flow, input routing, test hooks
- `game/src/match.js` — the match engine: goals, set pieces, subs, shootout
- `game/src/ai.js` — outfield AI and keeper positioning / diving / parries
- `game/src/physics.js` — ball physics, rain-slick friction, posts and nets
- `game/src/render.js` — pitch, crowd, floodlights, HUD, screens, confetti
- `game/src/teams.js` — the eight Harbour Cup clubs and their squads
- `game/src/tournament.js` — groups, tables, semi-final seeding
- `game/src/highlights.js` — the post-match highlights reel
- `game/src/input.js` — keyboard, mouse and touch
- `game/src/audio.js` — synthesised sounds and crowd chant
- `game/src/rng.js` — seeded random numbers
- `game/src/shots.js` — deterministic screenshot scenes
- `main.ts` — the hand-in program (Node 22, stdlib only)

## License

MIT — see `LICENSE`.
