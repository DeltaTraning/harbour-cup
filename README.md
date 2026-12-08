# harbour-cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/DeltaTraning/harbour-cup/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/DeltaTraning/harbour-cup/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Harbour Cup is an original 2D soccer game for the make.fun "Make the best soccer game" bounty.
Harbour Blues vs Ember Reds, a 2-minute match on a striped pitch, played
with keyboard and mouse in a desktop browser. No libraries, no network
requests, no build step: `game/` is plain static files.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

## Play

- **Move:** WASD or arrow keys (you control the ringed Harbour Blue — the
  player nearest the ball; control switches automatically when defending)
- **Shoot:** Space — aim with the mouse; or click the pitch to shoot toward
  the click
- **Pass:** Z — to the teammate best placed toward your mouse
- **Sprint:** Shift
- **Pause:** P · **Restart:** R · **Kick off:** Enter

Score more goals than the Ember Reds before the 2:00 clock runs out. Goals
trigger a celebration, then a kick-off to the team that conceded. The
goalkeepers guard their lines, outfield AI presses the ball, holds
formation, dribbles and shoots.

## Screenshots

`?shot=start|play|end&seed=1` opens a deterministic scene (title, mid-match,
full time) — that is how the three screenshots in `screenshots/` were taken.

## Hand in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and
writes `dossier.json` with the kit's vendored `vendor/makefun-game.ts`.

## Layout

- `game/index.html` — canvas page
- `game/src/config.js` — pitch, teams, tuning
- `game/src/world.js` — match state, physics, goals, clock
- `game/src/render.js` — all drawing: pitch, players, scoreboard, screens
- `game/src/input.js` — keyboard + mouse
- `game/src/audio.js` — synthesised whistle / kick / goal sounds (WebAudio)
- `game/src/shots.js` — deterministic screenshot scenes
- `game/src/main.js` — fixed-step loop and screens

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
