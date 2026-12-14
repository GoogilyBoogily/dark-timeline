import { readFileSync } from "node:fs";
import { snapshot } from "../packages/schema/index.ts";
import { expect, test } from "./browser.ts";

const bundle = (i: number) =>
	snapshot.parse(
		JSON.parse(readFileSync(`apps/explorer/dist/b/${i}.json`, "utf8")),
	);
test("all boundaries, graph rendering, offline isolation and rollback", async ({
	page,
	context,
}) => {
	const requests: string[] = [];
	const errors: string[] = [];
	page.on("pageerror", (e) => errors.push(e.message));
	page.on("request", (r) => {
		if (r.url().includes("/b/")) requests.push(new URL(r.url()).pathname);
	});
	await page.goto("/");
	await expect(page.getByRole("heading")).toContainText("leave off");
	expect(requests).toEqual([]);
	const progress = page.getByLabel("Last completed");
	const times: number[] = [];
	for (let i = 1; i <= 26; i++) {
		if (i > 1)
			await page.getByRole("button", { name: "Timeline", exact: true }).click();
		const start = Date.now();
		await progress.selectOption(String(i));
		await expect(page.locator("article tbody tr")).toHaveCount(
			bundle(i).nodes.filter((n) => n.kind === "event").length,
		);
		times.push(Date.now() - start);
		expect(requests.splice(0)).toEqual([`/b/${i}.json`]);
		await page.getByText("Save episode offline").click();
		await expect(page.getByText(/Saved offline/)).toBeVisible();
		const urls = await page.evaluate(async () =>
			Promise.all(
				(await caches.keys()).map(async (name) =>
					(await (await caches.open(name)).keys()).map((r) => r.url),
				),
			),
		);
		expect(urls.flat().filter((u) => u.includes("/b/")).length).toBe(i);
		expect(
			urls
				.flat()
				.every(
					(url) =>
						!url.includes("/b/") ||
						Number(url.split("/").pop()?.split(".")[0]) <= i,
				),
		).toBe(true);
		await page.getByText("Export", { exact: true }).click();
		for (const format of ["SVG", "PNG"]) {
			const incoming = page.waitForEvent("download", { timeout: 10000 });
			await page.getByText(format, { exact: true }).click();
			const exported = await incoming;
			expect(exported.suggestedFilename()).toBe(
				`snapshot-${i}.${format.toLowerCase()}`,
			);
			const bytes = readFileSync(await exported.path());
			const expected = bundle(i).nodes.filter((n) => n.kind === "event");
			if (format === "SVG") {
				const svg = bytes.toString();
				expect(svg.match(/<title>/g)).toHaveLength(expected.length);
				expect(svg).not.toContain("<image");
				for (const n of expected)
					expect(svg.includes(n.label.replaceAll("&", "&amp;"))).toBe(true);
			} else {
				expect(bytes.subarray(1, 4).toString()).toBe("PNG");
				expect(bytes.readUInt32BE(20)).toBe(expected.length * 42 + 36);
			}
		}
		await page.getByText("Export", { exact: true }).click();
		await page.getByRole("button", { name: "People", exact: true }).click();
		await page.getByRole("button", { name: "Family", exact: true }).click();
		await expect(page.locator(".graph canvas").first()).toBeAttached();
		const current = bundle(i);
		const relatives = current.edges.filter((e) =>
			[
				"parent",
				"partner",
				"kin",
				"sibling",
				"identity",
				"counterpart",
			].includes(e.kind),
		);
		await expect(
			page.locator("article .connections-table tbody tr"),
		).toHaveCount(
			relatives.filter((e) =>
				current.nodes.some(
					(n) =>
						(n.id === e.from || n.id === e.to) &&
						["person", "instance", "alias", "counterpart"].includes(n.kind),
				),
			).length,
		);
		await page.getByRole("button", { name: "Search", exact: true }).click();
		const blocked = bundle(26).nodes.find(
			(n) => n.kind === "event" && n.reveal > i,
		);
		if (blocked) {
			await page.getByRole("searchbox").fill(blocked.label);
			await expect(page.locator("article tbody tr")).toHaveCount(0);
			await page.getByRole("searchbox").fill("");
		}
		await expect(page.locator("article tbody tr")).toHaveCount(
			bundle(i).nodes.length,
		);
		await page.getByText("Export", { exact: true }).click();
		const ready = page.waitForEvent("download");
		await page.getByText("JSON", { exact: true }).click();
		const file = await ready;
		expect(file.suggestedFilename()).toBe(`snapshot-${i}.json`);
		expect(JSON.parse(readFileSync(await file.path(), "utf8"))).toEqual(
			bundle(i),
		);
	}
	console.log("selection through rendered table ms", times);
	await context.setOffline(true);
	await progress.selectOption("13");
	await expect(page.locator("article")).toBeVisible();
	await progress.selectOption("0");
	await expect(page.locator("article")).toHaveCount(0);
	await expect
		.poll(() =>
			page.evaluate(
				async () => (await (await caches.open("dt-snapshots")).keys()).length,
			),
		)
		.toBe(0);
	expect(errors).toEqual([]);
});
test("persistence, tours, offline reload and images", async ({
	page,
	context,
}) => {
	await page.goto("/");
	await page.getByText("Preferences").click();
	await page.getByLabel("Remember on this device").check();
	await page.getByText("Preferences").click();
	await page.getByLabel("Last completed").selectOption("13");
	await page.getByText("Save episode offline").click();
	await expect(page.getByText(/Saved offline/)).toBeVisible();
	await page.getByText("Export", { exact: true }).click();
	for (const format of ["SVG", "PNG", "CSV", "GRAPHML"]) {
		const download = page.waitForEvent("download");
		await page.getByText(format, { exact: true }).click();
		expect(readFileSync(await (await download).path()).length).toBeGreaterThan(
			100,
		);
	}
	await page.getByText("Export", { exact: true }).click();
	await page.getByRole("button", { name: "Saved", exact: true }).click();
	await page.getByText("Tours", { exact: true }).first().click();
	await page.locator("tbody button").first().click();
	await page.getByText("Start tour").click();
	await page.getByText("Next", { exact: true }).click();
	await page.getByText("Bookmark", { exact: true }).click();
	await context.setOffline(true);
	await page.reload();
	await expect(page.locator("article")).toBeVisible();
	await page.getByRole("button", { name: "Saved", exact: true }).click();
	await page.getByText("Bookmarks", { exact: true }).first().click();
	await expect(page.locator("tbody tr")).toHaveCount(1);
});
test("editor validates imports", async ({ page }) => {
	await page.goto("http://127.0.0.1:4274");
	await page.getByLabel("Import archive").setInputFiles({
		name: "invalid.json",
		mimeType: "application/json",
		buffer: Buffer.from("{}"),
	});
	await expect(page.getByRole("status")).toContainText("invalid_type");
	await page.getByLabel("Evidence locator").fill("Research note");
	await page.getByText("New claim").click();
	await expect(page.getByLabel("Record JSON")).toHaveValue(/Untitled/);
});
test("offline launch without progress persistence", async ({
	page,
	context,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("2");
	await page.getByText("Save episode offline").click();
	await expect(page.getByText(/Saved offline/)).toBeVisible();
	await context.setOffline(true);
	await page.reload();
	await expect(page.locator("h1")).toContainText("leave off");
	await page.getByLabel("Last completed").selectOption("2");
	await expect(page.locator("article")).toBeVisible();
});
test("keyboard, comparison, split screen and responsive layout", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	const target = page.locator("[data-event]").first();
	await target.focus();
	await page.keyboard.press("Enter");
	await expect(page.getByText("Bookmark", { exact: true })).toBeVisible();
	await page.getByRole("button", { name: "People", exact: true }).click();
	await page.getByRole("button", { name: "Journeys", exact: true }).click();
	await page.getByLabel("Compare").selectOption({ index: 2 });
	await expect(page.locator("section h3")).toHaveCount(2);
	await page.getByLabel("Split screen").check();
	await expect(page.locator(".graph canvas").first()).toBeAttached();
	await expect(page.locator(".scroll svg")).toBeVisible();
	await page.setViewportSize({ width: 390, height: 844 });
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(390);
});
test("future export cancellation and fast rollback", async ({ page }) => {
	const calls: string[] = [];
	page.on("request", (r) => {
		if (r.url().includes("/b/")) calls.push(new URL(r.url()).pathname);
	});
	await page.goto("/");
	const selector = page.getByLabel("Last completed");
	await selector.selectOption("2");
	await page.getByText("Export", { exact: true }).click();
	page.once("dialog", (d) => d.dismiss());
	await page.getByText("Unrestricted JSON…").click();
	expect(calls).toEqual(["/b/2.json"]);
	await page.route("**/b/26.json", async (route) => {
		await new Promise((resolve) => setTimeout(resolve, 150));
		await route.fulfill({ json: bundle(26) });
	});
	await selector.selectOption("26");
	await selector.selectOption("1");
	await expect(page.locator("tbody tr")).toHaveCount(
		bundle(1).nodes.filter((n) => n.kind === "event").length,
	);
	await expect(page.getByLabel("Last completed")).toHaveValue("1");
});
test("editor renders a 1000-node connected graph", async ({ page }) => {
	await page.goto("http://127.0.0.1:4274");
	const source = "aaaaaaaaaaaaaaaa";
	const base = {
		review: "approved",
		status: "confirmed",
		reveal: 1,
		evidence: [{ source, locator: "fixture" }],
	};
	const nodes = Array.from({ length: 1000 }, (_, i) => ({
		...base,
		kind: "person",
		id: i.toString(16).padStart(16, "0"),
		label: `Test ${i}`,
	}));
	const edges = nodes.slice(1).map((n, i) => ({
		...base,
		id: (i + 1000).toString(16).padStart(16, "0"),
		from: nodes[0].id,
		to: n.id,
		kind: "kin",
	}));
	const json = {
		nodes,
		edges,
		sources: [
			{
				id: source,
				category: "reference",
				title: "Test",
				url: "https://example.org/",
			},
		],
		ledger: Array.from({ length: 26 }, (_, i) => ({
			episode: i + 1,
			status: "source-limited",
			limitations: "fixture",
			sources: [source],
		})),
	};
	const start = Date.now();
	await page.getByLabel("Import archive").setInputFiles({
		name: "scale.json",
		mimeType: "application/json",
		buffer: Buffer.from(JSON.stringify(json)),
	});
	await expect(page.locator("h2").first()).toHaveText("Test 0");
	await expect(page.locator("tbody tr")).toHaveCount(2000);
	await expect(page.locator(".graph canvas").first()).toBeVisible();
	await page.evaluate(
		() =>
			new Promise((resolve) =>
				requestAnimationFrame(() => requestAnimationFrame(resolve)),
			),
	);
	console.log(
		"1000-node archive import, table and canvas ms",
		Date.now() - start,
	);
});
test("S2E3 captions, jumps and graph controls stay separate", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	await page.getByRole("button", { name: "Row view" }).click();
	const timeline = page.locator(".scroll");
	await expect(timeline.locator(".captions title")).toHaveCount(138);
	for (const width of [320, 390, 768, 1024, 1280, 1440]) {
		await page.setViewportSize({ width, height: 840 });
		await expect
			.poll(() =>
				timeline.evaluate((element) => {
					const svg = element.querySelector("svg");
					const column = svg
						?.querySelector<SVGRectElement>(".captions rect")
						?.getBBox().width;
					if (
						!svg ||
						!column ||
						Math.abs(svg.width.baseVal.value - element.clientWidth) > 1 ||
						document.documentElement.scrollWidth > innerWidth
					)
						return false;
					const captions = Array.from(svg.querySelectorAll(".captions g"));
					const paths = Array.from(
						svg.querySelectorAll<SVGPathElement>(".jump-lines path"),
					);
					return (
						paths.length === 11 &&
						paths.every((path) => path.getBBox().x >= column) &&
						captions.every((group) => {
							const box = group.querySelector("rect")?.getBBox();
							const full = group.querySelector("title")?.textContent;
							const lines = Array.from(
								group.querySelectorAll<SVGTextElement>(".caption"),
							);
							if (!box || lines.map((l) => l.textContent).join(" ") !== full)
								return false;
							return Array.from(group.querySelectorAll("text")).every(
								(text) => {
									const bounds = text.getBBox();
									return (
										bounds.x >= 0 &&
										bounds.x + bounds.width <= column &&
										bounds.y >= box.y &&
										bounds.y + bounds.height <= box.y + box.height
									);
								},
							);
						})
					);
				}),
			)
			.toBe(true);
	}
	await page.getByRole("slider").press("End");
	await timeline.evaluate((element) => {
		element.scrollLeft = 480;
	});
	await expect
		.poll(() =>
			timeline.evaluate((element) =>
				Math.abs(
					(element.querySelector(".captions")?.getBoundingClientRect().left ??
						0) - element.getBoundingClientRect().left,
				),
			),
		)
		.toBeLessThan(2);
	const first = timeline.locator(".event-target").first();
	await first.focus();
	await page.keyboard.press("Enter");
	await expect(page.locator(".inspector")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(page.locator(".inspector")).toHaveCount(0);
	await expect(first).toBeFocused();
	await page.getByRole("button", { name: "People", exact: true }).click();
	await page.getByRole("button", { name: "Family", exact: true }).click();
	await page.getByLabel("Next connections").click();
	await expect(page.getByLabel("Previous connections")).toBeEnabled();
	await page.getByText("Full network", { exact: true }).click();
	await page.getByLabel("Zoom in", { exact: true }).click();
	await page.getByText("Direct connections", { exact: true }).click();
	await expect(page.locator(".graph canvas").first()).toBeVisible();
});
test("horizontal dates and two-way jump navigation at S2E3", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	const rail = page.locator(".date-rail");
	await expect(rail.locator("[data-event]")).toHaveCount(138);
	const date = page.getByLabel("Go to date");
	await rail.locator("[data-event]").first().press("ArrowRight");
	await expect(date).toHaveValue("1953");
	await page.getByLabel("Previous date").click();
	await expect(date).toHaveValue("1921-06-21");
	const jump = page.getByLabel("Trace a jump");
	const summary = page.locator(".jump-summary");
	await jump.selectOption({ index: 1 });
	await expect(summary).toContainText("Backward");
	await expect(date).toHaveValue("2019-11-04");
	await summary.getByRole("button", { name: /TO ·/ }).click();
	await expect(date).toHaveValue("1986-11-05");
	await rail.getByText(/Mikkel · From 2019-11-04/).click();
	await expect(date).toHaveValue("2019-11-04");
	await jump.selectOption({ index: 4 });
	await expect(summary).toContainText("Forward");
	await expect(page.locator(".route-arc")).toHaveCount(1);
	for (const width of [320, 390, 768, 1024, 1280, 1440]) {
		await page.setViewportSize({ width, height: 850 });
		await expect
			.poll(() =>
				rail.evaluate((el) => {
					const column = el.children[0].getBoundingClientRect().width;
					const count = (el.clientWidth + 12) / (column + 12);
					const labels = Array.from(
						document.querySelectorAll(".year-track button"),
						(b) => b.getBoundingClientRect(),
					);
					return (
						document.documentElement.scrollWidth <= innerWidth &&
						Math.abs(count - Math.round(count)) < 0.01 &&
						labels.every((b, i) => !i || labels[i - 1].right <= b.left)
					);
				}),
			)
			.toBe(true);
	}
	await jump.selectOption({ index: 10 });
	await expect(summary).toContainText("Date unknown");
	await expect(page.locator(".route-arc")).toHaveCount(0);
	await page.getByLabel("Revealed in").selectOption("1");
	await expect(jump).toHaveCount(0);
	await expect(summary).toHaveCount(0);
});
test("recaps isolate target, season and cumulative scopes without fetching", async ({
	page,
}) => {
	const requests: string[] = [];
	page.on("request", (r) => {
		if (r.url().includes("/b/")) requests.push(new URL(r.url()).pathname);
	});
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	await page.locator("[data-event]").first().click();
	const button = (name: string) =>
		page.getByRole("button", { name, exact: true });
	await button("Catch up").click();
	await button("Episode").click();
	await expect(page.locator("aside")).toHaveCount(0);
	const target = page.getByLabel("Recap target");
	const chapters = page.locator(".chapters section");
	await expect(target.locator("option")).toHaveCount(13);
	await expect(chapters).toHaveId("recap-13");
	await button("Season").click();
	await expect(target.locator("option")).toHaveCount(2);
	await expect(chapters).toHaveCount(3);
	await expect(chapters.first()).toHaveId("recap-11");
	await page.getByLabel("Include earlier episodes").check();
	await expect(chapters).toHaveCount(13);
	await page.getByLabel("Key points only").check();
	await expect(chapters.locator("p")).toHaveCount(13);
	await target.selectOption("1");
	await expect(chapters).toHaveCount(10);
	await button("Episode").click();
	await target.selectOption("5");
	await expect(chapters).toHaveCount(5);
	await page.getByLabel("Include earlier episodes").uncheck();
	await expect(chapters).toHaveId("recap-5");
	await expect(page.locator(".synopsis")).not.toContainText(
		bundle(13).nodes.find((n) => n.reveal === 13 && n.synopsis)?.synopsis
			?.heading ?? "",
	);
	expect(requests).toEqual(["/b/13.json"]);
});
test("missing episode records leave recap navigation usable", async ({
	page,
}) => {
	const data = bundle(2);
	const missing = data.nodes.find(
		(n) => n.reveal === 2 && n.kind === "episode",
	);
	if (!missing) throw Error("Missing fixture");
	data.nodes = data.nodes.filter((n) => n.id !== missing.id);
	data.edges = data.edges.filter(
		(e) => e.from !== missing.id && e.to !== missing.id,
	);
	await page.route("**/b/2.json", (route) => route.fulfill({ json: data }));
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("2");
	await page.getByRole("button", { name: "Catch up", exact: true }).click();
	await page.getByRole("button", { name: "Episode", exact: true }).click();
	await expect(page.getByText(/no recap for the selection/)).toBeVisible();
	await page.getByLabel("Previous recap").click();
	await expect(page.locator("#recap-1 .takeaway")).toBeVisible();
});

