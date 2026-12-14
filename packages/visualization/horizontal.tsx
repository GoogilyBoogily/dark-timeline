import { useEffect, useState } from "react";
import type { Item, Edge } from "../schema/index.ts";
import { episodeCode } from "../temporal-engine/episodes.ts";
import { dateLabel, visibleJumps, scale } from "../temporal-engine/index.ts";
import { useWidth } from "./layout.ts";
import "./horizontal.css";

type Props = {
	position: React.MutableRefObject<string>;
	nodes: Item[];
	edges: Edge[];
	items: Map<string, Item>;
	active: string;
	select: (id: string) => void;
	compressed: boolean;
	zoom: number;
};
type Jump = ReturnType<typeof visibleJumps>[number];

function YearTrack({
	events,
	compressed,
	year,
	jump,
	go,
}: {
	events: Item[];
	compressed: boolean;
	year?: string;
	jump?: Jump;
	go: (item: Item) => void;
}) {
	const { width, ref } = useWidth();
	const counts = new Map<string, number>();
	const first = new Map<string, Item>();
	for (const item of events) {
		const key = item.when?.start.slice(0, 4);
		if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
		if (key && !first.has(key)) first.set(key, item);
	}
	const years = [...first.keys()];
	const measure = scale(
		[...first.values()].map((item) => {
			const date = item.when?.start.slice(0, 4) ?? "";
			return { ...item, when: { start: date, end: date } };
		}),
		compressed,
		width,
	);
	const source = jump?.from.when?.start.slice(0, 4);
	const destination = jump?.to.when?.start.slice(0, 4);
	const x = measure(source),
		end = measure(destination);
	const sign = Math.sign(end - x);
	const arc = Math.min(45, Math.max(24, Math.abs(end - x) / 4));
	let previous = -Infinity;
	return (
		<div ref={ref} className="year-track">
			{width > 84 && years.length > 0 && (
				<>
					<svg
						width={width}
						height="90"
						aria-label="Calendar years, earliest to latest"
						role="img"
					>
						<defs>
							<marker
								id="route-tip"
								markerWidth="8"
								markerHeight="8"
								refX="7"
								refY="4"
								orient="auto"
							>
								<path d="M0,0 L8,4 L0,8 Z" fill="#91e7d4" />
							</marker>
						</defs>
						<path d={`M12 53H${width - 12}`} stroke="#52656b" />
						{years.map((key) => (
							<circle
								key={key}
								cx={measure(key)}
								cy={53}
								r={
									year === key
										? 8
										: Math.min(7, 2 + Math.sqrt(counts.get(key) ?? 0))
								}
								fill={key === year ? "#ffd066" : "#87aaa9"}
							/>
						))}
						{source &&
							destination &&
							Math.abs(x - end) > 18 &&
							jump?.direction !== "Same or overlapping dates" && (
								<path
									className="route-arc"
									d={`M${x} 46 C${x - sign * 2} ${46 - arc} ${end + sign * 2} ${46 - arc} ${end} 44`}
									fill="none"
									stroke="#91e7d4"
									strokeWidth="2"
									markerEnd="url(#route-tip)"
								/>
							)}
					</svg>
					{years.map((key, i) => {
						const left = measure(key);
						if (
							key !== year &&
							(left - previous < 55 ||
								(year &&
									first.has(year) &&
									Math.abs(left - measure(year)) < 55) ||
								(i !== years.length - 1 &&
									measure(years[years.length - 1]) - left < 55))
						)
							return null;
						previous = left;
						return (
							<button
								type="button"
								key={key}
								style={{ left }}
								title={`${counts.get(key)} events in ${key}`}
								aria-pressed={key === year}
								onClick={() => {
									const target = first.get(key);
									if (target) go(target);
								}}
							>
								{key}
							</button>
						);
					})}
				</>
			)}
		</div>
	);
}

