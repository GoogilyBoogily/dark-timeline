import { snapshot } from "./packages/schema/index.ts";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { lstatSync, readFileSync, readdirSync } from "node:fs";

const read = (file) => readFileSync(file, "utf8");
const site = "apps/explorer/dist";
const required = [
	"index.html",
	"sw.js",
	"manifest.webmanifest",
	"icon.svg",
	...Array.from({ length: 27 }, (_, i) => `b/${i}.json`),
];
const paths = new Set(required);
assert(lstatSync(site).isDirectory());
for (const entry of readdirSync(site)) {
	const file = `${site}/${entry}`;
	if (entry === "assets" || entry === "b") {
		assert(lstatSync(file).isDirectory());
		for (const name of readdirSync(file)) {
			const path = `${entry}/${name}`;
			if (entry === "assets") {
				assert.match(name, /^[a-zA-Z0-9_-]+-[a-zA-Z0-9_-]{8,}\.(css|js)$/);
				paths.add(path);
			}
			assert(paths.has(path), `Unexpected ${path}`);
		}
	} else assert(paths.has(entry), `Unexpected ${entry}`);
}
const checksums = [];
for (const path of [...paths].sort()) {
	const file = `${site}/${path}`;
	const stat = lstatSync(file);
	assert(stat.isFile() && stat.nlink === 1 && stat.size > 0, `Invalid ${path}`);
	const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
	checksums.push(`${hash}  ${file}\n`);
}
const index = read(`${site}/index.html`);
assert(index.includes("<!-- License notices"));
assert.match(read(`${site}/sw.js`), /dt-shell-[a-f0-9]{16}/);
for (const ext of ["css", "js"]) {
	const assets = [...paths].filter(
		(p) => p.startsWith("assets/") && p.endsWith(`.${ext}`),
	);
	assert(assets.length > 0 && assets.every((p) => index.includes(`"./${p}"`)));
}
for (let i = 0; i <= 26; i++) {
	const data = snapshot.parse(JSON.parse(read(`${site}/b/${i}.json`)));
	assert.deepEqual(Object.keys(data).sort(), ["boundary", "edges", "nodes"]);
	assert.equal(data.boundary, i);
	assert(Array.isArray(data.nodes) && Array.isArray(data.edges));
	if (i === 0) assert.equal(data.nodes.length + data.edges.length, 0);
	const ids = new Set(data.nodes.map((n) => n.id));
	const seen = new Set();
	for (const record of [...data.nodes, ...data.edges]) {
		assert.match(record.id, /^[0-9a-f]{16}$/);
		assert(!seen.has(record.id));
		seen.add(record.id);
		assert(
			Number.isInteger(record.reveal) &&
				record.reveal > 0 &&
				record.reveal <= i,
		);
		assert(
			record.kind !== "media" &&
				!record.evidence &&
				!record.revisions &&
				!record.media,
		);
		assert(
			record.references.every((ref) =>
				/^Reference [a-f0-9]{6}( · \d+s)?$/.test(ref),
			),
		);
	}
	for (const n of data.nodes) {
		assert(!n.position || n.position.episode <= n.reveal);
		assert(!n.synopsis || n.kind === "episode");
		if (n.kind === "episode")
			assert.equal(
				Boolean(n.synopsis?.briefing),
				n.reveal < 26,
				`Invalid briefing coverage after episode ${n.reveal}`,
			);
	}
	for (const edge of data.edges) {
		for (const id of [edge.from, edge.to, ...(edge.travelers ?? [])])
			assert(ids.has(id));
	}
	const episodes = data.nodes
		.filter((n) => n.kind === "episode" && n.synopsis)
		.map((n) => n.reveal);
	assert.deepEqual(
		episodes.sort((a, b) => a - b),
		Array.from({ length: i }, (_, j) => j + 1),
	);
}
process.stdout.write(checksums.join(""));
console.error(`Verified ${paths.size} files and all 27 viewing boundaries.`);
