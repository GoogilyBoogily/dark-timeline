# Viewer and editor audit

This review covered the viewer, local editor, graph and temporal helpers, schema and projection boundaries, export and storage flows, build output and hosting plan. It did not reassess every research claim. The [verification record](verification.md) lists test coverage and limitations.

## Findings and changes

| Area | Finding | Change |
| --- | --- | --- |
| Navigation | A desktop tab could disappear past the right edge after resizing to a phone. | Center the current tab when the strip resizes. Keep the strip horizontally scrollable. |
| Viewer layout | Graph paging controls wrapped across lines. Viewer and editor spacing, text and surfaces diverged. | Keep the pager together, let the selector take a full line at narrow widths and share colors, control styles and table states. |
| Mobile editor | The page overflowed a 320 px viewport by 52 px. The initial graph could show blank nodes at fit scale. | Constrain form fields and grid tracks, and open the editor on labeled direct connections. Full network remains available for arranging nodes. |
| Search | The search box and Search tab handled existing filters differently. | Both start across watched records. Subsequent typing preserves filters set inside Search. Clear filters resets the query and restrictions. |
| Keyboard | A menu could stay over a new episode. Inspector state could follow users into another view. Tour steps could lose focus. | Close menus on outside interaction, Escape or a boundary change. Restore focus on inspector dismissal. Keep Next or Back focused while the action remains available. |
| Research data | Unapplied JSON could be omitted from exports or lost when switching records. A clean import triggered an unnecessary warning. | Track unapplied changes separately, guard competing actions, validate before applying and distinguish imports from new edits. |
| Graph | A self-loop appeared twice in incident lists. Renders rebuilt the graph index. | Register each loop once and reuse one index per snapshot across views and journeys. |
| Offline use | Root-relative requests and fixed path offsets broke project hosting. | Resolve URLs from the viewer base, scope storage and shell cleanup to the project, and test offline reload and rollback alongside unrelated caches. |

## Extension points

- Define view membership and relationship types in `packages/knowledge-graph/index.ts`. Derive filtered rows, graph endpoints and timeline events in `apps/explorer/view-model.ts`. The viewer accepts only a published snapshot.
- Use `apps/explorer/records.tsx` for the record table, inspector and playback. Put new disclosure controls in `menu.tsx` and reuse the design variables in `style.css`. Keep editor-specific spacing in `apps/research-editor/editor.css`.
- Change cache paths in `apps/explorer/storage.ts` and shell handling in `apps/explorer/public/sw.js` together. Exercise both the root viewer and project preview in Playwright. Never add episode bundles to shell precaching.
- For new claims or kinds, validate canonical input and published output, review reveal timing and test exports and search across all boundaries. Keep the unrestricted editor outside the [public release](github-pages.md).

The standalone Claude client reported claude-opus-5-5 for the pre-implementation plan and code reviews. The reviewer read source excerpts. Local builds and browser tests verified the changes separately.
