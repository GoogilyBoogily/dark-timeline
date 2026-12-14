import { expect, test } from "./browser.ts";

test("project path isolates the offline shell, settings and rollback", async ({
	page,
	context,
}) => {
	const url = "http://127.0.0.1:4275/dark-timeline/";
	const requests: string[] = [];
	page.on("request", (r) => requests.push(r.url()));
	await page.goto(url);
	await expect(page.getByRole("heading")).toContainText("leave off");
	await page.evaluate(async () => {
		await caches.open("dt-shell:/sibling/:unrelated");
		await (await caches.open("dt-snapshots")).put(
			"/b/26.json",
			new Response("sibling"),
		);
		localStorage.setItem("dt-preferences", "sibling");
	});
	await page.getByText("Preferences").click();
	await page.getByLabel("Remember on this device").check();
	const progress = page.getByLabel("Last completed");
	for (const i of [1, 13]) {
		await progress.selectOption(String(i));
		await page.getByText("Save episode offline").click();
		await expect(page.getByText(/Saved offline/)).toBeVisible();
	}
	expect(
		await page.evaluate(
			async () => (await navigator.serviceWorker.ready).scope,
		),
	).toBe(url);
	expect(requests.every((r) => r.startsWith(url))).toBe(true);
	expect(requests.filter((r) => r.includes("/b/"))).toEqual([
		`${url}b/1.json`,
		`${url}b/13.json`,
	]);
	await context.setOffline(true);
	await page.goto(`${url}index.html?offline`);
	await expect(page.getByLabel("Episode to watch")).toHaveValue("14");
	await page.getByRole("button", { name: "Timeline", exact: true }).click();
	await expect(page.locator(".date-rail")).toBeVisible();
	await expect(progress).toHaveValue("13");
	await expect(page.getByText("Update offline copy")).toBeVisible();
	await page.getByRole("button", { name: "People", exact: true }).click();
	await page.getByRole("button", { name: "Family", exact: true }).click();
	await expect(page.locator(".graph canvas").first()).toBeVisible();
	await page.getByRole("button", { name: "Timeline", exact: true }).click();
	await progress.selectOption("1");
	await expect(page.locator(".date-rail")).toBeVisible();
	await expect
		.poll(() =>
			page.evaluate(async () =>
				(await (await caches.open("dt-snapshots:/dark-timeline/")).keys()).map(
					(r) => r.url,
				),
			),
		)
		.toEqual([`${url}b/1.json`]);
	expect(
		await page.evaluate(async () => [
			await caches.has("dt-shell:/sibling/:unrelated"),
			await (await caches.match("/b/26.json"))?.text(),
			localStorage.getItem("dt-preferences"),
		]),
	).toEqual([true, "sibling", "sibling"]);
});

test("menus, inspector and search use predictable focus and scope", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	const card = page.locator("[data-event]").first();
	await card.press("Enter");
	await expect(page.locator(".inspector")).toBeFocused();
	const prefs = page.getByText("Preferences");
	await prefs.click();
	await page.getByLabel("Remember on this device").focus();
	await page.keyboard.press("Escape");
	await expect(prefs).toBeFocused();
	await expect(page.locator(".inspector")).toBeVisible();
	await page.keyboard.press("Escape");
	await expect(card).toBeFocused();
	await page.getByLabel("Revealed in").selectOption("2");
	await page
		.getByRole("combobox", { name: "Focus", exact: true })
		.selectOption({ index: 1 });
	await page.getByRole("searchbox").fill("event");
	await expect(page.getByLabel("Revealed in")).toHaveValue("0");
	await expect(
		page.getByRole("combobox", { name: "Focus", exact: true }),
	).toHaveValue("");
	const focus = page.getByRole("combobox", { name: "Focus", exact: true });
	await focus.selectOption({ index: 1 });
	const selected = await focus.inputValue();
	await page.getByLabel("Revealed in").selectOption("2");
	await page.getByRole("searchbox").fill("events");
	await expect(focus).toHaveValue(selected);
	await expect(page.getByLabel("Revealed in")).toHaveValue("2");
	await page.getByText("Clear filters").click();
	await expect(page.getByRole("searchbox")).toHaveValue("");
	await page.getByRole("button", { name: "Saved", exact: true }).click();
	await page.getByText("Tours", { exact: true }).first().click();
	await page.locator("tbody button").first().click();
	await page.getByText("Start tour").click();
	const next = page.getByRole("button", { name: "Next", exact: true });
	await expect(next).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(next).toBeFocused();
	await page.keyboard.press("Enter");
	await expect(page.locator(".inspector .tools")).toContainText("3 / 4");
	await page.getByRole("button", { name: "Timeline", exact: true }).click();
	await card.click();
	await expect(
		page.getByRole("button", { name: "Next", exact: true }),
	).toHaveCount(0);
});

