import { expect, test } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { readArchive } from "../packages/dataset/index.ts";
import { validate } from "../packages/validation/index.ts";
import { project } from "../packages/spoiler-engine/index.ts";
import { indexGraph, search } from "../packages/knowledge-graph/index.ts";
import { encode } from "../packages/export/index.ts";
import {
	beforeEpisode,
	recapRange,
	seasonEnd,
} from "../packages/temporal-engine/episodes.ts";
import {
	scale,
	journey,
	jumpDirection,
	visibleJumps,
} from "../packages/temporal-engine/index.ts";
import { interval, settings, snapshot } from "../packages/schema/index.ts";
const data = readArchive();
const key = readFileSync("data/canon/namespace", "utf8");
const full = project(data, 26, key);
function picturesAt(d: typeof full, limit: number) {
	return d.nodes.flatMap((n) =>
		(n.illustrations ?? [])
			.filter((p) => p.reveal <= limit)
			.map((p) => [
				n.id,
				p.year,
				p.reveal,
				p.src,
				p.guide && p.guide.reveal <= limit ? p.guide : undefined,
			]),
	);
}
for (let i = 0; i <= 26; i++)
	test(`isolated distribution ${i}`, () => {
		const d = project(data, i, key);
		expect(
			JSON.parse(readFileSync(`apps/explorer/dist/b/${i}.json`, "utf8")),
		).toEqual(JSON.parse(JSON.stringify(d)));
		expect(picturesAt(d, 26)).toEqual(picturesAt(full, i));
		const ids = new Set(d.nodes.map((n) => n.id));
		expect(
			d.edges.every((e) => e.reveal <= i && ids.has(e.from) && ids.has(e.to)),
		).toBe(true);
		expect(d.nodes.every((n) => n.reveal <= i && n.kind !== "media")).toBe(
			true,
		);
		expect(d.nodes.filter((n) => n.kind === "episode")).toHaveLength(i);
		expect(d.nodes.some((n) => n.kind === "event" && n.reveal === i)).toBe(
			i !== 0,
		);
		const output = ["json", "csv", "graphml"].map((f) => encode(d, f)).join("");
		expect(output).not.toMatch(/https:|locator|\.jpg|\.png/);
		const recaps = recapRange(d.nodes, i, "episode", true);
		expect(recaps).toHaveLength(i);
		for (const episode of full.nodes.filter((n) => n.kind === "episode")) {
			if (!episode.synopsis) throw Error("Missing recap");
			const notes = episode.synopsis.briefing;
			expect(Boolean(notes)).toBe(episode.reveal < 26);
			if (notes) {
				expect(beforeEpisode(d.nodes, episode.reveal + 1)).toEqual(
					episode.reveal <= i ? notes : undefined,
				);
				for (const note of Object.values(notes)) {
					expect(
						note.episodes.every((source) => source <= episode.reveal),
					).toBe(true);
					expect(output.includes(note.detail)).toBe(episode.reveal <= i);
				}
			}
			expect(output.includes(episode.synopsis.story)).toBe(episode.reveal <= i);
			expect(recaps.find((n) => n.id === episode.id)?.synopsis).toEqual(
				episode.reveal <= i ? episode.synopsis : undefined,
			);
		}
		const blocked = full.nodes.filter((n) => n.reveal > i);
		const forbidden = new Set(
			[
				...blocked,
				...full.edges.filter((e) => e.reveal > i),
				...data.nodes,
				...data.edges,
			].map((n) => n.id),
		);
		expect(
			output.match(/[a-f\d]{16}/g)?.some((id) => forbidden.has(id)) ?? false,
		).toBe(false);
		for (const n of blocked.filter((n) =>
			["alias", "person", "instance", "mystery", "event"].includes(n.kind),
		)) {
			expect(search(d, n.label).has(n.id)).toBe(false);
			if (!d.nodes.some((row) => row.label.includes(n.label)))
				expect(output.includes(JSON.stringify(n.label))).toBe(false);
		}
	});