test("Before you watch isolates every target without advancing progress", async ({
	page,
}) => {
	const calls: string[] = [];
	page.on("request", (r) => {
		const url = new URL(r.url());
		if (url.pathname.includes("/b/") || url.hostname === "dark.netflix.io")
			calls.push(url.pathname);
	});
	await page.goto("/");
	const progress = page.getByLabel("Last completed");
	const button = (name: string) =>
		page.getByRole("button", { name, exact: true });
	const target = page.getByLabel("Episode to watch");
	const body = page.locator(".briefing");
	const episodes = bundle(26).nodes.filter((n) => n.kind === "episode");
	await expect(page.getByText(/No prior viewing needed/)).toBeVisible();
	for (let i = 1; i <= 26; i++) {
		await progress.selectOption(String(i));
		await button("Catch up").click();
		await button("Before you watch").click();
		const next = Math.min(i + 1, 26);
		await expect(target).toHaveValue(String(next));
		await expect(target.locator("option")).toHaveCount(next);
		await expect(button("Next briefing")).toBeDisabled();
		await expect(progress).toHaveValue(String(i));
		await expect(body.locator("section")).toHaveCount(4);
	}
	await expect(body).toContainText("Series complete");
	for (let i = 26; i >= 2; i--) {
		await target.selectOption(String(i));
		const notes = episodes.find((n) => n.reveal === i - 1)?.synopsis?.briefing;
		if (!notes) throw Error("Missing reminders");
		await expect(body.locator("section p")).toHaveText(
			Object.values(notes).map((n) => n.detail),
		);
		const selected = episodes.find((n) => n.reveal === i)?.synopsis;
		if (!selected) throw Error("Missing episode");
		await expect(page.locator(".synopsis")).not.toContainText(selected.heading);
		await expect(page.locator(".synopsis")).not.toContainText(selected.story);
	}
	await button("Previous briefing").click();
	await expect(body).toContainText("No prior viewing needed");
	await expect(body.locator("section")).toHaveCount(0);
	await expect(progress).toHaveValue("26");
	await page.setViewportSize({ width: 320, height: 770 });
	await progress.selectOption("13");
	await button("Catch up").click();
	await button("Before you watch").click();
	await expect(target).toHaveValue("14");
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(320);
	expect(calls).toEqual([
		...Array.from({ length: 26 }, (_, i) => `/b/${i + 1}.json`),
		"/b/13.json",
	]);
});

