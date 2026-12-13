import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import {
	illustrationManifest,
	type Archive,
	type Illustration,
} from "../schema/index.ts";

const assets = new URL("../../data/illustrations/", import.meta.url);
const manifest = illustrationManifest.parse(
	JSON.parse(readFileSync(new URL("index.json", assets), "utf8")),
);
const encoded = new Map<string, string>();
function readIllustration(id: string) {
	const cached = encoded.get(id);
	if (cached) return cached;
	const bytes = readFileSync(new URL(`${id}.webp`, assets));
	const fingerprint = createHash("sha256")
		.update(bytes)
		.digest("hex")
		.slice(0, 16);
	if (
		fingerprint !== id ||
		bytes.length < 30 ||
		bytes.length > 24576 ||
		bytes.readUInt32LE(4) + 8 !== bytes.length ||
		bytes.readUIntLE(23, 3) !== 0x2a019d ||
		bytes.readUInt16LE(26) !== 256 ||
		bytes.readUInt16LE(28) !== 256 ||
		bytes.toString("ascii", 0, 4) !== "RIFF" ||
		bytes.toString("ascii", 8, 16) !== "WEBPVP8 " ||
		bytes.readUInt32LE(16) + 20 + (bytes.readUInt32LE(16) % 2) !== bytes.length
	)
		throw Error(`Invalid illustration ${id}`);
	const src = `data:image/webp;base64,${bytes.toString("base64")}`;
	encoded.set(id, src);
	return src;
}

export function illustrationsAt(data: Archive, limit: number) {
	const bySubject = new Map<string, Illustration[]>();
	const records = new Map(data.nodes.map((n) => [n.id, n]));
	const seen = new Set<string>();
	for (const entry of manifest) {
		const { id, subject, reveal, year, source } = entry;
		if (entry.review !== "approved" || reveal > limit) continue;
		const node = records.get(subject);
		if (!node) throw Error(`Unknown illustration subject ${subject}`);
		if (node.review !== "approved") continue;
		if (
			seen.has(id) ||
			(entry.guide && entry.guide.reveal < reveal) ||
			node.reveal > reveal ||
			!data.ledger.some(
				(row) => row.episode === reveal && row.sources.includes(source),
			)
		)
			throw Error(`Invalid illustration boundary or source ${id}`);
		seen.add(id);
		const pictures = bySubject.get(subject) ?? [];
		if (pictures.some((p) => p.year === year))
			throw Error(`Duplicate illustration period ${id}`);
		const guide =
			entry.guide && entry.guide.reveal <= limit ? entry.guide : undefined;
		pictures.push({ reveal, year, guide, src: readIllustration(id) });
		bySubject.set(subject, pictures);
	}
	for (const pictures of bySubject.values())
		pictures.sort(
			(a, b) => a.reveal - b.reveal || (a.year ?? 0) - (b.year ?? 0),
		);
	return bySubject;
}
