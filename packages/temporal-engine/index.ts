import { scaleLinear } from "d3";
import type { Item, Snapshot } from "../schema/index.ts";
import { indexGraph } from "../knowledge-graph/index.ts";
export function scale(events: Item[], compressed: boolean, width: number) {
	const times = [
		...new Set(
			events.flatMap((n) =>
				n.when ? [Date.parse(n.when.start), Date.parse(n.when.end)] : [],
			),
		),
	].sort((a, b) => a - b);
	const calendar = scaleLinear()
		.domain([times[0] ?? 0, times.at(-1) ?? 1])
		.range([24, width - 40]);
	const rank = scaleLinear()
		.domain([0, Math.max(1, times.length - 1)])
		.range([24, width - 40]);
	return (date?: string) =>
		date
			? compressed
				? rank(times.indexOf(Date.parse(date)))
				: calendar(Date.parse(date))
			: 10;
}
export function calendarOrder(a: Item, b: Item) {
	return (a.when?.start ?? "z").localeCompare(b.when?.start ?? "z");
}
export function journey(data: Snapshot, id: string, graph = indexGraph(data)) {
	const identities = graph.reachable(id, ["identity", "instance"], false);
	const events = new Set(
		[...identities].flatMap((i) =>
			graph.related(i, ["appearance", "involves"]).map((n) => n.item.id),
		),
	);
	const order = new Map(
		data.edges
			.filter((e) => e.kind === "experience" && e.from === id)
			.map((e) => [e.to, e.order]),
	);
	return data.nodes
		.filter((n) => n.kind === "event" && events.has(n.id))
		.sort(
			(a, b) =>
				(order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity) ||
				a.reveal - b.reveal,
		);
}

export function dateLabel(item: Item) {
	if (!item.when) return "Undated";
	const { start, end } = item.when;
	return start === end ? start : `${start} – ${end}`;
}

export function jumpDirection(from: Item, to: Item) {
	if (!from.when || !to.when) return "Date unknown";
	const first = (date: string) => (date.length === 4 ? `${date}-01-01` : date);
	const last = (date: string) => (date.length === 4 ? `${date}-12-31` : date);
	if (last(from.when.end) < first(to.when.start)) return "Forward";
	if (last(to.when.end) < first(from.when.start)) return "Backward";
	return "Same or overlapping dates";
}
export function visibleJumps(
	events: Item[],
	edges: Snapshot["edges"],
	items: Map<string, Item>,
) {
	const ids = new Set(events.map((n) => n.id));
	return edges.flatMap((edge) => {
		if (edge.kind !== "jump" || !ids.has(edge.from) || !ids.has(edge.to))
			return [];
		const from = items.get(edge.from),
			to = items.get(edge.to);
		if (!from || !to) return [];
		const travelers = edge.travelers
			?.map((id) => items.get(id)?.label)
			.join(", ");
		return [{ edge, from, to, travelers, direction: jumpDirection(from, to) }];
	});
}