test("old offline data never substitutes a target recap for missing prior context", async ({
	page,
}) => {
	const data = bundle(2);
	for (const n of data.nodes) if (n.synopsis) delete n.synopsis.briefing;
	await page.route("**/b/2.json", (route) => route.fulfill({ json: data }));
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("2");
	await page.getByRole("button", { name: "Catch up" }).click();
	await page.getByRole("button", { name: "Before you watch" }).click();
	await page.getByLabel("Episode to watch").selectOption("2");
	await expect(page.locator(".briefing")).toContainText("no briefing");
	await expect(page.locator(".chapters h2")).toHaveCount(0);
});

test("a second tab cannot undo a progress rollback with a preference change", async ({
	page,
	context,
}) => {
	await page.goto("/");
	const progress = page.getByLabel("Last completed");
	await progress.selectOption("13");
	await page.getByText("Preferences", { exact: true }).click();
	await page.getByLabel("Remember on this device").check();
	await page.getByLabel(/Show Netflix/).uncheck();
	const download = page.waitForEvent("download");
	await page.getByText("Save settings & bookmarks").click();
	expect(
		JSON.parse(readFileSync(await (await download).path(), "utf8")).photos,
	).toBe(false);
	await page.getByText("Preferences", { exact: true }).click();
	const second = await context.newPage();
	await second.goto("/");
	await expect(second.getByLabel("Last completed")).toHaveValue("13");
	await second.getByLabel("Last completed").selectOption("2");
	await expect(progress).toHaveValue("2");
	await page.getByLabel("Split screen").check();
	await second.reload();
	await expect(second.getByLabel("Last completed")).toHaveValue("2");
});
test("event pictures open at the recorded appearance", async ({ page }) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	const event = bundle(13).nodes.find(
		(n) => n.label === "Ines looks after Mikkel",
	);
	await page.locator(`[data-event="${event?.id}"]`).click();
	await page
		.locator(".event-pictures button")
		.filter({ hasText: "Ines" })
		.click();
	await expect(page.locator("dialog h2")).toContainText("1986");
});

