import type { Snapshot, Item } from "../../packages/schema/index.ts";
import {
	type indexGraph,
	views,
	networks,
	search,
} from "../../packages/knowledge-graph/index.ts";
import { calendarOrder } from "../../packages/temporal-engine/index.ts";

type Filters = {
	view: string;
	query: string;
	facet: string;
	episode: number;
	bookmarks: string[];
	subject?: string;
	second: string;
};
export function selectView(
	data: Snapshot,
	graph: ReturnType<typeof indexGraph>,
	{ view, query, facet, episode, bookmarks, subject, second }: Filters,
) {
	const hits = query.trim() ? search(data, query) : undefined;
	const facetNode = graph.items.get(facet);
	const focusIds = new Set([
		facet,
		...graph.related(facet).map((r) => r.item.id),
	]);
	if (facetNode?.kind === "location")
		for (const id of graph.reachable(facet, ["contains"]))
			for (const r of graph.related(id, ["at"])) focusIds.add(r.item.id);
	const allowed = (n: Item) =>
		(!facet || focusIds.has(n.id)) &&
		(!hits || hits.has(n.id)) &&
		(!episode ||
			(view === "Gallery" && n.illustrations
				? n.illustrations.some((p) => p.reveal === episode)
				: episode === n.reveal));
	const categories = { ...views };
	if (data.nodes.some((n) => n.kind === "world"))
		categories.Worlds = ["world", "reality", "divergence"];
	const visible = data.nodes.filter(allowed);
	const rows = visible.filter((n) =>
		view === "Gallery"
			? !!n.illustrations
			: view === "Bookmarks"
				? bookmarks.includes(n.id)
				: view === "Search" || categories[view]?.includes(n.kind),
	);
	if (view === "Search" && hits) {
		const term = query.trim().toLowerCase();
		function rank(n: Item) {
			const name = n.label.toLowerCase();
			return name === term
				? 0
				: name.startsWith(term)
					? 1
					: name.includes(term)
						? 2
						: 3;
		}
		rows.sort((a, b) => rank(a) - rank(b));
	}
	if (view === "Timeline") rows.sort(calendarOrder);
	if (view === "Narrative")
		rows.sort(
			(a, b) =>
				a.reveal - b.reveal ||
				(a.position?.order ?? 0) - (b.position?.order ?? 0),
		);
	const times = visible.filter((n) => n.kind === "event").sort(calendarOrder);

	const selected = new Set(rows.map((n) => n.id));
	if (view === "Journeys") {
		selected.clear();
		if (subject) selected.add(subject);
		if (second) selected.add(second);
	}
	const types = networks[view] ?? networks.Causality;
	const edges = data.edges.filter(
		(e) =>
			types.includes(e.kind) &&
			(!episode || e.reveal === episode) &&
			(selected.has(e.from) || selected.has(e.to)) &&
			(!["Objects", "Places"].includes(view) ||
				e.kind !== "contains" ||
				graph.items.get(e.from)?.kind === "location"),
	);
	const linked = new Set(edges.flatMap((e) => [e.from, e.to]));
	const nodes = data.nodes.filter((n) => linked.has(n.id));

	return { categories, allowed, rows, times, nodes, edges };
}
