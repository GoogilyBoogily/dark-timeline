import { createHash } from "node:crypto";
import { lstatSync, readFileSync, writeFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { build } from "vite";

const root = "apps/explorer/dist/";
const bundle = await build({ root: "apps/explorer", base: "./" });
if (!("output" in bundle)) throw Error("Expected a single viewer build");
const dependencies = new Map<string, string>();
const vitePackage = createRequire(import.meta.url).resolve("vite/package.json");
const runtimeNotices = new Map([
	[
		"vite",
		readFileSync(join(dirname(vitePackage), "LICENSE.md"), "utf8").split(
			"# Licenses of bundled dependencies",
		)[0],
	],
	[
		"rolldown",
		readFileSync(
			join(
				dirname(createRequire(vitePackage).resolve("rolldown/package.json")),
				"LICENSE",
			),
			"utf8",
		),
	],
]);

for (const file of bundle.output) {
	if (file.type !== "chunk") continue;
	for (const id of Object.keys(file.modules)) {
		if (id.startsWith("\0")) {
			const runtime = id.slice(1).split("/")[0];
			const notice = runtimeNotices.get(runtime);
			if (!notice) throw Error(`Review bundled runtime ${runtime}`);
			dependencies.set(`${runtime} runtime`, notice);
			continue;
		}
		const match = id.match(/^(.+\/node_modules\/((?:@[^/]+\/)?[^/]+))\//);
		if (!match) continue;
		const [, directory, name] = match;
		const meta = JSON.parse(
			readFileSync(join(directory, "package.json"), "utf8"),
		);
		if (!["MIT", "ISC"].includes(meta.license))
			throw Error(`Review the license for ${name}`);
		dependencies.set(
			`${name} ${meta.version}`,
			readFileSync(join(directory, "LICENSE"), "utf8"),
		);
	}
}
if (!dependencies.size) throw Error("Missing bundled license notices");
const files = readdirSync(root, { recursive: true, encoding: "utf8" });
for (const file of files) {
	const stat = lstatSync(root + file);
	if (stat.isDirectory() && ["assets", "b"].includes(file)) continue;
	if (
		!stat.isFile() ||
		!/^(assets\/[A-Za-z0-9_-]+-[A-Za-z0-9_-]{8,}\.(js|css)|b\/([0-9]|1[0-9]|2[0-6])\.json|index\.html|sw\.js|manifest\.webmanifest|icon\.svg)$/.test(
			file,
		)
	)
		throw Error(`Unexpected public file ${file}`);
}
const notices = [
	readFileSync("LICENSE", "utf8"),
	...Array.from(dependencies)
		.sort()
		.map(([name, license]) => `${name}\n${license}`),
].join("\n");
if (/--!?>/.test(notices)) throw Error("Cannot embed license comment");
const page = readFileSync(`${root}index.html`, "utf8");
const offline = bundle.output
	.filter(
		(file) =>
			file.type === "chunk" &&
			file.isDynamicEntry &&
			!page.includes(`"./${file.fileName}"`),
	)
	.map((file) => `<meta name="offline-asset" content="./${file.fileName}">`)
	.join("\n");
const index = page.replace("</head>", `${offline}\n</head>`);
writeFileSync(
	`${root}index.html`,
	`${index}\n<!-- License notices\n${notices}\n-->\n`,
);
const hash = createHash("sha256");
for (const file of files.sort()) {
	if (file === "b" || file === "assets" || file.startsWith("b/")) continue;
	hash.update(file).update(readFileSync(root + file));
}
const version = hash.digest("hex").slice(0, 16);
const worker = readFileSync(`${root}sw.js`, "utf8");
if (worker.split("dt-shell-v1").length !== 2)
	throw Error("Expected a single service worker version marker");
writeFileSync(
	`${root}sw.js`,
	worker.replace("dt-shell-v1", `dt-shell-${version}`),
);
