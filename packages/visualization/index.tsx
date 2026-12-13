import { useEffect, useRef, useState } from "react";
import cytoscape from "cytoscape";
import type { Item, Edge } from "../schema/index.ts";
import { useWidth, wrap } from "./layout.ts";
export { Timeline } from "./timeline.tsx";

type Props = {
	nodes: Item[];
	edges: Edge[];
	select: (id: string) => void;
	active?: string;
	preferred?: string;
	editor?: boolean;
};

const reciprocal = new Set([
	"kin",
	"sibling",
	"partner",
	"identity",
	"counterpart",
	"copy",
]);
function relationship(edge: Edge, center: string) {
	const pair: Partial<Record<Edge["kind"], [string, string]>> = {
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
	return pair[edge.kind]?.[edge.from === center ? 0 : 1] ?? edge.kind;
}
function neighborhood(
	nodes: Item[],
	edges: Edge[],
	center: Item,
	page: number,
	width: number,
) {
	const compact = width < 600;
	const size = compact ? 3 : 5;
	const direct = edges.filter(
		(e) => e.from === center.id || e.to === center.id,
	);
	const others = new Set(direct.flatMap((e) => [e.from, e.to]));
	others.delete(center.id);
	const neighbors = nodes.filter((n) => others.has(n.id));
	const offset = page * size < neighbors.length ? page * size : 0;
	const visible = neighbors.slice(offset, offset + size);
	const nodeWidth = Math.min(235, Math.floor(width * 0.37));
	const ctx = document.createElement("canvas").getContext("2d");
	if (ctx) ctx.font = "14px Arial";
	function point(n: Item, relation = "") {
		const parts = relation ? [n.label, relation] : [n.label];
		const lines = ctx
			? parts.flatMap((label) => wrap(label, nodeWidth - 9, ctx))
			: parts;
		return {
			id: n.id,
			label: lines.join("\n"),
			width: nodeWidth,
			height: Math.max(45, lines.length * 18 + 6),
		};
	}
	const root = point(center);
	const connections = visible.map((n) => {
		const links = direct.filter((e) => e.from === n.id || e.to === n.id);
		const captions = [...new Set(links.map((e) => relationship(e, center.id)))];
		const data = point(n, captions.join(" / "));
		const forward = links.some(
			(e) => e.from === center.id && !reciprocal.has(e.kind),
		);
		const backward = links.some(
			(e) => e.to === center.id && !reciprocal.has(e.kind),
		);
		return {
			data,
			edge: {
				data: { id: links[0].id, source: center.id, target: n.id },
				classes: [
					"connection",
					forward ? "" : "mutual",
					backward ? "incoming" : "",
				].join(" "),
			},
		};
	});
	const gap = Math.max(
		compact ? 105 : 90,
		...connections.map((c) => c.data.height + 32),
	);
	const height = Math.max(
		root.height + 32,
		compact ? 310 : 340,
		connections.length * gap,
	);
	const elements: cytoscape.ElementDefinition[] = [
		{
			data: root,
			position: { x: width * 0.23, y: height / 2 },
			classes: "root",
		},
	];
	connections.forEach(({ data, edge }, i) => {
		elements.push(
			{
				data,
				position: {
					x: width * 0.77,
					y: height / 2 + (i - (connections.length - 1) / 2) * gap,
				},
			},
			edge,
		);
	});
	return { elements, height, offset, size, total: neighbors.length };
}
export function Network({
	nodes,
	edges,
	select,
	active,
	preferred,
	editor = false,
}: Props) {
	const { ref, width } = useWidth();
	const graph = useRef<cytoscape.Core | null>(null);
	const host = useRef<HTMLDivElement>(null);
	const [overview, toggle] = useState(false);
	const [cursor, setCursor] = useState({ id: "", page: 0 });
	const degree = new Map<string, number>();
	for (const e of edges)
		for (const id of [e.from, e.to]) degree.set(id, (degree.get(id) ?? 0) + 1);
	const center =
		nodes.find((n) => n.id === active) ??
		nodes.find((n) => n.id === preferred) ??
		nodes.reduce(
			(a, b) => ((degree.get(b.id) ?? 0) > (degree.get(a.id) ?? 0) ? b : a),
			nodes[0],
		);
	const page = cursor.id === center?.id ? cursor.page : 0;
	const local =
		center && width > 0 && !overview
			? neighborhood(nodes, edges, center, page, width)
			: undefined;
	const elements = JSON.stringify(
		overview
			? [
					...nodes.map((n) => ({
						data: { id: n.id, label: n.label, width: 150 },
					})),
					...edges.map((e) => ({
						data: { id: e.id, source: e.from, target: e.to },
						classes: reciprocal.has(e.kind) ? "mutual" : "",
					})),
				]
			: (local?.elements ?? []),
	);
	const centerId = useRef(center?.id);
	centerId.current = center?.id;
	const pick = useRef(select);
	pick.current = select;
	const count = nodes.length;
	useEffect(() => {
		if (!host.current || !width || !count) return;
		const cy = cytoscape({
			container: host.current,
			elements: JSON.parse(elements),
			style: [
				{
					selector: "node",
					style: {
						label: "data(label)",
						shape: "round-rectangle",
						width: "data(width)",
						height: overview ? 100 : "data(height)",
						"font-family": "Arial",
						padding: "6px",
						"text-valign": "center",
						"text-halign": "center",
						"text-wrap": "wrap",
						"text-overflow-wrap": "whitespace",
						"text-max-width": `${String(
							overview ? 144 : Math.min(230, Math.floor(width * 0.37) - 4),
						)}px`,
						"font-size": 14,
						"line-height": 1.23,
						color: "#f1efe8",
						"background-color": "#203236",
						"border-color": "#4d7473",
						"border-width": 1,
						"min-zoomed-font-size": 10,
					},
				},
				{
					selector: "edge",
					style: {
						width: 1.6,
						"curve-style": "bezier",
						"line-color": "#6b9f99",
						"target-arrow-color": "#a5dfd2",
						"target-arrow-shape": "triangle",
						"arrow-scale": 1.2,
					},
				},
				{
					selector: "edge.connection",
					style: {
						"source-endpoint": "50% 0%",
						"target-endpoint": "-50% 0%",
						"curve-style": "taxi",
						"taxi-direction": "horizontal",
					},
				},
				{
					selector: "edge.incoming",
					style: {
						"source-arrow-shape": "triangle",
						"source-arrow-color": "#a5dfd2",
					},
				},
				{ selector: "edge.mutual", style: { "target-arrow-shape": "none" } },
				{
					selector: ".root, node:selected",
					style: {
						"background-color": "#443922",
						"border-color": "#ffd066",
						color: "#ffdc86",
						"border-width": 2,
					},
				},
				{ selector: "edge:selected", style: { "line-color": "#ffd066" } },
			],
			layout: overview
				? count > 150
					? { name: "grid", padding: 28 }
					: {
							name: "cose",
							animate: false,
							padding: 28,
							nodeDimensionsIncludeLabels: true,
							idealEdgeLength: 115,
						}
				: { name: "preset", fit: false },
			userZoomingEnabled: overview,
			userPanningEnabled: overview,
			autoungrabify: !overview,
			minZoom: 0.01,
			maxZoom: 4,
		});
		if (overview && !editor && centerId.current) {
			cy.zoom(1);
			cy.center(cy.getElementById(centerId.current));
		}
		cy.on("tap", "node", (event) => {
			pick.current(event.target.id());
			if (overview && !editor) {
				cy.zoom(Math.max(cy.zoom(), 1));
				cy.center(event.target);
			}
		});
		graph.current = cy;
		return () => {
			cy.destroy();
			graph.current = null;
		};
	}, [count, elements, width, overview, editor]);
	useEffect(() => {
		const cy = graph.current;
		if (!cy) return;
		cy.elements(":selected").unselect();
		if (center) cy.getElementById(center.id).select();
	});
	function zoom(factor: number) {
		const cy = graph.current;
		if (cy)
			cy.zoom({
				level: cy.zoom() * factor,
				renderedPosition: { x: cy.width() / 2, y: cy.height() / 2 },
			});
	}
	return (
		<div ref={ref} className="network">
			{center && (
				<div className="map-tools">
					{!editor && (
						<select
							aria-label="Center graph on"
							value={center.id}
							onChange={(e) => {
								select(e.target.value);
								toggle(false);
							}}
						>
							{nodes.map((n) => (
								<option key={n.id} value={n.id}>
									{n.label}
								</option>
							))}
						</select>
					)}
					<button type="button" onClick={() => toggle(!overview)}>
						{overview ? "Direct connections" : "Full network"}
					</button>
					{overview ? (
						<div className="map-actions">
							<button
								type="button"
								aria-label="Zoom in"
								onClick={() => zoom(1.5)}
							>
								+
							</button>
							<button
								type="button"
								aria-label="Zoom out"
								onClick={() => zoom(1 / 1.5)}
							>
								−
							</button>
							<button
								type="button"
								onClick={() => graph.current?.fit(undefined, 28)}
							>
								Fit
							</button>
						</div>
					) : (
						local &&
						local.total > local.size && (
							<div className="map-actions">
								<button
									type="button"
									aria-label="Previous connections"
									disabled={!local.offset}
									onClick={() =>
										setCursor({
											id: center.id,
											page: local.offset / local.size - 1,
										})
									}
								>
									‹
								</button>
								<small>
									{local.offset + 1}–
									{Math.min(local.total, local.offset + local.size)} of{" "}
									{local.total}
								</small>
								<button
									type="button"
									aria-label="Next connections"
									disabled={local.offset + local.size >= local.total}
									onClick={() =>
										setCursor({
											id: center.id,
											page: local.offset / local.size + 1,
										})
									}
								>
									›
								</button>
							</div>
						)
					)}
				</div>
			)}
			{overview && !editor && (
				<small className="graph-tip">
					Drag to pan · Select a node to zoom in · Fit shows the whole network
				</small>
			)}
			<div
				ref={host}
				className="graph"
				aria-hidden="true"
				style={{ height: overview ? undefined : local?.height }}
			/>
		</div>
	);
}
