import { archive, type Archive } from "../schema/index.ts";
export function validate(input: unknown): Archive {
	const data = archive.parse(input);
	const ids = new Set<string>();
	const sources = new Set(data.sources.map((s) => s.id));
	const nodes = new Map(data.nodes.map((n) => [n.id, n]));
	if (
		data.ledger.length !== 26 ||
		new Set(data.ledger.map((c) => c.episode)).size !== 26
	)
		throw Error("Expected one coverage record per episode");
	for (const row of data.ledger)
		if (row.sources.some((id) => !sources.has(id)))
			throw Error("Unknown coverage source");
	for (const item of [...data.sources, ...data.nodes, ...data.edges]) {
		if (ids.has(item.id)) throw Error(`Duplicate ${item.id}`);
		ids.add(item.id);
		if (!("evidence" in item)) continue;
		if (item.evidence.some((e) => !sources.has(e.source)))
			throw Error(`Missing evidence source ${item.id}`);
		if ("synopsis" in item && item.synopsis && item.kind !== "episode")
			throw Error("A synopsis must belong to an episode");
		if ("revisions" in item) {
			let previous = item.reveal;
			for (const revision of item.revisions ?? []) {
				if (
					revision.reveal <= previous ||
					revision.evidence.some((e) => !sources.has(e.source))
				)
					throw Error(`Invalid revision ${item.id}`);
				previous = revision.reveal;
			}
		}
		if ("from" in item) {
			if (
				item.portraitYear !== undefined &&
				(item.kind !== "appearance" || nodes.get(item.from)?.kind !== "event")
			)
				throw Error("Portrait requires an event appearance");
			if (["experience", "step"].includes(item.kind) && !item.order)
				throw Error("Missing sequence order");
			if ((item.kind === "jump") !== !!item.travelers)
				throw Error("Only jumps require travelers");
			for (const traveler of item.travelers ?? []) {
				if (
					!["person", "counterpart", "instance", "animal", "alias"].includes(
						nodes.get(traveler)?.kind ?? "",
					)
				)
					throw Error("Invalid traveler");
			}
			for (const id of [item.from, item.to, ...(item.travelers ?? [])]) {
				const target = nodes.get(id);
				if (
					!target ||
					target.reveal > item.reveal ||
					(item.review === "approved" && target.review === "draft")
				)
					throw Error(`Unpublished endpoint ${item.id}`);
			}
			const a = nodes.get(item.from)?.kind,
				b = nodes.get(item.to)?.kind;
			if (item.kind === "jump" && (a !== "event" || b !== "event"))
				throw Error("Travel requires two events");
			if (item.kind === "step" && a !== "tour")
				throw Error("Step requires a tour");
			if (item.kind === "depicts" && (a !== "scene" || b !== "event"))
				throw Error("Invalid depiction");
			if (item.kind === "experience" && b !== "event")
				throw Error("Experience requires an event");
		} else if (item.position && item.position.episode > item.reveal)
			throw Error(`Premature position ${item.id}`);
	}
	return data;
}
