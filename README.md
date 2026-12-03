# APEX COVE GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/to-rubot/apex-cove-gp/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/to-rubot/apex-cove-gp/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

**Three laps around the cove. Four cars. One finish line.** APEX COVE
GP is an original top-down circuit racer for the desktop browser,
built for make.fun's **best-racing-game-20261202-2000** ("Make the
best racing game"). The whole circuit fits the screen — a loop around
a sandy cove with red-and-white kerbs, a grandstand facing the start
straight, and a checkered START · FINISH line painted across the top
straight — so every move, every overtake and every lap is readable at
a glance. You drive the teal car against three rival cars over
**3 laps**, with the lap counter, your position, the race clock, your
best lap, the live standings and a big speed readout always on
screen. It is plain JavaScript and canvas — no build step, no
dependencies, no network: serve `game/` with any static file server
and play offline.

## The race, and the depth under it

- **A real circuit, measured properly.** The road is a closed spline
  sampled into a dense centreline, and the same samples answer every
  rule: whether you are on the asphalt or the grass, how far around
  the lap you are, and who is ahead. A lap only counts the long way
  round — progress is accumulated sample by sample, so cutting across
  the cove gains nothing.
- **Arcade handling with a drift button.** Velocity splits into
  forward and lateral parts and grip bleeds the lateral part away.
  Hold **Space** in a corner and grip drops: the car slides, and the
  slide **charges your nitro**. **Shift** spends it. Drift well and
  the straights get faster; drift badly and the grass — which caps
  your speed hard — is waiting.
- **Boost pads that reward the brave line.** Three blue chevron pads
  sit on the road. Cross one and you light a boost on the spot, plus a
  nitro top-up. They are placed where taking them means committing to
  the corner that follows.
- **Three rivals, three paces.** Each CPU car follows its own racing
  line offset, brakes for corners by its own caution, and has its own
  pace — and the field bunches and trades paint, with simple bump
  physics and a spark when you trade too much.
- **Everything a race needs around the laps.** A 3-2-1-GO countdown, a
  lap banner with the lap time as you cross the line, per-lap times
  and a full results table at the finish (rivals still out are placed
  by lap and distance covered), instant restart, and your best total
  and lap kept between visits.

## Controls

| Action | Input |
|---|---|
| Accelerate | W / ↑ |
| Brake / reverse | S / ↓ |
| Steer | A D / ← → |
| Drift (charges nitro) | Space (while steering) |
| Nitro | Shift |
| Start / restart | Space / Enter, or click |
| Pause | P / Esc |

## Run it

```sh
node serve.ts
```

then open http://localhost:8080 in a desktop browser (keyboard +
mouse). Node 22 or newer runs `serve.ts` directly; any other static
file server pointed at `game/` works just as well.

## Layout

- `main.ts` — the Node 22 entry point the grader runs: copies `game/`
  and `screenshots/` to the output directory and writes `dossier.json`
  with the vendored make.fun library.
- `game/index.html` — the page and the canvas.
- `game/src/config.js` — every tuning number: the field, the race
  format, the car's handling, the nitro economy and the palette.
- `game/src/track.js` — the cove circuit: the spline, its centreline
  samples and distances, the boost pads, and the nearest-sample lookup
  every racing rule uses.
- `game/src/race.js` — the simulation: car physics (grip, drift,
  off-road), rival AI, lap and position accounting, bumps, and the
  autopilot that drives the title backdrop and the screenshots.
- `game/src/input.js` — held driving keys and one-shot actions; the
  only file that touches play events.
- `game/src/audio.js` — synthesized WebAudio: an engine hum that
  follows your speed, countdown beeps, lap chimes and boost sweeps;
  no audio files.
- `game/src/render.js` — the scenery (grass, cove, grandstand), the
  road and kerbs, the start/finish line, the cars, and every HUD
  panel: lap, position, clock, standings, speed and nitro.
- `game/src/shots.js` — the staged screenshot scenes (`?shot=…`) that
  produced the images in `screenshots/`: a first-lap battle on the
  bottom straight, a final-lap chase, the title grid, and the results.

MIT licensed — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=ct23hw4p&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
