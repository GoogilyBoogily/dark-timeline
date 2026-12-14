import {
	snapshot,
	settings,
	type Settings,
	type Snapshot,
} from "../../packages/schema/index.ts";
export const base = new URL(import.meta.env.BASE_URL, document.baseURI);
const suffix = base.pathname === "/" ? "" : `:${base.pathname}`;
export const key = `dt-preferences${suffix}`;
export const photoKey = `dt-photos${suffix}`;
export function photosEnabled() {
	try {
		const value = localStorage.getItem(photoKey);
		if (value === null) return true;
		if (value !== "off")
			console.warn("Invalid photo preference. Using local illustrations.");
	} catch {
		console.warn("Photo preference unavailable. Using local illustrations.");
	}
	return false;
}
export const initial: Settings = {
	boundary: 0,
	compressed: true,
	bookmarks: [],
	split: false,
};
export function restore() {
	try {
		const raw = localStorage.getItem(key);
		return raw ? settings.parse(JSON.parse(raw)) : null;
	} catch {
		console.warn(
			"Preferences unavailable or invalid. Starting at episode zero.",
		);
		return null;
	}
}
const cacheName = `dt-snapshots${suffix}`;
const path = (n: number) => new URL(`b/${n}.json`, base).href;
let queue = Promise.resolve();
function serialize(task: () => Promise<void>) {
	const next = queue.then(task, task);
	queue = next;
	return next;
}
export function prune(limit: number) {
	return serialize(async () => {
		if (!window.caches) return;
		const cache = await caches.open(cacheName);
		for (const request of await cache.keys()) {
			const file = new URL(request.url).pathname.split("/").pop();
			const episode = file?.match(/^(\d+)\.json$/)?.[1];
			if (
				episode &&
				request.url === path(Number(episode)) &&
				Number(episode) > limit
			)
				await cache.delete(request);
		}
	});
}
export function pin(data: Snapshot) {
	return serialize(async () => {
		if (!navigator.serviceWorker)
			throw Error("Offline mode requires HTTPS or localhost");
		const registration = await navigator.serviceWorker.getRegistration();
		if (registration?.scope !== base.href)
			throw Error(
				"Offline mode unavailable. Use the production build and reload.",
			);
		await Promise.race([
			navigator.serviceWorker.ready,
			new Promise((_, reject) =>
				setTimeout(
					() => reject(Error("Offline installation timed out")),
					10000,
				),
			),
		]);
		const cache = await caches.open(cacheName);
		function outdated() {
			const current = restore();
			return current && current.boundary < data.boundary;
		}
		if (outdated())
			throw Error(
				"Saved progress is earlier. Update remembered progress before saving this episode offline.",
			);
		await cache.put(path(data.boundary), new Response(JSON.stringify(data)));
		if (outdated()) {
			await cache.delete(path(data.boundary));
			throw Error("Saved episode removed after rollback.");
		}
	});
}
export async function load(n: number, signal: AbortSignal) {
	const url = path(n);
	let response: Response;
	try {
		response = await fetch(url, { cache: "no-store", signal });
	} catch (error) {
		if (signal.aborted || !window.caches) throw error;
		const saved = await (await caches.open(cacheName)).match(url);
		if (!saved)
			throw Error("Offline. This episode has not been saved.", {
				cause: error,
			});
		response = saved;
	}
	if (!response.ok)
		throw Error(`Snapshot unavailable · HTTP ${response.status}`);
	const data = snapshot.parse(await response.json());
	if (
		data.boundary !== n ||
		data.nodes.some((item) => item.reveal > n) ||
		data.edges.some((item) => item.reveal > n)
	)
		throw Error("Snapshot boundary mismatch");
	return data;
}
export async function isPinned(boundary: number) {
	if (!window.caches || !(await caches.has(cacheName))) return false;
	return !!(await (await caches.open(cacheName)).match(path(boundary)));
}
