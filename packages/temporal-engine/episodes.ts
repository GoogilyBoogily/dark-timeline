import type { Item } from "../schema/index.ts";

const finales = [10, 18, 26];
export function seasonOf(number: number) {
	return finales.findIndex((end) => end >= number) + 1;
}
export function episodeCode(number: number) {
	if (number === 0) return "Episode 0";
	const season = seasonOf(number);
	return `S${season} · E${String(number - (finales[season - 2] ?? 0)).padStart(2, "0")}`;
}
export function seasonEnd(season: number, limit: number) {
	return Math.min(finales[season - 1], limit);
}
export function recapRange(
	nodes: Item[],
	target: number,
	scope: "episode" | "season",
	cumulative: boolean,
) {
	return nodes
		.filter(
			(n) =>
				n.kind === "episode" &&
				n.reveal <= target &&
				(cumulative ||
					(scope === "episode"
						? n.reveal === target
						: seasonOf(n.reveal) === seasonOf(target))),
		)
		.sort((a, b) => a.reveal - b.reveal);
}
