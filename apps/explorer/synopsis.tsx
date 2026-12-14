import { GuideContext, PictureLink } from "./gallery.tsx";
import { useState } from "react";
import type { Snapshot } from "../../packages/schema/index.ts";
import {
	episodeCode,
	episodeCount,
	beforeEpisode,
	seasonOf,
	seasonEnd,
	recapRange,
} from "../../packages/temporal-engine/episodes.ts";
import "./synopsis.css";

const sections = [
	["people", "People & motives"],
	["events", "What happened"],
	["clues", "Clues & connections"],
	["question", "Still unresolved"],
] as const;

function BeforeYouWatch({ data, target }: { data: Snapshot; target: number }) {
	const [review, showReview] = useState(false);
	const notes = beforeEpisode(data.nodes, target);
	const reminders = Object.values(notes ?? {});
	function words(text: string) {
		return (text.match(/[\p{L}]+/gu) ?? []).join(" ");
	}
	const descriptions = reminders.map((note) => ` ${words(note.detail)} `);
	const portraits = data.nodes.flatMap((item) => {
		if (
			item.kind !== "person" ||
			item.reveal >= target ||
			!descriptions.some((text) => text.includes(` ${words(item.label)} `))
		)
			return [];
		const illustrations = item.illustrations?.filter(
			(image) => image.reveal < target,
		);
		return illustrations?.length ? [{ ...item, illustrations }] : [];
	});
	const citations = [...new Set(reminders.flatMap((note) => note.episodes))]
		.filter((i) => i < target)
		.sort((a, b) => b - a);
	return (
		<div className="recap-body briefing">
			<div className="recap-index">
				<small>Before you watch</small>
				<h2 aria-live="polite">{episodeCode(target)}</h2>
				{target > 1 && <p>Through {episodeCode(target - 1)} only</p>}
				{data.boundary === episodeCount && (
					<small>Series complete · Rewatch</small>
				)}
				{portraits.length > 0 && (
					<details key={target} className="brief-cast">
						<summary>Faces to remember ({portraits.length})</summary>
						<GuideContext.Provider value={false}>
							{portraits.map((item) => (
								<PictureLink key={item.id} item={item} />
							))}
						</GuideContext.Provider>
					</details>
				)}
			</div>
			<div className="chapters">
				{target === 1 ? (
					<p>No prior viewing needed. Start with the first episode.</p>
				) : !notes ? (
					<p role="status">
						This snapshot has no briefing for that episode. Reconnect and reload
						to update it.
					</p>
				) : (
					sections.map(([key, title]) => {
						const note = notes[key];
						return (
							<section
								key={key}
								className={key === "question" ? "open-question" : undefined}
							>
								<div className="reminder-title">
									<h3>{title}</h3>
									<small>{note.episodes.map(episodeCode).join(" / ")}</small>
								</div>
								<p>{note.detail}</p>
							</section>
						);
					})
				)}
				{citations.length > 0 && (
					<details
						className="brief-sources"
						onToggle={(e) => showReview(e.currentTarget.open)}
					>
						<summary>Review earlier episodes</summary>
						{review &&
							citations.map((i) => {
								const recap = data.nodes.find(
									(item) => item.kind === "episode" && item.reveal === i,
								)?.synopsis;
								return (
									<div key={i}>
										<small>{episodeCode(i)}</small>
										{recap?.takeaway ?? "Recap unavailable"}
									</div>
								);
							})}
					</details>
				)}
			</div>
		</div>
	);
}

export function Synopsis({
	data,
	advance,
}: {
	data: Snapshot;
	advance: () => void;
}) {
	const [scope, changeScope] = useState<"episode" | "season" | "before">(
		data.boundary === episodeCount ? "episode" : "before",
	);
	const [number, select] = useState(data.boundary);
	const [include, includeEarlier] = useState(false);
	const [brief, condense] = useState(false);
	const preparing = scope === "before";
	const next = Math.min(data.boundary + 1, episodeCount);
	const [target, setTarget] = useState(next);
	const season = seasonOf(number);
	const limit = scope === "episode" ? number : seasonEnd(season, data.boundary);
	const records = preparing
		? []
		: recapRange(data.nodes, limit, scope, include);
	const choices = Array.from(
		{
			length: preparing
				? next
				: scope === "episode"
					? data.boundary
					: seasonOf(data.boundary),
		},
		(_, i) => i + 1,
	);
	const current = preparing ? target : scope === "episode" ? number : season;
	function changeTarget(value: number) {
		if (preparing) {
			setTarget(value);
			select(Math.min(value, data.boundary));
			return;
		}
		const chosen =
			scope === "episode" ? value : seasonEnd(value, data.boundary);
		select(chosen);
		setTarget(chosen);
	}
	return (
		<article className="synopsis">
			<header className="synopsis-head">
				<h1>Catch up</h1>
				<small>Watched through {episodeCode(data.boundary)}</small>
				{preparing && target === data.boundary + 1 && (
					<button type="button" onClick={advance}>
						Finished {episodeCode(target)} · Advance progress
					</button>
				)}
			</header>
			<div className="recap-options">
				<div className="switcher">
					{(["episode", "season", "before"] as const).map((mode) => (
						<button
							type="button"
							key={mode}
							aria-pressed={mode === scope}
							onClick={() => changeScope(mode)}
						>
							{mode === "before"
								? "Before you watch"
								: mode === "season"
									? "Season"
									: "Episode"}
						</button>
					))}
				</div>
				<div className="switcher">
					<button
						type="button"
						aria-label={preparing ? "Previous briefing" : "Previous recap"}
						disabled={current === 1}
						onClick={() => changeTarget(current - 1)}
					>
						‹
					</button>
					<select
						aria-label={preparing ? "Episode to watch" : "Recap target"}
						value={current}
						onChange={(event) => changeTarget(+event.target.value)}
					>
						{choices.map((i) => (
							<option key={i} value={i}>
								{scope === "season"
									? `Season ${i}${seasonEnd(i, episodeCount) > data.boundary ? " so far" : ""}`
									: episodeCode(i)}
							</option>
						))}
					</select>
					<button
						type="button"
						aria-label={preparing ? "Next briefing" : "Next recap"}
						disabled={current === choices.length}
						onClick={() => changeTarget(current + 1)}
					>
						›
					</button>
				</div>
				{!preparing && (
					<>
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
					</>
				)}
			</div>
			{preparing ? (
				<BeforeYouWatch key={target} data={data} target={target} />
			) : (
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
			)}
		</article>
	);
}
