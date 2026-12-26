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
// review the diff and run `npm run check`.
import { copyFile, mkdir, readFile, writeFile } from "node:fs/promises";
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
  ["src/styles/fonts.css", "styles/fonts.css"],
  // Use the CommonJS entry point of the dual-format helper in the ESM bundle.
  ["src/calendar.js", "calendar.cjs"],
  ["src/controls.js", "controls.cjs"],
  ["src/components.js", "components.js"],
  ["src/select-menu.js", "select-menu.js"],
  ["src/theme.js", "theme.js"],
];
// Copied byte for byte, without a revision header.
const binaryFiles = [
  "fonts/hanken-grotesk-latin-ext-wght-normal.woff2",
  "fonts/hanken-grotesk-latin-wght-normal.woff2",
];

if (execSync("git status --porcelain -- src", { cwd: sourceRoot }).length) {
  throw new Error(
    "Commit or discard design system source changes before syncing.",
  );
}
const commit = execSync("git rev-parse --short=7 HEAD", { cwd: sourceRoot })
  .toString()
  .trim();

for (const [from, to] of files) {
  const content = await readFile(resolve(sourceRoot, from), "utf8");
  const header = to.endsWith(".css")
    ? `/* Vendored from nicolabz-design-system commit ${commit}. Do not modify manually;
   run \`npm run sync:design-system\` to update. */`
    : `// Vendored from nicolabz-design-system (github.com/Diuxx/nicolabz-design-system)
// commit ${commit}. Do not modify manually; run \`npm run sync:design-system\` to update.`;
  await writeFile(resolve(targetRoot, to), header + "\n" + content);
  console.log(`Copied ${from} -> src/nz/${to}`);
}

await mkdir(resolve(targetRoot, "fonts"), { recursive: true });
for (const file of binaryFiles) {
  await copyFile(resolve(sourceRoot, "src", file), resolve(targetRoot, file));
  console.log(`Copied src/${file} -> src/nz/${file}`);
}
await copyFile(
  resolve(sourceRoot, "src/fonts/LICENSE"),
  resolve("docs/licenses/hanken-grotesk-LICENSE"),
);

console.log(`Source commit: ${commit}. Review the diff and run npm run check.`);
