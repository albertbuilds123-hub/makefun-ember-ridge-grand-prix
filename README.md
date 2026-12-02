# Ember Ridge Grand Prix

[![Make the best racing game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/albertbuilds123-hub/makefun-ember-ridge-grand-prix/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/albertbuilds123-hub/makefun-ember-ridge-grand-prix/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original top-down racing game built for the
[Make the best racing game](https://make.fun/bounty/best-racing-game-20261202-2000)
bounty on [make.fun](https://make.fun). It runs in a desktop browser from
static files, with no network request.

## The game

Four drivers, three laps of the Ember Ridge Circuit — a coastal loop with a
long southern straight, a Turn 1 right-hander, high northern sweepers,
S-curves and a western hairpin. You are **Comet #7** (teal wedge) against
Blaze #23, Violet #41 and Fern #88, each with their own top speed, grip and
racing line, so the field stays close for a whole race.

- **Corners reward braking early**: the AI reads the bend ahead and brakes
  before it, not in it; hard steering at speed breaks the rear loose into a
  drift, with tyre smoke.
- **Off the asphalt is slow, the wall is slower**: grass drags, and the wall
  scrapes speed away with sparks.
- **A start that feels like a start**: three red lights, then GO.
- **The finish line means something**: chequered, timed, three laps, with a
  results table, lap times and a best lap kept between visits.

## Play it

```sh
node serve.ts
```

then open http://localhost:8080 in desktop Chrome.

- Steer: `←` `→` or `A` / `D`
- Accelerate: `↑` or `W`
- Brake / reverse: `↓` or `S`
- `M` mute, `R` restart, `Enter` start

The HUD shows the lap counter, position, speed in km/h, race time, best lap
and a live minimap of the circuit.

## Layout

- `game/` — the playable game as static files (`index.html` + ES modules,
  synthesized WebAudio sound, no assets fetched over the network)
- `game/src/` — `config.js` (circuit, tuning, palette), `track.js` (spline
  centreline), `car.js` (physics + AI drivers), `race.js` (countdown, laps,
  standings), `render.js` (drawing + HUD), `audio.js`, `shots.js`
  (scripted screenshot scenes), `main.js` (loop + input)
- `screenshots/` — 4 real renders of the game's own code: the title screen
  over the whole circuit, mid-race, a duel for position, and the finish
- `shots.json` — the `?shot=` scene behind each screenshot
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `/output/dossier.json`
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

![Title screen: the whole Ember Ridge Circuit](screenshots/1-start.jpg)
![Mid-race on the southern straight](screenshots/2-play.jpg)
![Duel for position in the S-curves](screenshots/3-duel.jpg)
![Finish: results table](screenshots/4-finish.jpg)

## License

MIT — see [LICENSE](LICENSE).
