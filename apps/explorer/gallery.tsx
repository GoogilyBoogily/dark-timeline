import {
	useState,
	useRef,
	useId,
	useEffect,
	createContext,
	useContext,
} from "react";
import { createPortal } from "react-dom";
import type { Item, Illustration } from "../../packages/schema/index.ts";
import { episodeCode } from "../../packages/temporal-engine/episodes.ts";
import "./gallery.css";

export const GuideContext = createContext<{
	enabled: boolean;
	toggle: (enabled: boolean) => void;
} | null>(null);
export function GuideToggle() {
	const guide = useContext(GuideContext);
	if (!guide) return null;
	return (
		<label className="guide-toggle">
			<input
				type="checkbox"
				checked={guide.enabled}
				onChange={(event) => guide.toggle(event.target.checked)}
			/>
			<span>
				Show Netflix photos
				<small>
					For this tab only. Loading photos shares your IP address with
					dark.netflix.io.
				</small>
			</span>
		</label>
	);
}

function Reference({
	picture,
	alt = "",
	thumbnail = false,
}: {
	picture: Illustration;
	alt?: string;
	thumbnail?: boolean;
}) {
	const enabled = useContext(GuideContext)?.enabled;
	const guide = enabled ? picture.guide : undefined;
	return (
		<Picture
			key={guide?.asset ?? "local"}
			picture={picture}
			guide={guide}
			alt={alt}
			thumbnail={thumbnail}
		/>
	);
}
function Picture({
	picture,
	guide,
	alt,
	thumbnail,
}: {
	picture: Illustration;
	guide: Illustration["guide"];
	alt: string;
	thumbnail: boolean;
}) {
	const [failed, setFailed] = useState(false);
	const photo = failed ? undefined : guide;
	const size = thumbnail ? 42 : 256;
	const folder = photo?.asset.includes("E") ? "event/mobile" : "content";
	const src = photo
		? `https://dark.netflix.io/version/1653376168543/static/image/${folder}/${photo.asset}.jpg`
		: picture.src;
	const panels = photo?.panels ?? 1;
	return (
		<span className={thumbnail ? "reference thumbnail" : "reference"}>
			<img
				width={size}
				height={size}
				loading="lazy"
				alt={alt}
				referrerPolicy="no-referrer"
				src={src}
				onError={photo ? () => setFailed(true) : undefined}
				style={
					panels > 1
						? {
								width: `${panels * 100}%`,
								marginLeft: `${(1 - panels) * 100}%`,
							}
						: undefined
				}
			/>
			{!thumbnail && (
				<b>
					{photo
						? "Netflix"
						: failed
							? "Photo unavailable · Illustration"
							: "Illustration"}
				</b>
			)}
		</span>
	);
}

function appearance(item: Item, year?: number) {
	return (
		item.illustrations?.find((p) => p.year === year) ?? item.illustrations?.[0]
	);
}
export function Thumbnail({ item, year }: { item: Item; year?: number }) {
	const picture = appearance(item, year);
	return picture ? <Reference picture={picture} thumbnail /> : null;
}

function caption(item: Item, image: Illustration) {
	return image.year ? `${item.label} · ${image.year}` : item.label;
}

type Selection = { item: Item; year?: number; choose: (year?: number) => void };

function Years({ item, year, choose }: Selection) {
	const pictures = item.illustrations;
	if (!pictures || pictures.length < 2) return null;
	return (
		<fieldset className="age-options" aria-label="Appearances">
			{pictures
				.toSorted((a, b) => (a.year ?? 0) - (b.year ?? 0))
				.map((p) => (
					<button
						key={p.year}
						type="button"
						aria-pressed={p.year === year}
						onClick={() => choose(p.year)}
					>
						{p.year}
					</button>
				))}
		</fieldset>
	);
}

function PictureViewer({
	item,
	year,
	choose,
	close,
}: Selection & { close: () => void }) {
	const dialog = useRef<HTMLDialogElement>(null);
	const title = useId();
	useEffect(() => {
		dialog.current?.showModal();
	}, []);
	const pictures = item.illustrations;
	const picture = appearance(item, year);
	if (!picture) return null;
	return createPortal(
		<dialog
			ref={dialog}
			className="picture-viewer"
			aria-labelledby={title}
			onClose={close}
		>
			<button
				type="button"
				className="dismiss"
				aria-label="Close picture"
				onClick={() => dialog.current?.close()}
			>
				×
			</button>
			<h2 id={title} aria-live="polite">
				{caption(item, picture)}
			</h2>
			<Reference picture={picture} alt={caption(item, picture)} />
			<Years item={item} year={picture.year} choose={choose} />
			{pictures?.some((p) => p.guide) && <GuideToggle />}
		</dialog>,
		document.body,
	);
}

export function PictureLink({
	item,
	selection,
}: {
	item: Item;
	selection?: Omit<Selection, "item">;
}) {
	const [open, setOpen] = useState(false);
	const [localYear, setLocalYear] = useState<number>();
	const { year, choose } = selection ?? {
		year: localYear,
		choose: setLocalYear,
	};
	if (!item.illustrations) return null;
	return (
		<>
			<button
				type="button"
				className="picture-link"
				aria-haspopup="dialog"
				onClick={() => setOpen(true)}
			>
				<Thumbnail item={item} year={year} />
				{item.label}
			</button>
			{open && (
				<PictureViewer
					item={item}
					year={year}
					choose={choose}
					close={() => setOpen(false)}
				/>
			)}
		</>
	);
}

export function Artwork({ item, year, choose }: Selection) {
	const [open, setOpen] = useState(false);
	const picture = appearance(item, year);
	if (!picture) return null;
	return (
		<figure className="artwork">
			<button
				type="button"
				className="enlarge"
				aria-label={`Enlarge picture of ${caption(item, picture)}`}
				aria-haspopup="dialog"
				onClick={() => setOpen(true)}
			>
				<Reference picture={picture} alt={caption(item, picture)} />
			</button>
			<figcaption>
				<Years item={item} year={picture.year} choose={choose} />
				<small aria-live="polite">
					{picture.year && `${picture.year} · `}
					{episodeCode(picture.reveal)}
				</small>
			</figcaption>
			{open && (
				<PictureViewer
					item={item}
					year={year}
					choose={choose}
					close={() => setOpen(false)}
				/>
			)}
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
			<GuideToggle />
			<p className="gallery-note">
				{visible.length} references ·{" "}
				{visible.filter(({ picture }) => picture.guide).length} with photos
				available
			</p>
			{!visible.length && (
				<p className="empty">No references match this category and filters.</p>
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
						<Reference picture={picture} />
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
