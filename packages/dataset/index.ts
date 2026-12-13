import { readFileSync } from "node:fs";
import { validate } from "../validation/index.ts";
export function readArchive() {
	if (process.env.DARK_ARCHIVE)
		return validate(JSON.parse(readFileSync(process.env.DARK_ARCHIVE, "utf8")));
	const read = (name: string) =>
		JSON.parse(readFileSync(`data/${name}.json`, "utf8"));
	return validate({
		nodes: [
			"canon/nodes",
			"narrative/scenes",
			"interpretations/notes",
			"guided-tours/routes",
		].flatMap(read),
		edges: read("canon/edges"),
		sources: read("sources/index"),
		ledger: read("sources/coverage"),
	});
}
