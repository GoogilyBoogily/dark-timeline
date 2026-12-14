import type { Snapshot, Edge, Item } from "../schema/index.ts";
export function indexGraph(data: Snapshot) {
	const items = new Map(data.nodes.map((n) => [n.id, n]));
	const incident = new Map(data.nodes.map((n) => [n.id, [] as Edge[]]));
	for (const edge of data.edges) {
		incident.get(edge.from)?.push(edge);
		if (edge.from !== edge.to) incident.get(edge.to)?.push(edge);
	}
	function related(id: string, kinds?: string[], directed = false) {
		return (incident.get(id) ?? [])
			.filter(
				(e) =>
					(!kinds || kinds.includes(e.kind)) && (!directed || e.from === id),
			)
			.sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
			.map((e) => ({
				edge: e,
				item: items.get(e.from === id ? e.to : e.from) as Item,
			}));
	}
	function reachable(start: string, kinds: string[], directed = true) {
		const visited = new Set<string>();
		const pending = [start];
		while (pending.length) {
			const current = pending.pop();
			if (!current || visited.has(current)) continue;
			visited.add(current);
			for (const { item } of related(current, kinds, directed))
				pending.push(item.id);
		}
		return visited;
	}
	return { items, related, reachable };
}
export const people = ["person", "instance", "alias", "counterpart"];
export const views: Record<string, string[]> = {
	Timeline: ["event"],
	Synopsis: ["episode"],
	Gallery: [],
	Narrative: ["event", "scene", "episode"],
	Journeys: people,
	Family: people,
	Causality: ["event", "paradox"],
	Objects: ["object", "copy"],
	Places: ["location"],
	Perspectives: ["belief", "motivation", "knowledge", "goal", "deception"],
	Mysteries: ["mystery", "interpretation", "adjudication"],
	Tours: ["tour"],
	Bookmarks: [],
	Search: [],
};
export const networks: Record<string, string[]> = {
	Family: ["parent", "partner", "kin", "sibling", "identity", "counterpart"],
	Causality: ["cause", "information", "loop", "jump", "before"],
	Objects: ["involves", "transfer", "copy", "ownership", "custody", "jump"],
	Places: ["at", "contains"],
	Worlds: ["branch", "diverges", "superseded", "exists", "counterpart"],
	Journeys: ["identity", "appearance", "jump", "before"],
};
export function search(data: Snapshot, query: string) {
	const term = query.trim().toLowerCase();
	const hits = new Set(
		data.nodes
			.filter((n) =>
				[
					n.label,
					n.synopsis?.heading,
					n.synopsis?.story,
					n.synopsis?.takeaway,
					...Object.values(n.synopsis?.briefing ?? {}).map(
						(note) => note.detail,
					),
					n.kind,
					n.status,
					n.when?.start,
					n.when?.end,
					...n.references,
				]
					.join(" ")
					.toLowerCase()
					.includes(term),
			)
			.map((n) => n.id),
	);
	if (term)
		for (const edge of data.edges)
			if (
				[edge.kind, edge.status, ...edge.references]
					.join(" ")
					.toLowerCase()
					.includes(term)
			) {
				hits.add(edge.from);
				hits.add(edge.to);
			}
	return hits;
}

export function relationship(edge: Edge, center: string) {
	const pair: Partial<Record<Edge["kind"], [string, string]>> = {
		identity: ["same identity", "same identity"],
		kin: ["relative", "relative"],
		deceives: ["deceives", "deceived by"],
		reveals: ["reveals", "revealed by"],
		contradicts: ["contradicts", "contradicted by"],
		corrects: ["corrects", "corrected by"],
		sibling: ["sibling", "sibling"],
		counterpart: ["counterpart", "counterpart"],
		partner: ["partner", "partner"],
		copy: ["copy", "copy"],
		knows: ["knows", "known by"],
		wants: ["wants", "goal of"],
		believes: ["believes", "belief of"],
		explains: ["explains", "explained by"],
		parent: ["child", "parent"],
		cause: ["effect", "cause"],
		information: ["informed by this", "source"],
		contains: ["inside", "contains"],
		at: ["location", "happened here"],
		jump: ["arrival", "departure"],
		appearance: ["participant", "appears here"],
		involves: ["involved", "appears here"],
		custody: ["held item", "holder"],
		transfer: ["transferred item", "transferred by"],
		before: ["later", "earlier"],
		exists: ["setting", "occurs here"],
		branch: ["branch", "origin"],
	};
	return (
		pair[edge.kind]?.[edge.from === center ? 0 : 1] ??
		`${edge.from === center ? "→" : "←"} ${edge.kind}`
	);
}
