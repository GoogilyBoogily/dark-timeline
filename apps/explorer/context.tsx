import type { Item, Edge } from "../../packages/schema/index.ts";
import {
	type indexGraph,
	networks,
	relationship,
} from "../../packages/knowledge-graph/index.ts";
import { episodeCode } from "../../packages/temporal-engine/episodes.ts";
import { Thumbnail } from "./gallery.tsx";
type Graph = ReturnType<typeof indexGraph>;
type Context = { graph: Graph; pick: (id: string, year?: number) => void };
type Subject = Context & { person: Item };

export function Relatives({
	graph,
	person,
	pick,
	edges,
}: Subject & { edges?: Edge[] }) {
	const links = graph
		.related(person.id, networks.Family)
		.filter(({ edge }) => !edges || edges.includes(edge));
	if (!links.length) return null;
	const groups = new Map<string, typeof links>();
	for (const link of links) {
		const role = relationship(link.edge, person.id);
		groups.set(role, [...(groups.get(role) ?? []), link]);
	}
	const roles = [
		"parent",
		...[...groups.keys()].filter((role) => !["parent", "child"].includes(role)),
		"child",
	];
	return (
		<fieldset className="kin" aria-label={`Connections of ${person.label}`}>
			{roles.map(
				(role) =>
					groups.has(role) && (
						<div key={role}>
							<small>{role}</small>
							{groups.get(role)?.map(({ item, edge }) => (
								<button
									type="button"
									key={edge.id}
									title={`${item.label} · ${edge.status} · ${episodeCode(edge.reveal)}`}
									onClick={() => pick(item.id)}
								>
									<Thumbnail item={item} />
									{item.label}
								</button>
							))}
						</div>
					),
			)}
		</fieldset>
	);
}
export function Profile({ graph, person, pick }: Subject) {
	const events = graph
		.related(person.id, ["appearance"])
		.map((r) => r.item)
		.filter((n) => n.kind === "event")
		.sort(
			(a, b) =>
				a.reveal - b.reveal ||
				(a.position?.order ?? 0) - (b.position?.order ?? 0),
		);
	const latest = events.at(-1);
	const locations = latest
		? graph.related(latest.id, ["at"]).map((r) => r.item.label)
		: [];
	const views = graph.related(
		person.id,
		["believes", "knows", "wants", "deceives"],
		true,
	);
	return (
		<div className="profile">
			{latest && (
				<>
					<small>
						Latest recorded appearance · {episodeCode(latest.reveal)}
					</small>
					<button type="button" onClick={() => pick(latest.id)}>
						{latest.label}
						{locations.length > 0 && ` · ${locations.join(", ")}`}
					</button>
				</>
			)}
			<Relatives graph={graph} person={person} pick={pick} />
			{views.map(({ item, edge }) => (
				<div key={edge.id}>
					<small>
						{edge.kind} · {episodeCode(edge.reveal)}
					</small>
					<button type="button" onClick={() => pick(item.id)}>
						{item.label}
					</button>
				</div>
			))}
		</div>
	);
}
export function answered(graph: Graph, id: string) {
	return graph
		.related(id, ["explains"])
		.some(({ item }) => item.kind === "event");
}
export function Questions({ graph, pick, rows }: Context & { rows: Item[] }) {
	const questions = rows.filter((n) => n.kind === "mystery");
	const linked = new Set<string>();
	const cards = questions.map((n) => {
		const answers = graph
			.related(n.id, ["explains"])
			.filter(({ item }) => item.kind === "event" || rows.includes(item));
		const resolved = answered(graph, n.id);
		return (
			<details key={n.id} open={!resolved} className="question">
				<summary>
					{n.label}{" "}
					<small>
						{resolved ? "Answer available" : "Open"} · {episodeCode(n.reveal)}
					</small>
				</summary>
				<button type="button" onClick={() => pick(n.id)}>
					Inspect question
				</button>
				{answers.map(({ item, edge }) => {
					linked.add(item.id);
					const conflicts = graph.related(item.id, ["contradicts"]);
					return (
						<div key={edge.id}>
							<small>
								{item.kind === "event" ? "Explanation" : "Interpretation"} ·{" "}
								{item.status} · {episodeCode(edge.reveal)}
							</small>
							<button type="button" onClick={() => pick(item.id)}>
								{item.label}
							</button>
							{conflicts.map((r) => (
								<button
									key={r.edge.id}
									type="button"
									onClick={() => pick(r.item.id)}
								>
									Conflicting evidence · {r.item.label}
								</button>
							))}
						</div>
					);
				})}
			</details>
		);
	});
	return (
		<>
			{cards}
			{rows
				.filter((n) => n.kind !== "mystery" && !linked.has(n.id))
				.map((n) => (
					<div className="question" key={n.id}>
						<small>
							{n.kind} · {n.status} · {episodeCode(n.reveal)}
						</small>
						<button type="button" onClick={() => pick(n.id)}>
							{n.label}
						</button>
					</div>
				))}
		</>
	);
}
