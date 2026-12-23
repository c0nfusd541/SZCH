import { chromium } from "playwright";
import { site } from "../server.mjs";
const server = site().listen(0, "127.0.0.1");
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
await mkdir(".local", { recursive: true });
const b = await chromium.launch({ channel: "msedge" });
try {
  for (const [width, height] of [
    [1672, 941],
    [390, 844],
    [1366, 768],
    [768, 1024],
    [320, 640],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
    });
    p.on("pageerror", (e) => console.error(e));
    await p.goto("http://127.0.0.1:" + server.address().port + "/");
    await p.evaluate(() => document.fonts.ready);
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
    await p.close();
  }
} finally {
  server.close();
  await b.close();
}
