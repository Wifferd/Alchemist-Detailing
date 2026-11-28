const { chromium } = require('playwright');
const OUT = '/tmp/claude-0/-workspace/3860590c-58ca-5e93-8323-d7af9dbc2d8e/scratchpad/shots/';
(async () => {
  const w = +(process.env.W || 1280), h = +(process.env.H || 900), tag = process.env.TAG || 'g', theme = process.env.THEME || 'dark';
  const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 600, hasTouch: w < 600 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  if (theme === 'light') await page.addInitScript(() => { try { localStorage.setItem('ad-theme', 'light'); } catch (e) {} });
  await page.goto('http://localhost:8080/?project=test#home', { waitUntil: 'load' });
  await page.waitForTimeout(4200);
  await page.mouse.wheel(0, 40);
  await page.waitForTimeout(800);
  if (theme === 'light') await page.evaluate(() => { document.documentElement.dataset.theme = 'light'; });
  const top = await page.evaluate(() => document.getElementById('standard').getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo(0, y - 60), top);
  await page.waitForTimeout(+(process.env.LEAD||6200));   // the entrance (about 3 s) and the 3.2 s wait
  const box = await page.evaluate(() => { const a = document.querySelector('#standard .statement').getBoundingClientRect(), b = document.querySelector('#standard .facts').getBoundingClientRect(); return { x: 0, y: a.top - 40, w: innerWidth, h: b.bottom - a.top + 60 }; });
  const n = +(process.env.N || 9);
  for (let i = 1; i <= n; i++) {
    await page.screenshot({ path: OUT + 'gd-' + tag + '-' + i + '.png', clip: { x: box.x, y: Math.max(0, box.y), width: box.w, height: Math.min(box.h, h - Math.max(0, box.y)) } });
    const info = await page.evaluate(() => { const c = document.querySelector('.gilt-drips'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let k = 0; for (let j = 3; j < d.length; j += 4) if (d[j] > 40) k++; return k; });
    process.stdout.write(i + ':' + info + 'px  ');
    await page.waitForTimeout(+(process.env.GAP || 700));
  }
  console.log('\n' + (errs.join('|') || 'no page errors'));
  await browser.close();
})();
