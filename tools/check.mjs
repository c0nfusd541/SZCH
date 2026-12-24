import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { chromium } from "playwright";
import sharp from "sharp";
import { site } from "../server.mjs";

await mkdir(".local", { recursive: true });
const b = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || "msedge" });
const server = site().listen(0, "127.0.0.1");
try {
  for (const [width, height] of [
    [1672, 941],
    [390, 844],
    [1366, 768],
    [768, 1024],
    [741, 900],
    [740, 900],
    [320, 640],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    await p.goto("http://127.0.0.1:" + server.address().port + "/");
    await p.evaluate(async () => {
      await document.fonts.ready;
      // A full-page capture does not scroll lazy images into view.
      await Promise.all(Array.from(document.images, (image) => {
        image.loading = "eager";
        return image.decode();
      }));
    });
    const pageWidth = await p.evaluate(() => document.documentElement.scrollWidth);
    assert.equal(pageWidth, width, "Horizontal overflow at " + width + "px");
    console.log(
      width,
      await p.evaluate(() => [
        document.documentElement.scrollWidth,
        ...["h1", ".actions", ".key", "#contact"].map((s) => {
          const { x, y, width, height } = document
            .querySelector(s)
            .getBoundingClientRect();
          return [x, y, width, height].map(Math.round);
        }),
      ]),
    );
    const png = await p.screenshot({
      fullPage: true,
      path: ".local/" + width + ".png",
    });
    await sharp(png)
      .resize(width > 750 ? 610 : 300)
      .png()
      .toFile(".local/thumb" + width + ".png");
    assert.deepEqual(errors, [], "Page errors at " + width + "px");
    await p.close();
  }
} finally {
  server.close();
  await b.close();
}
