// Slice the approved artwork at native resolution. UI and type are separate HTML.
import sharp from "sharp";
import { mkdir, copyFile } from "node:fs/promises";
const dir = "public/art/";
await mkdir(dir, { recursive: true });
for (const face of ["latin", "cyrillic"])
  await copyFile(
    "node_modules/@fontsource-variable/inter/files/inter-" +
      face +
      "-wght-normal.woff2",
    dir + face + ".woff2",
  );
await copyFile(
  "node_modules/@fontsource-variable/inter/LICENSE",
  dir + "OFL.txt",
);
const pages = [
  "01-SpaceZ",
  "02-Projects",
  "03-Process",
  "04-Team",
  "05-Contact",
];
async function slice(page, name, left, top, width, height, points) {
  let art = sharp("SpaceZ-design/" + pages[page] + ".png").extract({
    left,
    top,
    width,
    height,
  });
  if (points) {
    const mask = Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        width +
        '" height="' +
        height +
        '"><polygon fill="white" points="' +
        points +
        '"/></svg>',
    );
    art = art.composite([{ input: mask, blend: "dest-in" }]);
  }
  await art
    .webp({ quality: 94, smartSubsample: true })
    .toFile(dir + name + ".webp");
}
const keys = [
  [693, 170, 177, 170],
  [869, 230, 168, 160],
  [1031, 301, 166, 160],
  [1180, 389, 171, 160],
  [1318, 488, 173, 162],
  [1448, 599, 181, 173],
];
for (const [i, [x, y, w, h]] of keys.entries()) {
  const mask = [
    "0,0 177,0 177,170 0,170",
    "0,0 168,0 168,160 0,160",
    "0,0 166,0 166,110 150,160 0,160",
    "0,0 171,0 171,103 140,160 0,160 0,60 18,0",
    "36,0 173,0 173,102 143,162 0,162 0,70",
    "48,0 181,0 181,173 0,173 0,90",
  ][i];
  await slice(0, "key" + i, x, y, w, h, mask);
}
await slice(1, "route", 61, 167, 754, 495);
await slice(1, "chair", 856, 167, 755, 495);
for (const [i, [x, y, w, h]] of [
  [204, 280, 348, 237],
  [292, 518, 159, 103],
  [322, 623, 92, 83],
  [232, 707, 279, 205],
].entries())
  await slice(2, "part" + i, x, y, w, h);
for (const [i, x] of [104, 498, 885, 1280].entries())
  await slice(3, "role" + i, x, 250, 304, 312);
await slice(4, "enter", 581, 453, 170, 191);
