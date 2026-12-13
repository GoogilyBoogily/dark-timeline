import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const root = new URL("apps/explorer/dist/", import.meta.url);
const mime = {
	js: "text/javascript",
	css: "text/css",
	html: "text/html",
	svg: "image/svg+xml",
	webmanifest: "application/manifest+json",
	json: "application/json",
};
await readFile(new URL("index.html", root));
createServer(async (request, response) => {
	const file = request.url.split("?")[0].slice(1) || "index.html";
	if (
		!/^(assets\/[\w-]+\.(?:js|css)|b\/(?:[0-9]|1[0-9]|2[0-6])\.json|index\.html|sw\.js|manifest\.webmanifest|icon\.svg)$/.test(
			file,
		)
	) {
		response.writeHead(404).end();
		return;
	}
	try {
		const bytes = await readFile(new URL(file, root));
		response
			.writeHead(200, {
				"Content-Type": mime[file.split(".").pop()],
				"Cache-Control": file.startsWith("b/") ? "no-store" : "no-cache",
			})
			.end(bytes);
	} catch (error) {
		console.error("Asset unavailable", file, error.code);
		response.writeHead(error.code === "ENOENT" ? 404 : 500).end();
	}
}).listen(5173, "127.0.0.1", () => console.log("http://127.0.0.1:5173"));
