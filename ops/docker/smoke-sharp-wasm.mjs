import assert from "node:assert/strict";
import Module from "node:module";

// Simulate the VPS x86-64-v1 CPU: force Sharp's native linux-x64
// package lookup to fail so the supported WebAssembly fallback is exercised.
const originalRequire = Module.prototype.require;

Module.prototype.require = function (specifier, ...args) {
  if (specifier === "@img/sharp-linux-x64/sharp.node") {
    const error = new Error("Simulated CPU without SSE4.2");
    error.code = "MODULE_NOT_FOUND";
    throw error;
  }

  return originalRequire.call(this, specifier, ...args);
};

const imported = await import("sharp");
const sharp = imported.default || imported;

const input = await sharp({
  create: {
    width: 64,
    height: 64,
    channels: 3,
    background: { r: 220, g: 120, b: 40 },
  },
})
  .png()
  .toBuffer();

const inputMetadata = await sharp(input).metadata();
assert.equal(inputMetadata.format, "png");
assert.equal(inputMetadata.width, 64);
assert.equal(inputMetadata.height, 64);

const output = await sharp(input)
  .resize({ width: 32, height: 32 })
  .webp({ quality: 80 })
  .toBuffer();

const outputMetadata = await sharp(output).metadata();
assert.equal(outputMetadata.format, "webp");
assert.equal(outputMetadata.width, 32);
assert.equal(outputMetadata.height, 32);

console.log(
  "Sharp WASM fallback OK:",
  JSON.stringify({
    input: inputMetadata.format,
    output: outputMetadata.format,
    width: outputMetadata.width,
    height: outputMetadata.height,
    vips: sharp.versions?.vips ?? "wasm",
  })
);
