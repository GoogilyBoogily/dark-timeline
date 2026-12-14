# Dark Timeline Explorer

**Spoilers** — Repository files, diffs and the research editor contain the whole series. Use the hosted viewer to stay within your progress.

[Open the hosted viewer](https://googilyboogily.github.io/dark-timeline/) or use the local build below.

A local episode-gated viewer and a separate unrestricted research editor. This is a research build. All 26 episodes have records. The scene inventory and reveal audit remain incomplete.

## Browse photos and illustrations

Select a person, object or place to see its picture in the inspector. Click the picture to enlarge it. From a timeline event, click a pictured name to open the viewer without leaving the event. Use the year buttons to compare appearances. Press Escape to return.

For the full collection at your progress, open **People → Gallery**. Filter portraits by year or switch to objects and places. Select a card to inspect its record and compare available years. The episode code marks when the illustration becomes available.

Photos load by default from the [official Netflix guide](https://dark.netflix.io/en). Requests send your IP address and image identifiers to Netflix. For local illustrations only, turn off **Preferences → Show Netflix photos**. You can do this at Episode 0 before any photo requests. This browser remembers the choice separately from progress and bookmarks.

Photo coverage ends at S2E3. A photo can unlock later than its illustration if it contains more information. Unmatched or unavailable photos use labeled illustrations. Offline saves include illustrations only.

## Start the viewer

Open the [hosted viewer](https://googilyboogily.github.io/dark-timeline/) or build from the repository root with Node 24 and pnpm 12.29.0.

```sh
pnpm install --frozen-lockfile
pnpm build
node serve.mjs
```

Open [the local viewer](http://127.0.0.1:5173). Choose the last episode you finished. A new profile starts at Episode 0. The research editor, source files, raw bundles and external links contain unrestricted spoilers. Keep them closed while watching.

- Choose a view, then select a row or graph node. Press Escape or use the close button to dismiss the inspector. On small screens, Options contains the filters and export controls. Arrows in the inspector indicate incoming and outgoing connections. The table supports keyboard selection. Use Focus to limit the display to a subject and its connections. Entering Search starts across all watched records. Set Focus or Revealed in within Search to narrow subsequent queries. Clear filters restores all records.
- Use **⌘ K** or **Ctrl K** for search. Select a record, follow a connection and use Previous record to return. Changing progress clears this history.
- Open **People → Family** to explore relatives by portrait or graph. Select **Explore** for objects, places and causal chains. **Mysteries** separates questions from character perspectives.
- Timeline runs left to right. Choose a year, pick a date or use the left and right arrow keys on an event. Scroll down within busy dates. Year-only entries have no known placement within their year. Undated events come last. The year scale switches between equal and proportional spacing. Event columns stay equally wide for reading.
- Trace a jump shows one route at a time. Select From or To to move between the linked events. Their dates can differ from the exact time of travel. Unknown and overlapping dates have no inferred calendar direction. Row view keeps the full plot with range bars and fixed captions.
- **Catch up → Before you watch** opens a short refresher for the next episode. Pick an earlier episode to prepare for a rewatch. Expand Faces to remember for local portraits and Review earlier episodes for the cited takeaways. Only the Finished button or a change to Last completed advances your progress from this screen. The first episode needs no preparation. Once you finish the series, this mode opens on the finale for a rewatch.
- Choose **Catch up → Episode** or **Season** for recaps. Include earlier episodes starts at the series premiere. Key points only keeps one takeaway per episode. The current season stops at your viewing progress. Changing recap targets leaves progress untouched. If a previously saved snapshot lacks recaps, reconnect and save that episode again.
- Graphs open on direct connections. Use the selector to change the center and the arrows to page through neighbors. Full network supports pan, zoom and Fit. At small scales, select a node to see its label. The connections table covers the full filtered network.
- Journeys separates inferred experience sequences from other appearances. Pick a second person to compare. Find tours and bookmarks under **Saved**. Trace effects lets you follow one direct consequence at a time, revisit an earlier step and choose a different branch. A returning link marks a loop.
- Under Preferences, enable local storage to remember progress, scale, split view and bookmarks. Returning with saved progress opens Catch up. Export settings before clearing browser storage. The backup includes the photo preference. Importing higher progress asks for confirmation.
- Save episode offline stores the selected cumulative snapshot. Save each boundary you need separately. Reopening without persistence starts at zero. Choosing a lower episode removes higher saved bundles. The browser can evict local storage. Install through a supporting browser on localhost or HTTPS.
- JSON, GraphML and CSV include the selected episode snapshot. SVG and PNG show the filtered timeline in row view. Unrestricted JSON asks before loading episode 26. Exports remain on disk after rollback.

## Build and verify

Use Node 24, pnpm 12.29.0 and the installed Biome CLI 2.6.10 for lint. Local Playwright runs use installed Chrome. CI installs Playwright Chromium.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm build
pnpm test
pnpm browser
node serve.mjs
```

The build generates public snapshots before bundling. Tests compare against the production files. The original harness and its nine tests are under feasibility/. To run with Docker, use `docker compose up --build` and visit [localhost](http://127.0.0.1:8080). The viewer build supports a domain root or a project subdirectory. The repository contains unrestricted research and editor source. Pages serves only the viewer. See the [GitHub Pages releases](docs/github-pages.md) for the publication review, staging and rollback plan. Anyone with direct access to the static files can deliberately open later episodes.

## Local research editor

Run `pnpm editor` locally. Open the local URL it prints. The editor immediately reveals the full series. Select a record to explore neighbors. Enter evidence and choose a relationship, select Connect from selected, then choose the target. Edit structured records as JSON and validate before approval. Drafts stay out of published snapshots. Export the archive before leaving. Apply or cancel pending JSON edits before exporting or importing. A clean import replaces the current session after confirmation if you have unexported changes.

To build the viewer from a validated export, run `DARK_ARCHIVE=/path/to/archive.json pnpm build`. The editor still opens the repository dataset. Import the archive there to resume work. Rebuild without the variable to use the split JSON files again.

Read [coverage](research/README.md), [architecture](docs/architecture.md), [data terms](DATA-LICENSE.md) and [media terms](MEDIA-RIGHTS.md) before distributing anything.