test("search shortcut, inspector history and recent records respect the current snapshot", async ({
	page,
}) => {
	await page.goto("/");
	const progress = page.getByLabel("Last completed");
	await progress.selectOption("13");
	await expect(page.locator(".primary nav button")).toHaveCount(6);
	await page.locator("[data-event]").first().click();
	const heading = page.locator(".inspector h2");
	const initial = (await heading.textContent()) ?? "";
	await page.locator(".connection button").first().click();
	const linked = (await heading.textContent()) ?? "";
	expect(linked).not.toEqual(initial);
	await page.getByText(/Previous record/).click();
	await expect(heading).toHaveText(initial);
	await page.getByText(/Next record/).click();
	await expect(heading).toHaveText(linked);
	await page.keyboard.press("Control+k");
	await expect(page.getByRole("searchbox")).toBeFocused();
	await expect(page.locator(".recent button")).toHaveCount(2);
	await progress.selectOption("1");
	await expect(page.locator("article h1")).toHaveText("Search");
	await expect(page.locator(".recent")).toHaveCount(0);
});

test("family cards recenter the graph and the profile links to an unfiltered journey", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	const button = (name: string) =>
		page.getByRole("button", { name, exact: true });
	await button("People").click();
	await button("Family").click();
	const link = page
		.locator(".network .kin button")
		.filter({ hasText: "Mikkel" })
		.first();
	await link.press("Enter");
	await expect(page.locator(".inspector h2")).toHaveText("Mikkel");
	await expect(
		page.getByLabel("Center graph on").locator("option:checked"),
	).toHaveText("Mikkel");
	await expect(page.locator(".profile")).toContainText(
		"Latest recorded appearance",
	);
	await button("See journey").click();
	await expect(
		page
			.getByRole("combobox", { name: "Character", exact: true })
			.locator("option:checked"),
	).toHaveText("Mikkel");
	await expect(page.locator("section .records").first()).toBeVisible();
	await button("Mysteries").click();
	await expect(page.locator("details.question[open]")).toHaveCount(1);
	await expect(page.locator("details.question:not([open])")).toHaveCount(3);
});

