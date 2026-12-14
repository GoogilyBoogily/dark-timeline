import { useEffect, useState } from "react";

const groups = [
	{ title: "Catch up", views: ["Synopsis"] },
	{ title: "Timeline", views: ["Timeline", "Narrative"] },
	{ title: "People", views: ["Gallery", "Journeys", "Family"] },
	{ title: "Explore", views: ["Objects", "Places", "Causality", "Worlds"] },
	{ title: "Mysteries", views: ["Mysteries", "Perspectives"] },
	{ title: "Saved", views: ["Bookmarks", "Tours"] },
];
export function Navigation({
	view,
	navigate,
	worlds,
}: {
	view: string;
	navigate: (name: string) => void;
	worlds: boolean;
}) {
	const current = groups.find((g) => g.views.includes(view));
	function search() {
		navigate("Search");
		requestAnimationFrame(() =>
			document
				.querySelector<HTMLInputElement>(".filters input[type=search]")
				?.select(),
		);
	}
	useEffect(() => {
		function shortcut(e: KeyboardEvent) {
			if (
				(e.metaKey || e.ctrlKey) &&
				e.key.toLowerCase() === "k" &&
				!document.querySelector("dialog[open]")
			) {
				e.preventDefault();
				search();
			}
		}
		document.addEventListener("keydown", shortcut);
		return () => document.removeEventListener("keydown", shortcut);
	});
	return (
		<>
			<div className="primary">
				<nav aria-label="Explorer views">
					{groups.map((group) => (
						<button
							key={group.title}
							type="button"
							aria-pressed={current === group}
							onClick={() => navigate(group.views[0])}
						>
							{group.title}
						</button>
					))}
				</nav>
				<button
					type="button"
					aria-label="Search"
					aria-keyshortcuts="Meta+k Control+k"
					title="Search (⌘ / Ctrl K)"
					aria-pressed={view === "Search"}
					onClick={search}
				>
					<svg
						width="20"
						height="20"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						strokeWidth="2"
						aria-hidden="true"
					>
						<circle cx="10" cy="10" r="7" />
						<path d="m15 15 7 7" />
					</svg>
				</button>
			</div>
			{current && current.views.length > 1 && (
				<nav className="secondary" aria-label={`${current.title} views`}>
					{current.views
						.filter((name) => name !== "Worlds" || worlds)
						.map((name) => (
							<button
								type="button"
								key={name}
								aria-pressed={view === name}
								onClick={() => navigate(name)}
							>
								{name === current.title
									? name === "Timeline"
										? "Calendar"
										: "Questions"
									: name}
							</button>
						))}
				</nav>
			)}
		</>
	);
}
type Stop = { id: string; year?: number };
export function useRecords() {
	const [trail, change] = useState<Stop[]>([]);
	const [index, seek] = useState(-1);
	const [recent, remember] = useState<string[]>([]);
	const [year, setYear] = useState<number>();
	function setActive(id: string, appearance?: number) {
		setYear(appearance);
		if (!id) {
			change([]);
			seek(-1);
			return;
		}
		remember((ids) => [id, ...ids.filter((value) => value !== id)].slice(0, 5));
		const previous = trail.slice(0, index + 1);
		if (previous.at(-1)?.id === id) previous.pop();
		change([...previous, { id, year: appearance }]);
		seek(previous.length);
	}
	function revisit(i: number) {
		seek(i);
		setYear(trail[i].year);
	}
	const history =
		trail.length > 1 ? (
			<div className="history">
				<button
					type="button"
					disabled={!index}
					onClick={() => revisit(index - 1)}
				>
					← Previous record
				</button>
				<button
					type="button"
					disabled={index === trail.length - 1}
					onClick={() => revisit(index + 1)}
				>
					Next record →
				</button>
			</div>
		) : null;
	return {
		active: trail[index]?.id ?? "",
		setActive,
		year,
		setYear,
		recent,
		history,
	};
}
