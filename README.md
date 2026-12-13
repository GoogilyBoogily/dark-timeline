# Dark Timeline Explorer

[Open the explorer](https://googilyboogily.github.io/dark-timeline/)

Choose the last episode you finished. New visitors start at Episode 0. Explore events, follow a jump or open Synopsis to catch up. Save individual episodes for offline use. Enable local preferences to remember progress on this device.

**Spoiler warning** — Files under `site/b` cover the entire series. Opening those files or their diffs bypasses viewing progress. Research is based on secondary sources and may contain errors or incomplete reveal timing.

This repository contains the static viewer distribution. The private research workspace builds and tests the viewer separately. Run `node verify.mjs` in the repository root to check release files, checksums and snapshot boundaries. GitHub Actions deploys only the verified `site/` directory.

The [MIT license](LICENSE) covers project code. Dependency notices are embedded in `site/index.html`. See [data and attribution](DATA-LICENSE.md) for the separate terms covering the research.
