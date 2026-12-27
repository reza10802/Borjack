
const fs = require("node:fs");
const path = require("node:path");

const root = process.cwd();

const sourceStatic = path.join(root, ".next", "static");
const targetStatic = path.join(
  root,
  ".next",
  "standalone",
  ".next",
  "static"
);

const sourcePublic = path.join(root, "public");
const targetPublic = path.join(
  root,
  ".next",
  "standalone",
  "public"
);

function copyContents(source, destination) {
  if (!fs.existsSync(source)) {
    throw new Error(`Source directory missing: ${source}`);
  }

  fs.mkdirSync(destination, { recursive: true });

  for (const entry of fs.readdirSync(source, {
    withFileTypes: true,
  })) {
    fs.cpSync(
      path.join(source, entry.name),
      path.join(destination, entry.name),
      { recursive: true, force: true }
    );
  }
}

function countFiles(directory) {
  if (!fs.existsSync(directory)) return 0;

  return fs.readdirSync(directory, {
    withFileTypes: true,
  }).reduce((total, entry) => {
    const fullPath = path.join(directory, entry.name);

    return total + (
      entry.isDirectory()
        ? countFiles(fullPath)
        : 1
    );
  }, 0);
}

console.log("Copying Next.js static assets...");

copyContents(sourceStatic, targetStatic);

if (fs.existsSync(sourcePublic)) {
  copyContents(sourcePublic, targetPublic);
}

const sourceCount = countFiles(sourceStatic);
const targetCount = countFiles(targetStatic);

console.log(`Source static files: ${sourceCount}`);
console.log(`Standalone files: ${targetCount}`);

if (sourceCount === 0 || sourceCount !== targetCount) {
  throw new Error("Static asset copy failed!");
}

console.log("Standalone assets copied successfully.");
