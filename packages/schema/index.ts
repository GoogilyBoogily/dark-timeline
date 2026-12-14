import { z } from "zod";
export const boundary = z.int().min(0).max(26);
export const episode = boundary.min(1);
const id = z.string().regex(/^[a-f\d]{16}$/);
const text = z.string().trim().min(1);
export const position = z.strictObject({
	episode,
	order: z.int().positive(),
	seconds: z.number().nonnegative().optional(),
});
export const coordinate = z.union([z.iso.date(), z.string().regex(/^\d{4}$/)]);
export const interval = z
	.strictObject({ start: coordinate, end: coordinate })
	.refine((d) => d.start <= d.end);
export const evidence = z.strictObject({
	source: id,
	locator: text,
	seconds: z.number().nonnegative().optional(),
});
export const source = z.strictObject({
	id,
	title: text,
	url: z.url({ protocol: /^https$/ }),
	category: z.enum(["official", "recap", "reference", "fan", "primary"]),
});
export const coverage = z.strictObject({
	episode,
	status: z.enum(["source-limited", "reviewed"]),
	limitations: text,
	sources: z.array(id).min(1),
});
export const status = z.enum([
	"confirmed",
	"strong inference",
	"plausible",
	"disputed",
	"unknown",
	"contradicted",
]);
export const kinds = [
	"episode",
	"scene",
	"event",
	"person",
	"animal",
	"counterpart",
	"instance",
	"world",
	"reality",
	"divergence",
	"object",
	"copy",
	"location",
	"belief",
	"goal",
	"motivation",
	"deception",
	"knowledge",
	"claim",
	"interpretation",
	"mystery",
	"paradox",
	"tour",
	"alias",
	"adjudication",
	"correction",
	"media",
] as const;
export const relations = [
	"contains",
	"depicts",
	"appearance",
	"identity",
	"counterpart",
	"instance",
	"parent",
	"sibling",
	"partner",
	"kin",
	"cause",
	"information",
	"loop",
	"before",
	"experience",
	"jump",
	"departure",
	"arrival",
	"ownership",
	"transfer",
	"custody",
	"copy",
	"at",
	"branch",
	"diverges",
	"exists",
	"superseded",
	"believes",
	"knows",
	"wants",
	"deceives",
	"reveals",
	"contradicts",
	"corrects",
	"explains",
	"step",
	"involves",
] as const;
const base = { id, reveal: episode, status };
const reminder = z.strictObject({
	detail: text,
	episodes: z
		.array(episode)
		.min(1)
		.refine(
			(numbers) => numbers.every((n, i) => i === 0 || n > numbers[i - 1]),
			"Use distinct episodes in order",
		),
});
const briefing = z.strictObject({
	people: reminder,
	events: reminder,
	clues: reminder,
	question: reminder,
});
export type Briefing = z.infer<typeof briefing>;
function validBriefing(n: {
	reveal: number;
	synopsis?: { briefing?: Briefing };
}) {
	const notes = n.synopsis?.briefing;
	return (
		!notes ||
		(n.reveal < 26 &&
			Object.values(notes).every((note) =>
				note.episodes.every((source) => source <= n.reveal),
			))
	);
}
export const synopsis = z.strictObject({
	heading: text,
	story: text,
	takeaway: text,
	briefing: briefing.optional(),
});
const node = z.strictObject({
	synopsis: synopsis.optional(),
	...base,
	kind: z.enum(kinds),
	label: text,
	when: interval.optional(),
	position: position.optional(),
});
const edge = z.strictObject({
	...base,
	from: id,
	portraitYear: z.int().min(1000).max(9999).optional(),
	travelers: z.array(id).min(1).optional(),
	to: id,
	kind: z.enum(relations),
	order: z.int().positive().optional(),
});
const provenance = {
	evidence: z.array(evidence).min(1),
	review: z.enum(["draft", "approved"]),
};
export const record = node
	.extend({
		...provenance,
		revisions: z
			.array(
				z.strictObject({
					reveal: episode,
					label: text.optional(),
					status: status.optional(),
					when: interval.optional(),
					kind: z.enum(kinds).exclude(["media"]).optional(),
					...provenance,
				}),
			)
			.optional(),
		media: z
			.strictObject({
				rights: text,
				file: id,
				mime: z.enum(["image/png", "image/jpeg"]),
			})
			.optional(),
	})
	.refine(
		validBriefing,
		"Briefing must cite only completed episodes before the finale",
	)
	.refine((n) => (n.kind === "media" ? !!n.media : !n.media));
