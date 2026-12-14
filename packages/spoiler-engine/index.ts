import { illustrationsAt } from "./illustrations.ts";
import { createHmac } from "node:crypto";
import { type Archive, snapshot, boundary } from "../schema/index.ts";
export function project(data: Archive, limit: number, key: string) {
	boundary.parse(limit);
	const artwork = illustrationsAt(data, limit);
	const publicId = (id: string) =>
		createHmac("sha256", key).update(id).digest("hex").slice(0, 16);
	const visible = (
		record: Archive["nodes"][number] | Archive["edges"][number],
	) =>
		record.review === "approved" &&
		record.reveal <= limit &&
		record.kind !== "media";
	const included = data.nodes.filter(visible).map((n) => {
		const result = { ...n };
		for (const revision of n.revisions ?? []) {
			if (revision.review !== "approved" || revision.reveal > limit) continue;
			result.label = revision.label ?? result.label;
			result.kind = revision.kind ?? result.kind;
			result.status = revision.status ?? result.status;
			result.when = revision.when ?? result.when;
			result.evidence = [...result.evidence, ...revision.evidence];
		}
		return result;
	});
	const ids = new Set(included.map((n) => n.id));
	function common(item: Archive["nodes"][number] | Archive["edges"][number]) {
		return {
			id: publicId(item.id),
			reveal: item.reveal,
			status: item.status,
			references: item.evidence.map(
				(e) =>
					"Reference " +
					publicId(e.source).slice(0, 6) +
					(e.seconds === undefined ? "" : ` · ${e.seconds}s`),
			),
		};
	}
	const edges = data.edges.filter(
		(e) => visible(e) && ids.has(e.from) && ids.has(e.to),
	);
	return snapshot.parse({
		boundary: limit,
		nodes: included.map((n) => ({
			...common(n),
			label: n.label,
			illustrations: artwork.get(n.id),
			synopsis: n.synopsis,
			kind: n.kind,
			position: n.position,
			when: n.when,
		})),
		edges: edges.map((e) => ({
			...common(e),
			kind: e.kind,
			from: publicId(e.from),
			to: publicId(e.to),
			portraitYear: artwork.get(e.to)?.some((p) => p.year === e.portraitYear)
				? e.portraitYear
				: undefined,
			travelers: e.travelers?.map(publicId),
			order:
				e.kind === "experience"
					? edges.filter(
							(other) =>
								other.kind === "experience" &&
								other.from === e.from &&
								(other.order ?? 0) < (e.order ?? 0),
						).length + 1
					: e.order,
		})),
	});
}
