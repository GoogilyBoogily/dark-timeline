# Publication and isolation

The canonical archive is a typed property graph. Nodes describe subjects and assertions. Edges record relationships and dependencies, including valid cycles. Each record carries a reveal boundary, evidence, assessment and editorial state. Scene containment and depiction edges separate presentation from calendar time. Experience order is specific to the subject. Character beliefs and knowledge are assertions attached to the person. Their contents need not be true.

The dataset loader validates references, sequence requirements and reveal order. The compiler selects approved records for each episode independently. Keep the original label and attributes safe at first appearance. Put later details into dated revisions or separate nodes and links. Only approved revisions through the selected boundary contribute public values or references. Don't put later information in an early label. Semantic checks require editorial review.

Canonical IDs are random. Publication uses a versioned namespace to generate stable opaque handles. The namespace is part of the source distribution. It provides stable mapping, not access control. Never regenerate identifiers when updating existing records. The viewer gets reference codes without titles, URLs or research notes. It never loads the compiler or unrestricted archive. The build checks the output file list.

The service worker stores a versioned application shell. Hashed static assets may match independent of the Vary header during offline fallback. Snapshot paths bypass the worker. The viewer requests one boundary with no-store and checks the returned boundary, schema and endpoint closure. Explicit offline saves use a separate cache. Serialized cleanup prevents a pending save from restoring a removed snapshot. The local server only exposes the viewer file allowlist.

## Verification scope

Vitest checks all production bundles and data export isolation, field revisions, malformed inputs, cycles, interval scales and media exclusion. Playwright exercises real production builds. The original feasibility tests remain independent. The browser runs cover Chrome. Automated keyboard and viewport checks provide partial accessibility evidence. Screen readers, other browser engines and formal WCAG 2.2 AA conformance remain unverified.

## Illustrations

The compiler joins approved entries in `data/illustrations/index.json` to visible records. Each entry needs a matching episode source and a unique subject and period. The filename is the first 16 hexadecimal digits of the SHA-256 digest. Use metadata-free 256 × 256 VP8 WebP files up to 24 KiB.

Each snapshot embeds its available images as data URLs. This duplicates bytes across the distribution and keeps each episode independently downloadable, with one cache entry to remove on rollback. No separate gallery index, image URL or artwork request can reveal a later appearance. The compiler caps each snapshot at 3 MiB. Extending coverage beyond S2E3 requires reviewing the reveal dates and updating the schema limit.
