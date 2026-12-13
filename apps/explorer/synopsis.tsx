import { useState } from "react";
import type { Snapshot } from "../../packages/schema/index.ts";
import {
	episodeCode,
	seasonOf,
	seasonEnd,
	recapRange,
} from "../../packages/temporal-engine/episodes.ts";
import "./synopsis.css";

export function Synopsis({ data }: { data: Snapshot }) {
	const [scope, changeScope] = useState<"episode" | "season">("episode");
	const [number, select] = useState(data.boundary);
	const [include, includeEarlier] = useState(false);
	const [brief, condense] = useState(false);
	const season = seasonOf(number);
	const limit = scope === "episode" ? number : seasonEnd(season, data.boundary);
	const records = recapRange(data.nodes, limit, scope, include);
	const choices = Array.from(
		{ length: scope === "episode" ? data.boundary : seasonOf(data.boundary) },
		(_, i) => i + 1,
	);
	const current = scope === "episode" ? number : season;
	function changeTarget(value: number) {
		select(scope === "episode" ? value : seasonEnd(value, data.boundary));
	}
	return (
		<article className="synopsis">
			<header className="synopsis-head">
				<h1>Synopsis</h1>
				<small>Watched through {episodeCode(data.boundary)}</small>
			</header>
			<div className="recap-options">
				<div className="switcher">
					{(["episode", "season"] as const).map((mode) => (
						<button
							type="button"
							key={mode}
							aria-pressed={mode === scope}
							onClick={() => changeScope(mode)}
						>
							{mode === "season" ? "Season" : "Episode"}
						</button>
					))}
				</div>
				<div className="switcher">
					<button
						type="button"
						aria-label="Previous recap"
						disabled={current === 1}
						onClick={() => changeTarget(current - 1)}
					>
						‹
					</button>
					<select
						aria-label="Recap target"
						value={current}
						onChange={(event) => changeTarget(+event.target.value)}
					>
						{choices.map((i) => (
							<option key={i} value={i}>
								{scope === "season"
									? `Season ${i}${seasonEnd(i, 26) > data.boundary ? " so far" : ""}`
									: episodeCode(i)}
							</option>
						))}
					</select>
					<button
						type="button"
						aria-label="Next recap"
						disabled={current === choices.length}
						onClick={() => changeTarget(current + 1)}
					>
						›
					</button>
				</div>
				<label>
					<input
						type="checkbox"
						checked={include}
						onChange={() => includeEarlier(!include)}
					/>{" "}
					Include earlier episodes
				</label>
				<label>
					<input
						type="checkbox"
						checked={brief}
						onChange={() => condense(!brief)}
					/>{" "}
					Key points only
				</label>
			</div>
			<div className="recap-body">
				<div className="recap-index">
					<small aria-live="polite">
						{records.length <= 1
							? episodeCode(limit)
							: `${episodeCode(records[0].reveal)} – ${episodeCode(limit)}`}
					</small>
					<p>
						{include
							? "Story so far"
							: scope === "episode"
								? "This episode only"
								: "This season only"}
					</p>
					{records.length > 1 && (
						<div className="chapter-links">
							{records.map((n) => (
								<button
									type="button"
									key={n.id}
									onClick={() =>
										document.getElementById(`recap-${n.reveal}`)?.focus()
									}
								>
									{episodeCode(n.reveal)}
								</button>
							))}
						</div>
					)}
				</div>
				<div className="chapters">
					{!records.length && (
						<p role="status">
							This snapshot has no recap for the selection. Choose another
							episode or reconnect and reload.
						</p>
					)}
					{records.map((n) => (
						<section key={n.id} tabIndex={-1} id={`recap-${n.reveal}`}>
							<small>{episodeCode(n.reveal)}</small>
							{n.synopsis ? (
								<>
									<h2>{n.synopsis.heading}</h2>
									{!brief && <p>{n.synopsis.story}</p>}
									<p className="takeaway">{n.synopsis.takeaway}</p>
								</>
							) : (
								<p>
									This offline bundle has no synopsis. Reconnect and save the
									episode again.
								</p>
							)}
						</section>
					))}
				</div>
			</div>
		</article>
	);
}
