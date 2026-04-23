# Deployment

Reactor Rogue ships as a static Vite build. Netlify can build and serve it directly from `dist`.

## Live Deployment

- Live game: https://reactor-rogue.netlify.app
- Deploy permalink: https://69ea8b08b565e65b4f94a469--reactor-rogue.netlify.app
- Deploy dashboard: https://app.netlify.com/projects/reactor-rogue
- Site name: `reactor-rogue`
- GitHub repository: https://github.com/shanto12/reactor-rogue
- Production branch: `main`
- Release owner: `shanto12`

## Netlify Settings

The repository includes `netlify.toml` with the deployment defaults:

- Build command: `npm run build`
- Publish directory: `dist`
- Node version: `20`
- Static asset cache: one year for `/assets/*`
- HTML and app shell cache: revalidate on each request
- SPA fallback: all routes serve `/index.html`

## Local Release Check

Run the same checks before promoting a deploy:

```bash
npm install
npm run check
npm test
npm run build
npm run preview
npm run test:browser
```

`npm run preview` serves the production build at `http://localhost:4173` by default.

## Manual Netlify Deploy

Use this flow when deploying outside a connected Git workflow:

```bash
npm run build
npx netlify deploy --dir=dist
npx netlify deploy --prod --dir=dist
```

The current production deploy was published from a verified local build.

## Connected Git Deploy

For a connected Netlify site:

1. Connect the repository in Netlify.
2. Set the production branch to `main`.
3. Confirm the build command is `npm run build`.
4. Confirm the publish directory is `dist`.
5. Trigger a deploy preview for each pull request or working branch.
6. Promote only after the QA checklist passes.

## Expected Build Output

The production build should include:

- `dist/index.html`
- Hashed JavaScript and CSS under `dist/assets/`
- No checked-in secrets or runtime-only environment files
