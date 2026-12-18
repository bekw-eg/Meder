import { writeFile } from "node:fs/promises";
import sharp from "sharp";

// Run with node scripts/brand.mjs from the repository root.
const symbol = '<path d="M19 3H7Q3 3 3 7V19M45 3H57Q61 3 61 7V19M3 45V57Q3 61 7 61H19M61 45V57Q61 61 57 61H45" stroke-width="5.6"/><path d="M32 19V45M19 32H45" stroke-width="10"/>';
const lettering = `<g transform="translate(8 0) scale(.64)" stroke-width="12" stroke-linejoin="round">
  <path d="M124 78V24Q124 17 129 25L152 64L175 25Q180 17 180 24V78"/>
  <path d="M234 73C217 86 196 77 196 58C196 31 236 29 236 56H197"/>
  <ellipse cx="269" cy="58" rx="20" ry="21"/>
  <path d="M289 20V78"/>
  <path d="M342 73C325 86 304 77 304 58C304 31 344 29 344 56H305"/>
  <path d="M359 78V38M359 57Q362 37 384 38"/>
</g>`;

function svg(full, white = false, favicon = false) {
  const mark = favicon ? symbol.replace("5.6", "7").replace('width="10"', 'width="12"') : symbol;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${favicon ? "-2 -2 68 68" : full ? "0 0 260 64" : "0 0 64 64"}" fill="none" stroke-linecap="round" role="img" aria-label="Meder">
<g stroke="${white ? "#fff" : "#087568"}">${mark}</g>
${full ? '<g stroke="' + (white ? "#fff" : "#102f2c") + '">' + lettering + '</g>' : ""}
</svg>\n`;
}

for (const [name, data] of Object.entries({
  logo: svg(true),
  "logo-white": svg(true, true),
  "logo-icon": svg(false),
  "logo-icon-white": svg(false, true),
  favicon: svg(false, false, true),
})) {
  await writeFile(`public/${name}.svg`, data);
}

for (const size of [180, 192, 512]) {
  const padding = Math.round(size / 8);
  await sharp(Buffer.from(svg(false)))
    .resize(size - padding * 2)
    .extend({ top: padding, bottom: padding, left: padding, right: padding, background: "#faf9f4" })
    .flatten({ background: "#faf9f4" })
    .toFile(size === 180 ? "src/app/apple-icon.png" : `public/icon-${size}.png`);
}
