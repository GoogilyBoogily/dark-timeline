# Publication and isolation

The canonical archive is a typed property graph. Nodes describe subjects and assertions. Edges record relationships and dependencies, including valid cycles. Each record carries a reveal boundary, evidence, assessment and editorial state. Scene containment and depiction edges separate presentation from calendar time. Experience order is specific to the subject. Character beliefs and knowledge are assertions attached to the person. Their contents need not be true.

The dataset loader validates references, sequence requirements and reveal order. The compiler selects approved records for each episode independently. Keep the original label and attributes safe at first appearance. Put later details into dated revisions or separate nodes and links. Only approved revisions through the selected boundary contribute public values or references. Don't put later information in an early label. Semantic checks require editorial review.

Canonical IDs are random. Publication uses a versioned namespace to generate stable opaque handles. The namespace is part of the source distribution. It provides stable mapping, not access control. Never regenerate identifiers when updating existing records. The viewer gets reference codes without titles, URLs or research notes. It never loads the compiler or unrestricted archive. The build checks the output file list.

The service worker stores a versioned application shell. The build lists additional JavaScript and CSS assets in offline-asset metadata. Installation caches the graph module so a first visit to Family works offline. The browser defers parsing and running that module until a graph opens. The worker serves validated, content-hashed assets from its versioned cache first, ignoring Vary for these assets. It checks each shell response before caching it. Snapshot paths bypass the worker. The viewer requests one boundary with no-store and checks the returned boundary, schema and endpoint closure. Explicit offline saves use a separate cache. Serialized cleanup prevents a pending save from restoring a removed snapshot. The local server only exposes the viewer file allowlist.

A successful response can still be empty. For an empty episode or shell file, the viewer or worker retries only the same URL with `Range: bytes=0-`. It accepts a nonempty 200 or a 206 that covers the complete file. The worker converts a complete 206 to a cacheable 200. If the graph module lacks its component export, the viewer keeps the progress selector and connections table available.

## Verification scope

Vitest checks all production bundles and data export isolation, field revisions, malformed inputs, cycles, interval scales and media exclusion. Playwright exercises real production builds. The original feasibility tests remain independent. The browser runs cover Chrome. Automated keyboard and viewport checks provide partial accessibility evidence. Screen readers, other browser engines and formal WCAG 2.2 AA conformance remain unverified.

## Illustrations

The compiler joins approved entries in `data/illustrations/index.json` to visible records. Each entry needs a matching episode source and a unique subject and period. The filename is the first 16 hexadecimal digits of the SHA-256 digest. Use metadata-free 256 × 256 VP8 WebP files up to 24 KiB.

Each snapshot embeds its available illustrations as data URLs. This duplicates bytes across the distribution and keeps each episode independently downloadable, with one cache entry to remove on rollback. The offline gallery needs no external index. The compiler caps each snapshot at 3 MiB. Extending coverage beyond S2E3 requires reviewing the reveal dates and updating the schema limit.

## Online photo references

Photos default on. The viewer checks a path-scoped local opt-out before rendering. An unreadable or invalid value selects illustrations. The photo choice survives progress changes, syncs across tabs and travels with settings backups. Older files without a photo preference leave the current choice unchanged. If saving fails, the current tab keeps the choice until reload and shows a warning.

The optional `guide` entry contains an opaque asset code, a separate reveal episode and the number of panels in the source image. The compiler omits the entry until both boundaries are met. The viewer builds URLs only on the pinned guide path and suppresses referrers. Each external image falls back to the embedded illustration if loading fails.

Review the entire source before adding a mapping. Check its character, period and any incidental disclosures. Only use split photos with the target on the right. The browser receives all panels, so gate the entire photo by the latest disclosure. Reject filenames containing combined character codes. Recheck these mappings whenever the guide version changes.

## Before you watch

Each episode record through episode 25 carries four reminders in `synopsis.briefing`. Write them from the perspective of a viewer who has just finished that episode. Cite completed episodes in ascending order and check their evidence and relationships. Avoid selecting clues because of later payoffs.

For target T the viewer uses the briefing on episode T − 1. Expanding the citations shows takeaways from the cited earlier episodes. The portrait drawer matches complete names in the reminders to already introduced people and restricts local illustrations to reveals before T. The selector stops at the next unwatched episode or the finale. Changing the target makes no requests for snapshots or external photos. Episode 1 has a neutral introduction. An old snapshot without a briefing shows a refresh message. Release verification requires all 25 briefings.

JSON includes the structured briefing in the completed episode synopsis. CSV adds a trailing `briefing` column containing JSON. Consumers that rely on an exact column count should accept this additional column.


## Viewer state

The viewer keeps the selected section while changing progress. A new snapshot remounts the explorer, clearing its search, graph selection, recent records and timeline position. A remembered rollback takes precedence over stale changes from another tab. Advancing in another tab does not automatically reveal more in this one.

Each appearance can reference a portrait year. The year identifies an available illustration period and can differ from the event date. The compiler omits the hint until that illustration is visible. Missing hints leave the default portrait selected. These matches are editorial choices, including adjacent-year matches and traveler exceptions.