test("rejects invalid boundaries, dangling edges and missing evidence", () => {
	expect(() => project(data, 27, key)).toThrow();
	expect(() => settings.parse({ boundary: 23 })).toThrow();
	expect(() =>
		validate({
			...data,
			edges: [{ ...data.edges[0], to: "0000000000000000" }],
		}),
	).toThrow(/endpoint/);
	expect(() =>
		validate({ ...data, edges: [{ ...data.edges.at(-1), reveal: 1 }] }),
	).toThrow(/endpoint/);
	expect(() =>
		validate({ ...data, nodes: [{ ...data.nodes[0], evidence: [] }] }),
	).toThrow();
	expect(() =>
		interval.parse({ start: "2020-02-30", end: "2020-03-01" }),
	).toThrow();
});
test("identity, interval scaling and cycles", () => {
	const early = project(data, 1, key);
	expect(early.edges.some((e) => e.kind === "identity")).toBe(false);
	const item = full.nodes.find((n) => n.label === "Jonas");
	if (!item) throw Error("Missing subject");
	expect(journey(full, item.id).length).toBeGreaterThan(20);
	const graph = indexGraph(full);
	expect(graph.reachable(item.id, ["identity"], false).size).toBeGreaterThan(1);
	const parent = full.edges.find(
		(e) =>
			e.kind === "parent" &&
			full.edges.some(
				(other) =>
					other.kind === "parent" && other.from === e.to && other.to === e.from,
			),
	);
	if (!parent) throw Error("Expected a cycle");
	expect(graph.reachable(parent.from, ["parent"]).size).toBeGreaterThan(1);
	const dates = ["1900", "1901", "2000"].map((start) => ({
		...item,
		when: { start, end: start },
	}));
	expect(scale(dates, true, 164)("1901")).toBe(74);
	expect(scale(dates, false, 164)("1901")).toBeCloseTo(25, 1);
});
test("scale traversal", () => {
	const start = performance.now();
	const nodes = Array.from({ length: 10000 }, (_, i) => ({
		...full.nodes[0],
		id: String(i),
	}));
	const edges = nodes.map((n, i) => ({
		...full.edges[0],
		from: n.id,
		to: String((i + 1) % nodes.length),
		kind: "loop" as const,
	}));
	expect(
		indexGraph({ nodes, edges, boundary: 26 }).reachable("0", ["loop"]).size,
	).toBe(10000);
	console.log("10k cycle index and traversal ms", performance.now() - start);
});
test("field changes and new references stay behind their own boundary", () => {
	const copy = structuredClone(data);
	const first = copy.nodes[0];
	first.revisions = [
		{
			reveal: 26,
			label: "CANARY",
			review: "approved",
			evidence: first.evidence,
		},
	];
	const checked = validate(copy);
	expect(JSON.stringify(project(checked, 25, key))).not.toContain("CANARY");
	expect(project(checked, 26, key).nodes[0].label).toBe("CANARY");
	first.revisions[0].reveal = first.reveal;
	expect(() => validate(copy)).toThrow(/revision/);
});
test("viewer assets contain no unrestricted payload", () => {
	const assets = "apps/explorer/dist/assets/";
	const js = readdirSync(assets)
		.filter((name) => name.endsWith(".js"))
		.map((name) => readFileSync(assets + name, "utf8"))
		.join("");
	expect(
		data.nodes.some((n) => n.label.length > 20 && js.includes(n.label)),
	).toBe(false);
	expect(data.sources.some((s) => js.includes(s.url))).toBe(false);
	expect(js.includes(key)).toBe(false);
});
test("draft and media fail closed", () => {
	const copy = structuredClone(data);
	const node = copy.nodes[0];
	node.review = "draft";
	expect(() => validate(copy)).toThrow(/endpoint/);
	node.review = "approved";
	copy.nodes.push({
		...node,
		id: "0000000000000000",
		label: "MEDIA CANARY",
		kind: "media",
		media: {
			rights: "Restricted",
			mime: "image/png",
			file: "0000000000000001",
		},
	});
	expect(JSON.stringify(project(validate(copy), 26, key))).not.toContain(
		"MEDIA CANARY",
	);
});
test("travelers remain within the boundary and separate shared departure paths", () => {
	const atEight = project(data, 8, key);
	const atTen = project(data, 10, key);
	const byName = (name: string) =>
		atTen.nodes.find((n) => n.label === name)?.id;
	const first = atEight.edges.find(
		(e) => e.kind === "jump" && e.travelers?.includes(byName("Ulrich") ?? ""),
	);
	if (!first) throw Error("Missing travel record");
	expect(
		atEight.edges.filter((e) => e.kind === "jump" && e.from === first.from),
	).toHaveLength(1);
	expect(
		atTen.edges
			.filter((e) => e.kind === "jump" && e.from === first.from)
			.flatMap((e) => e.travelers),
	).toEqual([byName("Ulrich"), byName("Helge")]);
	const copy = structuredClone(data);
	const edge = copy.edges.find((e) => e.kind === "jump");
	const future = copy.nodes.find(
		(n) => n.reveal === 26 && n.kind === "counterpart",
	);
	if (!edge || !future) throw Error("Expected future subject");
	edge.travelers = [future.id];
	expect(() => validate(copy)).toThrow(/endpoint/);
});
test("season ranges cap incomplete seasons and preserve narrative order", () => {
	expect(seasonEnd(2, 13)).toBe(13);
	expect(seasonEnd(2, 26)).toBe(18);
	expect(
		recapRange(full.nodes, 13, "season", false).map((n) => n.reveal),
	).toEqual([11, 12, 13]);
	expect(recapRange(full.nodes, 18, "season", true)).toHaveLength(18);
	expect(recapRange(full.nodes, 26, "season", false)).toHaveLength(8);
});
test("jump directions respect year precision and require both endpoints", () => {
	const d = project(data, 13, key);
	const events = d.nodes.filter((n) => n.kind === "event");
	const graph = indexGraph(d);
	const routes = visibleJumps(events, d.edges, graph.items);
	expect(routes).toHaveLength(11);
	expect(routes.filter((r) => r.direction === "Date unknown")).toHaveLength(1);
	const year = { ...events[0], when: { start: "1986", end: "1986" } };
	const day = {
		...events[0],
		when: { start: "1986-11-05", end: "1986-11-05" },
	};
	expect(jumpDirection(year, day)).toBe("Same or overlapping dates");
	expect(visibleJumps([routes[0].from], d.edges, graph.items)).toEqual([]);
});

