import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
const types = {
  html: "text/html",
  css: "text/css",
  js: "text/javascript",
  webp: "image/webp",
  png: "image/png",
  svg: "image/svg+xml",
  json: "application/manifest+json",
  woff2: "font/woff2",
};
createServer(async (req, res) => {
  try {
    const path = new URL(req.url, "http://localhost").pathname;
    const file = path === "/" ? "index.html" : path.slice(1);
    if (!/^[\w-]+\.(js|css|html|png|svg|webp|json|woff2)$/.test(file))
      throw Error();
    const content = await readFile(new URL("./dist/" + file, import.meta.url));
    res.writeHead(200, {
      "Content-Type": types[file.split(".").pop()],
      "Cache-Control": "no-cache",
    });
    res.end(content);
  } catch {
    res.writeHead(404);
    res.end();
  }
}).listen(8082, "localhost", () => {
  console.log("Batch & Co · http://localhost:8082");
  if (process.platform === "win32" && process.argv.includes("--open"))
    execFile("explorer.exe", ["http://localhost:8082"]);
});
