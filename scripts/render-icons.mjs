// Renders public/favicon.svg into the two icons that must be bitmaps:
// - favicon.ico (16 and 32 px): Safari, and the /favicon.ico every browser requests by default;
// - apple-touch-icon.png (180 px): the phone home screen, with room around the letter for its rounded mask.
// Run after changing favicon.svg: `npm run icons`. It needs a Chromium: either
// `npx playwright install chromium` once, or CHROME_PATH=/path/to/chrome.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');
const svg = fs.readFileSync(path.join(publicDir, 'favicon.svg'));
const paper = svg.toString().match(/<rect[^>]*fill="([^"]+)"/)?.[1] ?? '#fff';
const source = `data:image/svg+xml;base64,${svg.toString('base64')}`;

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });

/** The icon at size × size pixels; inset is the share of each side left as paper around the drawing. */
const render = async (size, inset = 0) => {
  const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
  const drawn = size - 2 * Math.round(size * inset);
  await page.setContent(`<body style="margin:0;display:grid;place-items:center;width:${size}px;height:${size}px;background:${paper}">
    <img src="${source}" width="${drawn}" height="${drawn}" style="display:block"></body>`);
  await page.locator('img').evaluate((img) => img.decode());
  const png = await page.screenshot();
  await page.close();
  return png;
};

/** An ICO file holding PNG images (supported by every browser that reads ICO). */
const ico = (images) => {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, png }, index) => {
    const entry = 6 + 16 * index;
    header.writeUInt8(size, entry);
    header.writeUInt8(size, entry + 1);
    header.writeUInt16LE(1, entry + 4);
    header.writeUInt16LE(png[25] === 6 ? 32 : 24, entry + 6); // PNG colour type 6 is RGBA, 2 is RGB
    header.writeUInt32LE(png.length, entry + 8);
    header.writeUInt32LE(offset, entry + 12);
    offset += png.length;
  });
  return Buffer.concat([header, ...images.map(({ png }) => png)]);
};

const sizes = [16, 32];
const images = [];
for (const size of sizes) images.push({ size, png: await render(size) });
fs.writeFileSync(path.join(publicDir, 'favicon.ico'), ico(images));
fs.writeFileSync(path.join(publicDir, 'apple-touch-icon.png'), await render(180, 0.11));
await browser.close();
console.log(`favicon.ico (${sizes.join(', ')} px) and apple-touch-icon.png (180 px) written to public/`);
