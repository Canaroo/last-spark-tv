// Redraws the app icons from the flame character: node tools/icons.mjs
import { createRequire } from 'node:module';
import { flame } from '../js/art.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const b = await chromium.launch(), p = await b.newPage();
for (const n of [192, 512]) {
  await p.setViewportSize({ width: n, height: n });
  await p.setContent(`<body style="margin:0;height:100vh;display:grid;place-items:center;background:#7a2c62">${flame(0).replace('<svg', '<svg style="height:62vh"')}`);
  await p.screenshot({ path: `icons/icon-${n}.png` });
}
await b.close();
