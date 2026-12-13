import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import { project } from "../spoiler-engine/index.ts";
import { readArchive } from "../dataset/index.ts";
const data = readArchive();
const directory = "apps/explorer/public/b";
mkdirSync(directory, { recursive: true });
const key = readFileSync("data/canon/namespace", "utf8").trim();
for (let i = 0; i <= 26; i++)
	writeFileSync(
		`${directory}/${i}.json`,
		JSON.stringify(project(data, i, key)),
	);
console.log(data.nodes.length, "nodes", data.edges.length, "edges");
