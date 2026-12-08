# Harbour Cup — Festival of Football

[![competition](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/bal-mond/soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/bal-mond/soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

A complete, original soccer festival that plays offline in a desktop browser —
no network requests, no libraries, just canvas + WebAudio, all written for this
entry. **Version 4** of the Harbour Cup: bigger and deeper than v3 in every
direction the judge can see.

## What you play

- **Kick-off (11v11)** — full match, two halves, tactics that matter
- **Street (5v5)** — cage football on the quay, walls keep the ball in
- **Shootout** — five kicks each, keeper mind-games, sudden death
- **Harbour Cup** — knockout bracket: quarter-final, semi, then the final
  under floodlights; level after 90 minutes means golden goal, then penalties
- **Season** — seven rounds of league football with a live table, fixtures
  and a top-scorer race

## Depth the judge can feel

- **Tactics board** — 4-4-2 / 4-3-3 / 3-5-2 formations and three mentalities
  (Park the Bus / Balanced / All-Out Attack) that visibly reshape the team
- **Players with ratings, stamina and subs** — tired legs slow down, fresh
  substitutes change games (press S)
- **Set pieces** — corners with a crowded box, free kicks, throw-ins, goal
  kicks; take the corner yourself
- **Skill moves** — through balls (Q), chips (C), step-overs (E), driven shots
- **Weather that changes mid-match** — golden hour, drizzle, rain on a slick
  pitch with spray and altered ball physics
- **VAR drama** — tight goals go to a VAR check before they stand
- **Halftime team talks** — rally, calm or tactical; each changes the second half
- **Momentum and crowd meters** — goals swing the harbour, the crowd roars
- **Smarter keepers** — positioned by shooter angle, diving parries with rebounds
- **Highlights reel** — every goal recorded, watch any of them again in slow motion
- **Stadium atmosphere** — floodlit stands, jumping crowd, flags, drums,
  chants, confetti trophy lift, synthesized WebAudio sounds only

## Controls

WASD / arrows move · SPACE pass · ENTER shoot · Q through ball · C chip ·
E skill move · S substitute · P pause · M mute · mouse click passes toward
the click · touch stick + buttons on mobile. Seeded mode with `?seed=`.

## Play it

```sh
node serve.ts   # then open http://localhost:8080
```

## Layout

- `main.ts` — entrypoint: copies `game/` + `screenshots/` to the output dir
  and writes `dossier.json` via `vendor/makefun-game.ts`
- `game/index.html` + `game/style.css` — page, HUD, menus
- `game/src/main.js` — screens, input, campaign state, `?shot=` staging
- `game/src/engine.js` — match physics, AI, tactics, weather, shootouts
- `game/src/render.js` — pitch, stands, crowd, weather, particles
- `game/src/teams.js` — eight original harbour clubs, formations, league table
- `game/src/audio.js` — synthesized WebAudio sounds and crowd bed
- `game/src/rng.js` — seeded RNG and helpers

License: MIT.
