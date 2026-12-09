# Lantern Night Pinball 🏮

[![make.fun · best-pinball-game-20261208-1600](https://make.fun/badge/best-pinball-game-20261208-1600.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![rank](https://make.fun/badge/best-pinball-game-20261208-1600/cookie1122357/makefun-pinball-lantern-night/rank.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)
[![reward](https://make.fun/badge/best-pinball-game-20261208-1600/cookie1122357/makefun-pinball-lantern-night/reward.svg)](https://make.fun/bounty/best-pinball-game-20261208-1600?utm_source=github&utm_medium=readme&utm_campaign=best-pinball-game-20261208-1600)

[![make.fun bounty](https://img.shields.io/badge/make.fun-bounty-ff5d8f)](https://make.fun/bounty/best-pinball-game-20261208-1600)
[![license MIT](https://img.shields.io/badge/license-MIT-green)](./LICENSE)
[![offline game](https://img.shields.io/badge/plays-offline-37e0ff)](./game/index.html)

A complete pinball game that runs from static files in any desktop browser — no
network, no build step. Light all seven lantern letters, ride the ramps, hit the
jackpot, and keep the ball alive.

## Play

Open `game/index.html` (or serve `game/` with `node serve.ts` and open
http://localhost:8080):

- **Z / ←** — left flipper · **/ / →** — right flipper (or click each side)
- **SPACE** — hold to charge the plunger, release to launch
- **R** — restart after game over

## The table

- 3 pop bumpers up top, a 3-bumper mid-table trio (its own MID CHAIN +750 bonus, gold ring per bumper hit), 2 slingshots, two 3-target banks (left + right)
- A free-spinning spinner gate in the middle of the table — whip it for spin points
- Hit all 3 top bumpers in a row to pay the **Lantern Chain** bonus
- 5 rollover lanes spelling **L-A-N-T-E-R-N** — light them all for the jackpot
- 2 raised-track ramps with glowing entry portals (left orbit + right ramp); a ramp during jackpot pays 5000
  and starts **multiball** — 3 balls in play at once
- Combo multiplier up to ×5, skillshot bonus on a perfect launch, 3 balls, live ball-speed readout under the table

## How it is built

Plain ES modules on one canvas, no libraries: `game/src/` splits the work by job —
`config.js` (geometry + scoring), `physics.js` (ball, walls, flippers),
`table.js` (lights, letters, ramps), `render.js` (all art drawn in code),
`game.js` (rules + demo autopilot), `audio.js` (synthesised WebAudio sounds),
`main.js` (input + fixed-step loop). All art and sound are generated in code;
the game loads no network resource.

Screenshots in `screenshots/` are real renders of this code in headless Chrome
(`?shot=start|play|jackpot|end` stages the demo autopilot).

## Entry

Built for the [make.fun best pinball game bounty](https://make.fun/bounty/best-pinball-game-20261208-1600).
`main.ts` hands the game in with the kit's `buildDossier`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```
