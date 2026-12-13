import { useState } from "react";
import type { Item, Illustration } from "../../packages/schema/index.ts";
import { episodeCode } from "../../packages/temporal-engine/episodes.ts";
import "./gallery.css";

export function Thumbnail({ item }: { item: Item }) {
	const first = item.illustrations?.[0];
	if (!first) return null;
	return (
		<img
			className="thumbnail"
			alt=""
			src={first.src}
			width="42"
			height="42"
			loading="lazy"
		/>
	);
}

function caption(item: Item, image: Illustration) {
	return image.year ? `${item.label} · ${image.year}` : item.label;
}

export function Artwork({
	item,
	year,
	choose,
}: {
	item: Item;
	year?: number;
	choose: (year?: number) => void;
}) {
	const pictures = item.illustrations;
	if (!pictures) return null;
	const picture = pictures.find((p) => p.year === year) ?? pictures[0];
	return (
		<figure className="artwork">
			<img
				width="256"
				height="256"
				src={picture.src}
				alt={caption(item, picture)}
			/>
			<figcaption>
				{pictures.length > 1 && (
					<fieldset className="age-options" aria-label="Appearances">
						{pictures
							.toSorted((a, b) => (a.year ?? 0) - (b.year ?? 0))
							.map((p) => (
								<button
									key={p.year}
									type="button"
									aria-pressed={p === picture}
									onClick={() => choose(p.year)}
								>
									{p.year}
								</button>
							))}
					</fieldset>
				)}
				<small aria-live="polite">
					{picture.year && `${picture.year} · `}Illustration ·{" "}
					{episodeCode(picture.reveal)}
				</small>
			</figcaption>
		</figure>
	);
}

const groups = ["Portraits", "Objects", "Places"] as const;
function groupFor(item: Item) {
	if (item.kind === "location") return "Places";
	if (item.kind === "object" || item.kind === "copy") return "Objects";
	return "Portraits";
}
type Props = {
	items: Item[];
	episode: number;
	active: string;
	year?: number;
	open: (id: string, year?: number) => void;
};
export function Gallery({ items, episode, active, year, open }: Props) {
	const [group, change] = useState<(typeof groups)[number]>("Portraits");
	const [filter, setFilter] = useState("");
	const all = items.flatMap((item) =>
		(item.illustrations ?? [])
			.filter((picture) => !episode || picture.reveal === episode)
			.map((picture) => ({ item, picture })),
	);
	const pictures = all.filter(({ item }) => groupFor(item) === group);
	const years = [
		...new Set(
			pictures.flatMap(({ picture }) => (picture.year ? [picture.year] : [])),
		),
	].sort();
	const selected = years.some((value) => String(value) === filter)
		? filter
		: "";
	const visible = pictures
		.filter(({ picture }) => !selected || String(picture.year) === selected)
		.sort(
			(a, b) =>
				a.item.label.localeCompare(b.item.label) ||
				(a.picture.year ?? 0) - (b.picture.year ?? 0),
		);
	return (
		<>
			<div className="gallery-options">
				<fieldset aria-label="Image category">
					{groups.map((name) => (
						<button
							type="button"
							key={name}
							aria-pressed={group === name}
							onClick={() => {
								change(name);
								setFilter("");
								open("");
							}}
						>
							{name}
						</button>
					))}
				</fieldset>
				{years.length > 0 && (
					<select
						aria-label="Appearance year"
						value={selected}
						onChange={(e) => {
							setFilter(e.target.value);
							open("");
						}}
					>
						<option value="">All years</option>
						{years.map((y) => (
							<option key={y}>{y}</option>
						))}
					</select>
				)}
			</div>
			<p className="gallery-note">
				{visible.length} illustrations · Artistic interpretations of appearances
				and settings
			</p>
			{!visible.length && (
				<p className="empty">
					No illustrations match this category and filters.
				</p>
			)}
			<div className="gallery">
				{visible.map(({ item, picture }) => (
					<button
						type="button"
						key={`${item.id}-${picture.year ?? "art"}`}
						aria-pressed={
							active === item.id &&
							(year ?? item.illustrations?.[0].year) === picture.year
						}
						onClick={() => open(item.id, picture.year)}
					>
						<img
							alt=""
							src={picture.src}
							width="256"
							height="256"
							loading="lazy"
						/>
						<span>{item.label}</span>
						<small>
							{picture.year && `${picture.year} · `}
							{episodeCode(picture.reveal)}
						</small>
					</button>
				))}
			</div>
		</>
	);
}
