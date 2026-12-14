import type { Snapshot } from "../schema/index.ts";
export function download(blob: Blob, name: string) {
	const a = document.createElement("a");
	a.href = URL.createObjectURL(blob);
	a.download = name;
	a.click();
	setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
const xml = (s: string) =>
	s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const quote = (v: string) =>
	`"${/^[=+@\-\t\r]/.test(v) ? "'" : ""}${v.replaceAll('"', '""')}"`;
export function encode(data: Snapshot, format: string) {
	if (format === "json") return JSON.stringify(data, null, 2);
	if (format === "csv")
		return [
			[
				"id",
				"kind",
				"label",
				"start",
				"end",
				"from",
				"to",
				"episode",
				"status",
				"references",
				"heading",
				"story",
				"takeaway",
				"briefing",
			],
			...[...data.nodes, ...data.edges].map((n) => [
				n.id,
				n.kind,
				"label" in n ? n.label : "",
				"when" in n ? (n.when?.start ?? "") : "",
				"when" in n ? (n.when?.end ?? "") : "",
				"from" in n ? n.from : "",
				"to" in n ? n.to : "",
				String(n.reveal),
				n.status,
				n.references.join(" "),
				"synopsis" in n ? (n.synopsis?.heading ?? "") : "",
				"synopsis" in n ? (n.synopsis?.story ?? "") : "",
				"synopsis" in n ? (n.synopsis?.takeaway ?? "") : "",
				"synopsis" in n && n.synopsis?.briefing
					? JSON.stringify(n.synopsis.briefing)
					: "",
			]),
		]
			.map((row) => row.map(quote).join(","))
			.join("\r\n");
	if (format === "graphml")
		return `<graphml xmlns="http://graphml.graphdrawing.org/xmlns"><key id="label" for="all" attr.name="label" attr.type="string"/><graph edgedefault="directed">${data.nodes.map((n) => `<node id="n${n.id}"><data key="label">${xml(n.label)}</data></node>`).join("")}${data.edges.map((e) => `<edge source="n${e.from}" target="n${e.to}"><data key="label">${e.kind}</data></edge>`).join("")}</graph></graphml>`;
	throw Error("Unknown format");
}
export async function exportFile(
	data: Snapshot,
	format: string,
	svg: SVGSVGElement | null,
) {
	const name = `snapshot-${data.boundary}.${format}`;
	if (!["svg", "png"].includes(format))
		return download(new Blob([encode(data, format)]), name);
	if (!svg) throw Error("Open the timeline first");
	const copy = svg.cloneNode(true) as SVGSVGElement;
	copy.style.background = "#12191b";
	const file = new Blob([new XMLSerializer().serializeToString(copy)], {
		type: "image/svg+xml",
	});
	if (format === "svg") return download(file, name);
	const image = new Image();
	image.src = URL.createObjectURL(file);
	try {
		await image.decode();
		const canvas = document.createElement("canvas");
		canvas.width = image.width;
		canvas.height = image.height;
		const context = canvas.getContext("2d");
		if (!context) throw Error("Canvas unavailable");
		context.fillStyle = "#12191b";
		context.fillRect(0, 0, image.width, image.height);
		context.drawImage(image, 0, 0);
		const output = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve),
		);
		if (!output) throw Error("Image too large. Reduce zoom or filter events.");
		download(output, name);
	} finally {
		URL.revokeObjectURL(image.src);
	}
}
