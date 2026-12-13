import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { validate } from "../../packages/validation/index.ts";
import { relations } from "../../packages/schema/index.ts";
import { Network } from "../../packages/visualization/index.tsx";
import { download } from "../../packages/export/index.ts";
import canon from "../../data/canon/nodes.json";
import scenes from "../../data/narrative/scenes.json";
import notes from "../../data/interpretations/notes.json";
import tours from "../../data/guided-tours/routes.json";
import edges from "../../data/canon/edges.json";
import sources from "../../data/sources/index.json";
import ledger from "../../data/sources/coverage.json";
import "../explorer/style.css";
import "./editor.css";
const original = validate({
	nodes: [...canon, ...scenes, ...notes, ...tours],
	edges,
	sources,
	ledger,
});
const fresh = () => crypto.randomUUID().replaceAll("-", "").slice(0, 16);
function Editor() {
	const [data, set] = useState(original);
	const [dirty, mark] = useState(false);
	const [baseline, setBaseline] = useState("");
	const [text, write] = useState("");
	const pending = text !== baseline;

	const [importing, busy] = useState(false);
	const recordEditor = useRef<HTMLTextAreaElement>(null);
	const [active, pick] = useState("");
	useEffect(() => {
		if (active) recordEditor.current?.focus();
	}, [active]);
	useEffect(() => {
		if (!dirty && !pending) return;
		const warn = (event: BeforeUnloadEvent) => {
			event.preventDefault();
			event.returnValue = true;
		};
		window.addEventListener("beforeunload", warn);
		return () => window.removeEventListener("beforeunload", warn);
	}, [dirty, pending]);
	const [message, say] = useState("");
	const [filter, search] = useState("");
	const [drafts, review] = useState(false);
	const [from, select] = useState(data.nodes[0].id);
	const [connect, begin] = useState("");
	const [kind, choose] = useState<(typeof relations)[number]>("cause");
	const [source, cite] = useState(sources[0].id);
	const [traveler, assign] = useState("");
	const [locator, describe] = useState("");

	const current = data.nodes.find((n) => n.id === from) ?? data.nodes[0];
	const matchesQuery = (text: string) =>
		text.toLowerCase().includes(filter.trim().toLowerCase());
	const matches = data.nodes.filter(
		(n) => (!drafts || n.review === "draft") && matchesQuery(n.label),
	);
	const links = data.edges.filter((e) => e.from === from || e.to === from);
	const ids = new Set([from, ...links.flatMap((e) => [e.from, e.to])]);
	const nodes = data.nodes.filter((n) => ids.has(n.id));
	const records = [
		...matches,
		...(drafts ? [] : data.sources.filter((s) => matchesQuery(s.title))),
		...(drafts ? data.edges.filter((e) => e.review === "draft") : links).filter(
			(e) => matchesQuery(`${e.kind} ${e.id}`),
		),
	];
	function finishEditing() {
		setBaseline("");
		write("");
		pick("");
	}
	function edit(item: { id: string }) {
		if (pending) return;
		pick(item.id);
		const initial = JSON.stringify(item, null, 2);
		setBaseline(initial);
		write(initial);
	}
	function commit(value: unknown, origin: "edit" | "import" = "edit") {
		try {
			const next = validate(value);
			if (!next.nodes.length || !next.sources.length)
				throw Error("Archive needs nodes and sources");
			set(next);
			mark(origin === "edit");
			say(
				origin === "edit"
					? "Validated in memory. Export to keep changes."
					: "Archive imported.",
			);
			finishEditing();
			begin("");
			return next;
		} catch (e) {
			say(String(e));
			return null;
		}
	}
	function apply(approved: boolean) {
		try {
			const item = JSON.parse(text);
			if (approved && "review" in item) item.review = "approved";
			if (item.id !== active) throw Error("The identifier must stay fixed");
			const next = data;
			const collection = [...next.nodes, ...next.edges, ...next.sources].find(
				(n) => n.id === active,
			);
			if (!collection) throw Error("Missing record");
			const replace = <T extends { id: string }>(list: T[]) =>
				list.map((r) => (r.id === active ? item : r));
			commit({
				...next,
				nodes: replace(next.nodes),
				edges: replace(next.edges),
				sources: replace(next.sources),
			});
		} catch (e) {
			say(String(e));
		}
	}
	function selectNode(id: string) {
		if (!connect) {
			select(id);
			return;
		}
		if (pending) {
			say("Apply or cancel the current edit first.");
			return;
		}
		if (!locator.trim()) {
			say("Enter an evidence locator before selecting a target.");
			return;
		}
		const travelerNode =
			kind === "jump" ? data.nodes.find((n) => n.id === traveler) : undefined;
		if (kind === "jump" && !travelerNode) {
			say("Choose a traveler first.");
			return;
		}
		const target = data.nodes.find((n) => n.id === id);
		if (!target) return;
		commit({
			...data,
			edges: [
				...data.edges,
				{
					from: connect,
					travelers: kind === "jump" ? [traveler] : undefined,
					to: id,
					kind,
					id: fresh(),
					review: "draft",
					order: ["step", "experience"].includes(kind)
						? Math.max(
								0,
								...links
									.filter((e) => e.kind === kind && e.from === connect)
									.map((e) => e.order ?? 0),
							) + 1
						: undefined,
					reveal: Math.max(
						current.reveal,
						target.reveal,
						travelerNode?.reveal ?? 0,
					),
					status: "plausible",
					evidence: [{ source, locator }],
				},
			],
		});
	}
	function add(type: "source" | "node") {
		const id = fresh();
		const item =
			type === "node"
				? {
						reveal: current.reveal,
						id,
						label: "Untitled",
						kind: "claim",
						position: undefined,
						when: undefined,
						media: undefined,
						status: "unknown",
						review: "draft",
						evidence: [{ source, locator }],
					}
				: {
						id,
						title: "New source",
						category: "reference",
						url: "https://example.org/",
					};
		if (type === "node" && !locator.trim()) {
			say("Enter a locator first.");
			return;
		}
		if (
			commit(
				type === "node"
					? { ...data, nodes: [...data.nodes, item] }
					: { ...data, sources: [...data.sources, item] },
			)
		)
			edit(item);
	}
	return (
		<main className="editor">
			<header>
				<h1>Research editor</h1>
				<small>Full-series spoilers · Local session</small>
			</header>
			<div className="session">
				{pending
					? "Apply or cancel your edit before exporting."
					: dirty
						? "Changes in memory · Export before closing"
						: "Archive ready"}
			</div>
			<div className="tools">
				<button
					type="button"
					disabled={pending || importing}
					onClick={() => {
						download(new Blob([JSON.stringify(data, null, 2)]), "archive.json");
						mark(false);
					}}
				>
					Export archive
				</button>
				<label>
					Import archive{" "}
					<input
						type="file"
						disabled={pending || importing}
						accept=".json"
						onChange={async (e) => {
							const file = e.target.files?.[0];
							e.target.value = "";
							if (!file) return;
							try {
								busy(true);
								const incoming = JSON.parse(await file.text());
								if (
									dirty &&
									!confirm(
										"Replace unexported changes with the imported archive?",
									)
								)
									return;
								const next = commit(incoming, "import");
								if (next) {
									select(next.nodes[0].id);
									cite(next.sources[0].id);
									assign("");
									search("");
									review(false);
									describe("");
								}
							} catch (error) {
								say(String(error));
							} finally {
								busy(false);
							}
						}}
					/>
				</label>
			</div>
			<div role="status">{message}</div>
			<div className="dual" inert={importing}>
				<section>
					<div className="tools record-filters">
						<input
							aria-label="Find record"
							placeholder="Find record"
							value={filter}
							onChange={(e) => search(e.target.value)}
						/>
						<label>
							<input
								type="checkbox"
								checked={drafts}
								onChange={() => review(!drafts)}
							/>{" "}
							Review drafts
						</label>
					</div>
					<h2>{current.label}</h2>
					<div className="tools">
						<label>
							Evidence{" "}
							<select value={source} onChange={(e) => cite(e.target.value)}>
								{data.sources.map((s) => (
									<option key={s.id} value={s.id}>
										{s.title}
									</option>
								))}
							</select>
						</label>
						<input
							placeholder="Evidence locator"
							aria-label="Evidence locator"
							value={locator}
							onChange={(e) => describe(e.target.value)}
						/>
						<button
							type="button"
							disabled={pending || importing}
							onClick={() => add("source")}
						>
							New source
						</button>
						<button
							type="button"
							disabled={pending || importing}
							onClick={() => add("node")}
						>
							New claim
						</button>
						<select
							aria-label="Relationship"
							value={kind}
							onChange={(e) => choose(e.target.value as typeof kind)}
						>
							{relations.map((r) => (
								<option key={r}>{r}</option>
							))}
						</select>
						{kind === "jump" && (
							<label>
								Traveler{" "}
								<select
									value={traveler}
									onChange={(event) => assign(event.target.value)}
								>
									<option value="">Choose</option>
									{data.nodes
										.filter((n) =>
											[
												"person",
												"counterpart",
												"instance",
												"alias",
												"animal",
											].includes(n.kind),
										)
										.map((n) => (
											<option key={n.id} value={n.id}>
												{n.label}
											</option>
										))}
								</select>
							</label>
						)}
						<button
							type="button"
							disabled={pending}
							onClick={() => begin(connect ? "" : from)}
						>
							{connect ? "Cancel connection" : "Connect from selected"}
						</button>
					</div>
					{connect && <p>Choose a target on the graph or in the list.</p>}
					<Network
						editor
						nodes={nodes.map((n) => ({ ...n, references: [] }))}
						edges={links.map((e) => ({ ...e, references: [] }))}
						select={selectNode}
						active={from}
					/>
				</section>
				<section>
					<h2>Records and evidence</h2>
					<small>{records.length} matching records</small>
					{active && (
						<>
							<textarea
								aria-label="Record JSON"
								ref={recordEditor}
								rows={16}
								value={text}
								onChange={(e) => {
									write(e.target.value);
								}}
							/>
							<div className="tools">
								<button type="button" onClick={() => apply(false)}>
									Validate and apply
								</button>
								<button type="button" onClick={() => apply(true)}>
									Approve record
								</button>
								<button type="button" onClick={finishEditing}>
									Cancel edit
								</button>
							</div>
						</>
					)}
					<table>
						<tbody>
							{records.map((r) => (
								<tr key={r.id} data-selected={r.id === from}>
									<td>
										{"label" in r ? (
											<button type="button" onClick={() => selectNode(r.id)}>
												{r.label}
											</button>
										) : "title" in r ? (
											r.title
										) : (
											`${r.kind} · ${r.id}`
										)}
									</td>
									<td>
										<button
											type="button"
											disabled={pending || importing}
											onClick={() => edit(r)}
										>
											Edit
										</button>
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</section>
			</div>
		</main>
	);
}
const root = document.getElementById("root");
if (!root) throw Error("Missing mount point");
createRoot(root).render(<Editor />);