test("mobile editor protects pending edits and limits draft results", async ({
	page,
}) => {
	await page.setViewportSize({ width: 320, height: 800 });
	await page.goto("http://127.0.0.1:4274");
	await page.getByLabel("Evidence locator").fill("Editor audit");
	await page.getByText("New claim").click();
	const field = page.getByLabel("Record JSON");
	const json = await field.inputValue();
	await field.fill("{");
	const save = page.getByText("Export archive");
	await expect(save).toBeDisabled();
	await expect(page.getByLabel("Import archive")).toBeDisabled();
	await page.getByText("Validate and apply").click();
	await expect(field).toHaveValue("{");
	await expect(save).toBeDisabled();
	await field.fill(json.replace("Untitled", "Draft audit record"));
	await page.getByText("Validate and apply").click();
	await expect(save).toBeEnabled();
	await page.getByLabel("Review drafts").check();
	await page.getByLabel("Find record").fill("Draft audit record");
	await expect(page.locator("tbody tr")).toHaveCount(1);
	await expect(page.locator("tbody tr")).toContainText("Draft audit record");
	expect(
		await page.evaluate(() => document.documentElement.scrollWidth),
	).toBeLessThanOrEqual(320);
});
test("clean imports leave the session clean", async ({ page }) => {
	await page.goto("http://127.0.0.1:4274");
	const incoming = page.waitForEvent("download");
	await page.getByText("Export archive").click();
	const file = await (await incoming).path();
	await page.getByLabel("Import archive").setInputFiles(file);
	await expect(page.getByRole("status")).toHaveText("Archive imported.");
	await expect(page.locator(".session")).toHaveText("Archive ready");
});
test("active navigation stays visible when the viewport narrows", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	const tab = page.getByRole("button", { name: "Family", exact: true });
	await page.getByRole("button", { name: "People", exact: true }).click();
	await tab.click();
	for (const width of [390, 320, 900]) {
		await page.setViewportSize({ width, height: 850 });
		await expect
			.poll(() =>
				tab.evaluate((button) => {
					const box = button.getBoundingClientRect();
					const nav = button.closest("nav")?.getBoundingClientRect();
					return !!nav && box.left >= nav.left && box.right <= nav.right;
				}),
			)
			.toBe(true);
	}
});

test("illustrations decode locally and the selected appearance follows the inspector", async ({
	page,
}) => {
	const network: string[] = [];
	page.on("request", (r) => {
		if (r.resourceType() === "image" && !r.url().startsWith("data:"))
			network.push(r.url());
	});
	await page.goto("/");
	const gallery = page.getByRole("button", { name: "Gallery", exact: true });
	await expect(gallery).toHaveCount(0);
	await page.getByText("Preferences").click();
	await page.getByLabel(/Show Netflix photos/).uncheck();
	await page.getByText("Preferences").click();
	const progress = page.getByLabel("Last completed");
	await progress.selectOption("13");
	await page.getByRole("button", { name: "People", exact: true }).click();
	await gallery.click();
	const cards = page.locator(".gallery button");
	const claudia = cards.filter({ hasText: /Claudia.*1986/ });
	await claudia.click();
	const years = page.locator(".age-options button");
	await expect(years).toHaveText(["1953", "1954", "1986", "2019"]);
	await years.nth(1).click();
	await expect(cards.filter({ hasText: /Claudia.*1954/ })).toHaveAttribute(
		"aria-pressed",
		"true",
	);
	await claudia.click();
	await expect(page.locator(".artwork img")).toHaveAttribute("alt", /1986/);
	for (const [name, count] of [
		["Portraits", 68],
		["Objects", 20],
		["Places", 25],
	] as const) {
		await page
			.locator(".gallery-options button")
			.filter({ hasText: name })
			.click();
		await expect(cards).toHaveCount(count);
		expect(
			await cards.locator("img").evaluateAll(async (images) =>
				Promise.all(
					images.map(async (el) => {
						const image = el as HTMLImageElement;
						image.loading = "eager";
						await image.decode();
						return image.naturalWidth === 256 && image.naturalHeight === 256;
					}),
				),
			),
		).toEqual(Array(count).fill(true));
	}
	expect(
		network.filter((url) => url !== new URL("/icon.svg", page.url()).href),
	).toEqual([]);
	await progress.selectOption("3");
	await page.getByRole("button", { name: "People", exact: true }).click();
	await gallery.click();
	await expect(claudia).toHaveCount(1);
	await expect(cards.filter({ hasText: /Claudia/ })).toHaveCount(1);
});

