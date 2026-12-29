import assert from "node:assert/strict";
import sharp from "sharp";

assert.equal(sharp.versions.sharp, "0.35.5", "Unexpected Sharp version");
assert.equal(sharp.versions.vips, "8.18.8", "Custom baseline libvips was not loaded");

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

const pngMetadata = await sharp(input).metadata();
assert.equal(pngMetadata.format, "png");
assert.equal(pngMetadata.width, 64);
assert.equal(pngMetadata.height, 64);

const output = await sharp(input)
  .resize({ width: 32, height: 32 })
  .webp({ quality: 80 })
  .toBuffer();

const webpMetadata = await sharp(output).metadata();
assert.equal(webpMetadata.format, "webp");
assert.equal(webpMetadata.width, 32);
assert.equal(webpMetadata.height, 32);

console.log(
  "Sharp baseline native build OK:",
  JSON.stringify({
    sharp: sharp.versions.sharp,
    vips: sharp.versions.vips,
    input: pngMetadata.format,
    output: webpMetadata.format,
    width: webpMetadata.width,
    height: webpMetadata.height,
  })
);
