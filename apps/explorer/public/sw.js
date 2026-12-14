const scope = new URL(self.registration.scope);
const prefix = `dt-shell:${scope.pathname}:`;
const shell = `${prefix}dt-shell-v1`;
const asset = (name) => new URL(name, scope).href;
const index = asset("index.html");
self.addEventListener("install", (event) =>
	event.waitUntil(
		(async () => {
			const page = await fetch(scope, { cache: "reload" });
			if (!page.ok) throw Error("Cannot cache shell");
			const html = await page.clone().text();
			const files = Array.from(
				html.matchAll(/(?:href|src|name="offline-asset" content)="([^"]+)"/g),
				(match) => asset(match[1]),
			).filter((url) => url.startsWith(asset("assets/")));
			if (!files.length) throw Error("Missing viewer assets");
			const cache = await caches.open(shell);
			await cache.addAll([
				...files,
				asset("icon.svg"),
				asset("manifest.webmanifest"),
			]);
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
		fetch(request).catch(async () => {
			const cache = await caches.open(shell);
			return (
				(await cache.match(isIndex ? scope : url, { ignoreVary: isAsset })) ??
				Response.error()
			);
		}),
	);
});