test("photos default on, fall back locally and retain opt-out across reload and rollback", async ({
	page,
}) => {
	const requests: string[] = [];
	const referrers: string[] = [];
	await page.route("https://dark.netflix.io/**", (route) => {
		const r = route.request();
		requests.push(r.url());
		if (r.headers().referer) referrers.push(r.headers().referer);
		return route.abort();
	});
	await page.goto("/");
	const progress = page.getByLabel("Last completed");
	const gallery = page.getByRole("button", { name: "Gallery", exact: true });
	const toggle = page.getByLabel(/Show Netflix photos/);
	const menu = page.getByText("Preferences", { exact: true });
	await menu.click();
	await expect(toggle).toBeChecked();
	expect(requests).toEqual([]);
	await menu.click();
	await progress.selectOption("13");
	await page.getByRole("button", { name: "People", exact: true }).click();
	await gallery.click();
	await expect(page.locator("article .guide-toggle")).toHaveCount(0);
	const first = page.locator(".gallery button").first();
	await expect(first).toContainText("Photo unavailable");
	await expect(first.locator("img")).toHaveAttribute(
		"src",
		/^data:image\/webp/,
	);
	expect(requests.length).toBeGreaterThan(0);
	expect(referrers).toEqual([]);
	await menu.click();
	await toggle.uncheck();
	await menu.click();
	await expect(page.locator('.gallery img[src^="https"]')).toHaveCount(0);
	await page.reload();
	await expect(progress).toHaveValue("0");
	requests.length = 0;
	await progress.selectOption("13");
	await page.getByRole("button", { name: "People", exact: true }).click();
	await gallery.click();
	await expect(first).toBeVisible();
	await expect(page.locator('.gallery img[src^="https"]')).toHaveCount(0);
	expect(requests).toEqual([]);
	await progress.selectOption("0");
	await expect(page.getByRole("heading")).toContainText("leave off");
	await progress.selectOption("1");
	await page.getByRole("button", { name: "People", exact: true }).click();
	await gallery.click();
	await menu.click();
	await expect(toggle).not.toBeChecked();
	await expect(page.locator('.gallery img[src^="https"]')).toHaveCount(0);
});

