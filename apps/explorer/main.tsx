import { Questions, Relatives } from "./context.tsx";
import { Navigation, useRecords } from "./navigation.tsx";
import { Gallery, GuideContext, PictureLink } from "./gallery.tsx";
import { Menu } from "./menu.tsx";
import { Inspector, Records } from "./records.tsx";
import { selectView } from "./view-model.ts";
import { Horizontal } from "../../packages/visualization/horizontal.tsx";
import { flushSync } from "react-dom";
import { Synopsis } from "./synopsis.tsx";
import { episodeCode as code } from "../../packages/temporal-engine/episodes.ts";
import { useEffect, useState, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
	backup,
	type Settings,
	type Snapshot,
} from "../../packages/schema/index.ts";
import { download, exportFile } from "../../packages/export/index.ts";
import {
	indexGraph,
	networks,
	people,
} from "../../packages/knowledge-graph/index.ts";
import { journey } from "../../packages/temporal-engine/index.ts";
import { lazy, Suspense } from "react";
import { Timeline } from "../../packages/visualization/timeline.tsx";
import {
	base,
	initial,
	restore,
	key,
	load,
	pin,
	isPinned,
	prune,
	photoKey,
	photosEnabled,
} from "./storage";
import "./style.css";
const worker = import.meta.env.PROD && navigator.serviceWorker;
const installing = worker
	? worker
			.register(new URL("sw.js", base))
			.then((registration) => registration && worker.ready)
			.catch((error) => console.warn("Offline shell unavailable", error))
	: undefined;
