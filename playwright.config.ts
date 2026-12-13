import { defineConfig } from "@playwright/test";
export default defineConfig({
	testDir: "tests",
	testMatch: "*.spec.ts",
	timeout: 120000,
	use: {
		actionTimeout: 10000,
		baseURL: "http://127.0.0.1:4273",
		channel: process.env.CI ? undefined : "chrome",
	},
	webServer: [
		["explorer", "/"],
		["research-editor", "/"],
		["explorer", "/dark-timeline/"],
	].map(([name, base], i) => ({
		command: `pnpm exec vite preview apps/${name} --base ${base} --host 127.0.0.1 --port ${4273 + i} --strictPort ${base === "/" ? "" : "--bypass-lock"}`,
		port: 4273 + i,
	})),
});