test("picture viewer preserves the event and opens people, objects and places", async ({
	page,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	await page.getByText("Preferences").click();
	await page.getByLabel(/Show Netflix photos/).uncheck();
	await page.getByText("Preferences").click();
	await page.locator("[data-event]").first().click();
	const dialog = page.getByRole("dialog");
	const link = page.locator(".event-pictures button").first();
	await link.click();
	await expect(dialog).toBeVisible();
	await expect(dialog.locator("img")).toHaveAttribute(
		"src",
		/^data:image\/webp/,
	);
	await page.keyboard.press("Escape");
	await expect(dialog).toHaveCount(0);
	await expect(link).toBeFocused();
	await page.keyboard.press("Escape");
	await expect(page.locator(".inspector")).toHaveCount(0);
	for (const view of ["Family", "Objects", "Places"]) {
		await page
			.getByRole("button", {
				name: view === "Family" ? "People" : "Explore",
				exact: true,
			})
			.click();
		await page
			.locator("nav")
			.getByRole("button", { name: view, exact: true })
			.click();
		await page.locator(".record-list summary").click();
		const record = page.locator("article .records button:has(img)").first();
		const label = (await record.textContent())?.trim();
		if (!label) throw Error("Missing record label");
		await record.click();
		const picture = page.locator(".enlarge");
		await expect(picture).toBeInViewport();
		await picture.click();
		await expect(dialog.getByRole("heading")).toContainText(label);
		await dialog.getByLabel("Close picture").click();
		await expect(picture).toBeFocused();
		await page.getByLabel("Close inspector").click();
	}
});

test("journey portraits follow the selected year on a phone", async ({
	page,
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("13");
	await page.getByRole("button", { name: "People", exact: true }).click();
	await page.getByRole("button", { name: "Journeys", exact: true }).click();
	const select = page.getByRole("combobox", { name: "Character", exact: true });
	await select.focus();
	await select.selectOption({ label: "Martha" });
	await expect(page.locator(".enlarge img")).toHaveAttribute("alt", /Martha/);
	await page.keyboard.press("Escape");
	await expect(page.locator(".inspector")).toHaveCount(0);
	await expect(select).toBeFocused();
	await select.selectOption({ label: "Claudia" });
	await expect(select).toBeFocused();
	await page.locator(".enlarge").click();
	const dialog = page.getByRole("dialog");
	await dialog.getByRole("button", { name: "1953" }).click();
	await expect(dialog.locator("img")).toHaveAttribute("alt", "Claudia · 1953");
	expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
		true,
	);
	await expect(dialog.locator(".guide-toggle")).toHaveCount(0);
	await expect(dialog.locator("img")).toHaveAttribute(
		"src",
		/^https:\/\/dark\.netflix\.io\//,
	);
	const src = await dialog.locator("img").getAttribute("src");
	await page.keyboard.press("Escape");
	await expect(page.locator(".enlarge img")).toHaveAttribute(
		"alt",
		"Claudia · 1953",
	);
	expect(await page.locator("h3 .picture-link img").getAttribute("src")).toBe(
		src,
	);
	await page.getByLabel("Close inspector").click();
	await page.getByLabel("Last completed").selectOption("3");
	await page.getByRole("button", { name: "People", exact: true }).click();
	await page.getByRole("button", { name: "Journeys", exact: true }).click();
	await select.selectOption({ label: "Claudia" });
	await page.locator("h3 .picture-link").click();
	await expect(dialog.locator("img")).toHaveAttribute("alt", "Claudia · 1986");
	await expect(dialog.locator(".age-options")).toHaveCount(0);
});

test("photo preference survives reload with progress saved and fails closed without readable storage", async ({
	page,
}) => {
	const external: string[] = [];
	page.on("request", (req) => {
		if (req.url().startsWith("https://dark.netflix.io/"))
			external.push(req.url());
	});
	await page.goto("/");
	const menu = page.getByText("Preferences", { exact: true });
	const photos = page.getByLabel(/Show Netflix photos/);
	await menu.click();
	await photos.uncheck();
	await page.getByLabel("Remember on this device").check();
	await menu.click();
	await page.getByLabel("Last completed").selectOption("13");
	await page.reload();
	await expect(page.getByLabel("Last completed")).toHaveValue("13");
	const gallery = page.getByRole("button", { name: "Gallery", exact: true });
	await page.getByRole("button", { name: "People", exact: true }).click();
	await gallery.click();
	await expect(page.locator(".gallery img").first()).toHaveAttribute(
		"src",
		/^data:image/,
	);
	expect(external).toEqual([]);
	await menu.click();
	await photos.check();
	await menu.click();
	await expect(
		page.locator('.gallery img[src^="https"]').first(),
	).toBeVisible();
	await page.reload();
	await page.getByRole("button", { name: "People", exact: true }).click();
	await gallery.click();
	await expect(
		page.locator('.gallery img[src^="https"]').first(),
	).toBeVisible();
	await page.addInitScript(() => {
		Object.defineProperty(window, "localStorage", {
			get() {
				throw new Error("blocked");
			},
		});
	});
	await page.reload();
	await menu.click();
	await expect(photos).not.toBeChecked();
	await photos.check();
	await expect(page.getByText(/Could not save photo preference/)).toBeVisible();
});

test.describe("incomplete offline installation", () => {
	test.use({ serviceWorkers: "block" });
	test("a failed graph download leaves tables and progress usable", async ({
		page,
	}) => {
		await page.route("**/assets/visualization-*.js", (route) => route.abort());
		await page.goto("/");
		const progress = page.getByLabel("Last completed");
		await progress.selectOption("13");
		for (const name of ["People", "Family"])
			await page.getByRole("button", { name, exact: true }).click();
		await expect(page.getByRole("alert")).toContainText("Graph unavailable");
		await page.locator(".connections-table summary").click();
		await page.locator(".connections-table button").first().click();
		await expect(page.locator(".inspector")).toBeVisible();
		await progress.selectOption("0");
		await expect(page.locator("h1")).toContainText("leave off");
	});
	test("Explore stays usable if a successful module response has no export", async ({
		page,
	}) => {
		const errors: string[] = [];
		page.on("pageerror", (error) => errors.push(error.name));
		await page.route("**/assets/visualization-*.js", (route) =>
			route.fulfill({
				status: 200,
				contentType: "application/javascript",
				body: "",
			}),
		);
		await page.goto("/");
		const progress = page.getByLabel("Last completed");
		await progress.selectOption("13");
		await page.getByRole("button", { name: "Explore", exact: true }).click();
		await expect(page.getByRole("alert")).toContainText("Graph unavailable");
		await page.locator(".connections-table summary").click();
		await expect(
			page.locator(".connections-table button").first(),
		).toBeVisible();
		await progress.selectOption("0");
		await expect(page.locator(".welcome")).toBeVisible();
		expect(errors).toEqual([]);
	});
});

test("disabling remembered progress preserves other open tabs and explicitly saved episodes", async ({
	page,
	context,
}) => {
	await page.goto("/");
	await page.getByLabel("Last completed").selectOption("2");
	const menu = page.getByText("Preferences", { exact: true });
	const remember = page.getByLabel("Remember on this device");
	await menu.click();
	await remember.check();
	await menu.click();
	await page.getByText("Save episode offline").click();
	await expect(page.getByText(/Saved offline/)).toBeVisible();
	const second = await context.newPage();
	await second.goto("/");
	await expect(second.getByLabel("Episode to watch")).toHaveValue("3");
	await menu.click();
	await remember.uncheck();
	await second.getByText("Preferences", { exact: true }).click();
	await expect(second.getByLabel("Remember on this device")).not.toBeChecked();
	await expect(second.getByLabel("Last completed")).toHaveValue("2");
	await context.setOffline(true);
	await second.reload();
	await expect(second.getByLabel("Last completed")).toHaveValue("0");
	await second.getByLabel("Last completed").selectOption("2");
	await expect(second.getByText("Update offline copy")).toBeVisible();
});

test("empty graph and episode downloads recover on the project path", async ({
	page,
	context,
}) => {
	const root = "http://127.0.0.1:4275/dark-timeline/";
	const retries: string[] = [];
	await context.route(
		/\/(?:assets\/visualization-[\w-]+\.js|b\/3\.json)$/,
		async (route) => {
			const request = route.request();
			const graph = request.url().endsWith(".js");
			const contentType = graph ? "application/javascript" : "application/json";
			if (request.headers().range !== "bytes=0-") {
				await route.fulfill({ status: 200, contentType, body: "" });
				return;
			}
			retries.push(graph ? "graph" : "episode");
			const response = await route.fetch({
				headers: { ...request.headers(), range: "bytes=0-" },
			});
			const body = await response.body();
			await route.fulfill({
				status: 206,
				contentType,
				headers: {
					"Content-Range": `bytes 0-${body.length - 1}/${body.length}`,
				},
				body,
			});
		},
	);
	await page.goto(root);

	await page.getByLabel("Last completed").selectOption("3");
	await page.getByRole("button", { name: "Explore", exact: true }).click();
	await expect(page.locator(".graph canvas").first()).toBeVisible();
	expect(retries.sort()).toEqual(["episode", "graph"]);
	await context.unrouteAll({ behavior: "wait" });
	await page.getByText("Save episode offline").click();
	await expect(page.getByText(/Saved offline/)).toBeVisible();
	await context.setOffline(true);
	await page.reload();
	await page.getByLabel("Last completed").selectOption("3");
	await page.getByRole("button", { name: "Explore", exact: true }).click();
	await expect(page.locator(".graph canvas").first()).toBeVisible();
});
