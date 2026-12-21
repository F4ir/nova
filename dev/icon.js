// Maakt het app-icoon: pixel-ster op een paarse tegel (alle maten + svg voor de titelbalk).
const { chromium } = require('playwright');
const fs = require('fs');
const STAR = [
  '....#....', '....#....', '...###...', '..#####..', '#########', '..#####..', '...###...', '....#....', '....#....',
];
function svg(px) {
  const n = STAR.length, cell = 150 / n, ox = 128 - 75, oy = 128 - 75, gap = px < 40 ? 0 : 3;
  let cells = '', shade = '';
  STAR.forEach((row, y) => [...row].forEach((c, x) => {
    if (c !== '#') return;
    cells += `<rect x="${ox + x * cell}" y="${oy + y * cell}" width="${cell - gap}" height="${cell - gap}" rx="${gap ? 3 : 0}" fill="url(#g)"/>`;
    shade += `<rect x="${ox + x * cell + 7}" y="${oy + y * cell + 7}" width="${cell - gap}" height="${cell - gap}" fill="#2a0d55"/>`;
  }));
  return `<svg width="256" height="256" viewBox="0 0 256 256" xmlns="http://www.w3.org/2000/svg"><defs>
  <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#120a2e"/><stop offset=".6" stop-color="#341262"/><stop offset="1" stop-color="#7a2470"/></linearGradient>
  <radialGradient id="gl" cx=".5" cy="1" r=".75"><stop offset="0" stop-color="#ff6fb5" stop-opacity=".5"/><stop offset="1" stop-color="#ff6fb5" stop-opacity="0"/></radialGradient>
  <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e3c2ff"/><stop offset=".5" stop-color="#b665ff"/><stop offset="1" stop-color="#ff6fb5"/></linearGradient>
  </defs><rect x="6" y="6" width="244" height="244" rx="58" fill="url(#bg)"/><rect x="6" y="6" width="244" height="244" rx="58" fill="url(#gl)"/>
  <g opacity=".6">${shade}</g>${cells}</svg>`;
}
(async () => {
  fs.writeFileSync('frontend/mark.svg', svg(256));
  const b = await chromium.launch();
  const p = await b.newPage();
  for (const s of [16, 24, 32, 48, 64, 256]) {
    await p.setViewportSize({ width: s, height: s });
    await p.setContent(`<html><body style="margin:0;background:transparent">${svg(s).replace('width="256" height="256"', `width="${s}" height="${s}"`)}</body></html>`);
    await p.screenshot({ path: `winres/icon${s}.png`, omitBackground: true, clip: { x: 0, y: 0, width: s, height: s } });
  }
  await b.close();
})();
