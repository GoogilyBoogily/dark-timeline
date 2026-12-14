import type { Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { snapshot } from "../packages/schema/index.ts";
import { episodeCount } from "../packages/temporal-engine/episodes.ts";
import { expect, test } from "./browser.ts";

for (const width of [320, 1280]) {
	test.describe(`${width}px`, () => {
		test.use({ viewport: { width, height: 850 } });
		for (let boundary = 1; boundary <= episodeCount; boundary++) {
			test(`all viewer sections at boundary ${boundary}`, async ({ page }) => {
				await checkEpisode(page, boundary);
			});
		}
	});
}

async function checkEpisode(page: Page, boundary: number) {
	const data = snapshot.parse(
		JSON.parse(readFileSync(`apps/explorer/dist/b/${boundary}.json`, "utf8")),
	);

	expect(data.boundary).toBe(boundary);
	expect(data.nodes.filter((node) => node.kind === "episode")).toHaveLength(
		boundary,
	);
	const images = data.nodes.flatMap((n) => n.illustrations ?? []);

	const validLocal = new Set(
		images.filter((image) => !image.guide).map((image) => image.src),
	);
	const validOnline = new Set(
		images.flatMap((image) => (image.guide ? [image.guide.asset] : [])),
	);
	function validPhoto(path: string) {
		const name = path.split("/").pop();
		return (
			!!name && name.endsWith(".jpg") && validOnline.has(name.slice(0, -4))
		);
	}
	const requests: string[] = [];
	const external = new Set<string>();
	const errors: string[] = [];
	page.on("pageerror", (error) => errors.push(error.name));
	page.on("request", (request) => {
		const path = new URL(request.url()).pathname;
		if (path.includes("/b/")) requests.push(path);
		if (request.url().startsWith("https://dark.netflix.io/"))
			external.add(path);
	});
	page.on("response", (response) => {
		if (!response.ok() && response.status() >= 400)
			errors.push(String(response.status()));
	});
	const button = (name: string) =>
		page.getByRole("button", { name, exact: true });
	async function layout() {
		await expect
			.poll(() =>
				page.evaluate(
					() => document.documentElement.scrollWidth <= window.innerWidth,
				),
			)
			.toBe(true);
	}
	async function open(name: string) {
		await page
			.locator("nav")
			.getByRole("button", { name, exact: true })
			.click();
		await layout();
	}
	await page.goto("/");
	const progress = page.getByLabel("Last completed");
	await expect(progress.locator("option")).toHaveCount(27);
	await progress.selectOption(String(boundary));
	await test.step("Timeline, jumps and bookmarks", async () => {
		const events = data.nodes.filter((n) => n.kind === "event");
		const cards = page.locator("[data-event]");
		await expect(cards).toHaveCount(events.length);
		await layout();
		await expect
			.poll(() =>
				page.locator(".year-track button").evaluateAll((buttons) => {
					const labels = buttons.map((button) =>
						button.getBoundingClientRect(),
					);
					return (
						labels.length > 0 &&
						labels.every(
							(label, index) =>
								index === 0 || labels[index - 1].right <= label.left,
						)
					);
				}),
			)
			.toBe(true);
		expect(
			(
				await cards.evaluateAll((els) =>
					els.map((el) => el.getAttribute("data-event")),
				)
			).sort(),
		).toEqual(events.map((n) => n.id).sort());
		const current = events.find((n) => n.reveal === boundary);
		if (!current) throw Error("No event for this boundary");
		const jumps = data.edges.filter((e) => e.kind === "jump");
		const picker = page.getByLabel("Trace a jump");
		await expect(picker.locator("option")).toHaveCount(
			jumps.length ? jumps.length + 1 : 0,
		);
		for (const edge of jumps.filter((e) => e.reveal === boundary)) {
			await picker.selectOption(edge.id);
			const route = page.locator(".jump-summary");
			for (const [label, id] of [
				["TO", edge.to],
				["FROM", edge.from],
			] as const) {
				const endpoint = route.getByRole("button", {
					name: new RegExp(`${label} ·`),
				});
				await endpoint.click();
				await expect(endpoint).toHaveAttribute("aria-current", "true");
				await expect(
					page.locator(`.entry[data-jump=true] [data-event="${id}"]`),
				).toBeInViewport();
			}
		}
		await page.locator(`[data-event="${current.id}"]`).press("Enter");
		await expect(page.locator(".inspector h2")).toHaveText(current.label);
		await button("Bookmark").click();
		await button("Close inspector").click();
		await open("Saved");
		await expect(page.locator(".records button")).toHaveText([current.label]);
	});
	await test.step("Recaps and narrative order", async () => {
		await open("Catch up");
		await button("Episode").click();
		const recap = data.nodes.find(
			(n) => n.kind === "episode" && n.reveal === boundary,
		)?.synopsis;
		if (!recap) throw Error("Missing episode synopsis");
		await expect(page.locator(".chapters section")).toHaveId(
			`recap-${boundary}`,
		);
		await expect(page.locator(".chapters .takeaway")).toHaveText(
			recap.takeaway,
		);

		await button("Season").click();
		await page.getByLabel("Include earlier episodes").check();
		await expect(page.locator(".chapters section")).toHaveCount(boundary);
		await layout();
		await open("Timeline");
		await open("Narrative");
		await expect(page.locator(".records tbody tr")).toHaveCount(
			data.nodes.filter((n) => ["event", "episode", "scene"].includes(n.kind))
				.length,
		);
	});
	await test.step("Gallery and character comparison", async () => {
		await open("People");
		const sources: string[] = [];
		for (const category of ["Portraits", "Objects", "Places"]) {
			await page
				.locator(".gallery-options")
				.getByRole("button", { name: category, exact: true })
				.click();
			const gallery = page.locator(".gallery img");
			sources.push(
				...(await gallery.evaluateAll((elements) =>
					elements.map((el) => (el as HTMLImageElement).src),
				)),
			);
			await layout();
		}
		expect(sources).toHaveLength(images.length);
		expect(
			sources.every(
				(src) =>
					validLocal.has(src) ||
					(src.startsWith("https://dark.netflix.io/") && validPhoto(src)),
			),
		).toBe(true);
		expect(new Set(sources).size).toBe(
			new Set(images.map((image) => image.guide?.asset ?? image.src)).size,
		);
		await open("Journeys");
		await page.getByLabel("Compare").selectOption({ index: 1 });
		await expect(page.locator("article section h3")).toHaveCount(2);
		await layout();
	});
	await test.step("Family and exploration graphs", async () => {
		await open("Family");
		await expect(page.locator(".graph canvas").first()).toBeVisible();
		await layout();
		await open("Explore");
		const worlds = data.nodes.some((n) => n.kind === "world");
		await expect(button("Worlds")).toHaveCount(worlds ? 1 : 0);
		for (const name of [
			"Objects",
			"Places",
			"Causality",
			...(worlds ? ["Worlds"] : []),
		]) {
			await open(name);
			await expect(page.locator(".graph canvas").first()).toBeVisible();
			await layout();
		}
	});
	await test.step("Questions, perspectives and tours", async () => {
		await open("Mysteries");
		await expect(page.locator("details.question")).toHaveCount(
			data.nodes.filter((n) => n.kind === "mystery").length,
		);
		await open("Perspectives");
		await expect(page.locator(".records tbody tr")).toHaveCount(
			data.nodes.filter((n) =>
				["belief", "motivation", "knowledge", "goal", "deception"].includes(
					n.kind,
				),
			).length,
		);
		await open("Saved");
		await open("Tours");
		await expect(page.locator(".records tbody tr")).toHaveCount(
			data.nodes.filter((n) => n.kind === "tour").length,
		);
	});
	await expect(progress).toHaveValue(String(boundary));
	expect(requests).toEqual([`/b/${boundary}.json`]);
	await progress.selectOption("0");
	await expect(page.locator(".welcome")).toBeVisible();
	await expect(page.locator("article,aside,.gallery,nav")).toHaveCount(0);
	expect([...external].every(validPhoto)).toBe(true);
	expect(errors).toEqual([]);
}
