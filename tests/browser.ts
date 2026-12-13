import { test as base, expect } from "@playwright/test";

// Exercise the image pipeline without sending test traffic to Netflix.
const test = base.extend({
	page: async ({ page }, use) => {
		await page.route("https://dark.netflix.io/**", (route) =>
			route.fulfill({
				contentType: "image/svg+xml",
				body: '<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320"/>',
			}),
		);
		await use(page);
	},
});
export { test, expect };