test("rewatch faces and episode reminders use only earlier material", async ({
	page,
}) => {
	const requests: string[] = [];
	page.on("request", (r) => {
		if (r.url().includes("/b/") || r.url().includes("dark.netflix.io"))
			requests.push(r.url());
	});
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	const button = (name: string) =>
		page.getByRole("button", { name, exact: true });
	await button("Catch up").click();
	await page.getByLabel("Episode to watch").selectOption("3");
	await page.locator(".brief-cast summary").click();
	const images = page.locator(".brief-cast img");
	await expect(images.first()).toBeVisible();
	const prior = new Set(
		bundle(2).nodes.flatMap((n) => n.illustrations?.map((p) => p.src) ?? []),
	);
	for (const src of await images.evaluateAll((els) =>
		els.map((img) => img.getAttribute("src")),
	))
		expect(prior.has(src ?? "")).toBe(true);
	await page.locator(".brief-sources summary").click();
	await expect(page.locator(".brief-sources")).not.toContainText("S1 · E03");
	await expect(page.getByText(/Advance progress/)).toHaveCount(0);
	await button("Episode").click();
	await expect(page.getByLabel("Recap target")).toHaveValue("3");
	expect(requests).toHaveLength(1);
	await button("Before you watch").click();
	await page.getByLabel("Episode to watch").selectOption("14");
	await page.getByText(/Advance progress/).click();
	await expect(page.getByLabel("Last completed")).toHaveValue("14");
	await expect(page.getByLabel("Episode to watch")).toHaveValue("15");
});
