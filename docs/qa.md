# QA

Use these commands to validate Reactor Rogue locally and before deploys.

## Quick Check

```bash
npm run check
npm test
npm run build
```

## Browser Smoke Test

```bash
npm run test:browser
```

The Playwright smoke test boots the game, starts a run, sends core movement and firing inputs, verifies the HUD and canvas remain visible, and writes screenshots under `test-results/`.

## Production Preview

```bash
npm run build
npm run preview
```

Open `http://localhost:4173` and confirm:

- The start menu appears.
- A run can be started.
- The canvas fills the play surface without blank rendering.
- Movement, fire, dash, turret, pulse, pause, and upgrade selection respond.
- HUD values for wave, score, salvage, health, dash, pulse, and turret state update during play.
- Audio and save-related browser permissions do not block the run.

## Pre-Deploy Checklist

- `npm install` has completed successfully on a clean checkout.
- `npm run check` passes.
- `npm test` passes.
- `npm run build` passes and writes `dist/`.
- `npm run test:browser` passes against the configured local server.
- Netlify build settings match `docs/deployment.md`.
- Live URL placeholders have been replaced after the first successful deploy.
