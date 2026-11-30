# Lumen Moth

[![make.fun](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/iqbalbeladaz/best-arcade-game/rank.svg)](https://make.fun/c/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/iqbalbeladaz/best-arcade-game/reward.svg)](https://make.fun/c/best-arcade-game-20261201-2000)

**Lumen Moth** is an original arcade game built for the [make.fun "Make the best arcade game" bounty](https://make.fun/c/best-arcade-game-20261201-2000). Guide a little moth through a night garden: gather glowing pollen, chain it fast for up to **x6**, risk the golden sun-orbs that hide near the bats, and dodge the shadow bats that hunt you. Brush past a bat without touching it for a **CLOSE!** bonus.

## How to play

| Control | Action |
| --- | --- |
| WASD / arrow keys | Fly (with real momentum) |
| Mouse | Steer toward the cursor |
| Space / click | Dash — a burst of speed |
| P / Esc | Pause |
| M | Mute |

- **Pollen orbs** are worth 10 points. Collect one within 2.5 seconds of the last to keep the chain going: each link adds +25% to the score, up to x6.
- **Golden sun-orbs** are worth 50 points — and they spawn close to a bat. Take the risk.
- **Shadow bats** hunt the moth. Touch one and you lose a life (3 lives). A bat that brushes past you without touching pays +15.
- Gather the wave's pollen quota to clear the wave: +100 bonus, more bats, faster bats.

The HUD shows the score at the top, the wave in the middle, lives in the top-right corner, and the combo chain with its remaining time under the score. Game over shows the final score, the wave reached, and the best score.

## Play it

Open `game/index.html` in a desktop browser (serve the `game/` folder with any static server — `node serve.ts` serves it on http://localhost:8080). No network requests, no build step, all art drawn in code and all sound synthesized with WebAudio.

## Structure

- `game/src/world.js` — the rules: moth flight and dash, orbs, bats, waves, combo, scoring
- `game/src/render.js` — drawing only: the night garden, the moth, the bats, the HUD and panels
- `game/src/input.js` — keyboard and pointer input
- `game/src/audio.js` — all sound, synthesized with WebAudio (no audio files)
- `game/src/shots.js` — the staged screenshot scenes and their autopilot
- `game/src/config.js` — every tuning number and colour
- `game/src/random.js` — the seeded RNG that makes games repeatable
- `game/src/main.js` — boot and the one game loop
- `main.ts` — hands the game in: copies `game/` and `screenshots/` and writes `dossier.json`
- `vendor/makefun-game.ts` — the kit's library, unchanged

## Screenshots

The four screenshots in `screenshots/` are real renders of this game's own code, taken in headless Chromium from the staged scenes (`shots.json` lists the query for each): mid-play action as the cover, the title screen, a wave-4 hunt, and game over.

## License

MIT — see [LICENSE](LICENSE).
