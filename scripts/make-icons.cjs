// Exports the app icons from design/app-icon.svg. Needs Playwright with Chromium.
//   node scripts/make-icons.cjs
const { readFileSync } = require("node:fs");
const { chromium } = require("playwright");

const svg = readFileSync("design/app-icon.svg", "utf8");
// Maskable icons are cropped to a circle (80% of the size), so shrink the art.
const maskable = svg.replace('<g id="art">', '<g id="art" transform="translate(256 256) scale(0.78) translate(-256 -256)">');

const out = [
  ["src/app/apple-icon.png", 180, svg],
  ["src/app/icon.png", 512, svg],
  ["public/icons/icon-192.png", 192, svg],
  ["public/icons/icon-512.png", 512, svg],
  ["public/icons/icon-maskable-512.png", 512, maskable],
];

(async () => {
const browser = await chromium.launch();
for (const [path, size, src] of out) {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  const html = `<html><body style="margin:0">${src.replace("<svg ", `<svg width="${size}" height="${size}" style="display:block" `)}</body></html>`;
  await page.setContent(html);
  await page.screenshot({ path, omitBackground: false });
  await page.close();
  console.log(path, size);
}
await browser.close();
})();
