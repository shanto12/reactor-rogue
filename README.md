# Reactor Rogue

Reactor Rogue is a top-down browser roguelite built with Phaser, TypeScript, and Vite. Defend the reactor, collect salvage, deploy turrets, trigger reactor pulses, and choose upgrades between escalating waves.

## Live

- Live game: https://reactor-rogue.netlify.app
- Netlify project: https://app.netlify.com/projects/reactor-rogue
- GitHub repository: https://github.com/shanto12/reactor-rogue
- Production branch: `main`

## Gameplay

Protect the central reactor through six waves. Drones rush the core, bruisers pressure space, snipers fire from range, and the final wave brings a boss signal. Clear each wave to install one upgrade before the next breach.

Pickups keep the run moving:

- Salvage funds turret deployments after the starting kit is spent.
- Repair pickups patch pilot armor and reactor integrity.
- Charge pickups and kills build reactor pulse charge.

The run is won when the final wave is cleared. It is lost if the pilot armor collapses or the reactor goes dark.

## Controls

- Move: `WASD` or arrow keys
- Aim: mouse, trackpad, or pointer direction
- Fire: hold primary pointer
- Dash: `Space`
- Deploy turret: `E`
- Reactor pulse: `Q`
- Pause: `Esc` or `P`
- Confirm/menu action: `Enter`

On touch devices, pressing near the pilot aims/fires and can drive movement when the pointer is dragged beyond the movement deadzone.

## Run

```bash
npm install
npm run dev
```

The game runs at `http://localhost:5173` by default.

## Deploy

This project is configured for Netlify as a static Vite game.

```bash
npm run build
npm run preview
```

Netlify should use:

- Build command: `npm run build`
- Publish directory: `dist`
- Node version: `20`

More deployment notes live in `docs/deployment.md`.

## QA

```bash
npm run check
npm test
npm run build
npm run test:browser
```

The browser smoke test writes screenshots under `test-results/` and expects the game to boot, start a run, accept core inputs, and keep the canvas visible. See `docs/qa.md` for the full local and pre-deploy checklist.

## Structure

- `src/game/simulation`: serializable game state, waves, combat, pickups, upgrades, and scoring
- `src/phaser`: Phaser scene integration, procedural textures, effects, and arena rendering
- `src/ui`: DOM HUD, start/pause/upgrade/end overlays, minimap, and settings
- `src/game/input`, `src/game/audio`, `src/game/save`: browser adapters outside the core simulation

## Docs

- `docs/gameplay.md`: play loop, systems, pickups, waves, and controls
- `docs/deployment.md`: Netlify setup, live URLs, and release flow
- `docs/qa.md`: local, browser, and pre-deploy QA commands