export const link = edge.extend(provenance);
export const archive = z.strictObject({
	nodes: z.array(record),
	edges: z.array(link),
	sources: z.array(source),
	ledger: z.array(coverage),
});
const pictureBoundary = episode.max(13);
const pictureYear = z.int().min(1000).max(9999).optional();
const guideImage = z
	.strictObject({
		asset: z.string().regex(/^(?:[CO]\d{2}|[COT]\d{2}E\d{1,2}(?:-[12])?)$/),
		reveal: pictureBoundary,
		panels: z.union([z.literal(1), z.literal(2), z.literal(3)]),
	})
	.optional();
export const illustrationManifest = z.array(
	z.strictObject({
		id,
		subject: id,
		source: id,
		reveal: pictureBoundary,
		year: pictureYear,
		guide: guideImage,
		rights: z.literal("original illustration"),
		review: z.enum(["draft", "approved"]),
	}),
);
const illustration = z.strictObject({
	reveal: pictureBoundary,
	year: pictureYear,
	guide: guideImage,
	src: z
		.string()
		.max(32800)
		.regex(/^data:image\/webp;base64,UklGR[A-Za-z0-9+/]+={0,2}$/),
});
export type Illustration = z.infer<typeof illustration>;
const citations = { references: z.array(text).min(1) };
export const snapshot = z
	.strictObject({
		boundary,
		nodes: z.array(
			node.extend({
				...citations,
				illustrations: z.array(illustration).min(1).max(12).optional(),
			}),
		),
		edges: z.array(edge.extend(citations)),
	})
	.refine((data) => {
		const ids = new Set(data.nodes.map((n) => n.id));
		return (
			ids.size === data.nodes.length &&
			data.nodes.every(
				(n) =>
					n.reveal <= data.boundary &&
					n.kind !== "media" &&
					(!n.illustrations ||
						(new Set(n.illustrations.map((p) => p.year)).size ===
							n.illustrations.length &&
							n.illustrations.every(
								(image) =>
									image.reveal >= n.reveal &&
									image.reveal <= data.boundary &&
									(!image.guide ||
										(image.guide.reveal >= image.reveal &&
											image.guide.reveal <= data.boundary)) &&
									(image.year === undefined
										? ["object", "copy", "location"]
										: ["person", "instance", "animal"]
									).includes(n.kind),
							))) &&
					(!n.synopsis || n.kind === "episode") &&
					validBriefing(n) &&
					(!n.position || n.position.episode <= n.reveal),
			) &&
			data.edges.every(
				(e) =>
					e.reveal <= data.boundary &&
					ids.has(e.from) &&
					ids.has(e.to) &&
					(e.portraitYear === undefined ||
						(e.kind === "appearance" &&
							data.nodes
								.find((n) => n.id === e.to)
								?.illustrations?.some((p) => p.year === e.portraitYear))) &&
					(e.kind === "jump"
						? !!e.travelers?.every((id) => ids.has(id))
						: e.travelers === undefined),
			)
		);
	}, "Invalid snapshot closure");
export type Archive = z.infer<typeof archive>;
export type Snapshot = z.infer<typeof snapshot>;
export type Item = Snapshot["nodes"][number];
export type Edge = Snapshot["edges"][number];
export const settings = z.strictObject({
	boundary,
	bookmarks: z.array(id),
	compressed: z.boolean(),
	split: z.boolean(),
});
export const backup = settings.extend({ photos: z.boolean().optional() });
export type Settings = z.infer<typeof settings>;
