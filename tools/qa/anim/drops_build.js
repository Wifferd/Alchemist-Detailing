#!/usr/bin/env node
/* How long each of the live hero's programs takes to build and to draw its first picture: the untouched copy's one
   program against this tree's four (everyday, 'b' the beading's, 'w' the wipe's, 'bw' both) and the same without the
   pairs that join. Headless Chromium, software GL: building (the browser's own translation) takes a few ms here and
   the first picture (the software renderer compiling the whole shader) the rest, so the numbers say how much more
   shader there is to compile, not what a phone's GPU takes. Every build is salted so nothing comes from a cache.

     node tools/qa/anim/drops_build.js      env: ROUNDS=3  PORT=8101 (this tree)  BASE_PORT=8111 (the untouched copy)
   Both preview servers must be up (drops.js starts them: e.g. `node tools/qa/anim/drops.js stills` first). */
const { chromium } = require('playwright');
const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
// (the viewport tag: without it a phone's page is 980 px wide, the hero does not take it for a small screen, and the "phone" rows time the desk's program)
const BARE = `<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;background:#000"><section class="hero" style="position:relative;height:100vh"><canvas id="heroGl" style="position:absolute;inset:0;width:100%;height:100%"></canvas></section><script src="/js/hero-gl.js"></script></body></html>`;
(async () => {
  const browser = await chromium.launch({ args: GL_ARGS });
  const src = {};
  for (const [site, port] of [['base', +(process.env.BASE_PORT || 8111)], ['work', +(process.env.PORT || 8101)]]) for (const size of ['desk', 'phone']) {
    const ctx = await browser.newContext(size === 'phone' ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 800 } });
    const page = await ctx.newPage();
    await page.route('**/__b.html', (r) => r.fulfill({ contentType: 'text/html', body: BARE }));
    await page.addInitScript(() => { window.__src = []; const f = WebGLRenderingContext.prototype.shaderSource; WebGLRenderingContext.prototype.shaderSource = function (s, t) { window.__src.push(t); return f.call(this, s, t); }; });
    await page.goto('http://localhost:' + port + '/__b.html');
    const got = await page.evaluate(() => { window.AlchemistHero.start(document.getElementById('heroGl'), { scene: 'beads', time: 12, entrance: false }); return window.__src; });
    src[site + ' ' + size] = { vert: got[0], frag: got[1] };
    if (/^#define LITE\n/.test(got[1]) !== (size === 'phone')) throw new Error(site + ' ' + size + ': the hero built the ' + (size === 'phone' ? 'desk' : 'phone') + '\'s program (LITE ' + /^#define LITE\n/.test(got[1]) + ')');
    await ctx.close();
  }
  const variants = [];
  for (const size of ['desk', 'phone']) {
    const b = src['base ' + size], w = src['work ' + size];
    const add = (f, d) => f.replace('#define MERGE\n', '#define MERGE\n' + d);
    variants.push([size + ' baseline', b.vert, b.frag]);
    variants.push([size + ' merge off', w.vert, w.frag.replace('#define MERGE\n', '')]);
    variants.push([size + ' everyday', w.vert, w.frag]);
    variants.push([size + ' b', w.vert, add(w.frag, '#define BEAD\n')]);
    variants.push([size + ' w', w.vert, add(w.frag, '#define WIPE\n')]);
    variants.push([size + ' bw', w.vert, add(w.frag, '#define BEAD\n#define WIPE\n')]);
    variants.push([size + ' b, merge off', w.vert, w.frag.replace('#define MERGE\n', '#define BEAD\n')]);
  }
  const rounds = +(process.env.ROUNDS || 3), out = {};
  for (let r = 0; r < rounds; r++) for (const [name, vert, frag] of variants) {
    const ctx = await browser.newContext({ viewport: { width: 400, height: 300 } });
    const page = await ctx.newPage();
    await page.goto('about:blank');
    const ms = await page.evaluate(([v, f, salt]) => {
      const c = document.createElement('canvas'); c.width = 64; c.height = 64;
      const gl = c.getContext('webgl', { antialias: false, alpha: false });
      const t0 = performance.now();
      const p = gl.createProgram();
      for (const [type, s] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f + '\n// ' + salt]]) { const sh = gl.createShader(type); gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); }
      gl.linkProgram(p);
      const ok = gl.getProgramParameter(p, gl.LINK_STATUS);
      const t1 = performance.now();
      if (!ok) return { err: gl.getProgramInfoLog(p) };
      gl.useProgram(p);
      const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
      const loc = gl.getAttribLocation(p, 'aPos'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
      const u = (n) => gl.getUniformLocation(p, n);
      gl.uniform2f(u('uRes'), 64, 64); gl.uniform1f(u('uTime'), 12); gl.uniform1f(u('uIntro'), 1); gl.uniform1f(u('uDensity'), 1); gl.uniform1f(u('uZoom'), 1);
      gl.uniform1f(u('uSweep'), 0.5); gl.uniform1f(u('uSweepK'), 1); gl.uniform4f(u('uFlow'), 2.4, 1, 0.12, 0); gl.uniform1f(u('uForm'), 1); gl.uniform1f(u('uMotes'), 1);
      if (u('uBead')) gl.uniform2f(u('uBead'), 3, 12);
      gl.viewport(0, 0, 8, 8);
      const px = new Uint8Array(4);
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t2 = performance.now();
      gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      const t3 = performance.now();
      return { build: t1 - t0, first: t2 - t1, next: t3 - t2, chars: f.length };
    }, [vert, frag, Math.random() + ' ' + r]);
    (out[name] || (out[name] = [])).push(ms);
    await ctx.close();
  }
  const med = (a) => a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)];
  for (const name of Object.keys(out)) {
    const a = out[name];
    if (a[0].err) { console.log(name + ': ' + a[0].err); continue; }
    console.log(name.padEnd(24) + ' build ' + med(a.map((x) => x.build)).toFixed(0).padStart(5) + ' ms   first picture ' + med(a.map((x) => x.first)).toFixed(0).padStart(5) + ' ms   (both ' + med(a.map((x) => x.build + x.first)).toFixed(0).padStart(5) + ')   next ' + med(a.map((x) => x.next)).toFixed(1) + ' ms');
  }
  await browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