export function Horizontal({
	position,
	nodes,
	edges,
	items,
	active,
	select,
	compressed,
	zoom,
}: Props) {
	const groups = new Map<string, Item[]>();
	for (const node of nodes) {
		const date = dateLabel(node);
		const entries = groups.get(date) ?? [];
		entries.push(node);
		groups.set(date, entries);
	}
	const dates = [...groups.keys()];
	const { ref: rail, width } = useWidth();
	const columns = Math.max(
		1,
		Math.floor((width + 12) / (250 + (zoom - 1) * 80)),
	);
	const columnWidth = (width + 12) / columns - 12;
	const [index, remember] = useState(0);
	const [route, setRoute] = useState("");
	const [anchor, setAnchor] = useState("");
	const current = dates[Math.min(index, dates.length - 1)];
	const focus = nodes.find((n) => n.id === anchor);
	const cursor = focus ? dates.indexOf(dateLabel(focus)) : index;
	const highlighted = focus ?? groups.get(current)?.[0];
	const jumps = visibleJumps(nodes, edges, items);
	const jump = jumps.find((j) => j.edge.id === route);
	const key = nodes.map((n) => n.id).join();
	function visit(item: Item, moveFocus = false) {
		const element = rail.current?.querySelector<HTMLButtonElement>(
			`[data-event="${item.id}"]`,
		);
		const column = element?.closest<HTMLElement>(".date-column");
		if (!rail.current || !element || !column) return;
		rail.current.scrollLeft = column.offsetLeft;
		const stack = element.parentElement?.parentElement;
		if (stack) stack.scrollTop = element.parentElement?.offsetTop ?? 0;
		if (moveFocus) {
			element.focus({ preventScroll: true });
			requestAnimationFrame(() => {
				if (!element.isConnected) return;
				const bounds = element.getBoundingClientRect();
				if (bounds.top < 0 || bounds.bottom > window.innerHeight)
					element.scrollIntoView({ block: "nearest", inline: "nearest" });
			});
		}
		setAnchor(item.id);
	}
	useEffect(() => {
		const previous = nodes.find((n) => n.id === position.current);
		if (previous && width) {
			visit(previous);
			return;
		}
		if (rail.current) rail.current.scrollLeft = 0;
		remember(0);
		setAnchor("");
		setRoute("");
	}, [key, width, zoom]);
	useEffect(() => {
		if (width) position.current = highlighted?.id ?? "";
	}, [highlighted, width, position]);
	useEffect(() => {
		if (!active) return;
		const button = rail.current?.querySelector<HTMLButtonElement>(
			`[data-event="${active}"]`,
		);
		if (!button || !rail.current) return;
		const bounds = rail.current.getBoundingClientRect();
		const target = button.getBoundingClientRect();
		if (
			target.left < bounds.left ||
			target.right > bounds.right ||
			target.top < bounds.top ||
			target.bottom > bounds.bottom
		) {
			const item = items.get(active);
			if (item) visit(item);
		}
		setAnchor(active);
		setRoute((previous) => {
			const related = jumps.filter(
				(j) => j.from.id === active || j.to.id === active,
			);
			return (
				related.find((j) => j.edge.id === previous)?.edge.id ??
				related[0]?.edge.id ??
				""
			);
		});
	}, [active, key]);
	function follow(link: Jump, endpoint: Item) {
		setRoute(link.edge.id);
		visit(endpoint, true);
		const panel = rail.current?.closest(".horizontal");
		if (panel && panel.getBoundingClientRect().top < 0)
			panel.scrollIntoView({ block: "start" });
		if (active) select(endpoint.id);
	}
	function move(delta: number) {
		const first = groups.get(dates[cursor + delta])?.[0];
		if (first) visit(first);
	}
	if (!nodes.length) return null;
	return (
		<section className="horizontal">
			<div className="rail-bar">
				<div className="rail-controls">
					<button
						type="button"
						aria-label="Previous date"
						disabled={!cursor}
						onClick={() => move(-1)}
					>
						‹
					</button>
					<select
						aria-label="Go to date"
						value={focus ? dateLabel(focus) : current}
						onChange={(e) => {
							const node = groups.get(e.target.value)?.[0];
							if (node) visit(node);
						}}
					>
						{dates.map((date) => (
							<option key={date}>{date}</option>
						))}
					</select>
					<button
						type="button"
						aria-label="Next date"
						disabled={cursor >= dates.length - 1}
						onClick={() => move(1)}
					>
						›
					</button>
				</div>
				{jumps.length > 0 && (
					<select
						aria-label="Trace a jump"
						value={jump?.edge.id ?? ""}
						onChange={(e) => {
							const link = jumps.find((j) => j.edge.id === e.target.value);
							if (link) follow(link, link.from);
							else setRoute("");
						}}
					>
						<option value="">Trace a jump ({jumps.length})</option>
						{jumps.map((j) => (
							<option key={j.edge.id} value={j.edge.id}>
								{j.travelers} · {dateLabel(j.from)} → {dateLabel(j.to)}
							</option>
						))}
					</select>
				)}
			</div>
			{jump && (
				<div className="jump-summary" aria-live="polite">
					<div>
						<strong>{jump.travelers}</strong>
						<small>
							{jump.direction} · {jump.edge.status}
						</small>
					</div>
					<button
						type="button"
						aria-current={anchor === jump.from.id}
						onClick={() => follow(jump, jump.from)}
					>
						<small>
							FROM · {dateLabel(jump.from)}
							{anchor === jump.to.id ? " · Return" : ""}
						</small>
						{jump.from.label}
					</button>
					<span aria-hidden="true">→</span>
					<button
						type="button"
						aria-current={anchor === jump.to.id}
						onClick={() => follow(jump, jump.to)}
					>
						<small>TO · {dateLabel(jump.to)}</small>
						{jump.to.label}
					</button>
					<button
						type="button"
						aria-label="Clear jump"
						onClick={() => setRoute("")}
					>
						×
					</button>
					<small className="jump-note">
						Dates refer to the linked events. Travel may occur between them.
					</small>
				</div>
			)}
			<YearTrack
				events={nodes}
				compressed={compressed}
				year={highlighted?.when?.start.slice(0, 4)}
				jump={jump}
				go={visit}
			/>
			<div
				className="date-rail"
				ref={rail}
				onScroll={(e) => {
					const element = e.currentTarget;
					const stride = element.children[0]?.getBoundingClientRect().width;
					if (!stride) return;
					const offset = Math.max(
						0,
						Math.min(
							dates.length - 1,
							Math.round(element.scrollLeft / (stride + 12)),
						),
					);
					remember(offset);
					if (focus) {
						const col = element.children[dates.indexOf(dateLabel(focus))] as
							| HTMLElement
							| undefined;
						if (
							col &&
							(col.offsetLeft < element.scrollLeft - 2 ||
								col.offsetLeft >= element.scrollLeft + element.clientWidth)
						)
							setAnchor("");
					}
				}}
			>
				{Array.from(groups, ([date, events]) => (
					<div
						key={date}
						className="date-column"
						style={{ flexBasis: columnWidth, fontSize: 15 + (zoom - 1) * 1.5 }}
					>
						<div className="day-heading">
							<span>{date}</span>
							<small>{events.length}</small>
						</div>
						<div className="event-stack">
							{events.map((item) => (
								<div
									key={item.id}
									className="entry"
									data-jump={
										jump?.from.id === item.id || jump?.to.id === item.id
									}
								>
									<button
										type="button"
										data-event={item.id}
										aria-pressed={item.id === active}
										onClick={() => {
											setAnchor(item.id);
											select(item.id);
										}}
										onKeyDown={(e) => {
											if (e.key !== "ArrowLeft" && e.key !== "ArrowRight")
												return;
											e.preventDefault();
											const next = groups.get(
												dates[
													dates.indexOf(date) + (e.key === "ArrowLeft" ? -1 : 1)
												],
											)?.[0];
											if (next) visit(next, true);
										}}
									>
										<small>{episodeCode(item.reveal)}</small>
										{item.label}
									</button>
									{jumps
										.filter((j) => j.from.id === item.id || j.to.id === item.id)
										.map((link) => {
											const leaving = item.id === link.from.id;
											const other = leaving ? link.to : link.from;
											return (
												<button
													className="crossing"
													type="button"
													key={link.edge.id}
													onClick={() => follow(link, other)}
												>
													{link.travelers} · {leaving ? "To" : "From"}{" "}
													{dateLabel(other)}
												</button>
											);
										})}
								</div>
							))}
						</div>
					</div>
				))}
			</div>
		</section>
	);
}
