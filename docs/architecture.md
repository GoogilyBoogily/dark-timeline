# Publication and isolation

The canonical archive is a typed property graph. Nodes describe subjects and assertions. Edges record relationships and dependencies, including valid cycles. Each record carries a reveal boundary, evidence, assessment and editorial state. Scene containment and depiction edges separate presentation from calendar time. Experience order is specific to the subject. Character beliefs and knowledge are assertions attached to the person. Their contents need not be true.

The dataset loader validates references, sequence requirements and reveal order. The compiler selects approved records for each episode independently. Keep the original label and attributes safe at first appearance. Put later details into dated revisions or separate nodes and links. Only approved revisions through the selected boundary contribute public values or references. Don't put later information in an early label. Semantic checks require editorial review.

Canonical IDs are random. Publication uses a versioned namespace to generate stable opaque handles. The namespace is part of the source distribution. It provides stable mapping, not access control. Never regenerate identifiers when updating existing records. The viewer gets reference codes without titles, URLs or research notes. It never loads the compiler or unrestricted archive. The build checks the output file list.

The service worker stores a versioned application shell. Hashed static assets may match independent of the Vary header during offline fallback. Snapshot paths bypass the worker. The viewer requests one boundary with no-store and checks the returned boundary, schema and endpoint closure. Explicit offline saves use a separate cache. Serialized cleanup prevents a pending save from restoring a removed snapshot. The local server only exposes the viewer file allowlist.

## Verification scope

Vitest checks all production bundles and data export isolation, field revisions, malformed inputs, cycles, interval scales and media exclusion. Playwright exercises real production builds. The original feasibility tests remain independent. The browser runs cover Chrome. Automated keyboard and viewport checks provide partial accessibility evidence. Screen readers, other browser engines and formal WCAG 2.2 AA conformance remain unverified.

## Illustrations

The compiler joins approved entries in `data/illustrations/index.json` to visible records. Each entry needs a matching episode source and a unique subject and period. The filename is the first 16 hexadecimal digits of the SHA-256 digest. Use metadata-free 256 × 256 VP8 WebP files up to 24 KiB.

Each snapshot embeds its available illustrations as data URLs. This duplicates bytes across the distribution and keeps each episode independently downloadable, with one cache entry to remove on rollback. The offline gallery needs no external index. The compiler caps each snapshot at 3 MiB. Extending coverage beyond S2E3 requires reviewing the reveal dates and updating the schema limit.

## Online photo references

Photos default on. The viewer checks a path-scoped local opt-out before rendering. An unreadable or invalid value selects illustrations. The photo choice survives progress changes, syncs across tabs and stays out of settings imports and exports. If saving fails, the current tab keeps the choice until reload and shows a warning.

The optional `guide` entry contains an opaque asset code, a separate reveal episode and the number of panels in the source image. The compiler omits the entry until both boundaries are met. The viewer builds URLs only on the pinned guide path and suppresses referrers. Each external image falls back to the embedded illustration if loading fails.

Review the entire source before adding a mapping. Check its character, period and any incidental disclosures. Only use split photos with the target on the right. The browser receives all panels, so gate the entire photo by the latest disclosure. Reject filenames containing combined character codes. Recheck these mappings whenever the guide version changes.

## Before you watch

Each episode record through episode 25 carries four reminders in `synopsis.briefing`. Write them from the perspective of a viewer who has just finished that episode. Cite completed episodes in ascending order and check their evidence and relationships. Avoid selecting clues because of later payoffs.

For target T the viewer reads only the briefing on episode T − 1. The selector stops at the next unwatched episode or the finale. It never requests another snapshot, consults later character names or loads pictures. Episode 1 has a neutral introduction. An old snapshot without a briefing shows a refresh message. Release verification requires all 25 briefings.

JSON includes the structured briefing in the completed episode synopsis. CSV adds a trailing `briefing` column containing JSON. Consumers that rely on an exact column count should accept this additional column.
