import { useMemo, useEffect, useRef, useState } from "react";
import type { Item, Edge } from "../schema/index.ts";
import { scale } from "../temporal-engine/index.ts";

import { wrap, useWidth } from "./layout.ts";
const font = "Arial, sans-serif";
type Props = {
	nodes: Item[];
	edges: Edge[];
	active?: string;
	select: (id: string) => void;
	printWidth?: number;
	zoom: number;
	compressed: boolean;
};
export function Timeline({
	nodes,
	edges,
	active,
	select,
	zoom,
	compressed,
	printWidth,
}: Props) {
	const { ref, width: measured } = useWidth();
	const width = printWidth ?? measured;
	const canvas = useRef<HTMLCanvasElement>(null);
	const [hover, highlight] = useState("");
	const compact = width < 710;
	const column = compact
		? Math.floor(width * 0.62)
		: Math.min(580, Math.floor(width * 0.58));
	const plot = Math.max(84, Math.floor((width - column) * zoom));
	const start = compact ? 12 : 119;
	const { rows, height, position } = useMemo(() => {
		const ctx = document.createElement("canvas").getContext("2d");
		if (ctx) ctx.font = `14px ${font}`;
		const position = scale(nodes, compressed, plot);
		let height = 36;
		const rows = nodes.map((item) => {
			const lines =
				ctx && column > start + 40
					? wrap(item.label, column - start - 14, ctx)
					: [item.label];
			const date = item.when?.start ?? "Undated";
			const range = item.when && item.when.end !== date;
			const size = compact
				? 34 + (range ? 15 : 0) + lines.length * 18
				: Math.max(42, lines.length * 18 + 6);
			const row = {
				item,
				lines,
				date,
				range,
				top: height,
				size,
				y: height + size / 2,
				x: column + position(item.when?.start),
			};
			height += size;
			return row;
		});
		return { rows, height, position };
	}, [column, plot, compressed, compact, start, nodes]);
	const points = new Map(rows.map((r) => [r.item.id, r]));
	const jumps = edges.filter(
		(e) => e.kind === "jump" && points.has(e.from) && points.has(e.to),
	);
	const subject = active || hover;
	const related = new Set(
		jumps
			.filter((e) => e.from === subject || e.to === subject)
			.flatMap((e) => [e.from, e.to]),
	);
	useEffect(() => {
		const pen = canvas.current?.getContext("2d");
		if (!pen) return;
		pen.clearRect(0, 0, column + plot, height);
		pen.fillStyle = "#273237";
		for (const row of rows) pen.fillRect(column, row.top, column + plot, 1);
	}, [rows, column, plot, height]);
	return (
		<div>
			<div className="legend">
				<span>
					<b>●</b> Event
				</span>
				<span>
					<b>▬</b> Date range
				</span>
				<span>
					<em>⤷</em> Time jump
				</span>
			</div>
			<div
				className="scroll"
				ref={ref}
				onScroll={(e) =>
					e.currentTarget.style.setProperty(
						"--caption-offset",
						`${e.currentTarget.scrollLeft}px`,
					)
				}
			>
				<div style={{ width: column + plot, height, position: "relative" }}>
					<canvas ref={canvas} width={column + plot} height={height} />
					<svg
						xmlns="http://www.w3.org/2000/svg"
						aria-label="Calendar timeline with directed jumps"
						width={column + plot}
						height={height}
						fontFamily={font}
						fontSize="14"
						fill="#f1efe8"
					>
						<defs>
							<marker
								id="arrow"
								viewBox="0 0 10 10"
								refX="10"
								refY="5"
								markerWidth="9"
								markerHeight="9"
								markerUnits="userSpaceOnUse"
								orient="auto"
							>
								<path d="M0 0L10 5L0 10Z" fill="#9ee7d8" />
							</marker>
						</defs>
						<rect width={column + plot} height={36} fill="#1b272b" />
						{Array.from(
							new Set(nodes.flatMap((n) => (n.when ? [n.when.start] : []))),
						)
							.filter(
								(_, i, dates) =>
									i === 0 ||
									(i === dates.length - 1 &&
										position(dates[i]) - position(dates[0]) > 48),
							)
							.map((date) => (
								<text
									key={date}
									x={column + position(date)}
									y={23}
									fontSize="12"
									textAnchor="middle"
									fill="#aac8c6"
								>
									{date.slice(0, 4)}
								</text>
							))}
						{rows.map(({ item, top, size }) => (
							<rect
								key={item.id}
								y={top}
								width={column + plot}
								height={size}
								fill={
									subject === item.id
										? "#364139"
										: related.has(item.id)
											? "#1c3536"
											: "none"
								}
								stroke="#2d393b"
								strokeWidth=".5"
							/>
						))}
						<g className="jump-lines">
							{jumps.map((e) => {
								const a = points.get(e.from),
									b = points.get(e.to);
								if (!a || !b) return null;
								const dir = Math.sign(b.y - a.y);
								const right = Math.min(
									column + plot - 10,
									Math.max(a.x, b.x) +
										Math.min(130, Math.abs(b.y - a.y) * 0.35),
								);
								const bright = e.from === subject || e.to === subject;
								return (
									<path
										key={e.id}
										d={`M${a.x + 5} ${a.y} C${right} ${a.y} ${right} ${b.y - dir * 20} ${b.x + 5} ${b.y - dir * 3}`}
										fill="none"
										stroke={bright ? "#aafbea" : "#6cabaa"}
										strokeWidth={bright ? 2.5 : 1.4}
										opacity={related.size && !bright ? 0.22 : 1}
										markerEnd="url(#arrow)"
									/>
								);
							})}
						</g>
						{rows.map(({ item, y, x, range }) => (
							<g key={item.id}>
								{range && (
									<rect
										x={x}
										y={y - 3}
										width={Math.max(4, column + position(item.when?.end) - x)}
										height="6"
										fill="#ffd066"
									/>
								)}
								<circle
									cx={x}
									cy={y}
									r={subject === item.id ? 7 : 5}
									fill="#ffd066"
									stroke="#12191b"
									strokeWidth={2}
								/>
							</g>
						))}
						<g className="captions">
							<rect width={column} height={36} fill="#1b272b" />
							<text x="12" y="23" fontSize="12" fill="#aac8c6">
								{compact ? "DATE / EVENT" : "DATE"}
							</text>
							{!compact && (
								<text x={start} y="23" fill="#aac8c6" fontSize="12">
									EVENT
								</text>
							)}
							{rows.map(({ item, lines, date, top, y, size, range }) => (
								<g key={item.id}>
									<rect
										width={column}
										y={top}
										height={size}
										fill={
											subject === item.id
												? "#364139"
												: related.has(item.id)
													? "#1c3536"
													: "#12191b"
										}
										stroke="#2d393b"
										strokeWidth=".6"
									/>
									<title>{item.label}</title>
									<text
										x="12"
										y={compact ? top + 18 : range ? y - 3 : y + 5}
										fontSize="13"
										fill="#9eddd3"
									>
										{date}
									</text>
									{range && (
										<text
											x="12"
											y={compact ? top + 33 : y + 13}
											fontSize="13"
											fill="#9eddd3"
										>
											{item.when?.end}
										</text>
									)}
									{lines.map((line, i) => (
										<text
											key={`${item.id}-${i}`}
											className="caption"
											x={start}
											y={
												(compact
													? top + (range ? 52 : 37)
													: y + 5 - (lines.length - 1) * 9) +
												i * 18
											}
										>
											{line}
										</text>
									))}
								</g>
							))}
						</g>
					</svg>
					{rows.map(({ item, top, size }) => (
						<button
							key={item.id}
							type="button"
							title={item.label}
							className="event-target"
							aria-label={item.label}
							aria-pressed={item.id === active}
							style={{ top, height: size }}
							onPointerEnter={() => highlight(item.id)}
							onPointerLeave={() => highlight("")}
							onClick={(event) => {
								select(item.id);
								if (matchMedia("(max-width: 840px)").matches)
									event.currentTarget.scrollIntoView({
										block: "center",
										inline: "nearest",
									});
							}}
						/>
					))}
				</div>
			</div>
		</div>
	);
}
