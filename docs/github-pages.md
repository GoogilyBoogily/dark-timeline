# GitHub Pages releases

[Live viewer](https://googilyboogily.github.io/dark-timeline/) · [Source](https://github.com/GoogilyBoogily/dark-timeline) · [Workflow](https://github.com/GoogilyBoogily/dark-timeline/blob/main/.github/workflows/pages.yml)

The repository includes all source code, research data and the unrestricted editor. Raw files and Git history contain spoilers. Only the built viewer is hosted on Pages. Generated output stays out of new commits.

## Release procedure

1. Work from the repository root. Follow [Build and verify](../README.md#build-and-verify) through `pnpm browser`, then run `node verify.mjs` and `docker compose build`. Check data rights, media, reveal dates and the staged diff before pushing.
2. Push the source change. The verification job installs locked dependencies, type-checks, builds, checks distribution paths, validates boundaries, runs both test suites and Playwright, builds the container and rechecks file hashes. A pull request runs verification only.
3. A verified push to main or manual dispatch on main uploads only `apps/explorer/dist`. The deployment job uses Pages and OIDC permissions. HTTPS is enforced. Only main may deploy. The branch requires the verify check and one approval for non-admin contributors. Administrators retain bypass rights.
4. Watch the deployment through completion. Use the checks below. Revert the source change and let Actions rebuild to roll back. Do not commit a separate copy of the site.

## Live checks and rollback

- Open the project URL in a fresh profile. Check the first page, navigation, manifest, icon and service worker scope. Verify that no episode request occurs before selection and only the selected bundle loads after selection.
- Exercise a synopsis, a jump and search at a known boundary. Save two boundaries explicitly. Go offline, reload and roll back. Confirm the higher saved file disappears and other project caches survive.
- Check the deployed response headers and freshness after a second release. The app requests snapshots with no-store and excludes them from shell caching. Do not assume local Nginx settings apply to Pages. If mandatory response headers cannot be provided, use a host with header controls.
- Redeploy the last verified release by reverting the site change through a reviewed commit. Verify the shell version and assets after refresh. Explicit offline copies may need to be saved again. If unintended files were published, take the site offline, restrict repository access and assess retained copies and history before resuming. Reverting a commit cannot recall downloads.