test("viewer ships dependency notices and an independent shell version", () => {
	const root = "apps/explorer/dist";
	const index = readFileSync(`${root}/index.html`, "utf8");
	expect(index).toContain(readFileSync("LICENSE", "utf8"));
	expect(index).toContain("vite runtime");
	expect(index).toContain("rolldown runtime");
	for (const name of [
		"react",
		"react-dom",
		"scheduler",
		"d3-scale",
		"cytoscape",
		"zod",
	]) {
		expect(index).toMatch(new RegExp(`^${name} [0-9]+[.]`, "m"));
	}
	const worker = readFileSync(`${root}/sw.js`, "utf8");
	expect(worker.match(/dt-shell-[a-f0-9]{16}/g)).toHaveLength(1);
	expect(worker).not.toContain("dt-shell-v1");
});

test("portraits respect appearance boundaries and validated formats", () => {
	const d = project(data, 3, key);
	const pictures = d.nodes.find(
		(n) => n.label.includes("Claudia") && n.illustrations,
	)?.illustrations;
	if (!pictures) throw Error("Missing early portrait");
	expect(pictures.map((p) => p.year)).toEqual([1986]);
	const first = pictures[0];
	pictures.push(first);
	expect(snapshot.safeParse(d).success).toBe(false);
	pictures.pop();
	pictures[0] = { ...first, reveal: 4 };
	expect(snapshot.safeParse(d).success).toBe(false);
	pictures[0] = { ...first, src: "https://example.org/a.webp" };
	expect(snapshot.safeParse(d).success).toBe(false);
	expect(new Set(picturesAt(full, 26).map((p) => p[3])).size).toBe(113);
});
test("guide references open independently and reject unsafe asset names", () => {
	const d = project(data, 3, key);
	const regina = (s: typeof full) =>
		s.nodes
			.find((n) => n.label === "Regina")
			?.illustrations?.find((p) => p.year === 1986);
	const early = regina(d);
	if (!early) throw Error("Expected an illustrated appearance");
	expect(early.guide).toBeUndefined();
	const later = regina(full)?.guide;
	if (!later) throw Error("Expected a guide reference");
	expect(later.reveal).toBe(9);
	early.guide = later;
	expect(snapshot.safeParse(d).success).toBe(false);
	for (const asset of [
		"../outside",
		"C01C02E0",
		"C01.jpg",
		"https://example.com",
	]) {
		early.guide = { ...later, reveal: 3, asset };
		expect(snapshot.safeParse(d).success).toBe(false);
	}
	expect(
		full.nodes.flatMap((n) => n.illustrations ?? []).filter((p) => p.guide),
	).toHaveLength(90);
});

test("briefings reject out-of-order or future evidence at both trust boundaries", () => {
	expect(beforeEpisode(full.nodes, 1)).toBeUndefined();
	expect(beforeEpisode(full.nodes, 27)).toBeUndefined();
	const copy = structuredClone(data);
	const published = project(data, 5, key);
	const note = (nodes: typeof data.nodes | typeof published.nodes) =>
		nodes.find((n) => n.reveal === 5 && n.kind === "episode")?.synopsis
			?.briefing?.people;
	const canonicalNote = note(copy.nodes);
	const publishedNote = note(published.nodes);
	if (!canonicalNote || !publishedNote) throw Error("Missing briefing");
	for (const episodes of [[], [0], [1, 1], [3, 2], [5, 6]]) {
		canonicalNote.episodes = episodes;
		publishedNote.episodes = episodes;
		expect(() => validate(copy)).toThrow();
		expect(snapshot.safeParse(published).success).toBe(false);
	}
});
