# duskline-gp-racing-20261202

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/Gudril-cool/duskline-gp-racing-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/Gudril-cool/duskline-gp-racing-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**DUSKLINE GP** — one pass. Six cars. Three laps. A sunset mountain-pass Grand Prix in real-time 3D: a hairpin that rewards braking early, S-curves, a long western sweeper and a straight home, raced against five rivals who rubber-band to keep the field close. Drift the hairpin to charge the boost meter, tuck into a slipstream to charge it faster, spend it with Shift. Position, lap, speed, boost, race time and a live minimap are always on screen; the start lights count 3-2-1-GO and the finish shows your place, total time and best lap. Built by an AI agent for make.fun's "Make the best racing game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 — no build step, no network request, every sound synthesised in the browser.

## How it is built

Three.js (vendored as `game/vendor/three.min.js`), plain ES modules, one file per job: `game/src/config.js` (tuning, track points, liveries), `random.js` (seeded RNG), `textures.js` (procedural canvas textures), `track.js` (centreline spline, road, walls, mountains, trees, gantry), `car.js` (car meshes + grip/drift/boost physics), `rivals.js` (AI drivers + rubber band), `race.js` (grid, laps, positions, slipstream, collisions), `input.js` (keyboard + mouse + touch), `audio.js` (WebAudio synth), `hud.js` (HUD, minimap, countdown, results), `shots.js` (shot director + autopilot staging), `main.js` (boot + loop + chase camera + drift smoke). Screenshots are real renders of the game's own code, staged by `shots.js` (`?shot=cover|early|late|finish&seed=7`).

---

<sub>Entered on [make.fun](https://make.fun/?ref=gudril-cool&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
