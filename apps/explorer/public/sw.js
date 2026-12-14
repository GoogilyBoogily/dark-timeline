const scope = new URL(self.registration.scope);
const prefix = `dt-shell:${scope.pathname}:`;
const shell = `${prefix}dt-shell-v1`;
const asset = (name) => new URL(name, scope).href;
const index = asset("index.html");
async function shellFile(url) {
	const response = await fetch(url, { cache: "reload" });
	if (!response.ok)
		throw Error(`Shell request failed with HTTP ${response.status}`);
	if ((await response.clone().arrayBuffer()).byteLength) return response;
	// Some CDN responses are empty even with status 200. A full range requests the uncompressed representation.
	const retry = await fetch(url, {
		cache: "no-store",
		headers: { Range: "bytes=0-" },
	});
	const bytes = await retry.arrayBuffer();
	const size = bytes.byteLength;
	if (
		!size ||
		(retry.status !== 200 &&
			!(
				retry.status === 206 &&
				retry.headers.get("Content-Range") === `bytes 0-${size - 1}/${size}`
			))
	)
		throw Error("Incomplete shell response");
	const headers = new Headers(retry.headers);
	for (const key of ["Content-Range", "Content-Encoding", "Content-Length"])
		headers.delete(key);
	return new Response(bytes, { headers });
}
self.addEventListener("install", (event) =>
	event.waitUntil(
		(async () => {
			const page = await shellFile(scope.href);
			const html = await page.clone().text();
			const files = Array.from(
				html.matchAll(/(?:href|src|name="offline-asset" content)="([^"]+)"/g),
				(match) => asset(match[1]),
			).filter((url) => url.startsWith(asset("assets/")));
			if (!files.length) throw Error("Missing viewer assets");
			const cache = await caches.open(shell);
			const urls = [...files, asset("icon.svg"), asset("manifest.webmanifest")];
			await Promise.all(
				urls.map(async (url) => cache.put(url, await shellFile(url))),
			);
			await cache.put(scope, page);
			await self.skipWaiting();
		})(),
	),
);
self.addEventListener("activate", (event) =>
	event.waitUntil(
		(async () => {
			for (const name of await caches.keys()) {
				const legacy =
					scope.pathname === "/" && /^dt-shell-[a-f0-9]{16}$/.test(name);
				if (legacy || (name.startsWith(prefix) && name !== shell))
					await caches.delete(name);
			}
			await self.clients.claim();
		})(),
	),
);
self.addEventListener("fetch", (event) => {
	const request = event.request;
	if (request.method !== "GET" || !request.url.startsWith(scope.href)) return;
	const url = new URL(request.url);
	url.search = "";
	const isIndex = url.href === scope.href || url.href === index;
	const isAsset = url.href.startsWith(asset("assets/"));
	if (
		!isIndex &&
		!isAsset &&
		url.href !== asset("icon.svg") &&
		url.href !== asset("manifest.webmanifest")
	)
		return;
	event.respondWith(
		(async () => {
			const key = isIndex ? scope : url;
			const cache = await caches.open(shell);
			const saved = await cache.match(key, { ignoreVary: isAsset });
			if (isAsset && saved) return saved;
			try {
				return await shellFile(request.url);
			} catch (error) {
				if (saved) return saved;
				throw error;
			}
		})(),
	);
});
