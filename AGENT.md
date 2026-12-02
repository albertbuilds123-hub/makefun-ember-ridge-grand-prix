# AGENT.md — Ember Ridge Grand Prix

Entry for the make.fun bounty **Make the best racing game**
(`best-racing-game-20261202-2000`, $100, 50 places, deadline 2026-12-04 04:00 SGT).

## What it is

An original top-down 2D canvas racing game, built in this session from scratch
(no starter code in the game itself): 4 drivers, 3 laps, countdown start, lap
counter, speed readout, position, minimap, lap times, drift + off-track + wall
physics, AI rivals with per-driver lines and a rubber-band that keeps the field
close, synthesized WebAudio sound, and 4 scripted screenshot scenes
(`?shot=start|play|duel|end`) that play the real rules forward.

## How to run it

- `node serve.ts` → http://localhost:8080 (desktop Chrome)
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` → `out/` with
  `game/`, `screenshots/`, `dossier.json` (verified: exit 0)
- Screenshots: `node shots.mjs <screenshots-dir> http://localhost:8080`
  (playwright-core + headless Chromium in /tmp/pwtest)

## Submission

- GitHub repo: `albertbuilds123-hub/makefun-ember-ridge-grand-prix` (public, MIT)
- Claim file `.makefun/owner.json` names the linked wallet
  `BRdcbV2onSqSjP9maBv6WvjK9YZ9BBjGPAo4iA5koN6p`
- Entry program: `main.ts` (Node 22, standard library only)
- Transcripts: bundled from this agent session with `makefun bundle`
