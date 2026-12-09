// Re-vendors the Nicolabz Design System assets used by this project.
//
// The design system (github.com/Diuxx/nicolabz-design-system) is not
// published to npm and has no git tags, so it is consumed as a pinned,
// vendored copy under src/nz/ rather than as an npm dependency. This script
// copies the exact files this project uses from a sibling checkout.
//
// Usage (from this project's root):
//   node scripts/sync-design-system.mjs [path-to-nicolabz-design-system]
//
// Defaults to ../nicolabz-design-system next to this project. After running,
// review the diff, bump the pinned commit SHA noted in each vendored file's
// header comment, and run `npm run check`.
import { cp, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { execSync } from "node:child_process";

const sourceRoot = resolve(process.argv[2] || "../nicolabz-design-system");
const targetRoot = resolve("src/nz");

const files = [
  ["src/styles/theme.css", "styles/theme.css"],
  ["src/styles/components.css", "styles/components.css"],
  ["src/styles/typography.css", "styles/typography.css"],
  ["src/styles/tables.css", "styles/tables.css"],
  ["src/styles/layout.css", "styles/layout.css"],
  ["src/styles/icons.css", "styles/icons.css"],
  ["src/styles/decorations.css", "styles/decorations.css"],
  ["src/components.js", "components.js"],
  ["src/theme.js", "theme.js"],
];

let commit = "unknown";
try {
  commit = execSync("git rev-parse --short HEAD", { cwd: sourceRoot })
    .toString()
    .trim();
} catch {
  console.warn("Could not read the design system's git commit; leaving header comments as-is.");
}

for (const [from, to] of files) {
  await cp(resolve(sourceRoot, from), resolve(targetRoot, to));
  console.log(`Copied ${from} -> src/nz/${to}`);
}

console.log(
  `\nDone. Source commit: ${commit}. Update the "Vendored from ... commit <sha>" header comment in each copied file if it changed, then run "npm run check".`,
);
