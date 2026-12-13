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
	people,
} from "../../packages/knowledge-graph/index.ts";
export function Records({
	items,
	active,
	pick,
}: {
	items: Item[];
	active: string;
	pick: (id: string) => void;
}) {
	return (
		<table className="records">
			<thead>
				<tr>
					<th>Reveal</th>
					<th>Record</th>
					<th>Calendar</th>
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
						<td>{dateLabel(n)}</td>
					</tr>
				))}
			</tbody>
		</table>
	);
}
type InspectorProps = {
	chooseYear: (year?: number) => void;
	year?: number;
	item: Item;
	graph: ReturnType<typeof indexGraph>;
	prefs: Settings;
	set: (s: Settings) => void;
	pick: (id: string) => void;
	close: () => void;
	seeJourney: (id: string) => void;
};
export function Inspector({
	item: n,
	chooseYear,
	year,
	graph,
	prefs,
	set,
	pick,
	close,
	seeJourney,
}: InspectorProps) {
	const active = n.id;
	const marked = prefs.bookmarks.includes(active);
	const [track, play] = useState<string[]>([]);
	const [step, move] = useState(0);
	const direction = useRef(1);
	function start(ids: string[]) {
		direction.current = 1;
		if (!ids.length) return;
		play(ids);
		move(0);
		pick(ids[0]);
	}
	useEffect(() => {
		if (track.length && track[step] !== active) play([]);
	}, [active, track, step]);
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
			<h2 aria-live="polite">{n.label}</h2>
			<Artwork choose={chooseYear} item={n} year={year} />
			{!n.illustrations &&
				[...people, "location", "object", "copy", "animal"].includes(
					n.kind,
				) && <p>No picture available at this progress.</p>}
			{pictured.length > 0 && (
				<div className="event-pictures">
					{pictured.map((item) => (
						<PictureLink key={item.id} item={item} />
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
			{n.kind === "event" && (
				<button
					type="button"
					onClick={() =>
						start([
							...graph.reachable(active, ["cause", "information", "loop"]),
						])
					}
				>
					Trace effects
				</button>
			)}
			{people.includes(n.kind) && (
				<button
					type="button"
					onClick={() => {
						seeJourney(n.id);
					}}
				>
					See journey
				</button>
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
					{details.some(
						(r) => r.edge.kind === "explains" && r.item.kind === "event",
					)
						? "An answer is available"
						: "Open question"}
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
						{edge.from === active ? "→" : "←"} {edge.kind}{" "}
						{edge.travelers?.map((id) => graph.items.get(id)?.label).join(", ")}{" "}
						· {edge.status} · {code(edge.reveal)} ·{" "}
						{edge.references.join(" · ")}
					</small>
					<button type="button" onClick={() => pick(item.id)}>
						<Thumbnail item={item} />
						{item.label}
					</button>
				</div>
			))}
		</aside>
	);
}