const Network = lazy(async () => {
	// An empty first import stays in the browser's module map until reload.
	if (worker && !worker.controller)
		await Promise.race([
			installing,
			new Promise((resolve) => setTimeout(resolve, 3000)),
		]);
	try {
		const { Network: component } = await import(
			"../../packages/visualization/index.tsx"
		);
		if (typeof component !== "function")
			throw Error("Missing Network export in graph module");
		return { default: component };
	} catch (error) {
		console.error(
			"Could not load the graph module. Reconnect and reload.",
			error,
		);
		return {
			default: function GraphUnavailable() {
				return (
					<p role="alert">
						Graph unavailable. Use the connections table below, or reconnect and
						reload to retry.
					</p>
				);
			},
		};
	}
});
const options = Array.from({ length: 27 }, (_, i) => (
	<option key={i} value={i}>
		{code(i)}
	</option>
));
const saved = restore();
const reason = (e: unknown) => (e instanceof Error ? e.message : String(e));
function App() {
	const [onlineImages, setOnlineImages] = useState(photosEnabled);
	useEffect(() => {
		function syncPhotos(event: StorageEvent) {
			if (event.key === photoKey || event.key === null)
				setOnlineImages(photosEnabled());
		}
		window.addEventListener("storage", syncPhotos);
		return () => window.removeEventListener("storage", syncPhotos);
	}, []);
	function changePhotos(enabled: boolean) {
		setOnlineImages(enabled);
		try {
			if (enabled) localStorage.removeItem(photoKey);
			else localStorage.setItem(photoKey, "off");
		} catch {
			notify(
				"Could not save photo preference. This change applies only to this tab until reload.",
			);
		}
	}
	const [view, go] = useState(saved?.boundary ? "Synopsis" : "Timeline");
	const [prefs, update] = useState(saved ?? initial);
	const [persist, setPersistence] = useState(!!saved);
	const [message, notify] = useState("");
	const [snapshot, show] = useState<Snapshot>();
	const limit = prefs.boundary;
	function change(next: Settings) {
		if (!next.boundary) {
			go("Timeline");
			prune(0).catch(() => notify("Offline cleanup failed"));
		}
		show(undefined);
		notify("");
		set(next);
	}
	function set(next: Settings, save = persist) {
		try {
			if (save) {
				const latest = restore();
				if (
					latest &&
					(latest.boundary < limit || !persist) &&
					next.boundary > latest.boundary
				) {
					update(latest);
					setPersistence(true);
					notify(
						"Progress changed in another tab. Review the selected episode.",
					);
					return;
				}
				localStorage.setItem(key, JSON.stringify(next));
			} else if (persist) localStorage.removeItem(key);
		} catch {
			notify("Storage unavailable. Preferences could not be saved.");
		}
		update(next);
		setPersistence(save);
	}
	useEffect(() => {
		function reconcile(event?: StorageEvent) {
			if (event && event.key !== key && event.key !== null) return;
			const latest = restore();
			if (!latest) {
				setPersistence(false);
				return;
			}
			if (!persist || latest.boundary > limit) return;
			if (latest.boundary < limit) {
				show(undefined);
				if (!latest.boundary) {
					go("Timeline");
					prune(0).catch(() => notify("Offline cleanup failed"));
				}
			}
			update(latest);
			setPersistence(true);
		}
		const resume = () => {
			if (document.visibilityState === "visible" && persist) reconcile();
		};
		window.addEventListener("storage", reconcile);
		document.addEventListener("visibilitychange", resume);
		return () => {
			window.removeEventListener("storage", reconcile);
			document.removeEventListener("visibilitychange", resume);
		};
	}, [limit, persist]);
	useEffect(() => {
		const cancel = new AbortController();
		if (limit)
			prune(limit).catch(() =>
				notify("Could not remove offline files. Clear site storage."),
			);
		if (limit)
			load(limit, cancel.signal)
				.then((data) => {
					if (!cancel.signal.aborted) show(data);
				})
				.catch((error) => {
					if (!cancel.signal.aborted) notify(reason(error));
				});
		return () => cancel.abort();
	}, [limit]);
	async function importPrefs(file: File) {
		try {
			const { photos, ...next } = backup.parse(JSON.parse(await file.text()));
			if (
				next.boundary > limit &&
				!confirm(`Change progress to ${code(next.boundary)}?`)
			)
				return;
			if (photos !== undefined) changePhotos(photos);
			if (next.boundary === limit) set(next);
			else change(next);
		} catch {
			notify("Invalid preferences file. Your settings have not changed.");
		}
	}
	return (
		<GuideContext.Provider value={onlineImages}>
			<header>
				<strong className="brand">
					<img
						width="32"
						height="32"
						alt=""
						src={new URL("icon.svg", base).href}
					/>
					DARK <small> / TIMELINE EXPLORER</small>
				</strong>
				<label>
					<span>Last completed</span>{" "}
					<select
						value={limit}
						onChange={(e) => change({ ...prefs, boundary: +e.target.value })}
					>
						{options}
					</select>
				</label>
				<Menu key={limit} title="Preferences">
					<label className="guide-toggle">
						<input
							type="checkbox"
							checked={onlineImages}
							onChange={(event) => changePhotos(event.target.checked)}
						/>
						<span>
							Show Netflix photos
							<small>
								Loading photos shares your IP address with dark.netflix.io. This
								choice is saved separately from viewing progress.
							</small>
						</span>
					</label>
					<label>
						<input
							type="checkbox"
							checked={persist}
							onChange={(e) => set(prefs, e.target.checked)}
						/>{" "}
						Remember on this device
					</label>
					<button
						type="button"
						onClick={() =>
							download(
								new Blob([JSON.stringify({ ...prefs, photos: onlineImages })]),
								"preferences.json",
							)
						}
					>
						Save settings & bookmarks
					</button>
					<label>
						Import settings
						<input
							type="file"
							accept=".json"
							onChange={(e) => {
								const f = e.target.files?.[0];
								if (f) void importPrefs(f);
								e.target.value = "";
							}}
						/>
					</label>
				</Menu>
			</header>
			<div role="status">{message}</div>
			{!limit ? (
				<main className="welcome">
					<div className="rings" aria-hidden="true">
						<i />
						<i />
						<i />
					</div>
					<small>01 — 26 &nbsp; / &nbsp; VIEWING PROGRESS</small>
					<h1>
						Where did you
						<br />
						leave off?
					</h1>
					<p>
						Choose the last episode you finished. Only information available up
						to that point will appear. Starting S1 · E01? No prior viewing
						needed.
					</p>
					<label>
						Completed through{" "}
						<select
							value={0}
							onChange={(e) => change({ ...prefs, boundary: +e.target.value })}
						>
							{options}
						</select>
					</label>
				</main>
			) : snapshot?.boundary === limit ? (
				<Explore
					requested={view}
					go={go}
					advance={() => change({ ...prefs, boundary: limit + 1 })}
					key={limit}
					data={snapshot}
					prefs={prefs}
					set={set}
				/>
			) : (
				<main>
					{message ? (
						<button type="button" onClick={() => location.reload()}>
							Reload
						</button>
					) : (
						"Loading selected episode…"
					)}
				</main>
			)}
		</GuideContext.Provider>
	);
}
type Props = {
	requested: string;
	go: (view: string) => void;
	advance: () => void;
	data: Snapshot;
	prefs: Settings;
	set: (s: Settings) => void;
};
function Explore({ data, prefs, set, requested, go, advance }: Props) {
	const worlds = data.nodes.some((n) => n.kind === "world");
	const view = requested === "Worlds" && !worlds ? "Objects" : requested;
	function navigate(name: string) {
		setActive("");
		go(name);
		if (view !== name && name !== "Search") find("");
		showFilters(false);
		if (name === "Search" && view !== "Search") {
			filterBy("");
			narrow(0);
		}
	}
	const [query, find] = useState("");
	const { active, setActive, year, setYear, recent, history } = useRecords();
	const [filters, showFilters] = useState(false);
	const opener = useRef<HTMLElement | null>(null);

	function pick(id: string, appearance?: number) {
		if (
			document.activeElement instanceof HTMLElement &&
			!document.activeElement.closest("aside")
		)
			opener.current = document.activeElement;
		setActive(id, appearance);
	}
	function close() {
		setActive("");
		opener.current?.focus({ preventScroll: true });
	}
	useEffect(() => {
		if (!active) return;
		function handleEscape(e: KeyboardEvent) {
			if (
				e.key === "Escape" &&
				!e.defaultPrevented &&
				!document.querySelector("dialog[open]") &&
				(!(e.target instanceof HTMLSelectElement) ||
					e.target === opener.current)
			)
				close();
		}
		document.addEventListener("keydown", handleEscape);
		return () => document.removeEventListener("keydown", handleEscape);
	}, [active]);
	const position = useRef("");
	const [horizontal, setHorizontal] = useState(true);
	const board = view === "Timeline" && horizontal;
	const [zoom, magnify] = useState(1);
	const [first, choose] = useState("");
	const [second, compare] = useState("");
	const [facet, filterBy] = useState("");
	const [episode, narrow] = useState(0);
	const [status, say] = useState("");
	const [available, markSaved] = useState(false);
	useEffect(() => {
		isPinned(data.boundary)
			.then(markSaved)
			.catch(() => say("Could not read offline status."));
	}, [data.boundary]);
	const graph = useMemo(() => indexGraph(data), [data]);
	const focused = graph.items.get(active);

	const persons = data.nodes.filter((n) => people.includes(n.kind));
	const subject = first || persons[0]?.id;
	const characters = (exclude?: string) =>
		persons
			.filter((n) => n.id !== exclude)
			.map((n) => (
				<option key={n.id} value={n.id}>
					{n.label}
				</option>
			));
	const timeline = view === "Timeline" || prefs.split;
	const network = !!networks[view] || prefs.split;
	const { bookmarks } = prefs;
	const { allowed, rows, times, nodes, edges } = useMemo(
		() =>
			selectView(data, graph, {
				view,
				query,
				facet,
				episode,
				bookmarks,
				subject,
				second,
			}),
		[data, graph, view, query, facet, episode, bookmarks, subject, second],
	);
	function path(id: string) {
		const person = graph.items.get(id);
		const sequence = journey(data, id, graph).filter(allowed);
		const ordered = graph
			.related(id, ["experience"], true)
			.map((r) => r.item)
			.filter(allowed);
		const other = sequence.filter((item) => !ordered.includes(item));
		return (
			<section>
				<h3>
					{person?.illustrations ? (
						<PictureLink
							key={person.id}
							item={person}
							selection={active === id ? { year, choose: setYear } : undefined}
						/>
					) : (
						person?.label
					)}
				</h3>
				{!ordered.length && !other.length && (
					<p>No appearances match these filters.</p>
				)}
				{!!ordered.length && (
					<>
						<small>Experience order · inferred</small>
						<Records items={ordered} active={active} pick={pick} />
					</>
				)}
				{!!other.length && (
					<>
						<small>Other appearances · episode order</small>
						<Records items={other} active={active} pick={pick} />
					</>
				)}
			</section>
		);
	}
	const timelineProps = {
		nodes: times,
		edges: data.edges,
		active,
		select: pick,
		compressed: prefs.compressed,
		zoom,
	};
	async function save(format: string, full = false) {
		try {
			if (
				full &&
				!confirm(
					"Export all 26 episodes? This file contains unrestricted spoilers.",
				)
			)
				return;
			const input = full ? await load(26, new AbortController().signal) : data;
			if (board && (format === "svg" || format === "png")) {
				const host = document.createElement("div");
				const root = createRoot(host);
				try {
					flushSync(() =>
						root.render(<Timeline {...timelineProps} printWidth={960} />),
					);
					await exportFile(input, format, host.querySelector(".scroll svg"));
				} finally {
					root.unmount();
				}
			} else
				await exportFile(input, format, document.querySelector(".scroll svg"));
		} catch (e) {
			say(reason(e));
		}
	}
	return (
		<main className="explorer">
			<Navigation view={view} navigate={navigate} worlds={worlds} />
			{view === "Synopsis" ? (
				<Synopsis data={data} advance={advance} />
			) : (
				<>
					<div className="tools filters">
						<button
							className="mobile-toggle"
							type="button"
							aria-expanded={filters}
							onClick={() => showFilters(!filters)}
						>
							Options{facet || episode ? " •" : ""}
						</button>
						<input
							aria-label="Search"
							type="search"
							placeholder={
								view === "Gallery"
									? "Search illustrated records"
									: view === "Search" && (episode || facet)
										? "Search filtered records"
										: "Search all visible records"
							}
							autoComplete="off"
							value={query}
							onChange={(e) => {
								find(e.target.value);
								if (view !== "Search" && view !== "Gallery") navigate("Search");
								else setActive("");
							}}
						/>
						{facet || episode || query ? (
							<button
								type="button"
								onClick={() => {
									setActive("");
									filterBy("");
									narrow(0);
									find("");
								}}
							>
								Clear filters
							</button>
						) : null}
						<div className={filters ? "extras expanded" : "extras"}>
							<label>
								Focus{" "}
								<select
									className="focus-select"
									value={facet}
									onChange={(e) => {
										pick(e.target.value);
										filterBy(e.target.value);
									}}
								>
									<option value="">All records</option>
									{data.nodes
										.filter((n) =>
											[
												...people,
												"object",
												"copy",
												"location",
												"world",
												"reality",
											].includes(n.kind),
										)
										.map((n) => (
											<option key={n.id} value={n.id}>
												{n.kind} · {n.label}
											</option>
										))}
								</select>
							</label>
							<label>
								Revealed in{" "}
								<select
									value={episode}
									onChange={(e) => {
										setActive("");
										narrow(+e.target.value);
									}}
								>
									<option value={0}>All watched</option>
									{options.slice(1, data.boundary + 1)}
								</select>
							</label>
							<label>
								<input
									type="checkbox"
									checked={prefs.split}
									onChange={() => set({ ...prefs, split: !prefs.split })}
								/>{" "}
								Split screen
							</label>
							<button
								type="button"
								onClick={() =>
									pin(data)
										.then(() => {
											markSaved(true);
											say(`Saved offline · ${code(data.boundary)}`);
										})
										.catch((e) => say(reason(e)))
								}
							>
								{available ? "Update offline copy" : "Save episode offline"}
							</button>
							<Menu title="Export">
								{board && <small>Images use the row layout</small>}
								{[
									"json",
									"csv",
									"graphml",
									...(timeline ? ["svg", "png"] : []),
								].map((format) => (
									<button
										type="button"
										key={format}
										onClick={() => void save(format)}
									>
										{format.toUpperCase()}
									</button>
								))}
								<button type="button" onClick={() => void save("json", true)}>
									Unrestricted JSON…
								</button>
							</Menu>
						</div>
					</div>
					<div role="status">{status}</div>
					<div className="workspace">
						<article>
							<div className="tools view-title">
								<h1>{view}</h1>
								<small>
									{rows.length}{" "}
									{view === "Timeline"
										? "events"
										: view === "Gallery"
											? "illustrated records"
											: "records"}
								</small>
								{view === "Timeline" && (
									<button
										type="button"
										onClick={() => setHorizontal(!horizontal)}
									>
										{horizontal ? "Row view" : "Horizontal view"}
									</button>
								)}
								{timeline && (
									<>
										<button
											type="button"
											onClick={() =>
												set({ ...prefs, compressed: !prefs.compressed })
											}
										>
											{prefs.compressed ? "Compressed" : "Proportional"}
										</button>
										<label>
											Zoom{" "}
											<input
												type="range"
												min="1"
												max="4"
												step=".25"
												value={zoom}
												onChange={(e) => magnify(+e.target.value)}
											/>
										</label>
									</>
								)}
							</div>
							{view === "Search" &&
								!query &&
								!facet &&
								!episode &&
								recent.length > 0 && (
									<div className="tools recent">
										<small>Recently viewed</small>
										{recent.map((id) => (
											<button key={id} type="button" onClick={() => pick(id)}>
												{graph.items.get(id)?.label}
											</button>
										))}
									</div>
								)}
							{view === "Journeys" && subject && (
								<>
									<div className="tools">
										<label>
											Character{" "}
											<select
												value={subject}
												onChange={(e) => {
													pick(e.target.value);
													choose(e.target.value);
													if (second === e.target.value) compare("");
												}}
											>
												{characters()}
											</select>
										</label>
										<label>
											Compare{" "}
											<select
												value={second}
												onChange={(e) => {
													pick(e.target.value);
													compare(e.target.value);
												}}
											>
												<option value="">None</option>
												{characters(subject)}
											</select>
										</label>
									</div>
									<div className={second ? "dual" : ""}>
										{path(subject)}
										{second && path(second)}
									</div>
								</>
							)}
							<div className={prefs.split ? "dual" : ""}>
								{board ? (
									<Horizontal
										position={position}
										{...timelineProps}
										items={graph.items}
									/>
								) : (
									timeline && <Timeline {...timelineProps} />
								)}
								{network &&
									(nodes.length ? (
										<Suspense fallback={<p role="status">Loading graph…</p>}>
											<Network
												context={
													view === "Family"
														? (person) => (
																<Relatives
																	person={person}
																	edges={edges}
																	graph={graph}
																	pick={pick}
																/>
															)
														: undefined
												}
												preferred={
													facet || (view === "Journeys" ? subject : undefined)
												}
												nodes={nodes}
												edges={edges}
												select={pick}
												active={active}
											/>
										</Suspense>
									) : (
										<p>No connections match this view.</p>
									))}
							</div>
							{network && (
								<details key={`${view}-links`} className="connections-table">
									<summary>Connections table ({edges.length})</summary>
									<table>
										<thead>
											<tr>
												<th>From</th>
												<th>Relationship</th>
												<th>To</th>
											</tr>
										</thead>
										<tbody>
											{edges.map((e) => (
												<tr key={e.id}>
													<td>
														<button type="button" onClick={() => pick(e.from)}>
															{graph.items.get(e.from)?.label}
														</button>
													</td>
													<td>
														{e.kind}{" "}
														{e.travelers
															?.map((id) => graph.items.get(id)?.label)
															.join(", ")}{" "}
														→
													</td>
													<td>
														<button type="button" onClick={() => pick(e.to)}>
															{graph.items.get(e.to)?.label}
														</button>
													</td>
												</tr>
											))}
										</tbody>
									</table>
								</details>
							)}
							{view === "Narrative" && (
								<p>Grouped by episode. Within-episode order is approximate.</p>
							)}
							{view === "Gallery" ? (
								<Gallery
									items={rows}
									episode={episode}
									active={active}
									year={year}
									open={pick}
								/>
							) : rows.length && view === "Mysteries" ? (
								<Questions rows={rows} graph={graph} pick={pick} />
							) : rows.length ? (
								network || timeline ? (
									<details key={view} className="record-list">
										<summary>Records table ({rows.length})</summary>
										<Records items={rows} active={active} pick={pick} />
									</details>
								) : (
									<Records items={rows} active={active} pick={pick} />
								)
							) : (
								<p className="empty">
									{view === "Bookmarks" && !bookmarks.length
										? "Select a record and choose Bookmark to save it here."
										: "No records match this view."}
								</p>
							)}
						</article>
						{focused ? (
							<Inspector
								seeFamily={
									view === "Family"
										? undefined
										: (id) => {
												go("Family");
												showFilters(false);
												find("");
												filterBy("");
												narrow(0);
												pick(id, year);
											}
								}
								history={history}
								allowed={allowed}
								chooseYear={setYear}
								item={focused}
								year={year}
								graph={graph}
								prefs={prefs}
								set={set}
								close={close}
								pick={pick}
								seeJourney={(id) => {
									choose(id);
									compare("");
									find("");
									filterBy("");
									narrow(0);
									navigate("Journeys");
								}}
							/>
						) : (
							<aside className="hint">
								<small>INSPECTOR</small>
								<h2>{timeline ? "Select an event" : "Select a record"}</h2>
								<p>
									{view === "Gallery"
										? "Select a card to compare appearances by year. Episode codes mark when each appearance becomes available. Photos can unlock later."
										: board
											? "Choose a year or date to move along the timeline. Select an event for details or trace a jump to follow both ends."
											: timeline
												? "Choose a row to see the people, places and evidence behind it."
												: network
													? "Select a node to explore its connections. Labels describe each record’s role relative to the highlighted one."
													: "Choose a row to see its evidence and connections."}
								</p>
								<hr />
								<p>
									Selected scenes reconstructed from secondary sources. Dates
									and personal sequences can be incomplete.
								</p>
							</aside>
						)}
					</div>
				</>
			)}
		</main>
	);
}
const root = document.getElementById("root");
if (!root) throw Error("Missing mount point");
createRoot(root).render(<App />);
