const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/-workspace/3860590c-58ca-5e93-8323-d7af9dbc2d8e/scratchpad/shots/';
(async () => {
  const w = +(process.env.W || 1280), h = +(process.env.H || 800), tag = process.env.TAG || 'r', n = +(process.env.N || 4), gap = +(process.env.GAP || 2500);
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: +(process.env.DPR || 1), isMobile: w < 600, hasTouch: w < 600 });
  const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); });
  if (process.env.THEME === 'light') await page.addInitScript(() => { try { localStorage.setItem('ad-theme', 'light'); } catch (e) {} });
  await page.goto('http://localhost:8080/?project=test&noadapt#home', { waitUntil: 'load' });
  await page.waitForTimeout(7000);
  for (let i = 1; i <= n; i++) { await page.screenshot({ path: OUT + 'rain-' + tag + '-' + i + '.png', clip: process.env.CLIP ? (([x,y,cw,ch]) => ({x,y,width:cw,height:ch}))(process.env.CLIP.split(',').map(Number)) : undefined }); await page.waitForTimeout(gap); }
  console.log(errs.join('|') || 'no errors'); await browser.close();
})();
