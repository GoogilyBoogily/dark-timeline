# Dark Timeline Explorer: M1 feasibility harness
Limited dependency-free TypeScript experiment, not the approved production workspace. Synthetic fixture and tiny secondary-source sample from S1E1–3 only.

Requires Node 22. Compiled browser assets are included. Run `npm run serve` and open http://127.0.0.1:4173. Select a dataset and boundary. Switch calendar and compressed scales. The server exposes only public/.

With TypeScript 5.x (`tsc` on PATH), run `npm run typecheck` and `npm test`.

## Limitations
Labels, evidence and dates are manually curated, not independently projected claim-by-claim. IDs are snapshot-local sequential identifiers, not durable bookmarks. A visible travel edge can imply identity, so the synthetic identity test establishes only name redaction, not semantic spoiler safety. Future assets are public if explicitly requested. No service worker, PWA, full schema, React, D3, Cytoscape, Zod, Vitest, Playwright JS, pnpm workspace, lint or full-scale graph rendering is implemented. The registry was unreachable. No independent review was available. See docs/sources.md. No third-party imagery is included.
