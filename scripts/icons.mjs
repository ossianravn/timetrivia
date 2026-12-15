// Draws the app's icons from the game's own flower: run `npm run dev`, then `node scripts/icons.mjs`.
// It needs Playwright, which is not one of this project's packages: say where one is with
// PLAYWRIGHT_FROM=<a project folder that has it>.
import { writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const from = process.env.PLAYWRIGHT_FROM ?? process.cwd();
const { chromium } = createRequire(path.join(from, "package.json"))("playwright");
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto("http://localhost:4831/", { waitUntil: "networkidle" });
for (const size of [64, 180, 192, 512]) {
  const url = await page.evaluate(async (size) => {
    const { flower } = await import("/src/garden/flora.ts");
    const el = document.createElement("canvas");
    el.width = el.height = size;
    const c = el.getContext("2d");
    const air = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size * 0.72);
    air.addColorStop(0, "#54407e");
    air.addColorStop(0.5, "#22315e");
    air.addColorStop(1, "#0b1420");
    c.fillStyle = air;
    c.fillRect(0, 0, size, size);
    c.translate(size / 2, size / 2);
    // A phone may cut the icon to a circle of 80%; the flower stays inside it. The tab's icon fills its square.
    flower(c, "all", "icon", size * (size === 64 ? 0.47 : 0.36));
    return el.toDataURL("image/png");
  }, size);
  writeFileSync(new URL(`../app/public/icon-${size}.png`, import.meta.url), Buffer.from(url.split(",")[1], "base64"));
}
await browser.close();
