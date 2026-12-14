import { Profile, answered } from "./context.tsx";
import { Thumbnail, Artwork, PictureLink } from "./gallery.tsx";
import { useState, useRef, useEffect } from "react";
import type { Item, Settings } from "../../packages/schema/index.ts";
import { episodeCode as code } from "../../packages/temporal-engine/episodes.ts";
import {
	dateLabel,
	calendarOrder,
} from "../../packages/temporal-engine/index.ts";
import {
	type indexGraph,
	relationship,
	people,
} from "../../packages/knowledge-graph/index.ts";
export function Records({
	items,
	active,
	pick,
}: {
	items: Item[];
	active: string;
	pick: (id: string, year?: number) => void;
}) {
	const dated = items.some((n) => n.when);
	return (
		<table className="records">
			<thead>
				<tr>
					<th>Reveal</th>
					<th>Record</th>
					{dated && <th>Calendar</th>}
				</tr>
			</thead>
			<tbody>
				{items.map((n) => (
					<tr key={n.id} data-selected={active === n.id}>
						<td>{code(n.reveal)}</td>
						<td>
							<button
								type="button"
								aria-current={active === n.id ? true : undefined}
								onClick={() => pick(n.id)}
							>
								<Thumbnail item={n} />
								{n.label}
							</button>
							<small>{n.kind}</small>
						</td>
						{dated && <td>{dateLabel(n)}</td>}
					</tr>
				))}
			</tbody>
		</table>
	);
}
type InspectorProps = {
	history: React.ReactNode;
	chooseYear: (year?: number) => void;
	year?: number;
	item: Item;
	graph: ReturnType<typeof indexGraph>;
	prefs: Settings;
	set: (s: Settings) => void;
	pick: (id: string, year?: number) => void;
	close: () => void;
	seeFamily?: (id: string) => void;
	seeJourney: (id: string) => void;
	allowed: (n: Item) => boolean;
};
export function Inspector({
	item: n,
	history,
	chooseYear,
	year,
	graph,
	prefs,
	set,
	pick,
	close,
	seeFamily,
	seeJourney,
	allowed,
}: InspectorProps) {
	const active = n.id;
	const marked = prefs.bookmarks.includes(active);
	const [track, play] = useState<string[]>([]);
	const [step, move] = useState(0);
	const direction = useRef(1);
	const [trail, trace] = useState<string[]>([]);
	const tracing = trail.at(-1) === active;
	const effects = graph
		.related(active, ["cause", "information", "loop"], true)
		.filter((r) => allowed(r.item));
	function follow(path: string[]) {
		trace(path);
		pick(path[path.length - 1]);
	}

	function start(ids: string[]) {
		direction.current = 1;
		if (!ids.length) return;
		play(ids);
		move(0);
		pick(ids[0]);
	}
	useEffect(() => {
		if (track.length && track[step] !== active) play([]);
		if (trail.length && !tracing) trace([]);
	}, [active, track, step, trail, tracing]);
	const panel = useRef<HTMLElement>(null);
	useEffect(() => {
		const current = panel.current;
		if (!current || document.activeElement instanceof HTMLSelectElement) return;
		const control =
			track[step] === active
				? current.querySelector<HTMLButtonElement>(
						`[data-step="${direction.current}"]:enabled`,
					)
				: null;
		if (control) {
			control.focus({ preventScroll: true });
			if (control.offsetTop + control.offsetHeight > current.clientHeight)
				current.scrollTop = control.offsetTop - current.clientHeight / 2;
		} else current.focus({ preventScroll: true });
	}, [active, step, track]);
	const related = graph.related(n.id);
	const details = related.filter((r) => r.edge.kind !== "experience");
	const pictured =
		n.kind === "event"
			? [
					...new Set(
						related.map((r) => r.item).filter((item) => item.illustrations),
					),
				]
			: [];
	return (
		<aside
			className="inspector"
			key={n.id}
			ref={panel}
			tabIndex={-1}
			aria-label="Record details"
		>
			<button
				type="button"
				className="dismiss"
				onClick={close}
				aria-label="Close inspector"
			>
				×
			</button>
			<small>
				{n.kind} / {code(n.reveal)}
			</small>
			{history}
			<h2 aria-live="polite">{n.label}</h2>
			<Artwork choose={chooseYear} item={n} year={year} />
			{!n.illustrations &&
				[...people, "location", "object", "copy", "animal"].includes(
					n.kind,
				) && <p>No picture available at this progress.</p>}
			{pictured.length > 0 && (
				<div className="event-pictures">
					{pictured.map((item) => (
						<PictureLink
							key={item.id}
							item={item}
							initialYear={
								related.find(
									(r) => r.item.id === item.id && r.edge.kind === "appearance",
								)?.edge.portraitYear
							}
						/>
					))}
				</div>
			)}
			{n.synopsis && (
				<>
					<h3>{n.synopsis.heading}</h3>
					<p>{n.synopsis.story}</p>
					<p>{n.synopsis.takeaway}</p>
				</>
			)}
			<p>
				{n.when ? dateLabel(n) : "Record"} · {n.status}
			</p>
			<p>{n.references.join(" · ")}</p>
			<button
				type="button"
				onClick={() =>
					set({
						...prefs,
						bookmarks: marked
							? prefs.bookmarks.filter((b) => b !== active)
							: [...prefs.bookmarks, active],
					})
				}
			>
				{marked ? "Remove bookmark" : "Bookmark"}
			</button>
			{n.kind === "tour" && (
				<button
					type="button"
					onClick={() =>
						start(graph.related(n.id, ["step"]).map((r) => r.item.id))
					}
				>
					Start tour
				</button>
			)}
			{effects.length > 0 && !tracing && (
				<button
					type="button"
					onClick={() => {
						play([]);
						trace([active]);
					}}
				>
					Trace effects
				</button>
			)}
			{tracing && (
				<section className="effects">
					<h3>Cause and effect</h3>
					{trail.slice(0, -1).map((id, i) => (
						<button
							key={id}
							type="button"
							onClick={() => follow(trail.slice(0, i + 1))}
						>
							↶ {graph.items.get(id)?.label}
						</button>
					))}
					{!effects.length && <p>No further recorded effects in this view.</p>}
					{effects.map(({ edge, item }) => {
						const loop = trail.indexOf(item.id);
						return (
							<button
								key={edge.id}
								type="button"
								onClick={() =>
									follow(
										loop < 0 ? [...trail, item.id] : trail.slice(0, loop + 1),
									)
								}
							>
								<small>
									{loop >= 0
										? "Cycle · return"
										: edge.kind === "information"
											? "Informs"
											: edge.kind === "loop"
												? "Loop"
												: "Leads to"}{" "}
									· {edge.status} · {code(edge.reveal)}
								</small>
								{item.label}
							</button>
						);
					})}
					<button type="button" onClick={() => trace([])}>
						End trace
					</button>
				</section>
			)}
			{people.includes(n.kind) && (
				<>
					<button
						type="button"
						onClick={() => {
							seeJourney(n.id);
						}}
					>
						See journey
					</button>
					{seeFamily &&
						graph.related(n.id, [
							"kin",
							"sibling",
							"partner",
							"parent",
							"identity",
							"counterpart",
						]).length > 0 && (
							<button type="button" onClick={() => seeFamily(n.id)}>
								See family
							</button>
						)}
					<Profile person={n} graph={graph} pick={pick} />
				</>
			)}
			{track.length > 0 && (
				<div className="tools">
					{[-1, 1].map((delta) => (
						<button
							type="button"
							key={delta}
							data-step={delta}
							disabled={!track[step + delta]}
							onClick={() => {
								direction.current = delta;
								move(step + delta);
								pick(track[step + delta]);
							}}
						>
							{delta === 1 ? "Next" : "Back"}
						</button>
					))}{" "}
					{step + 1} / {track.length}
					<button type="button" onClick={() => play([])}>
						End
					</button>
				</div>
			)}
			{n.kind === "mystery" && (
				<p>
					{answered(graph, n.id) ? "An answer is available" : "Open question"}
				</p>
			)}
			{["object", "copy"].includes(n.kind) && (
				<>
					<h3>Recorded history</h3>
					<Records
						items={Array.from(
							new Set(
								details
									.map((r) => r.item)
									.filter((item) => item.kind === "event"),
							),
						).sort(calendarOrder)}
						active={active}
						pick={pick}
					/>
				</>
			)}
			<h3>Connections</h3>
			{details.map(({ edge, item }) => (
				<div className="connection" key={edge.id}>
					<small>
						{relationship(edge, active)}{" "}
						{edge.travelers?.map((id) => graph.items.get(id)?.label).join(", ")}{" "}
						· {edge.status} · {code(edge.reveal)} ·{" "}
						{edge.references.join(" · ")}
					</small>
					<button
						type="button"
						onClick={() => pick(item.id, edge.portraitYear)}
					>
						<Thumbnail item={item} year={edge.portraitYear} />
						{item.label}
					</button>
				</div>
			))}
		</aside>
	);
}
