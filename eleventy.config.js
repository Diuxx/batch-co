import sheets from "./src/catalog/images.json" with { type: "json" };
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
export default function (config) {
  const images = Object.values(sheets).flatMap(Object.keys);
  for (const image of images)
    config.addPassthroughCopy({ ["src/catalog/" + image]: image });
  for (const file of [
    "manifest.json",
    "icon-192.png",
    "icon-512.png",
    "icon-maskable-512.png",
  ])
    config.addPassthroughCopy({ ["src/" + file]: file });
  config.addPassthroughCopy({ "src/nz/theme.js": "theme.js" });
  config.addWatchTarget("src/");
  config.on("eleventy.after", async () => {
    await build({
      entryPoints: ["src/ui/app.js"],
      outfile: "dist/app.js",
      bundle: true,
      minify: true,
      format: "esm",
      target: "es2022",
    });
    const assets = [
      ...images,
      "index.html",
      "app.js",
      "app.css",
      "theme.js",
      "manifest.json",
      "icon-192.png",
      "icon-512.png",
      "icon-maskable-512.png",
    ];
    const template = await readFile("src/worker.js", "utf8");
    const hash = createHash("sha256").update(template);
    for (const file of assets) hash.update(await readFile("dist/" + file));
    await writeFile(
      "dist/sw.js",
      'const build="' +
        hash.digest("hex") +
        '", assets=' +
        JSON.stringify(assets) +
        ";\n" +
        template,
    );
  });
  return { dir: { input: "src", output: "dist" }, templateFormats: ["njk"] };
}
