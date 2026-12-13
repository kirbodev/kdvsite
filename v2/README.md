# kdv.one

The agency website lives in `v2/public`. The branch's root `vercel.json` serves this directory directly. The original Next.js site remains in the repository and its routes are separate from this static preview.

## Local checks

From `v2/`, run `npm ci` and `npm start` to preview the site on port 4173. Chrome is required for the browser tests.

- `npm test` checks the gallery, contact links, animation, and WebGL fallback.
- `npm run test:production` checks the running server, including short viewports, keyboard navigation, and the 404 response.
- Set `TEST_URL` to test a different preview root ending in a slash.

Edit the project records in `public/projects.js` and keep the fallback links in `public/index.html` in sync. Project screenshots and artwork live in `public/work`.
