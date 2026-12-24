import sharp from "sharp";
import { projects } from "../public/content.js";

// Keep the full-resolution source for the case dialog.
for (const project of projects) {
  const base = "public/art/screen-" + project.image;
  for (const suffix of project.mobile ? ["", "-mobile"] : [""]) {
    const name = base + suffix;
    const sizes = suffix ? [160, 320] : [384, 640, 960];
    for (const width of sizes) {
      await sharp(name + ".webp")
        .resize(width)
        .webp({ quality: 86, smartSubsample: true })
        .toFile(name + "-" + width + ".webp");
    }
  }
}
