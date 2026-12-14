# Verification record

Local run with Node 24 and Chrome on macOS.

- Biome lint, TypeScript checking, Vite builds for both apps, and the Docker Compose image build passed.
- Vitest passed 40 tests. All nine original harness tests passed. Playwright passed 23 tests in 1.3 minutes.
- For the 26 consecutive selections in the last Chrome run, elapsed time from selection to expected table row count ranged from 49 to 407 ms. Import of a synthetic 1,000-node, 999-edge editor graph through the table and two animation frames took 547 ms. These are single-run timings. They do not measure sustained frame rate or establish a performance guarantee.
- Viewer JavaScript was 825.70 kB uncompressed, 261.62 kB gzip. Editor JavaScript was 1,544.48 kB uncompressed, 332.50 kB gzip. Vite warned about both chunk sizes.
- All boundaries received structural and export checks. The browser test inspected requests, saved cache paths, the family connections table, visible search rows and downloaded JSON, SVG and PNG files. The PNG assertion checks signature and rendered dimensions. CSV and GraphML content checks run in Vitest.
- Independent reviews used the standalone Claude client. The reported model was claude-opus-5-5 for architecture, code and episode review. Research review used episode summaries and reviewer recall. Dates alone did not justify moving disclosures between episodes. Recap checks supported retaining several apparent outliers. Corrections included a duplicate travel edge, ambiguous traveler attribution and an early object disclosure.
- The inventory has 274 events, 273 scene records, 38 travel edges and nine tours. These are counts of records in the build. No denominator for complete coverage is known.
- No full primary-source watch-through or independent accessibility audit was performed. See research/README.md for limits.


## Gallery

The browser tests exercise opening pictures from events and records, returning focus after Escape, synchronizing year changes on mobile and removing later portraits after rollback.

Playwright decoded 68 portraits, 20 object illustrations and 25 place illustrations at S2E3. It checked the inspector year controls, rollback and image network requests. Vitest compared each snapshot against the set of illustrations within its boundary. These checks verify the configured release dates. They cannot establish that every visual detail matches an episode.

Chrome loaded 90 online references by default at S2E3, including 66 portraits, 11 objects and 13 places. The illustration-only test checks for zero external photo requests. Playwright simulates host failure in CI. Vitest checks mappings at all 27 boundaries. Independent review of the photo code diff used standalone Claude Opus 5.5. Visual source matching remains a manual judgment.

## S2E3 visual review

Playwright captured the selected episode at desktop and phone widths. The row view regression test checks all 138 event captions and 11 jump paths at widths of 320, 390, 768, 1024, 1280 and 1440 CSS pixels. It also exercises horizontal zoom, keyboard dismissal, focus restoration and direct and full graph controls. Standalone Claude Opus 5.5 reviewed the layout plan and implementation.

The full network can still contain intersecting paths. Fit prioritizes the overall shape and hides labels below a readable scale. Select a node or zoom in to read it. On narrow phones the navigation strip scrolls sideways and the center selector can clip a long title. The graph displays the full title.


## Horizontal timeline and synopsis

The default view groups events into date columns. Playwright checks whole column widths, year label separation, calendar navigation, both directions of travel, undated endpoints and filtering at S2E3. The keyboard test now activates the default event card. The existing caption and path checks open Row view explicitly. Image exports retain the full row plot and the original export checks.

Recap tests check the selected episode, season, cumulative range, brief mode, missing episode recovery and network isolation. The distribution suite checks each synopsis against all 27 boundaries. A separate local Playwright run checked cumulative and season counts at each watched boundary and navigated both ends of 38 jumps at 390 and 1360 pixels. Each destination card received focus within the visible area. The independent standalone Claude reviewer reported claude-opus-5-5 for planning, synopsis and code review. Episode review relied on recall and was checked against available secondary evidence. Automated tests cannot verify narrative accuracy.

## Before you watch

The release includes 25 briefings with four cited reminders each and a neutral introduction for the premiere. Playwright checks every target, next-episode limits, progress rollback, rewatch text, narrow screens and old snapshots. An offline Chrome run navigated all 14 choices available at S2E3 with zero additional requests after opening Synopsis.

Standalone Claude Opus 5.5 reviewed the plan, code diff and text against the cumulative episode summaries. Review led to less leading questions and narrower claims. The full cited recaps confirmed two family relationships omitted from the short summaries. The review did not include direct episode playback.

## Code and UX review

The [audit](audit.md) covers the viewer, editor and deployment boundary. Playwright captured 64 screens across widths of 320, 390, 900 and 1280 pixels. At each width the capture pass measured document overflow for the opening screen, 13 viewer tabs at S2E3, preferences and the editor. The editor overflow at 320 pixels went from 52 pixels to zero. Selected screenshots received a visual review. A separate resize check exposed a clipped active tab, now covered by a regression test.

The browser suite also exercises menu dismissal, focus restoration, keyboard playback, combined search filters, pending editor changes and clean imports. A local project-path preview verifies relative URLs, separate settings and caches, offline restart and rollback. It does not simulate the Pages CDN. See the [release procedure](github-pages.md).

## Public deployment

The Pages verifier accepted 33 files and rejected eight isolated negative fixtures covering missing, additional, linked or modified files and invalid snapshots. Both manual and push-triggered deployments passed on GitHub. Live Playwright checks exercised first load, exact episode requests, the worker scope, jump navigation, recap, search, offline restart and rollback. All 33 live files matched the release checksums. Pages returned Cache-Control max-age=600 on the index and the episode-zero file. The viewer requests bundles with no-store and updates explicit offline saves on demand. Static responses can remain cached at the host.

The standalone Claude client reported claude-opus-5-5 for both release plan and code reviews. The release and workflow commits were signed by GitHub. The initial README-only commit was unsigned. No local signing configuration was changed.
