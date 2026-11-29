#!/usr/bin/env node
/* Mock runs of the Home hero's water drops (hero-gl.js): the beading at the entrance, a finger or cursor through the
   drops, drops that merge. Playwright, headless Chromium, software GL.

   Software GL draws a hero frame in 0.1 to 2 s, so nothing here runs in real time. The page's clock is replaced by
   one this script steps (performance.now, requestAnimationFrame, setTimeout, setInterval, Date.now; Math.random is
   seeded; CSS animations and transitions are held and moved by the same steps), so frame N is the picture of an
   exact moment whatever the machine's load, two runs give the same pictures, and ffmpeg puts them back at true speed.

     node tools/qa/anim/drops.js bare     the hero alone (hero-gl.js and one canvas, AlchemistHero.start called directly)
     node tools/qa/anim/drops.js home     the real Home page (the words over the hero, app.js's entrance)
     node tools/qa/anim/drops.js same     the clock's proof: two runs give the same frames, a screenshot shows the frame asked for
     node tools/qa/anim/drops.js stills   rule R1: every still picture, this tree against the baseline copy, by hash
     node tools/qa/anim/drops.js cost     rules R2/R3: ms a frame, baseline against this tree, A B B A in one browser
     node tools/qa/anim/drops.js wipe     the wipe's rules, by test: listeners, programs, notes, clock, lost, resize,
                                          entrance, fingers, scroll (ONLY=name runs one; SHOW=1 prints the map as text)
     node tools/qa/anim/drops.js merge    the merge's rules, by test: off, lone, programs, reach, notes, whole (ONLY=name)
     node tools/qa/anim/drops.js tour     the real Home page end to end as a first visit: the intro, 20 s of nothing, a wipe,
                                          a scroll away and back, the menu, another page and Home again (PARTS, LEAVE=ms)
     node tools/qa/anim/drops.js plain    rule R5: Home without WebGL and under reduced motion is the baseline's, to the pixel
     node tools/qa/anim/drops.js equal    a change that must not change a pixel: this tree against a copy made before it
                                          (PREV_DIR, PREV_PORT; EQ_SCALE; ONLY=entrance|pairs|plain)
     node tools/qa/anim/drops.js inputs   lists the scripted finger and cursor paths (INPUT=name with bare or home)
     node tools/qa/anim/drops.js sheet TAG   another contact sheet from a run's frames: AT=500,1000,... (ms) CROP=x,y,w,h
                                             (the frames' own pixels) THUMB (px a picture, 0 = as it is) COLS NAME
     node tools/qa/anim/drops.js diff TAG TAG2   the same moments of two runs side by side and their difference times
                                             GAIN (8): what a stroke changed, to the pixel (AT CROP THUMB NAME as sheet)

   Environment (all optional):
     SITE=work|base     which copy to shoot: this tree (PORT, 8101) or the baseline copy (BASE_PORT, 8111)
     PORT, BASE_PORT    the two preview servers; started from DIR (site/) and BASE_DIR if nothing answers
     OUT                where frames, sheets and videos go (a folder per run: OUT/<TAG>/)
     TAG                the run's name (default: mode-site-size-theme-scene)
     SIZE=desk|phone    1280x800 at 1x, or 390x844 at 2x with touch (compiles LITE, renders at 55%)
     THEME=dark|light   light is the cream studio (localStorage ad.theme)
     SCENE=beads|gloss  the hero's scene
     TIME=12            a fixed start for the paint's clock (bare: default 12; home: left to app.js unless given)
     ENTRANCE=1|0       bare: opts.entrance (default 1); home: 0 opens Home as "met again" (no intro)
     ENTER=1|0          bare: also call hero.enter() as app.js does, so the bar glides in (default 1 with ENTRANCE)
     STALL=ms           bare: the first picture comes this long after the shader was built (a stalled start)
     REDUCE=1           prefers-reduced-motion (the hero is one still)
     NOADAPT=1|0        ?noadapt, full quality (default: 1 on desk, 0 on phone: a visitor's phone path)
     T1=5500 STEP=33.333 EVERY=3   the run's length (ms), a frame every STEP ms, the sheet takes every EVERY-th frame
     CLIP=x,y,w,h       crop in CSS px (a close-up); ZOOM=2 enlarges the crop's frames
     SCALE=1            bare: opts.scale (render at full resolution for a close-up)
     VIDEO=0            no mp4;  SHEET=0 no contact sheet;  COLS=8 the sheet's columns
     INPUT=name         a scripted cursor or finger path (see `inputs`; a,b plays several), played on the stepped
                        clock; SUB=2 events a frame; DELAY=ms starts it later
     PAUSE=a,b          bare/home: hero.pause() at a ms and resume() at b ms (the menu over the hero)
     HIDE=a,b           bare: the hero scrolled off screen from a to b ms (its observer stops the loop)
     LOSE=a,b           the WebGL context lost at a ms and given back at b ms (WEBGL_lose_context)
     RESIZE=t,w,h       the window takes a new size at t ms;  FLIP=t  the other theme from t ms
     PAR=1              leave the browser's "this program is built" answer on (off: programs change by the stepped clock)
     MERGE=0            opts.merge false: every running drop alone (the twin of a run, to see what the pairs change)
     TUNE='{"join":0.3}'  MERGE's numbers for this run only;  SHARE=x its share (1: every running drop a pair, 0: none)
     PAIRS=1            every pair painted flat (green: two; red: from the touch to 0.6 s after; blue: one), for
                        drops_pairs.py, which lists where and when they join
     FROM=ms            the pictures begin there (what comes before is stepped and not kept);  VIEW=WxH another screen
     THROUGH=x,y        with INPUT=mouse-through or touch-through: a short level stroke through that point (CSS px)
     BG=ms              the page opens in a background tab and is looked at this much later
     MARK=1             the scripted pointer drawn on the page (an arrow; a disc while a finger is down): for a video
     DPR=2              the desk with a dense screen (a close-up as such a screen shows it)
     HEADED=1           a visible browser (not in the cloud container)
   cost:   SIZE=phone|desk|both  N=10 (draws a batch)  ROUNDS=2  AT=6000 (ms of entrance played before measuring)
           WIPE=1 (a path wiped on this tree's page first: a frame's cost while it shows; STROKE=fifth|across|down|slant)
           MERGE=0 (merge: false: then the idle picture is the baseline's);  SHARE=1 or TUNE (this tree's page only: the
           cost with every running drop a pair);  APART=1 (the pair's own wipe rules taken out, to see what they cost)
   stills: STILLS=save writes this tree's hashes to drops-stills.json (do it on an untouched tree only) */
'use strict';
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path'), http = require('http'), crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

const E = process.env;
const ROOT = path.resolve(__dirname, '../../..');
const SCRATCH = '/tmp/claude-0/-workspace-Alchemist-Detailing/abfc01be-8fb4-532d-aa8a-cf74f318ca9d/scratchpad';
const OUT = E.OUT || path.join(fs.existsSync(SCRATCH) ? SCRATCH : require('os').tmpdir(), 'drops');
const PORTS = { work: +(E.PORT || 8101), base: +(E.BASE_PORT || 8111), prev: +(E.PREV_PORT || 8121) };
const DIRS = { work: E.DIR || path.join(ROOT, 'site'), base: E.BASE_DIR || path.join(SCRATCH, 'base/site'), prev: E.PREV_DIR || path.join(SCRATCH, 'split/site') };
const SIZES = {
  desk: { viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 },
  phone: { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true },
};
// VIEW=1440x900 gives SIZE's screen another size (the pairs that join are a matter of which cells a screen shows)
if (E.VIEW && /^\d+x\d+$/.test(E.VIEW)) { const v = E.VIEW.split('x').map(Number); for (const k of Object.keys(SIZES)) SIZES[k].viewport = { width: v[0], height: v[1] }; }
// DPR=2: a desk with a dense screen (the hero then draws 1.5 pixels to a CSS pixel: a close-up as such a screen shows it)
if (+E.DPR > 0) SIZES.desk.deviceScaleFactor = +E.DPR;
const GL_ARGS = ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];
const STILLS_FILE = path.join(__dirname, 'drops-stills.json');
const num = (v, d) => (v == null || v === '' || !isFinite(+v) ? d : +v);
const sha = (buf) => crypto.createHash('sha1').update(buf).digest('hex').slice(0, 16);
const png = (dataUrl) => Buffer.from(dataUrl.split(',')[1], 'base64');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const median = (a) => { const s = a.slice().sort((x, y) => x - y), n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2) : NaN; };

// ---------------------------------------------------------------- the preview servers
function answers(port) {
  return new Promise((res) => {
    const rq = http.get({ host: '127.0.0.1', port, path: '/js/hero-gl.js', timeout: 1500 }, (r) => { r.resume(); res(r.statusCode === 200); });
    rq.on('error', () => res(false)); rq.on('timeout', () => { rq.destroy(); res(false); });
  });
}
// python's http.server dies now and then: start it again when the port is silent
async function serve(site) {
  const port = PORTS[site], dir = DIRS[site];
  if (await answers(port)) return;
  if (!fs.existsSync(path.join(dir, 'js/hero-gl.js'))) throw new Error('no site copy at ' + dir + (site === 'base' ? ' (BASE_DIR: an untouched copy, e.g. git archive HEAD site | tar -x -C <folder>)' : site === 'prev' ? ' (PREV_DIR: a copy of site/ as it was before the change, e.g. cp -r site <folder>)' : ''));
  spawn('python3', ['-m', 'http.server', String(port), '--directory', dir], { detached: true, stdio: 'ignore' }).unref();
  for (let i = 0; i < 40; i++) { await sleep(150); if (await answers(port)) return; }
  throw new Error('no preview server on port ' + port);
}
const origin = (site) => 'http://localhost:' + PORTS[site];

// ---------------------------------------------------------------- the stepped clock (runs in the page, before its scripts)
function clockInit(cfg) {
  const realNow = performance.now.bind(performance), realRAF = window.requestAnimationFrame.bind(window);
  let now = 0, seq = 0, rafs = [], timers = [];
  performance.now = () => now;
  const d0 = Date.now();
  Date.now = () => d0 + Math.round(now);
  window.requestAnimationFrame = (cb) => { rafs.push({ id: ++seq, cb }); return seq; };
  window.cancelAnimationFrame = (id) => { rafs = rafs.filter((r) => r.id !== id); };
  const timer = (cb, ms, a, every) => { if (typeof cb !== 'function') return 0; timers.push({ id: ++seq, at: now + Math.max(0, +ms || 0), cb, a, every }); return seq; };
  window.setTimeout = (cb, ms, ...a) => timer(cb, ms, a, 0);
  window.setInterval = (cb, ms, ...a) => timer(cb, ms, a, Math.max(1, +ms || 0));
  window.clearTimeout = window.clearInterval = (id) => { timers = timers.filter((t) => t.id !== id); };
  // Math.random, seeded (mulberry32): app.js's pick of the scene and the entrance's pick of the paint's moment repeat
  let s = cfg.seed >>> 0;
  Math.random = () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  try { if (cfg.theme) localStorage.setItem('ad.theme', cfg.theme); } catch (e) { /* no storage */ }
  // The hero puts a program to use once the browser says it is built (KHR_parallel_shader_compile), which happens in
  // real time, not on this clock: hidden here (PAR=1 leaves it), so the hero falls back to taking a program a fixed
  // time after it asked for it, on the stepped clock, and two runs change programs in the same frame
  if (!cfg.par) {
    const getExt = WebGLRenderingContext.prototype.getExtension;
    WebGLRenderingContext.prototype.getExtension = function (name) { return name === 'KHR_parallel_shader_compile' ? null : getExt.call(this, name); };
  }
  // CSS animations and transitions on the page's own timeline: paused from the step they are first met in and moved
  // on by each later step, so the words over the hero keep time with it. An animation the page's own style holds
  // (animation-play-state: paused, the hero's intro until html.ready) waits until the style lets it go. Scroll
  // timelines are left alone.
  const held = new WeakSet();
  function wanted(a) {
    const fx = a.effect, el = fx && fx.target;
    if (!el || !a.animationName) return true;
    const cs = getComputedStyle(el, fx.pseudoElement || null), names = cs.animationName.split(',').map((v) => v.trim()), states = cs.animationPlayState.split(',').map((v) => v.trim());
    const i = names.indexOf(a.animationName);
    return i < 0 || states[i % states.length] !== 'paused';
  }
  function animations(dt) {
    if (!document.getAnimations) return;
    for (const a of document.getAnimations()) {
      if (a.timeline !== document.timeline) continue;
      try {
        if (!held.has(a)) { held.add(a); a.pause(); a.currentTime = 0; }
        else if (dt > 0 && wanted(a)) a.currentTime = (a.currentTime || 0) + dt;
      } catch (e) { /* an animation the page has let go */ }
    }
  }
  // what the page is sent by a scripted cursor or finger, counted (the run prints it: a path that reached nothing shows)
  const seen = {};
  for (const type of ['mousemove', 'pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'scroll'])
    window.addEventListener(type, () => { seen[type] = (seen[type] || 0) + 1; }, { capture: true, passive: true });
  // what the hero listens to (rule R4: all passive; stop() takes every one away again), and what it must never call
  const heard = [], never = { preventDefault: 0, setPointerCapture: 0, scrollTo: 0 };
  const where = (t) => (t === window ? 'window' : t === document ? 'document' : t && t.classList && t.classList.contains('hero') ? 'hero' : t && t.id === 'heroGl' ? 'canvas' : null);
  const add = EventTarget.prototype.addEventListener, rem = EventTarget.prototype.removeEventListener;
  EventTarget.prototype.addEventListener = function (type, fn, o) { const w = where(this); if (w) heard.push({ on: w, type, fn, passive: !!(o && o.passive), gone: false }); return add.call(this, type, fn, o); };
  EventTarget.prototype.removeEventListener = function (type, fn, o) { const w = where(this), h = heard.find((x) => x.on === w && x.type === type && x.fn === fn && !x.gone); if (h) h.gone = true; return rem.call(this, type, fn, o); };
  const pd = Event.prototype.preventDefault;
  Event.prototype.preventDefault = function () { if (/^(touch|pointer|mouse|wheel|scroll)/.test(this.type)) never.preventDefault++; return pd.call(this); };
  if (Element.prototype.setPointerCapture) { const spc = Element.prototype.setPointerCapture; Element.prototype.setPointerCapture = function (id) { never.setPointerCapture++; return spc.call(this, id); }; }
  for (const k of ['scrollTo', 'scrollBy', 'scroll']) { const f = window[k]; window[k] = function () { never.scrollTo++; return f.apply(window, arguments); }; }
  // what the hero has made in its context and not let go again (by create and delete): stop() leaves none
  const alive = { program: 0, shader: 0, buffer: 0, texture: 0 };
  for (const kind of Object.keys(alive)) {
    const K = kind.charAt(0).toUpperCase() + kind.slice(1), mk = WebGLRenderingContext.prototype['create' + K], rm = WebGLRenderingContext.prototype['delete' + K];
    WebGLRenderingContext.prototype['create' + K] = function () { const x = mk.apply(this, arguments); if (x && this.canvas && this.canvas.id === 'heroGl') { x.__hero = true; alive[kind]++; } return x; };
    WebGLRenderingContext.prototype['delete' + K] = function (x) { if (x && x.__hero) { x.__hero = false; alive[kind]--; } return rm.call(this, x); };
  }
  // the wipe's map as the hero last sent it to the shader (its own array: read when asked)
  let map = null;
  for (const k of ['texImage2D', 'texSubImage2D']) {
    const f = WebGLRenderingContext.prototype[k];
    WebGLRenderingContext.prototype[k] = function () { const a = arguments, px = a[a.length - 1]; if (px instanceof Uint8Array && this.canvas && this.canvas.id === 'heroGl') map = { w: a[k === 'texImage2D' ? 3 : 4], h: a[k === 'texImage2D' ? 4 : 5], px, sent: map ? map.sent : 0 }; if (map && this.canvas && this.canvas.id === 'heroGl') map.sent++; return f.apply(this, a); };
  }
  // (x0, x1: only the columns between those shares of its width, say the left third, where no later stroke lands)
  function mapNow(x0, x1) {
    if (!map) return null;
    const { w, h, px } = map, out = { w, h, sent: map.sent, wiped: 0, maxR: 0, maxB: 0, fresh: 0, note: 0, border: 0 };
    const i0 = Math.floor((x0 || 0) * w), i1 = Math.ceil((x1 == null ? 1 : x1) * w);
    for (let j = 0; j < h; j++) for (let i = i0; i < i1; i++) {
      const o = (j * w + i) * 4;
      if (px[o]) out.wiped++;
      if (px[o] > out.maxR) out.maxR = px[o];
      if (px[o + 2] > out.maxB) out.maxB = px[o + 2];
      if (px[o + 1]) out.fresh++;
      if (px[o + 3]) out.note++;
      if ((i === 0 || j === 0 || i === w - 1 || j === h - 1) && (px[o] | px[o + 1] | px[o + 2] | px[o + 3])) out.border++;
    }
    return out;
  }
  // the map's r as rows of text, for a look ('#' wiped lately .. '.' long ago, ' ' not)
  function mapText() {
    if (!map) return '';
    const { w, h, px } = map, rows = [];
    for (let j = h - 1; j >= 0; j--) { let r = ''; for (let i = 0; i < w; i++) { const v = px[(j * w + i) * 4]; r += v === 0 ? ' ' : v > 200 ? '#' : v > 120 ? 'o' : v > 40 ? ':' : '.'; } rows.push(r); }
    return rows.join('\n');
  }
  // a stroke sent straight to the hero: made-up events, all in the present moment of the stepped clock. pts: [x, y] as
  // shares of the viewport; kind 'mouse' (moves, no button) or 'touch' (a finger of number id: down, moves, up unless hold)
  function stroke(pts, kind, id, hold) {
    const el = document.querySelector('.hero');
    // (a move every 24 px at most, as a real pointer sends them: the hero takes a far jump for a new stroke)
    const fine = [];
    pts.forEach((p, i) => {
      if (i) { const a = pts[i - 1], n = Math.max(1, Math.ceil(Math.hypot((p[0] - a[0]) * innerWidth, (p[1] - a[1]) * innerHeight) / 24)); for (let k = 1; k < n; k++) fine.push([a[0] + (p[0] - a[0]) * k / n, a[1] + (p[1] - a[1]) * k / n]); }
      fine.push(p);
    });
    pts = fine;
    // (the hero places a stroke by the page coordinates its event carries, as a real pointer's has them. A made-up
    // event has none of its own: a Touch's must be given, pageX = clientX + the page's scroll, and a PointerEvent
    // works its own out only when it is told its window, `view`. Without them a stroke lands as if the page were
    // not scrolled, or, a Touch's, at the page's top left corner)
    pts.forEach((p, i) => {
      const x = p[0] * innerWidth, y = p[1] * innerHeight;
      if (kind === 'touch') {
        const t = new Touch({ identifier: id || 0, target: el, clientX: x, clientY: y, pageX: x + window.scrollX, pageY: y + window.scrollY });
        el.dispatchEvent(new TouchEvent(i ? 'touchmove' : 'touchstart', { bubbles: true, changedTouches: [t], touches: [t] }));
        if (i === pts.length - 1 && !hold) el.dispatchEvent(new TouchEvent('touchend', { bubbles: true, changedTouches: [t], touches: [] }));
      } else el.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, view: window, clientX: x, clientY: y, pointerType: kind === 'pen' ? 'pen' : 'mouse' }));
    });
  }
  // BG: the page opens in a background tab (document.hidden until show(): the run holds the frame callbacks back
  // meanwhile, as a browser does for a hidden tab, while its timers go on)
  let hid = !!cfg.hidden;
  if (hid) {
    Object.defineProperty(document, 'hidden', { configurable: true, get: () => hid });
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => (hid ? 'hidden' : 'visible') });
  }
  const show = () => { hid = false; document.dispatchEvent(new Event('visibilitychange')); };
  const errs = [];
  const call = (f, a) => { try { f.apply(window, a); } catch (e) { errs.push(String(e && e.stack || e)); } };
  function step(ms) {
    const to = now + ms;
    for (let guard = 0; guard < 10000; guard++) {
      let due = null;
      for (const t of timers) if (t.at <= to && (!due || t.at < due.at || (t.at === due.at && t.id < due.id))) due = t;
      if (!due) break;
      now = Math.max(now, due.at);
      if (due.every) due.at += due.every; else timers = timers.filter((t) => t !== due);
      call(due.cb, due.a);
    }
    now = to;
    animations(ms);                 // the frame's order: animations first, then the frame callbacks
    const q = rafs; rafs = [];
    for (const r of q) call(r.cb, [now]);
    animations(0);                  // what this step started is held from its first moment
  }
  // time passes with no frame drawn (a stalled start: the timers fire, the frame callbacks wait)
  function stall(ms) { const q = rafs; rafs = []; step(ms); rafs = q.concat(rafs); }
  // the hero's own canvas, read in the same task as the draw (the live hero keeps no drawing buffer between frames)
  let copy = null;
  function grab(canvas, how) {
    if (how === 'pairs') {
      // PAIRS=ids: how many pixels each pair shows of its runner, its lower drop and the one drop they become
      const gl = canvas.getContext('webgl'), w = canvas.width, h = canvas.height, px = new Uint8Array(w * h * 4), out = {};
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      for (let i = 0; i < px.length; i += 4) {
        const b = px[i + 2];
        if (b < 140) continue;
        const key = px[i] * 256 + px[i + 1], e = out[key] || (out[key] = [0, 0, 0]);
        e[b < 180 ? 0 : b < 230 ? 1 : 2]++;
      }
      return out;
    }
    if (how === 'hash') {
      const gl = canvas.getContext('webgl'), w = canvas.width, h = canvas.height, px = new Uint8Array(w * h * 4);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      let x = 0x811c9dc5;   // FNV-1a
      for (let i = 0; i < px.length; i++) { x ^= px[i]; x = Math.imul(x, 0x01000193); }
      return (x >>> 0).toString(16) + ':' + w + 'x' + h;
    }
    if (!copy) copy = document.createElement('canvas');
    copy.width = canvas.width; copy.height = canvas.height;
    copy.getContext('2d').drawImage(canvas, 0, 0);
    return copy.toDataURL('image/png');
  }
  // what the hero's program was compiled with: the #define lines its source opens with (LITE, FLOW, ...)
  const definesOf = (src) => { const out = []; for (const l of src.split('\n')) { if (/^#define /.test(l)) out.push(l.slice(8)); else if (l.trim()) break; } return out.join(' ') || '(none)'; };
  function defines(canvas) {
    const gl = canvas.getContext('webgl'), prog = gl.isContextLost() ? null : gl.getParameter(gl.CURRENT_PROGRAM);
    if (!prog) return '(no program: the context is lost)';
    let out = '(none)';
    for (const sh of gl.getAttachedShaders(prog)) if (gl.getShaderParameter(sh, gl.SHADER_TYPE) === gl.FRAGMENT_SHADER) out = definesOf(gl.getShaderSource(sh));
    return out;
  }
  // every program the hero asks for (builds), by its fragment source as it is handed over: when, on this clock, and
  // what it was compiled with. `fail` makes those whose defines match break (a line that is no GLSL): what the hero
  // does when a program cannot be built
  const asks = [];
  const fail = cfg.fail ? new RegExp(cfg.fail) : null;
  const shaderSource = WebGLRenderingContext.prototype.shaderSource;
  WebGLRenderingContext.prototype.shaderSource = function (sh, src) {
    if (this.canvas && this.canvas.id === 'heroGl' && /gl_FragColor/.test(src)) {
      const d = definesOf(src), bad = !!fail && fail.test(d);
      asks.push({ at: Math.round(now), defs: d, broken: bad });
      if (bad) src += '\n#error made to fail by drops.js\n';
    }
    return shaderSource.call(this, sh, src);
  };
  const frame = () => new Promise((r) => realRAF(() => r()));
  window.__clock = {
    now: () => now, real: realNow, errs, seen, step, stall, grab, frame, defines, sync: () => animations(0),
    heard, never, map: mapNow, mapText, mapRaw: () => (map ? map.px : null), stroke, show, asks, alive,
    // one step, then (asked for) the hero's pixels from the same task, then two real frames: the compositor has the
    // picture, and the page's animation events have gone out, before the next step or a screenshot
    async tick(ms, how) {
      step(ms);
      const c = how ? document.getElementById('heroGl') : null, out = c ? grab(c, how) : null;
      await frame(); await frame();
      return out;
    },
  };
  // the real page: what app.js passes to the hero can be overridden (scene, time), and the hero's handle is kept
  let H;
  Object.defineProperty(window, 'AlchemistHero', {
    configurable: true,
    get: () => H,
    set(v) {
      if (v && v.start && !v.__wrapped) {
        const start = v.start;
        v.start = (canvas, opts) => {
          const o = Object.assign({}, opts, cfg.hero || {});
          window.__heroOpts = { scene: o.scene, still: !!o.still, time: o.time, entrance: !!o.entrance };
          window.__frames = 0;
          const f = o.onFrame, k = o.onSkip;
          o.onFrame = (h) => { window.__frames++; if (f) f(h); };
          o.onSkip = () => { window.__skipped = true; if (k) k(); };
          return (window.__hero = start(canvas, o));
        };
        v.__wrapped = true;
      }
      H = v;
    },
  });
}

const BARE = (light) => `<!doctype html><html lang="en"${light ? ' data-theme="light"' : ''}><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1"><title>hero alone</title>
<style>html,body{margin:0;background:${light ? '#f8f5ee' : '#000'}}
.hero{position:relative;height:100vh;overflow:hidden}
.hero canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
.below{height:160vh}</style></head>
<body><section class="hero"><canvas class="hero-gl" id="heroGl"></canvas></section><div class="below"></div>
<script src="/js/hero-gl.js"></script></body></html>`;

// the wipe's four "nothing to look up here" tests, and the same lines without them
const NOTES = [['if (wipeNear > 0.0) wc = wipeIn(c);', 'wc = wipeIn(c);'], ['if (wipeRun > 0.5 && wipePix.a > 0.0){', 'if (wipeRun > 0.5){'], ['if (k <= 1 && wipePix.r > 0.0){', 'if (k <= 1){'], ['  if (wipePix.r > 0.0){\n    // the path is clean', '  {\n    // the path is clean'],
  ['if (two > 0.5 && wipeNear > 0.0) wc = max(', 'if (two > 0.5) wc = max(']];

// ---------------------------------------------------------------- the hero's source, changed for a run (never in the shipped file)
// TUNE='{"join":0.25,"share":1}' sets MERGE's numbers for this run (SHARE=x is short for its share: 1 makes every
// running drop a pair, 0 none), and PAIRS=1 paints every pair flat so a script can find them in the frames: green
// while they are two, red from the moment they touch until 0.6 s after, blue from then on.
// (PAIRS=ids, the `merge` checks: every pixel of a pair's drop carries its cell's number in red and green and which
// of the two it is in blue, .6 the runner, .8 the lower drop, 1 the one drop; no dark-paint pixel has that much blue)
const swap = (src, a, b, n) => { if (src.split(a).length - 1 !== (n || 1)) throw new Error('the hero\'s source has changed: ' + a); return src.split(a).join(b); };
function heroPatch(over) {
  const tune = Object.assign({}, E.TUNE ? JSON.parse(E.TUNE) : {}, E.SHARE != null && E.SHARE !== '' ? { share: +E.SHARE } : {}, (over && over.tune) || {});
  const ids = !!(over && over.ids), tint = E.PAIRS === '1' || ids, wide = !!(over && over.wide), notes = !!(over && over.notes), apart = !!(over && over.apart);
  if (!Object.keys(tune).length && !tint && !wide && !notes && !apart) return null;
  return (src) => {
    // (what makes a pair one thing to the wipe taken out: it is looked up at the cell's own place only, and, with ids,
    // each of its two drops is hidden by a fresh path under its own centre, as a lone running drop is)
    if (apart) {
      src = swap(src, '        if (two > 0.5 && wipeNear > 0.0) wc = max(max(wc, wipeIn(c + pa)), max(wipeIn(c + pa + pb), wipeIn(c + pa + 0.5*pb)));', '');
      src = swap(src, '    if (wipeD != wipeC) under = min(under,', '    if (false) under = min(under,');
    }
    // (the search for the nearest drop made wider than any drop can reach: the same pictures mean nothing is ever cut by it)
    if (wide) {
      src = swap(src, '#define JMAX 3', '#define JMAX 4');
      src = swap(src, '  for (int j = -1; j <= JMAX; j++){', '  for (int j = -2; j <= JMAX; j++){');
      src = swap(src, '    if (j >= 2 && float(j) > flow.x + 0.45) break;', '');
      src = swap(src, '    for (int i = -1; i <= 1; i++){\n      vec2 cid = id + vec2(float(i), float(j));\n      vec2 c = cid + 0.2 + hash22(cid*1.37 + 3.1)*0.6;', '    for (int i = -2; i <= 2; i++){\n      vec2 cid = id + vec2(float(i), float(j));\n      vec2 c = cid + 0.2 + hash22(cid*1.37 + 3.1)*0.6;');
    }
    // (the wipe's "nothing to look up here" tests taken out: the same pictures mean its note reaches far enough)
    if (notes) for (const [a, b] of NOTES) src = swap(src, a, b);
    if (typeof tune.share === 'number') tune.share = [tune.share, tune.share];   // (on the black paint and on the cream)
    if (Object.keys(tune).length) src = swap(src, '\n  const VERT = `', '\n  Object.assign(MERGE, ' + JSON.stringify(tune) + ');\n  const VERT = `');
    if (tint) {
      src = swap(src, 'vec3 envFast(vec2 q, float t, float sharp){', 'float pairTint;\nvec3 envFast(vec2 q, float t, float sharp){');   // (declared once: the drops' text is compiled twice)
      src = swap(src, '  float best = 9.0;', '  float best = 9.0; pairTint = 0.0;');
      src = swap(src, '      float r1 = 0.0; vec2 c1 = c;', '      float tintS = 0.0; float r1 = 0.0; vec2 c1 = c;');
      src = swap(src, '          c1 = c + pa;', '          tintS = uj <= 0.0 ? 1.0 : ((ph - meet)/rate < 0.6 ? 2.0 : 3.0);\n          c1 = c + pa;');
      src = swap(src, '        rr = ru; o = dv/ru;', '        rr = ru; o = dv/ru; pairTint = tintS;');
      src = swap(src, 'best = tn2; rr = r2; o = dr/r2; fa = f*0.9;', 'best = tn2; rr = r2; o = dr/r2; fa = f*0.9; pairTint = 0.0;', 2);
      if (!ids) src = swap(src, '  if (b < 0.5) return col;', '  if (b < 0.5) return col;\n  if (k == 5 && pairTint > 0.5 && tn < 1.0) return pairTint < 1.5 ? vec3(0.0, 2.0, 0.0) : (pairTint < 2.5 ? vec3(3.0, 0.0, 0.0) : vec3(0.0, 0.4, 3.0));');
      else {
        src = swap(src, 'float pairTint;\nvec3 envFast(', 'float pairTint; vec3 pairKey; vec4 pairDbg;\nvec3 envFast(');
        src = swap(src, '      float tintS = 0.0; float r1 = 0.0;', '      float tintS = 0.0, tintB = 1.0; float r1 = 0.0;');
        src = swap(src, '        float hh = clamp(0.5 + 0.5*(sb - sa)/kk, 0.0, 1.0);', '        float hh = clamp(0.5 + 0.5*(sb - sa)/kk, 0.0, 1.0); tintB = hh < 0.5 ? 0.6 : 0.8;');
        src = swap(src, '        rr = ru; o = dv/ru; pairTint = tintS;', '        rr = ru; o = dv/ru; pairTint = tintS; pairKey = vec3(hash21(cid + 1.1), hash21(cid + 2.3), tintB);');
        if (apart) src = swap(src, '        wipeD = r1 > 0.0 ? c1 : c;', '        wipeD = c; if (r1 > 0.0 && tintB < 0.7) wipeC = c1;');
        // (after the wipe has had its say on a running drop: one it hides is not counted)
        src = swap(src, '  float soft = 0.025 + blur*0.30*(k == 4 ? 1.0 : 0.7);', '  if (k == 5 && pairTint > 0.5 && tn < 1.0 && fa > 0.5) pairDbg = vec4(pairKey, 1.0);\n  float soft = 0.025 + blur*0.30*(k == 4 ? 1.0 : 0.7);');
        src = swap(src, '  vec2 uv = gl_FragCoord.xy/uRes;\n  float asp = uRes.x/uRes.y;', '  vec2 uv = gl_FragCoord.xy/uRes; pairDbg = vec4(0.0);\n  float asp = uRes.x/uRes.y;', 2);
        src = swap(src, '  gl_FragColor = vec4(finish(c, uv), 1.0);', '  gl_FragColor = pairDbg.a > 0.5 ? vec4(pairDbg.rgb, 1.0) : vec4(finish(c, uv), 1.0);', 2);
      }
    }
    return src;
  };
}

// ---------------------------------------------------------------- a page on the stepped clock
async function open(browser, o) {
  const size = SIZES[o.size] || SIZES.desk, light = o.theme === 'light';
  const ctx = await browser.newContext(Object.assign({}, size, { reducedMotion: o.reduce ? 'reduce' : 'no-preference' }));
  // nothing leaves the machine: the database (preview mode) and the web fonts (their fallbacks are metric-matched)
  await ctx.route(/supabase\.co|fonts\.googleapis\.com|fonts\.gstatic\.com|jsdelivr/, (r) => r.abort());
  const page = await ctx.newPage(), errs = [], warns = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message));
  page.on('console', (m) => {
    if (m.type() === 'error' && !/ERR_FAILED|Failed to load resource/.test(m.text())) errs.push('console: ' + m.text().slice(0, 300));
    else if (m.type() === 'warning') warns.push(m.text().slice(0, 300));   // (WebGL's complaints come as warnings)
  });
  await page.addInitScript(clockInit, { seed: num(o.seed, 7), theme: light ? 'light' : 'dark', hero: o.heroOver || null, par: E.PAR === '1', hidden: !!o.hidden, fail: o.fail || null });
  const base = origin(o.site);
  // (a check may be served this tree's hero-gl.js with a change made to it: o.patch(source) -> source)
  if (o.patch) await page.route('**/js/hero-gl.js*', async (r) => { const res = await r.fetch(); r.fulfill({ response: res, body: o.patch(await res.text()) }); });
  if (o.kind === 'home') {
    const q = ['project=test'].concat(o.noadapt ? ['noadapt'] : []).concat(o.query || []);
    if (o.met) {
      // Home met again this session (app.js heroMeet): the note that its intro has played, another page opened first,
      // then Home by a page change; the clock is stepped until the hero has started
      await page.addInitScript(() => { try { sessionStorage.setItem('ad.set.home', JSON.stringify(['hero'])); } catch (e) { /* no storage */ } });
      await page.goto(base + '/?' + q.join('&') + '#faq', { waitUntil: 'load' });
      await page.waitForTimeout(300);
      await page.evaluate(() => { location.hash = '#home'; });
      for (let i = 0; i < 80 && !(await page.evaluate(() => !!window.__hero)); i++) await page.evaluate(() => window.__clock.tick(50));
    } else await page.goto(base + '/?' + q.join('&') + '#home', { waitUntil: 'load' });
  } else {
    await page.route('**/__drops.html*', (r) => r.fulfill({ contentType: 'text/html', body: BARE(light) }));
    await page.goto(base + '/__drops.html' + (o.noadapt ? '?noadapt' : ''), { waitUntil: 'load' });
  }
  const cdp = await ctx.newCDPSession(page);
  const P = {
    ctx, page, cdp, errs, warns, size, vw: size.viewport.width, vh: size.viewport.height,
    tick: (ms, how) => page.evaluate(([m, h]) => window.__clock.tick(m, h), [ms, how || null]),
    now: () => page.evaluate(() => window.__clock.now()),
    // the bare page's hero: the options go straight to AlchemistHero.start (through the same wrapper as on Home)
    async start(opts, enter) {
      return page.evaluate(([op, en]) => {
        const c = document.getElementById('heroGl');
        const h = window.AlchemistHero.start(c, op);
        if (!h) return { ok: false };
        // as app.js: the entrance's path is asked for at once, on the wordmark's row (about 42% down, the word ending at 80%)
        const plan = en && h.enter ? h.enter(innerHeight * 0.42, innerWidth * 0.8) : null;
        return { ok: true, plan: plan ? { turn: plan.turn, end: plan.end } : null, src: window.__clock.defines(c) };
      }, [opts, !!enter]);
    },
    // wait (in real time) until the hero's observer has answered and the page has settled; hold what is animating
    async settle() {
      await page.waitForTimeout(350);
      await page.evaluate(() => window.__clock.frame().then(() => window.__clock.frame()).then(() => window.__clock.sync()));
    },
  };
  return P;
}

// ---------------------------------------------------------------- scripted fingers and cursors
// [ms, x, y]: where the pointer is at that moment, x and y as shares of the viewport; it moves in straight lines
// between them. A mouse path only moves (no button); a touch path is one finger down at its first point and up at
// its last. `touch-scroll` is the check that a finger still scrolls the page (rule R4): the run prints scrollY.
const INPUTS = {
  'mouse-sweep': { kind: 'mouse', pts: [[700, 0.12, 0.30], [1700, 0.88, 0.62]] },                                              // one diagonal stroke, 1 s
  'mouse-zigzag': { kind: 'mouse', pts: [[700, 0.15, 0.25], [1300, 0.80, 0.35], [1900, 0.20, 0.55], [2500, 0.85, 0.70]] },      // three strokes
  'mouse-slow': { kind: 'mouse', pts: [[700, 0.20, 0.60], [3700, 0.80, 0.50]] },                                               // a slow drag across, 3 s
  'mouse-rest': { kind: 'mouse', pts: [[700, 0.30, 0.40], [1200, 0.55, 0.45], [4000, 0.55, 0.45]] },                             // moves, then rests on one spot
  'touch-wipe': { kind: 'touch', pts: [[700, 0.12, 0.32], [1300, 0.88, 0.40]] },                                               // a finger across the hero, 0.6 s
  'touch-arc': { kind: 'touch', pts: [[700, 0.15, 0.30], [1100, 0.50, 0.22], [1500, 0.85, 0.34], [1900, 0.50, 0.44], [2300, 0.15, 0.36]] },
  'touch-tap': { kind: 'touch', pts: [[700, 0.50, 0.30], [780, 0.50, 0.30]] },
  'touch-scroll': { kind: 'touch', pts: [[700, 0.50, 0.75], [1100, 0.50, 0.30], [1200, 0.50, 0.30]] },                           // a vertical drag: the page must scroll
  'touch-diagonal': { kind: 'touch', pts: [[700, 0.25, 0.70], [1200, 0.70, 0.35], [1300, 0.70, 0.35]] },                         // mostly sideways with some scroll in it
  // for the wipe (they start at 2.2 s: the hero has asked for the program with the wipe in it by then, as it has
  // before a visitor's first move; the paths above start at 0.7 s, before it, and show a first move that comes early)
  'mouse-s': { kind: 'mouse', pts: curve(2200, 1500, 30, (u) => [0.10 + 0.80 * u, 0.44 + 0.15 * Math.sin(u * Math.PI * 2)]) },       // an S across the wordmark's rows, 1.5 s
  'mouse-line': { kind: 'mouse', pts: [[2200, 0.12, 0.40], [5200, 0.88, 0.40]] },                                                  // a slow straight stroke, 3 s
  'mouse-scribble': { kind: 'mouse', pts: curve(2200, 1400, 48, (u) => [0.30 + 0.40 * u + 0.10 * Math.sin(u * Math.PI * 9), 0.45 + 0.17 * Math.sin(u * Math.PI * 7 + 1)]) },   // quick, back and forth
  'mouse-twice': { kind: 'mouse', pts: [[2200, 0.15, 0.42], [2800, 0.85, 0.42], [2801, 0.85, 0.75], [5300, 0.85, 0.75], [5301, 0.15, 0.42], [5900, 0.85, 0.42]] },   // the same stroke again, 3 s on
  'touch-drag': { kind: 'touch', pts: curve(2200, 900, 18, (u) => [0.10 + 0.80 * u, 0.36 + 0.05 * Math.sin(u * Math.PI)]) },         // a finger across a phone, 0.9 s
  'touch-s': { kind: 'touch', pts: curve(2200, 1600, 30, (u) => [0.14 + 0.72 * u, 0.40 + 0.13 * Math.sin(u * Math.PI * 2)]) },
  'touch-scroll-late': { kind: 'touch', pts: [[2200, 0.50, 0.75], [2600, 0.50, 0.30], [2700, 0.50, 0.30]] },                        // touch-scroll, once the program is there
  // as a hand moves (a stroke starts and ends gently): a cursor wandering round the hero's words on a desk, and two
  // swipes of a thumb on a phone, above the words and across them, where the drops are in focus (level, bowing down
  // a little: a swipe that climbs scrolls the page, as it should). INPUT=touch-natural,touch-natural-2 plays both
  'mouse-natural': { kind: 'mouse', pts: eased(2200, 2100, 42, spline([[0.10, 0.50], [0.24, 0.66], [0.44, 0.72], [0.64, 0.66], [0.82, 0.50], [0.88, 0.30], [0.78, 0.16]])) },
  'touch-natural': { kind: 'touch', pts: eased(2200, 700, 14, (u) => [0.12 + 0.76 * u, 0.215 + 0.03 * Math.sin(u * Math.PI)]) },
  'touch-natural-2': { kind: 'touch', pts: eased(3500, 650, 13, (u) => [0.88 - 0.76 * u, 0.40 + 0.03 * Math.sin(u * Math.PI)]) },
};
// THROUGH=x,y (CSS px): a level stroke 300 px long through that point, in 0.3 s (DELAY sets when: at 2.2 s + DELAY)
if (E.THROUGH) {
  const [x, y] = E.THROUGH.split(',').map(Number), size = SIZES[E.SIZE === 'phone' ? 'phone' : 'desk'].viewport, half = Math.min(150, size.width * 0.4);
  const pts = [[2200, (x - half) / size.width, y / size.height], [2500, (x + half) / size.width, y / size.height]];
  INPUTS['mouse-through'] = { kind: 'mouse', pts };
  INPUTS['touch-through'] = { kind: 'touch', pts: pts.concat([[2560, (x + half) / size.width, y / size.height]]) };
}
// (the same, the hand gathering pace and slowing: u runs on a smooth step)
function eased(t0, ms, n, f) { return curve(t0, ms, n, (u) => f(u * u * (3 - 2 * u))); }
// a smooth curve through the points given (Catmull-Rom), as a function of 0..1
function spline(q) {
  return (u) => {
    const x = Math.min(0.9999, Math.max(0, u)) * (q.length - 1), i = Math.floor(x), t = x - i;
    const a = q[Math.max(0, i - 1)], b = q[i], c = q[i + 1], d = q[Math.min(q.length - 1, i + 2)];
    const at = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t);
    return [at(0), at(1)];
  };
}
// n + 1 points of a curve f(0..1) -> [x, y], from t0 over ms
function curve(t0, ms, n, f) { const pts = []; for (let i = 0; i <= n; i++) { const p = f(i / n); pts.push([Math.round(t0 + ms * i / n), p[0], p[1]]); } return pts; }
function player(P, name, delay) {
  const inp = INPUTS[name];
  if (!inp) throw new Error('no INPUT named ' + name + ' (node tools/qa/anim/drops.js inputs)');
  const late = delay != null ? delay : num(E.DELAY, 0), pts = inp.pts.map((p) => [p[0] + late, p[1], p[2]]), t0 = pts[0][0], t1 = pts[pts.length - 1][0];
  const at = (t) => {
    let i = 0;
    while (i < pts.length - 2 && t > pts[i + 1][0]) i++;
    const a = pts[i], b = pts[i + 1], k = b[0] > a[0] ? Math.min(1, Math.max(0, (t - a[0]) / (b[0] - a[0]))) : 1;
    return [(a[1] + (b[1] - a[1]) * k) * P.vw, (a[2] + (b[2] - a[2]) * k) * P.vh];
  };
  const touch = (type, p) => P.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: p ? [{ x: Math.round(p[0]), y: Math.round(p[1]), id: 0 }] : [] });
  // MARK=1: the pointer drawn on the page (a screenshot shows no cursor and no finger): an arrow for a cursor, a
  // disc for a finger while it is down. An aid for a video, laid over the page; the page knows nothing of it
  const mark = E.MARK === '1' ? (p, on) => P.page.evaluate(([x, y, show, finger]) => {
    let m = document.getElementById('__mark');
    if (!m) {
      m = document.createElement('div'); m.id = '__mark';
      const light = document.documentElement.dataset.theme === 'light';
      m.style.cssText = 'position:fixed;left:0;top:0;z-index:2147483647;pointer-events:none;' + (finger ? 'width:46px;height:46px;margin:-23px 0 0 -23px;border-radius:50%;background:' + (light ? 'rgba(40,30,10,.16)' : 'rgba(255,255,255,.22)') + ';border:1.5px solid ' + (light ? 'rgba(40,30,10,.45)' : 'rgba(255,255,255,.6)') : 'width:22px;height:22px');
      if (!finger) m.innerHTML = '<svg viewBox="0 0 22 22" width="22" height="22"><path d="M2 1v16l4.4-3.9 3 7 2.7-1.1-3-7 6-.3z" fill="#fff" stroke="#000" stroke-width="1.2" stroke-linejoin="round"/></svg>';
      document.body.appendChild(m);
    }
    m.style.transform = 'translate(' + x + 'px,' + y + 'px)';
    m.style.opacity = show ? '1' : '0';
  }, [p[0], p[1], on, inp.kind === 'touch']) : null;
  let state = 0, last = -1;   // 0 before, 1 down or moving, 2 over
  // the pointer's events between the last frame and the frame at t: SUB of them a frame, as a real pointer sends more than one
  return async function upTo(t, sub) {
    if (state === 2 || t < t0) return;
    const from = Math.max(last, t0), n = Math.max(1, sub || 2);
    for (let i = 1; i <= n; i++) {
      const ti = Math.min(t1, from + (t - from) * i / n), p = at(ti);
      if (inp.kind === 'mouse') await P.page.mouse.move(p[0], p[1]);
      else if (state === 0) { await touch('touchStart', at(t0)); state = 1; if (ti > t0) await touch('touchMove', p); }
      else await touch('touchMove', p);
      state = 1;
      if (mark) await mark(p, true);
      if (ti >= t1) break;
    }
    last = t;
    if (t >= t1) { if (inp.kind === 'touch') { await touch('touchEnd'); if (mark) await mark(at(t1), false); } state = 2; }
  };
}

// ---------------------------------------------------------------- pictures: sheets and videos
function have(cmd) { return spawnSync('which', [cmd]).status === 0; }
// a contact sheet: the frames named, in rows, each with its moment under it (Pillow: its built-in face needs no font file)
function sheet(files, labels, out, cols, thumbW, crop) {
  const py = `
import sys, json
from PIL import Image, ImageDraw
files, labels, out, cols, tw, crop = json.loads(sys.argv[1])
ims = [Image.open(f).convert('RGB') for f in files]
if crop: ims = [im.crop((crop[0], crop[1], crop[0] + crop[2], crop[1] + crop[3])) for im in ims]
w, h = ims[0].size
tw = tw or w
th = max(1, round(h * tw / w)); pad = 4; lab = 14
rows = (len(ims) + cols - 1) // cols
S = Image.new('RGB', (cols * (tw + pad) + pad, rows * (th + lab + pad) + pad), (24, 24, 24))
d = ImageDraw.Draw(S)
for i, im in enumerate(ims):
    x = pad + (i % cols) * (tw + pad); y = pad + (i // cols) * (th + lab + pad)
    S.paste(im if (tw, th) == im.size else im.resize((tw, th), Image.LANCZOS), (x, y))
    d.text((x + 2, y + th + 1), labels[i], fill=(235, 200, 120))
S.save(out)
`;
  const r = spawnSync('python3', ['-c', py, JSON.stringify([files, labels, out, cols, thumbW, crop || null])], { encoding: 'utf8' });
  if (r.status !== 0) console.log('sheet failed: ' + (r.stderr || '').trim().split('\n').pop());
  return r.status === 0;
}
// an mp4 an iPhone plays: H.264, yuv420p, even sides, the index at the front
function video(dir, fps, out, first) {
  const r = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-start_number', String(first || 0), '-i', path.join(dir, 'f-%04d.png'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '17', '-movflags', '+faststart', out], { encoding: 'utf8' });
  if (r.status !== 0) console.log('ffmpeg failed: ' + (r.stderr || '').trim().split('\n').pop());
  return r.status === 0;
}
// mean absolute difference of two pictures, 0..255 (ImageMagick); b is brought to WxH (a's size) first when given
function mae(a, b, resizeTo) {
  let other = b;
  if (resizeTo) { other = path.join(path.dirname(a), '.mae-tmp.png'); spawnSync('convert', [b, '-resize', resizeTo + '!', other]); }
  const r = spawnSync('compare', ['-metric', 'MAE', a, other, 'null:'], { encoding: 'utf8' });
  if (resizeTo) fs.rmSync(other, { force: true });
  const m = /\(([\d.e+-]+)\)/.exec(r.stderr || '');
  return m ? +m[1] * 255 : NaN;
}

// ---------------------------------------------------------------- bare / home: frames over time
function runOpts(kind) {
  const size = E.SIZE === 'phone' ? 'phone' : 'desk', theme = E.THEME === 'light' ? 'light' : 'dark', site = E.SITE === 'base' ? 'base' : 'work';
  const scene = E.SCENE === 'gloss' ? 'gloss' : E.SCENE === 'beads' || kind === 'bare' ? 'beads' : null;
  return {
    kind, size, theme, site, scene,
    noadapt: E.NOADAPT != null ? E.NOADAPT === '1' : size === 'desk',
    reduce: E.REDUCE === '1',
    entrance: E.ENTRANCE !== '0',
    time: E.TIME != null ? +E.TIME : kind === 'bare' ? 12 : null,
    t1: num(E.T1, 5500), step: num(E.STEP, 1000 / 30), every: Math.max(1, num(E.EVERY, 3)),
    clip: E.CLIP ? E.CLIP.split(',').map(Number) : null, zoom: num(E.ZOOM, 1),
    tag: E.TAG || [kind, site, size, theme, scene || 'any'].join('-'),
  };
}
async function shoot(kind) {
  const o = runOpts(kind);
  await serve(o.site);
  const dir = path.join(OUT, o.tag);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ headless: E.HEADED !== '1', args: GL_ARGS });
  const heroOver = {};
  if (kind === 'home') { if (o.scene) heroOver.scene = o.scene; if (o.time != null && !o.reduce) heroOver.time = o.time; }
  if (kind === 'home' && E.MERGE === '0') heroOver.merge = false;
  const P = await open(browser, Object.assign({}, o, { heroOver: kind === 'home' ? heroOver : null, met: kind === 'home' && !o.entrance, patch: heroPatch(), hidden: !!E.BG }));
  let info = null;
  if (kind === 'bare') {
    const opts = { scene: o.scene, time: o.time, entrance: o.entrance && !o.reduce, still: o.reduce };
    if (E.SCALE) opts.scale = +E.SCALE;
    if (E.FLOW) opts.flow = E.FLOW.split(',').map(Number);
    if (E.MERGE === '0') opts.merge = false;
    info = await P.start(opts, o.entrance && E.ENTER !== '0');
    if (!info.ok) throw new Error('no WebGL');
  }
  await P.settle();
  const hero = await P.page.evaluate(() => ({ opts: window.__heroOpts || null, has: !!window.__hero }));
  if (!hero.has) throw new Error('the hero did not start (no WebGL, or Home did not open)');
  console.log(o.tag + ': ' + kind + ' ' + o.site + ' ' + o.size + ' ' + o.theme + ', hero ' + JSON.stringify(hero.opts) + (info && info.plan ? ', the bar turns at ' + Math.round(info.plan.turn) + ' ms' : ''));
  if (E.STALL) await P.page.evaluate((ms) => window.__clock.stall(ms), +E.STALL);
  // BG=ms: opened in a background tab and looked at that much later (no frame until then; the timers ran, a second at a time)
  if (E.BG) { for (let u = 0; u < +E.BG; u += 1000) await P.page.evaluate((ms) => window.__clock.stall(ms), Math.min(1000, +E.BG - u)); await P.page.evaluate(() => window.__clock.show()); await P.page.waitForTimeout(200); }
  // (INPUT=a,b plays several paths, each in its own time)
  const plays = E.INPUT ? E.INPUT.split(',').map((name) => player(P, name)) : null;
  const play = plays ? async (t, sub) => { for (const f of plays) await f(t, sub); } : null;
  const pause = E.PAUSE ? E.PAUSE.split(',').map(Number) : null, hide = E.HIDE ? E.HIDE.split(',').map(Number) : null;
  const clip = o.clip ? { x: o.clip[0], y: o.clip[1], width: o.clip[2], height: o.clip[3] } : undefined;
  const files = [], labels = [], scroll = [];
  const n = Math.round(o.t1 / o.step), t0 = Date.now();
  const lose = E.LOSE ? E.LOSE.split(',').map(Number) : null;
  const size = E.RESIZE ? E.RESIZE.split(',').map(Number) : null, flip = E.FLIP ? +E.FLIP : null;
  let did = { pause: 0, hide: 0, lose: 0, size: 0, flip: 0 };
  // FROM=ms: the run's pictures begin there. What comes before is stepped 100 ms at a time and not kept: with no
  // INPUT on a canvas shrunk to a few pixels (it takes no time; the hero's clocks move with pictures drawn, whatever
  // their size), with an INPUT at full size, so every stroke lands where it would
  const i0 = Math.min(n, Math.max(0, Math.round(num(E.FROM, 0) / o.step)));
  if (i0 > 0) {
    const until = i0 * o.step;
    if (!play) await P.page.evaluate(() => { const c = document.getElementById('heroGl'); c.dataset.keep = c.style.cssText; c.style.cssText = 'position:absolute;left:0;top:0;width:' + Math.round(innerWidth / 16) + 'px;height:' + Math.round(innerHeight / 16) + 'px'; });
    let t = 0;
    while (t < until - 1e-6) { const d = Math.min(100, until - t); t += d; if (play) await play(t, num(E.SUB, 2)); await P.page.evaluate((ms) => window.__clock.step(ms), d); }
    if (!play) { await P.page.evaluate(() => { const c = document.getElementById('heroGl'); c.style.cssText = c.dataset.keep; }); await P.page.waitForTimeout(300); }
  }
  for (let i = i0; i <= n; i++) {
    const t = (i + 1) * o.step;
    if (play) await play(t, num(E.SUB, 2));
    if (pause && did.pause === 0 && t >= pause[0]) { did.pause = 1; await P.page.evaluate(() => window.__hero.pause()); }
    if (pause && did.pause === 1 && t >= pause[1]) { did.pause = 2; await P.page.evaluate(() => window.__hero.resume()); }
    if (hide && did.hide === 0 && t >= hide[0]) { did.hide = 1; await P.page.evaluate(() => { document.querySelector('.hero').style.marginTop = '-300vh'; }); await P.page.waitForTimeout(250); }
    if (hide && did.hide === 1 && t >= hide[1]) { did.hide = 2; await P.page.evaluate(() => { document.querySelector('.hero').style.marginTop = ''; }); await P.page.waitForTimeout(250); }
    if (lose && did.lose === 0 && t >= lose[0]) { did.lose = 1; await P.page.evaluate(() => { window.__lose = document.getElementById('heroGl').getContext('webgl').getExtension('WEBGL_lose_context'); window.__lose.loseContext(); }); await P.page.waitForTimeout(250); }
    if (lose && did.lose === 1 && t >= lose[1]) { did.lose = 2; await P.page.evaluate(() => window.__lose.restoreContext()); await P.page.waitForTimeout(400); }
    // a new window size (the hero's observer reports its box again, in real time: waited for), the other theme
    if (size && !did.size && t >= size[0]) { did.size = 1; await P.page.setViewportSize({ width: size[1], height: size[2] }); await P.page.waitForTimeout(300); }
    if (flip != null && !did.flip && t >= flip) { did.flip = 1; await P.page.evaluate(() => { const r = document.documentElement; r.dataset.theme = r.dataset.theme === 'light' ? 'dark' : 'light'; }); await P.page.waitForTimeout(100); }
    await P.tick(o.step);
    const f = path.join(dir, 'f-' + String(i).padStart(4, '0') + '.png');
    await P.page.screenshot({ path: f, clip });
    if (size && did.size) spawnSync('convert', [f, '-background', '#181818', '-gravity', 'NorthWest', '-extent', P.vw * P.size.deviceScaleFactor + 'x' + P.vh * P.size.deviceScaleFactor, f]);   // (one size for the sheet and the video)
    if (o.zoom !== 1) spawnSync('convert', [f, '-filter', 'point', '-resize', Math.round(o.zoom * 100) + '%', f]);
    files.push(f); labels.push((Math.round(t) / 1000).toFixed(2) + ' s');
    if (play) scroll.push(Math.round(await P.page.evaluate(() => window.scrollY)));
  }
  fs.writeFileSync(path.join(dir, 'run.json'), JSON.stringify({ tag: o.tag, step: o.step, first: i0, labels }));
  const frames = await P.page.evaluate(() => { const c = document.getElementById('heroGl'); return [window.__frames || 0, !!window.__skipped, window.__clock.errs.slice(0, 5), c.width + 'x' + c.height, window.__clock.defines(c)]; });
  console.log('  ' + files.length + ' frames to ' + dir + '/f-NNNN.png in ' + Math.round((Date.now() - t0) / 1000) + ' s (the hero drew ' + frames[0] + ' pictures at ' + frames[3] + ', program at the end: ' + frames[4] + (frames[1] ? ', the bar\'s entrance was SKIPPED' : '') + ')');
  if (play) console.log('  the page was sent: ' + (await P.page.evaluate(() => Object.keys(window.__clock.seen).map((k) => k + ' ' + window.__clock.seen[k]).join(', '))) || 'nothing');
  if (play) console.log('  scrollY by frame: ' + scroll.filter((v, i) => i === 0 || v !== scroll[i - 1] || i === scroll.length - 1).join(' ') + '  (first ' + scroll[0] + ', last ' + scroll[scroll.length - 1] + ')');
  if (E.SHEET !== '0') {
    const pick = files.map((f, i) => i).filter((i) => i % o.every === 0);   // (of the pictures kept: FROM's are not)
    const out = path.join(OUT, o.tag + '-sheet.png'), cols = num(E.COLS, 8);
    if (sheet(pick.map((i) => files[i]), pick.map((i) => labels[i]), out, cols, num(E.THUMB, o.size === 'phone' && !o.clip ? 150 : 240))) console.log('  sheet ' + out);
  }
  if (E.VIDEO !== '0' && have('ffmpeg')) {
    const out = path.join(OUT, o.tag + '.mp4');
    if (video(dir, Math.round(1000 / o.step * 1000) / 1000, out, i0)) console.log('  video ' + out + ' (true speed, ' + Math.round(1000 / o.step) + ' fps)');
  }
  const all = P.errs.concat(frames[2]);
  console.log('  ' + (all.length ? 'ERRORS: ' + all.join(' | ') : 'no page errors') + (P.warns.length ? '; console warnings: ' + [...new Set(P.warns)].slice(0, 4).join(' | ') : ''));
  await browser.close();
}

// ---------------------------------------------------------------- same: the clock's proof
async function same() {
  const site = E.SITE === 'base' ? 'base' : 'work', size = E.SIZE === 'phone' ? 'phone' : 'desk';
  await serve(site);
  const dir = path.join(OUT, 'same'); fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: GL_ARGS });
  const stops = [100, 400, 500, 500, 500, 1000];   // steps to 0.1, 0.5, 1.0, 1.5, 2.0, 3.0 s
  const run = async (tag, kind) => {
    const P = await open(browser, { kind, site, size, theme: 'dark', noadapt: true, heroOver: kind === 'home' ? { scene: 'beads' } : null });
    if (kind === 'bare') await P.start({ scene: 'beads', time: 12, entrance: true }, true);
    await P.settle();
    const out = [];
    for (let i = 0; i < stops.length; i++) {
      const data = await P.tick(stops[i], 'png'), g = path.join(dir, tag + '-' + i + '-canvas.png'), s = path.join(dir, tag + '-' + i + '-shot.png');
      fs.writeFileSync(g, png(data));
      await P.page.screenshot({ path: s });
      out.push({ t: await P.now(), canvas: sha(png(data)), shot: sha(fs.readFileSync(s)), g, s });
    }
    await P.ctx.close();
    return out;
  };
  let bad = 0;
  for (const kind of ['bare', 'home']) {
    const a = await run(kind + '-a', kind), b = await run(kind + '-b', kind);
    console.log(kind + ' page, ' + size + ', two runs:');
    a.forEach((x, i) => {
      const y = b[i], c = x.canvas === y.canvas, s = x.shot === y.shot;
      // the screenshot against the hero's own pixels of the same step, and of the step before (a stale frame would match that one)
      const vw = SIZES[size].viewport.width * SIZES[size].deviceScaleFactor, vh = SIZES[size].viewport.height * SIZES[size].deviceScaleFactor;
      const here = kind === 'bare' ? mae(x.s, x.g, vw + 'x' + vh) : NaN, prev = kind === 'bare' && i ? mae(x.s, a[i - 1].g, vw + 'x' + vh) : NaN;
      if (!c || (kind === 'bare' && !s)) bad++;
      console.log('  ' + String(Math.round(x.t)).padStart(5) + ' ms  canvas ' + (c ? 'identical' : 'DIFFERENT') + '  screenshot ' + (s ? 'identical' : 'DIFFERENT')
        + (kind === 'bare' ? '  screenshot vs its own frame ' + here.toFixed(2) + (i ? ', vs the frame before ' + prev.toFixed(2) : '') + ' (mean difference, 0..255)' : ''));
      if (kind === 'bare' && i && !(here < prev)) bad++;
    });
  }
  console.log(bad ? 'NOT STABLE: ' + bad + ' problem(s)' : 'stable: the same moment gives the same picture, and a screenshot shows the frame asked for');
  await browser.close();
  process.exitCode = bad ? 1 : 0;
}

// ---------------------------------------------------------------- stills: rule R1
// Every still the site draws from this file: the art scenes in both paints at two sizes, three frames of the Bead
// moment (drawn through the stills' program), and the reduced-motion hero for both scenes, paints and screens.
function stillsInPage(list) {
  const out = {};
  const A = window.AlchemistHero, cv = document.createElement('canvas'), cx = cv.getContext('2d');
  for (const s of list) {
    if (s.art) {
      const c = A.art(s.scene, s.w, s.h, s.time, s.opts);
      cv.width = s.w; cv.height = s.h;
      cx.drawImage(c, 0, c.height - s.h, s.w, s.h, 0, 0, s.w, s.h);   // the picture is the canvas's lower left corner
      out[s.name] = cv.toDataURL('image/png');
    } else {
      const c = document.createElement('canvas');
      c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
      document.querySelector('.hero').appendChild(c);
      const h = A.start(c, Object.assign({ still: true }, s.opts));
      out[s.name] = c.toDataURL('image/png');
      if (h) h.stop();
      c.remove();
    }
  }
  return out;
}
function stillsList(size) {
  const list = [];
  if (size === 'desk') {
    for (const scene of ['gloss', 'beads', 'leather', 'split', 'film']) for (const studio of [false, true]) for (const [w, h] of [[640, 400], [300, 420]])
      list.push({ art: true, name: 'art ' + scene + (studio ? ' studio ' : ' ') + w + 'x' + h, scene, w, h, time: 15.8, opts: { studio } });
    [{ intro: 0.6, form: 0.5, roll: 0 }, { intro: 1, form: 0.85, roll: 0.3 }, { intro: 1, form: 1, roll: 0.7 }].forEach((v, i) =>
      list.push({ art: true, name: 'bead moment ' + (i + 1) + ' (intro ' + v.intro + ', form ' + v.form + ', roll ' + v.roll + ')', scene: 'beads', w: 640, h: 400, time: 6.2, opts: Object.assign({ live: true, studio: false, sweep: 0.4 + 0.1 * i, sweepRange: 0.6 }, v) }));
    list.push({ art: true, name: 'bead moment 4 (studio, forming)', scene: 'beads', w: 640, h: 400, time: 6.2, opts: { live: true, studio: true, intro: 0.8, form: 0.4, roll: 0.1 } });
  }
  for (const scene of ['beads', 'gloss']) for (const studio of [false, true])
    list.push({ name: 'still hero ' + size + ' ' + scene + (studio ? ' studio' : ''), opts: { scene, time: 15.8, studio } });
  return list;
}
async function stills() {
  await serve('work'); await serve('base');
  const dir = path.join(OUT, 'stills'); fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ args: GL_ARGS });
  const got = { base: {}, work: {} };
  for (const site of ['base', 'work']) for (const size of ['desk', 'phone']) {
    const P = await open(browser, { kind: 'bare', site, size, theme: 'dark', noadapt: false, reduce: true });
    const pics = await P.page.evaluate(stillsInPage, stillsList(size));
    for (const k of Object.keys(pics)) { const b = png(pics[k]); got[site][k] = sha(b); fs.writeFileSync(path.join(dir, site + ' ' + k.replace(/[^\w.]+/g, '-') + '.png'), b); }
    if (P.errs.length) console.log('page errors (' + site + ' ' + size + '): ' + P.errs.join(' | '));
    await P.ctx.close();
  }
  await browser.close();
  if (E.STILLS === 'save') { fs.writeFileSync(STILLS_FILE, JSON.stringify(got.work, null, 1) + '\n'); console.log('saved ' + Object.keys(got.work).length + ' hashes of THIS tree to ' + STILLS_FILE); }
  const saved = fs.existsSync(STILLS_FILE) ? JSON.parse(fs.readFileSync(STILLS_FILE, 'utf8')) : null;
  let diff = 0;
  for (const k of Object.keys(got.base)) {
    const ok = got.base[k] === got.work[k], kept = saved ? (saved[k] === got.work[k] ? ', as saved' : ', NOT the saved hash') : '';
    if (!ok || (saved && saved[k] !== got.work[k])) diff++;
    console.log((ok ? 'identical' : 'DIFFERENT') + '  ' + k + '  ' + got.work[k] + kept);
  }
  console.log(diff ? diff + ' of ' + Object.keys(got.base).length + ' stills DIFFER (pictures in ' + dir + ')' : 'all ' + Object.keys(got.base).length + ' stills identical: baseline copy, this tree' + (saved ? ' and the saved hashes' : ''));
  process.exitCode = diff ? 1 : 0;
}

// ---------------------------------------------------------------- cost: rules R2 and R3
// The hero alone at a screen's real canvas size. The entrance is played first (AT ms of it, on a canvas shrunk to a
// few pixels so it takes no time; the beading's clock moves only with drawn frames), then N frames are drawn at full
// size and timed one by one, a pixel read back after each so the draw has really finished. Baseline and this tree
// take turns (A B B A) in one browser, so both carry the same share of the machine's load.
async function cost() {
  await serve('work'); await serve('base');
  const sizes = E.SIZE === 'both' || !E.SIZE ? ['phone', 'desk'] : [E.SIZE], n = num(E.N, 10), rounds = num(E.ROUNDS, 2), at = num(E.AT, 6000);
  const scene = E.SCENE === 'gloss' ? 'gloss' : 'beads', theme = E.THEME === 'light' ? 'light' : 'dark', entrance = E.ENTRANCE !== '0';
  const browser = await chromium.launch({ args: GL_ARGS });
  const measure = (P, k) => P.page.evaluate((count) => {
    const c = document.getElementById('heroGl'), gl = c.getContext('webgl'), px = new Uint8Array(4), C = window.__clock, ms = [];
    for (let i = 0; i < count; i++) {
      const f0 = window.__frames, t = C.real();
      C.step(1000 / 30);
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      if (window.__frames > f0) ms.push(C.real() - t);
    }
    return ms;
  }, k);
  for (const size of sizes) {
    const pages = {};
    for (const site of ['base', 'work']) {
      const P = await open(browser, { kind: 'bare', site, size, theme, noadapt: true, patch: site === 'work' ? heroPatch(E.APART === '1' ? { apart: true } : null) : null });   // (TUNE / SHARE: this tree's page only)
      const info = await P.start(Object.assign({ scene, time: 12, entrance }, E.MERGE === '0' ? { merge: false } : {}), false);
      await P.settle();
      // the entrance, unseen: small pictures, 100 ms apart
      await P.page.evaluate((ms) => {
        const c = document.getElementById('heroGl'), keep = c.style.cssText;
        c.style.cssText = 'position:absolute;left:0;top:0;width:' + Math.round(innerWidth / 16) + 'px;height:' + Math.round(innerHeight / 16) + 'px';   // (its shape kept)
        for (let t = 0; t < ms; t += 100) window.__clock.step(100);
        c.style.cssText = keep;
        window.__clock.step(100);
      }, at);
      pages[site] = P; P.info = info;
    }
    // WIPE=1: a path wiped on this tree's page (STROKE: one of the wipe checks' strokes; `fifth` covers about a fifth of
    // a phone's screen), then 12 pictures so its program is in use: the cost of a frame while a path shows
    if (E.WIPE === '1') {
      await pages.work.page.evaluate((pts) => window.__clock.stroke(pts, 'mouse'), STROKES[E.STROKE || 'fifth']);
      for (const site of ['base', 'work']) for (let i = 0; i < 12; i++) await pages[site].tick(1000 / 30);
      const m = await pages.work.page.evaluate(() => window.__clock.map());
      console.log('  WIPE: a stroke over ' + (m ? Math.round(100 * m.wiped / ((m.w - 5) * (m.h - 5))) : 0) + '% of the screen (' + (m ? m.wiped + ' texels of a ' + m.w + 'x' + m.h + ' map; its note covers ' + Math.round(100 * m.note / ((m.w - 5) * (m.h - 5))) + '%' : 'no map') + ')');
    }
    const hashes = {};
    for (const site of ['base', 'work']) hashes[site] = await pages[site].tick(1000 / 30, 'hash');
    const ms = { base: [], work: [] };
    await measure(pages.base, 2); await measure(pages.work, 2);   // warm
    for (let r = 0; r < rounds; r++) for (const site of ['base', 'work', 'work', 'base']) ms[site] = ms[site].concat(await measure(pages[site], n));
    const a = median(ms.base), b = median(ms.work);
    const cs = await pages.work.page.evaluate(() => { const c = document.getElementById('heroGl'); return c.width + 'x' + c.height; });
    console.log(size + ' ' + theme + ' ' + scene + ', canvas ' + cs + ', entrance ' + (entrance ? 'on' : 'off') + ', after ' + at + ' ms of it:');
    console.log('  baseline  ' + a.toFixed(1) + ' ms a frame (median of ' + ms.base.length + ', min ' + Math.min(...ms.base).toFixed(1) + ')');
    console.log('  this tree ' + b.toFixed(1) + ' ms a frame (median of ' + ms.work.length + ', min ' + Math.min(...ms.work).toFixed(1) + ')');
    console.log('  ratio ' + (b / a).toFixed(3) + ' by the medians, ' + (Math.min(...ms.work) / Math.min(...ms.base)).toFixed(3) + ' by the fastest frames;  the frame at ' + Math.round(await pages.work.now()) + ' ms is ' + (hashes.base === hashes.work ? 'pixel-identical to the baseline\'s' : 'NOT the baseline\'s picture (' + hashes.base + ' / ' + hashes.work + ')' + (E.MERGE !== '0' && E.WIPE !== '1' ? ': as it should be, some of its running drops are pairs that join (MERGE=0 measures it without them, and then it is)' : '')));
    const defs = {};
    for (const site of ['base', 'work']) defs[site] = await pages[site].page.evaluate(() => window.__clock.defines(document.getElementById('heroGl')));
    console.log('  program now: ' + defs.work + '   (it started as: ' + pages.work.info.src + ';  baseline: ' + defs.base + ')');
    for (const site of ['base', 'work']) { if (pages[site].errs.length) console.log('  page errors (' + site + '): ' + pages[site].errs.join(' | ')); await pages[site].ctx.close(); }
  }
  await browser.close();
}

// ---------------------------------------------------------------- sheet: another look at a run's frames
// node drops.js sheet <TAG>   env: AT=500,1000,... (ms: the frames nearest those moments; default every EVERY-th),
// CROP=x,y,w,h (in the frames' own pixels: a phone's are 2x), THUMB (px a picture; 0 = as it is), COLS, NAME (the file's ending)
function resheet() {
  const tag = process.argv[3] || E.TAG, dir = path.join(OUT, tag || '');
  if (!tag || !fs.existsSync(path.join(dir, 'run.json'))) throw new Error('sheet: no run named ' + tag + ' in ' + OUT);
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')), n = run.labels.length, f0 = run.first || 0;   // (labels[0] is frame f0: a run with FROM)
  const pick = E.AT ? E.AT.split(',').map((ms) => Math.min(n - 1, Math.max(0, Math.round(+ms / run.step) - 1 - f0))) : run.labels.map((l, i) => i).filter((i) => i % Math.max(1, num(E.EVERY, 3)) === 0);
  const out = path.join(OUT, tag + '-' + (E.NAME || 'look') + '.png');
  if (sheet(pick.map((i) => path.join(dir, 'f-' + String(i + f0).padStart(4, '0') + '.png')), pick.map((i) => run.labels[i]), out, num(E.COLS, 4), num(E.THUMB, 0), E.CROP ? E.CROP.split(',').map(Number) : null)) console.log('sheet ' + out);
}

// ---------------------------------------------------------------- wipe: the wipe's rules, by test
// node drops.js wipe   Strokes are made-up events sent straight to the hero (window.__clock.stroke), the map is read as
// the hero sends it to the shader (window.__clock.map), programs by their #define lines. ONLY=name runs one check.
const STROKES = {
  across: [[0.10, 0.40], [0.30, 0.44], [0.50, 0.40], [0.70, 0.36], [0.90, 0.40]],
  down: [[0.35, 0.15], [0.36, 0.40], [0.35, 0.65], [0.37, 0.90]],
  slant: [[0.15, 0.75], [0.40, 0.55], [0.60, 0.62], [0.85, 0.25]],
  fifth: [[0.10, 0.28], [0.90, 0.28], [0.90, 0.40], [0.10, 0.40], [0.10, 0.52], [0.90, 0.52], [0.90, 0.64], [0.10, 0.64]],   // four passes: about a fifth of a phone's screen
};
async function wipeChecks() {
  await serve('work'); await serve('base');
  const browser = await chromium.launch({ args: GL_ARGS });
  const only = E.ONLY || '';
  let bad = 0;
  const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) bad++; };
  const bare = async (o, opts, enter) => { const P = await open(browser, Object.assign({ kind: 'bare', site: 'work', size: 'desk', theme: 'dark', noadapt: true }, o)); const info = await P.start(Object.assign({ scene: 'beads', time: 12, entrance: false }, opts), !!enter); await P.settle(); P.info = info; return P; };
  const defs = (P) => P.page.evaluate(() => window.__clock.defines(document.getElementById('heroGl')));
  const map = (P) => P.page.evaluate(() => window.__clock.map());
  const stroke = (P, name, kind, id, hold) => P.page.evaluate(([pts, k, i, h]) => window.__clock.stroke(pts, k, i, h), [STROKES[name] || name, kind || 'mouse', id || 0, !!hold]);
  const ticks = async (P, n, ms, how) => { let out = null; for (let i = 0; i < n; i++) out = await P.tick(ms || 100, i === n - 1 ? how : null); return out; };
  const done = async (P, name) => { const e = P.errs.concat(await P.page.evaluate(() => window.__clock.errs.slice(0, 3))); say(!e.length, name + ': no page errors' + (e.length ? ' (' + e.join(' | ') + ')' : '')); await P.ctx.close(); };
  const run = async (name, f) => { if (only && only !== name) return; console.log('-- ' + name); await f(); };

  await run('listeners', async () => {
    // what the hero listens to on its section, all passive; nothing that could hold a scroll; all gone after stop()
    const P = await bare({});
    await ticks(P, 20);
    await stroke(P, 'across'); await ticks(P, 6);
    const h = await P.page.evaluate(() => ({ heard: window.__clock.heard.filter((x) => x.on === 'hero').map((x) => x.type + (x.passive ? '' : ' NOT PASSIVE')), never: window.__clock.never, touchAction: getComputedStyle(document.querySelector('.hero')).touchAction, ta2: getComputedStyle(document.getElementById('heroGl')).touchAction }));
    say(h.heard.length === 6 && h.heard.every((t) => !/NOT/.test(t)), 'six listeners on the hero\'s section, all passive: ' + h.heard.join(', '));
    say(h.never.preventDefault === 0 && h.never.setPointerCapture === 0 && h.never.scrollTo === 0, 'no preventDefault, no pointer capture, no scripted scroll (' + JSON.stringify(h.never) + ')');
    say(h.touchAction === 'auto' && h.ta2 === 'auto', 'touch-action untouched (section ' + h.touchAction + ', canvas ' + h.ta2 + ')');
    const m0 = await map(P);
    await P.page.evaluate(() => window.__hero.stop());
    const left = await P.page.evaluate(() => window.__clock.heard.filter((x) => x.on === 'hero' && !x.gone).length);
    say(left === 0, 'stop() takes every one of them away (' + left + ' left)');
    await stroke(P, 'down');
    const m1 = await map(P);
    say(m1.wiped === m0.wiped, 'a stroke after stop() writes nothing (' + m0.wiped + ' wiped texels before, ' + m1.wiped + ' after)');
    // and nothing else of the hero is left: no listener on its canvas (the lost and the restored context), no program,
    // shader, buffer or texture in its context; the same canvas can then be given to start() again
    const gone = () => P.page.evaluate(() => ({ canvas: window.__clock.heard.filter((x) => x.on === 'canvas' && !x.gone).map((x) => x.type), hero: window.__clock.heard.filter((x) => x.on === 'hero' && !x.gone).length, alive: Object.assign({}, window.__clock.alive), err: document.getElementById('heroGl').getContext('webgl').getError() }));
    const none = (g) => g.canvas.length === 0 && g.hero === 0 && Object.keys(g.alive).every((k) => g.alive[k] === 0);
    const g1 = await gone();
    say(none(g1), 'stop() leaves nothing on the canvas (' + (g1.canvas.join(', ') || 'no listener') + ') and lets go of what the hero made (' + JSON.stringify(g1.alive) + ' alive)');
    await P.page.evaluate(() => { window.AlchemistHero.start(document.getElementById('heroGl'), { scene: 'beads', time: 12, entrance: false }); });
    await P.settle();
    await ticks(P, 22); await stroke(P, 'across'); await ticks(P, 6);
    const again = await P.page.evaluate(() => ({ frames: window.__frames, heard: window.__clock.heard.filter((x) => x.on === 'hero' && !x.gone).length, canvas: window.__clock.heard.filter((x) => x.on === 'canvas' && !x.gone).length, map: window.__clock.map(), d: window.__clock.defines(document.getElementById('heroGl')), err: document.getElementById('heroGl').getContext('webgl').getError() }));
    say(again.frames === 28 && again.heard === 6 && again.canvas === 2 && /WIPE/.test(again.d) && again.map.sent > m1.sent && again.map.wiped > 0 && again.err === 0, 'start() on the same canvas again: ' + again.frames + ' pictures in 28 steps, ' + again.heard + ' listeners on the section and ' + again.canvas + ' on the canvas, a stroke taken (' + again.map.wiped + ' texels, program ' + again.d + '), GL error ' + again.err);
    await P.page.evaluate(() => window.__hero.stop());
    const g2 = await gone();
    say(none(g2) && g2.err === 0, 'and stop() again leaves nothing (' + JSON.stringify(g2.alive) + ' alive, GL error ' + g2.err + ')');
    await done(P, 'listeners');
    for (const [what, opts] of [['a still (reduced motion)', { still: true }], ['wipe: false', { wipe: false }]]) {
      const Q = await bare({ reduce: !!opts.still }, opts);
      await ticks(Q, 3); await stroke(Q, 'across'); await ticks(Q, 6);
      const r = await Q.page.evaluate(() => ({ n: window.__clock.heard.filter((x) => x.on === 'hero').length, map: window.__clock.map(), d: window.__clock.defines(document.getElementById('heroGl')) }));
      say(r.n === 0 && !r.map && !/WIPE/.test(r.d), what + ': no listeners, no map, program ' + r.d);
      await Q.ctx.close();
    }
  });

  await run('programs', async () => {
    // the wipe's program only while a path shows; the everyday one before and after, and then the baseline's very picture
    const P = await bare({}), B = await bare({});   // (B: the same hero with no stroke; the baseline has no pairs that join)
    await ticks(P, 25); await ticks(B, 25);
    const d0 = await defs(P);
    say(!/WIPE/.test(d0), 'before any stroke: ' + d0);
    await stroke(P, 'slant'); await stroke(P, 'down');
    await ticks(P, 5); await ticks(B, 5);
    const d1 = await defs(P), m1 = await map(P);
    say(/WIPE/.test(d1) && m1 && m1.wiped > 0, 'with a path: ' + d1 + ', ' + (m1 ? m1.wiped : 0) + ' wiped texels in a ' + (m1 ? m1.w + 'x' + m1.h : '?') + ' map, its outer ring clear: ' + (m1 && m1.border === 0));
    say(m1 && m1.border === 0, 'the map\'s outermost ring stays clear');
    await ticks(P, 60); await ticks(B, 60);                      // 6 s on: the beads are coming back
    const m2 = await map(P);
    say(m2.maxR > 0 && m2.maxR < 40, 'after 6.5 s the path is nearly back (r at most ' + m2.maxR + ' of 255, the running drops\' ' + m2.maxB + ')');
    await ticks(P, 5); await ticks(B, 5);
    const m3 = await map(P), d3 = await defs(P);
    say(m3.maxR === 0 && m3.maxB > 0 && /WIPE/.test(d3), 'after 7 s every bead is back (r 0) and the running drops are still remembered (b ' + m3.maxB + '): ' + d3);
    const sentAt = (await map(P)).sent;
    await ticks(P, 70); await ticks(B, 70);                      // past WIPE.run
    const d4 = await defs(P), m4 = await map(P);
    say(!/WIPE/.test(d4) && m4.maxB === 0 && m4.note === 0, 'after 14 s nothing is remembered: ' + d4);
    const h1 = await P.tick(100, 'hash'), h2 = await B.tick(100, 'hash');
    say(h1 === h2, 'and the picture is that of the same hero never wiped, pixel for pixel (' + h1 + ')');
    const sent0 = (await map(P)).sent;
    await ticks(P, 20);
    const sent1 = (await map(P)).sent;
    say(sent1 === sent0, 'idle: the map is not sent again (' + (sent0 - sentAt) + ' sends while it faded, ' + (sent1 - sent0) + ' in the 2 s after)');
    await done(P, 'programs'); await B.ctx.close();
  });

  await run('notes', async () => {
    // the note (the map's a) and the "nothing wiped here" tests only spare look-ups that change nothing: the same strokes
    // with every look-up made give the same pixels. The second page is served this tree's hero-gl.js with them taken out.
    for (const [size, theme, scene] of [['desk', 'dark', 'beads'], ['phone', 'dark', 'beads'], ['desk', 'light', 'beads'], ['phone', 'light', 'gloss']]) {
      const P = await bare({ size, theme, noadapt: size === 'desk' }, { scene });
      const ctxOpts = { size, theme, noadapt: size === 'desk', kind: 'bare', site: 'work' };
      const Q = await open(browser, Object.assign({}, ctxOpts, { patch: (src) => {
        for (const [a, b] of NOTES) src = swap(src, a, b);
        return src;
      } }));
      await Q.start({ scene, time: 12, entrance: false }, false); await Q.settle();
      let same = 0, n = 0;
      const both = async (f) => { await f(P); await f(Q); };
      await both((X) => ticks(X, 22));
      await both((X) => stroke(X, 'slant', size === 'phone' ? 'touch' : 'mouse'));
      for (const step of [3, 6, 8, 10, 15, 20, 25, 25]) {
        const a = await ticks(P, step, 100, 'hash'), b = await ticks(Q, step, 100, 'hash');
        n++; if (a === b) same++;
        if (n === 2) await both((X) => stroke(X, 'down', size === 'phone' ? 'touch' : 'mouse', 1));
        if (n === 4) await both((X) => stroke(X, 'across', size === 'phone' ? 'touch' : 'mouse', 2));
      }
      const d = await defs(Q);
      say(same === n, size + ' ' + theme + ' ' + scene + ': ' + same + ' of ' + n + ' pictures the same with and without the notes (three strokes, 11 s)');
      if (Q.errs.length || P.errs.length) say(false, 'page errors: ' + P.errs.concat(Q.errs).join(' | '));
      await P.ctx.close(); await Q.ctx.close();
    }
  });

  await run('clock', async () => {
    // the map's clock moves only with pictures drawn, 100 ms a picture at most: after the menu, a scroll away, a hidden
    // tab or a stalled frame, the path is where it was
    const P = await bare({});
    await ticks(P, 22); await stroke(P, 'across'); await ticks(P, 20);
    const a = await map(P);
    await P.page.evaluate(() => window.__hero.pause());
    await ticks(P, 50);                                            // 5 s under the menu
    const b = await map(P);
    await P.page.evaluate(() => window.__hero.resume());
    await ticks(P, 1, 33.333);
    const c = await map(P);
    say(b.maxR === a.maxR && a.maxR - c.maxR <= 4, 'pause 5 s, resume: r ' + a.maxR + ' before, ' + b.maxR + ' while paused, ' + c.maxR + ' one picture after (a step is 26 ms; 5 s would be 193 steps)');
    await stroke(P, 'down'); await ticks(P, 3, 33.333);
    const d = await map(P);
    await P.page.evaluate(() => window.__hero.pause()); await stroke(P, 'slant'); await P.page.evaluate(() => window.__hero.resume()); await ticks(P, 1, 33.333);
    const e2 = await map(P);
    say(e2.wiped <= d.wiped, 'a stroke while paused writes nothing (' + d.wiped + ' wiped texels, then ' + e2.wiped + ')');
    await P.page.evaluate(() => { document.querySelector('.hero').style.marginTop = '-300vh'; }); await P.page.waitForTimeout(300);
    const f0 = await P.page.evaluate(() => window.__frames);
    await ticks(P, 30); await stroke(P, 'slant');
    const f1 = await P.page.evaluate(() => window.__frames), g = await map(P);
    await P.page.evaluate(() => { document.querySelector('.hero').style.marginTop = ''; }); await P.page.waitForTimeout(300);
    await ticks(P, 1, 33.333);
    const h = await map(P);
    say(f1 === f0 && g.maxR === e2.maxR && e2.maxR - h.maxR <= 4 && g.wiped === e2.wiped, 'off the screen 3 s: no picture drawn, no stroke taken, r ' + e2.maxR + ' -> ' + h.maxR + ' one picture after it is back');
    await P.page.evaluate(() => window.__clock.stall(3000));
    await ticks(P, 1, 33.333);
    const i2 = await map(P);
    say(h.maxR - i2.maxR <= 6, 'a frame 3 s late moves it 0.1 s at most: r ' + h.maxR + ' -> ' + i2.maxR);
    await P.page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
    await ticks(P, 30);
    await P.page.evaluate(() => { Object.defineProperty(document, 'hidden', { configurable: true, get: () => false }); document.dispatchEvent(new Event('visibilitychange')); });
    await ticks(P, 1, 33.333);
    const j = await map(P);
    say(i2.maxR - j.maxR <= 6, 'the tab hidden 3 s: r ' + i2.maxR + ' -> ' + j.maxR);
    await done(P, 'clock');
  });

  await run('lost', async () => {
    // the context lost and given back while a path shows: the texture and the program are made again, the path goes on
    const P = await bare({});
    await ticks(P, 22); await stroke(P, 'across'); await ticks(P, 15);
    const a = await map(P);
    await P.page.evaluate(() => { window.__lose = document.getElementById('heroGl').getContext('webgl').getExtension('WEBGL_lose_context'); window.__lose.loseContext(); });
    await P.page.waitForTimeout(250);
    await stroke(P, 'down'); await ticks(P, 10);
    const b = await map(P);
    await P.page.evaluate(() => window.__lose.restoreContext()); await P.page.waitForTimeout(400);
    const h = await ticks(P, 2, 33.333, 'hash'), d = await defs(P), c = await map(P);
    say(/WIPE/.test(d) && c.sent > b.sent && c.maxR > 0 && a.maxR - c.maxR <= 6 && b.wiped === a.wiped, 'lost for 1 s and given back: program ' + d + ', the map sent again, r ' + a.maxR + ' -> ' + c.maxR + ', no stroke taken while lost (' + h + ')');
    await ticks(P, 150);
    say(!/WIPE/.test(await defs(P)), 'and it ends as ever: ' + await defs(P));
    await done(P, 'lost');
  });

  await run('resize', async () => {
    // a new window size and the other theme while a path shows: the records stay on the paint they were made on
    const P = await bare({});
    await ticks(P, 22); await stroke(P, 'across'); await ticks(P, 10);
    const a = await map(P), ta = await P.page.evaluate(() => window.__clock.mapText());
    await P.page.setViewportSize({ width: 1100, height: 760 }); await P.page.waitForTimeout(300);
    await ticks(P, 2, 33.333);
    const b = await map(P);
    say(b.wiped > a.wiped * 0.75 && b.wiped <= a.wiped && Math.abs(a.maxR - b.maxR) <= 4 && b.border === 0, 'window 1280x800 -> 1100x760: map ' + a.w + 'x' + a.h + ' -> ' + b.w + 'x' + b.h + ', wiped texels ' + a.wiped + ' -> ' + b.wiped + ' (the stroke\'s ends are off the narrower screen), r ' + a.maxR + ' -> ' + b.maxR);
    await stroke(P, 'down'); await ticks(P, 2, 33.333);
    const b2 = await map(P);
    say(b2.wiped > b.wiped, 'a stroke after the resize is taken (' + b.wiped + ' -> ' + b2.wiped + ')');
    await P.page.setViewportSize({ width: 600, height: 420 }); await P.page.waitForTimeout(300);
    await ticks(P, 2, 33.333);
    const c = await map(P), tc = await P.page.evaluate(() => window.__clock.mapText());
    say(c.wiped > 0 && c.border === 0 && Math.abs(b2.maxR - c.maxR) <= 4, 'window -> 600x420 (a coarser lattice): map ' + c.w + 'x' + c.h + ', ' + c.wiped + ' wiped texels, r ' + c.maxR);
    await P.page.evaluate(() => { document.documentElement.dataset.theme = 'light'; }); await P.page.waitForTimeout(100);
    await ticks(P, 2, 33.333);
    const d = await map(P);
    say(d.wiped > 0 && d.border === 0 && Math.abs(c.maxR - d.maxR) <= 4, 'the other theme (the paint zooms out by a fifth): map ' + d.w + 'x' + d.h + ', ' + d.wiped + ' wiped texels, r ' + d.maxR);
    if (E.SHOW === '1') console.log(ta + '\n' + '-'.repeat(60) + '\n' + tc);
    await done(P, 'resize');
  });

  await run('entrance', async () => {
    // a stroke while the water is still beading up at the entrance: both in one program, then the wipe's, then the
    // everyday one. On a desk (a pointer that hovers and is fine: a mouse) the beading starts on the program with the
    // wipe in it, ahead of the cursor; a phone starts on the beading's own and the other is built under the finger
    const asks = (X) => X.page.evaluate(() => window.__clock.asks.map((a) => a.at + ' ms ' + a.defs));
    for (const size of ['desk', 'phone']) {
      const desk = size === 'desk', kind = desk ? 'mouse' : 'touch';
      const P = await bare({ size, noadapt: desk }, { entrance: true }, true);
      await ticks(P, 20); const d0 = await defs(P);
      await stroke(P, 'across', kind); await ticks(P, 6);
      const d1 = await defs(P);
      await ticks(P, 30); await stroke(P, 'slant', kind); await ticks(P, 40);
      await stroke(P, 'down', kind); await ticks(P, 25);
      const d2 = await defs(P);
      await ticks(P, 150);
      const d3 = await defs(P);
      say(/BEAD/.test(d0) && /WIPE/.test(d0) === desk && /BEAD/.test(d1) && /WIPE/.test(d1) && !/BEAD/.test(d2) && /WIPE/.test(d2) && !/BEAD|WIPE/.test(d3), size + ', programs: ' + [d0, d1, d2, d3].join('  ->  '));
      if (!desk) console.log('      (a phone builds the program with both under the finger, as before: asked for ' + (await asks(P)).slice(0, 3).join(', ') + ')');
      await done(P, 'entrance');
    }
    // On a desk a cursor that moves 0.8 s in builds nothing: from its first picture to the beading's end (11.5 s) the
    // hero draws with the program it started on, and asks for the same programs at the same moments as its twin that
    // nobody touches (only the two every first visit asks for ahead of their need, at BEAD.spare: the everyday one
    // and the wipe's). No map is sent while nothing is wiped: one clear map with the first picture, none after.
    const P = await bare({}, { entrance: true }, true), Q = await bare({}, { entrance: true }, true);
    await ticks(P, 8); await ticks(Q, 8);
    const sentOf = (m) => (m ? m.sent : 0), sentQ0 = sentOf(await map(Q));
    const used = new Set([await defs(P)]);
    await stroke(P, 'across');
    for (let i = 0; i < 21; i++) { await ticks(P, 5); await ticks(Q, 5); used.add(await defs(P)); }   // to 11.3 s
    const pa = await asks(P), qa = await asks(Q), mp = await map(P), mq = await map(Q), first = [...used][0];
    say(used.size === 1 && /BEAD WIPE/.test(first) && !!mp && mp.wiped > 0, 'desk, a cursor across the hero 0.8 s in: taken (' + (mp ? mp.wiped : 0) + ' texels wiped) and drawn by the program the hero started on, to 11.3 s: ' + [...used].join(' | '));
    say(pa.length === 3 && pa.join() === qa.join() && /^0 ms /.test(pa[0]) && pa.slice(1).every((a) => parseInt(a, 10) >= 6900 && !/BEAD/.test(a)), 'and it built nothing: programs asked for ' + pa.join(', ') + ' (the untouched twin: ' + qa.join(', ') + ')');
    say(sentQ0 === 1 && sentOf(mq) === 1 && mq.wiped === 0 && mq.note === 0, 'the untouched twin sent its clear map once, with the first picture, and never again (' + sentQ0 + ' by 0.8 s, ' + sentOf(mq) + ' by 11.3 s)');
    await done(P, 'entrance'); await Q.ctx.close();
  });

  await run('fallback', async () => {
    // A program that cannot be built does not cost the visitor the hero: setup() steps down to the next plainer one.
    // Made to fail here: every fragment whose #define line matches is handed over with a line that is no GLSL.
    const go = async (size, fail, more) => {
      const P = await open(browser, { kind: 'bare', site: 'work', size, theme: 'dark', noadapt: size === 'desk', fail });
      P.r = await P.page.evaluate((op) => {
        const out = { threw: null, started: false, plan: false };
        try { const h = window.AlchemistHero.start(document.getElementById('heroGl'), op); out.started = !!h; out.plan = !!(h && h.enter(innerHeight * 0.42, innerWidth * 0.8)); } catch (e) { out.threw = String(e).split('\n')[0].slice(0, 70); }
        return out;
      }, Object.assign({ scene: 'beads', time: 12, entrance: true, scale: 0.2 }, more));
      await P.settle();
      return P;
    };
    const look = (P) => P.page.evaluate(() => ({ frames: window.__frames || 0, d: window.__clock.defines(document.getElementById('heroGl')), heard: window.__clock.heard.filter((x) => x.on === 'hero' && !x.gone).length, canvas: window.__clock.heard.filter((x) => x.on === 'canvas' && !x.gone).length, asks: window.__clock.asks.map((a) => a.defs + (a.broken ? ' (fails)' : '')), map: window.__clock.map() }));
    // the first program on a desk (the beading's with the wipe in it): the beading still plays, on its own program,
    // and the wipe is still tried when a cursor wants it (it fails again here, and the hero then does without)
    let P = await go('desk', '^FLOW MERGE BEAD WIPE$');
    await ticks(P, 12); let a = await look(P);
    await stroke(P, 'across'); await ticks(P, 8); let b = await look(P);
    await ticks(P, 110); let c = await look(P);
    say(P.r.started && P.r.plan && !P.r.threw && a.d === 'FLOW MERGE BEAD' && a.frames === 12 && a.heard === 6 && b.d === 'FLOW MERGE BEAD' && b.frames === 20 && c.d === 'FLOW MERGE' && c.frames === 130, 'desk, the program with the beading and the wipe fails: started on ' + a.d + ', the light\'s entrance planned, ' + a.heard + ' listeners; a stroke asks for it again, it fails, the hero draws on (' + b.frames + ' pictures in 20 steps); after the beading ' + c.d + '; asked: ' + c.asks.join(', '));
    await done(P, 'fallback');
    // every program with the beading in it: the paint opens beaded, the light's entrance still plays, the wipe is kept
    for (const size of ['desk', 'phone']) {
      P = await go(size, 'BEAD');
      await ticks(P, 25); a = await look(P);
      await stroke(P, 'across', size === 'phone' ? 'touch' : 'mouse'); await ticks(P, 8); b = await look(P);
      say(P.r.started && P.r.plan && !/BEAD|WIPE/.test(a.d) && /MERGE/.test(a.d) && a.frames === 25 && a.heard === 6 && /MERGE WIPE/.test(b.d) && b.map && b.map.wiped > 0, size + ', every program with the beading fails: started on ' + a.d + ' (every drop there from the first picture), the light\'s entrance planned, and the wipe works (' + b.d + ', ' + (b.map ? b.map.wiped : 0) + ' texels); asked: ' + b.asks.join(', '));
      await done(P, 'fallback');
    }
    // every program with the pairs in it: the hero runs without them
    P = await go('desk', 'MERGE');
    await ticks(P, 25); a = await look(P);
    await stroke(P, 'across'); await ticks(P, 8); b = await look(P);
    say(P.r.started && a.d === 'FLOW' && a.frames === 25 && b.d === 'FLOW WIPE', 'desk, every program with the pairs fails: started on ' + a.d + ', then ' + b.d + ' under a stroke; asked: ' + b.asks.join(', '));
    await done(P, 'fallback');
    // nothing can be built: start() throws, as it always has, and leaves nothing behind
    P = await go('desk', 'FLOW');
    a = await look(P);
    say(!!P.r.threw && !P.r.started && a.heard === 0 && a.canvas === 0, 'desk, every program fails: start() throws (' + P.r.threw + '), with ' + a.heard + ' listeners left on the hero\'s section and ' + a.canvas + ' on its canvas; asked: ' + a.asks.join(', '));
    await P.ctx.close();
    // and with nothing made to fail, nothing is given up
    P = await go('desk', null);
    await ticks(P, 5); a = await look(P);
    say(P.r.started && P.r.plan && a.d === 'FLOW MERGE BEAD WIPE' && a.asks.length === 1 && a.heard === 6 && a.canvas === 2, 'desk, nothing failing: one program asked for (' + a.asks.join(', ') + '), ' + a.heard + ' listeners on the section, ' + a.canvas + ' on the canvas');
    await done(P, 'fallback');
  });

  await run('fingers', async () => {
    // two fingers: two paths, nothing drawn between them; a pen wipes as a cursor does
    const P = await bare({ size: 'phone', noadapt: false });
    await ticks(P, 22);
    await stroke(P, [[0.15, 0.25], [0.45, 0.25]], 'touch', 1, true); await stroke(P, [[0.55, 0.60], [0.85, 0.60]], 'touch', 2, true);
    await stroke(P, [[0.45, 0.25], [0.60, 0.25]], 'touch', 1); await stroke(P, [[0.85, 0.60], [0.90, 0.60]], 'touch', 2);
    await ticks(P, 5);
    const t = await P.page.evaluate(() => window.__clock.mapText());
    const rows = t.split('\n'), mid = rows.slice(Math.round(rows.length * 0.38), Math.round(rows.length * 0.48)).join('');
    say(/#/.test(t) && !/[#o:.]/.test(mid), 'two fingers leave two paths and no stroke between them');
    if (E.SHOW === '1') console.log(t);
    const a = await map(P);
    await stroke(P, [[0.2, 0.8], [0.8, 0.85]], 'pen'); await ticks(P, 2);
    say((await map(P)).wiped > a.wiped, 'a pen wipes too');
    await done(P, 'fingers');
  });

  await run('scroll', async () => {
    // rule R4: a finger that scrolls the page scrolls it as far as on the baseline (real touch input through the
    // browser's own gesture handling, three runs each), and the hero has wiped where the finger landed
    const go = async (site, kind) => {
      const P = await open(browser, { kind, site, size: 'phone', theme: 'dark', noadapt: false, met: kind === 'home', heroOver: kind === 'home' ? { scene: 'beads', time: 12 } : null });
      if (kind === 'bare') await P.start({ scene: 'beads', time: 12, entrance: false }, false);
      await P.settle();
      for (let i = 0; i < 22; i++) await P.tick(100);
      const play = player(P, 'touch-scroll');
      const ys = [];
      for (let t = 700; t <= 1700; t += 50) { await play(t, 3); await P.tick(50); ys.push(Math.round(await P.page.evaluate(() => window.scrollY))); }
      const r = { y: ys[ys.length - 1], ys, map: await P.page.evaluate(() => window.__clock.map()), never: await P.page.evaluate(() => window.__clock.never), d: await P.page.evaluate(() => window.__clock.defines(document.getElementById('heroGl'))) };
      await P.ctx.close();
      return r;
    };
    for (const kind of ['bare', 'home']) {
      const base = [], work = [];
      for (let i = 0; i < 3; i++) { base.push(await go('base', kind)); work.push(await go('work', kind)); }
      const by = base.map((r) => r.y), wy = work.map((r) => r.y);
      const lo = Math.min(...by), hi = Math.max(...by);
      say(wy.every((y) => y >= lo - 4 && y <= hi + 4) && lo > 200, (kind === 'home' ? 'the real Home page' : 'the hero alone') + ': a 380 px finger drag scrolls the page to ' + by.join(', ') + ' px on the baseline and ' + wy.join(', ') + ' px on this tree');
      console.log('      scrollY every 50 ms, baseline: ' + base[0].ys.join(' ') + '\n      scrollY every 50 ms, this tree: ' + work[0].ys.join(' '));
      say(work.every((r) => r.map && r.map.wiped > 0), 'and the hero wiped where the finger landed (' + work.map((r) => r.map ? r.map.wiped : 0).join(', ') + ' texels; program ' + work[0].d + ')');
      // (the page's own scripts may scroll, on both copies alike: the hero adds no call of its own)
      say(work.every((r, i) => r.never.preventDefault === base[i].never.preventDefault && r.never.scrollTo === base[i].never.scrollTo), 'with no preventDefault and no scripted scroll of the hero\'s (' + JSON.stringify(work[0].never) + ', the baseline\'s ' + JSON.stringify(base[0].never) + ')');
    }
  });

  await browser.close();
  console.log(bad ? bad + ' CHECK(S) FAILED' : 'all the wipe\'s checks passed');
  process.exitCode = bad ? 1 : 0;
}

// ---------------------------------------------------------------- merge: the merge's rules, by test
// node drops.js merge   ONLY=name runs one check. The pages are served this tree's hero-gl.js with MERGE's share set for
// the run (0: no pair anywhere; 1: every running drop a pair, so whatever a pair can do wrong shows somewhere).
async function mergeChecks() {
  await serve('work'); await serve('base');
  const browser = await chromium.launch({ args: GL_ARGS });
  const only = E.ONLY || '';
  let bad = 0;
  const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) bad++; };
  const bare = async (o, opts, enter, over) => { const P = await open(browser, Object.assign({ kind: 'bare', site: 'work', size: 'desk', theme: 'dark', noadapt: true, patch: over ? heroPatch(over) : null }, o)); const info = await P.start(Object.assign({ scene: 'beads', time: 12, entrance: false }, opts), !!enter); await P.settle(); P.info = info; return P; };
  const defs = (P) => P.page.evaluate(() => window.__clock.defines(document.getElementById('heroGl')));
  const stroke = (P, name, kind, id) => P.page.evaluate(([pts, k, i]) => window.__clock.stroke(pts, k, i), [STROKES[name] || name, kind || 'mouse', id || 0]);
  const ticks = async (P, n, ms, how) => { let out = null; for (let i = 0; i < n; i++) out = await P.tick(ms || 100, i === n - 1 ? how : null); return out; };
  const errs = async (P, name) => { const e = P.errs.concat(await P.page.evaluate(() => window.__clock.errs.slice(0, 3))); if (e.length) say(false, name + ': page errors (' + e.join(' | ') + ')'); };
  const run = async (name, f) => { if (only && only !== name) return; console.log('-- ' + name); await f(); };
  const SCREENS = [['desk', 'dark', 'beads'], ['phone', 'dark', 'beads'], ['desk', 'light', 'beads'], ['phone', 'light', 'gloss']];

  await run('off', async () => {
    // opts.merge false: the program is the baseline's and so is the picture
    for (const size of ['desk', 'phone']) {
      const P = await bare({ size, noadapt: size === 'desk' }, { merge: false }), B = await bare({ size, noadapt: size === 'desk', site: 'base' });
      let same = 0;
      for (const n of [5, 20, 30, 40]) { const a = await ticks(P, n, 100, 'hash'), b = await ticks(B, n, 100, 'hash'); if (a === b) same++; }
      const d = await defs(P), d0 = await defs(B);
      say(d === d0 && same === 4, size + ', merge: false: program ' + d + ' (the baseline\'s: ' + d0 + '), ' + same + ' of 4 pictures the baseline\'s, pixel for pixel');
      await errs(P, 'off'); await P.ctx.close(); await B.ctx.close();
    }
  });

  await run('lone', async () => {
    // a drop that is not one of a pair runs exactly as it always has: with the pairs compiled in and none chosen
    // (share 0), every picture is that of the hero with merge: false, through the entrance's beading and a wipe
    for (const [size, theme, scene] of SCREENS) {
      const o = { size, theme, noadapt: size === 'desk' };
      const P = await bare(o, { scene, entrance: true }, true, { tune: { share: 0 } }), Q = await bare(o, { scene, entrance: true, merge: false }, true);
      let same = 0, n = 0;
      const both = async (f) => { await f(P); await f(Q); };
      for (const step of [8, 12, 15, 20, 30, 30, 20, 30, 40]) {
        const a = await ticks(P, step, 100, 'hash'), b = await ticks(Q, step, 100, 'hash');
        n++; if (a === b) same++;
        if (n === 3) await both((X) => stroke(X, 'slant', size === 'phone' ? 'touch' : 'mouse'));
        if (n === 6) await both((X) => stroke(X, 'across', size === 'phone' ? 'touch' : 'mouse', 1));
      }
      say(same === n && /MERGE/.test(await defs(P)) && !/MERGE/.test(await defs(Q)), size + ' ' + theme + ' ' + scene + ': ' + same + ' of ' + n + ' pictures the same with the pairs compiled in (none chosen) and without (' + (await defs(P)) + ' / ' + (await defs(Q)) + '; the entrance, two strokes, 20 s)');
      await errs(P, 'lone'); await P.ctx.close(); await Q.ctx.close();
    }
  });

  await run('programs', async () => {
    // every program of the live hero carries the pairs; a still and a hero whose drops do not run far enough have none
    const P = await bare({}, { entrance: true }, true);
    await ticks(P, 10); const d0 = await defs(P);
    await stroke(P, 'across'); await ticks(P, 8); const d1 = await defs(P);
    await ticks(P, 110); const d2 = await defs(P);
    await ticks(P, 140); const d3 = await defs(P);
    say([d0, d1, d2, d3].every((d) => /FLOW MERGE/.test(d)) && /BEAD/.test(d0) && /BEAD WIPE/.test(d1) && /WIPE/.test(d2) && !/BEAD/.test(d2) && !/BEAD|WIPE/.test(d3), 'programs: ' + [d0, d1, d2, d3].join('  ->  '));
    await errs(P, 'programs'); await P.ctx.close();
    for (const [what, o, opts] of [['a still (reduced motion)', { reduce: true }, { still: true }], ['drops that travel 1.2 cells', {}, { flow: [1.2, 1, 0.12] }], ['merge: false', {}, { merge: false }]]) {
      const Q = await bare(o, opts);
      await ticks(Q, 3);
      const d = await defs(Q);
      say(!/MERGE/.test(d), what + ': program ' + d);
      await Q.ctx.close();
    }
  });

  await run('reach', async () => {
    // no drop of a pair is ever cut by the edge of the search for the nearest drop: with every running drop a pair,
    // the pictures are the same when the search looks a cell further each way
    for (const [size, theme, scene] of SCREENS.slice(0, 3)) {
      const o = { size, theme, noadapt: size === 'desk' };
      const P = await bare(o, { scene }, false, { tune: { share: 1 } }), Q = await bare(o, { scene }, false, { tune: { share: 1 }, wide: true });
      let same = 0, n = 0;
      for (let i = 0; i < 14; i++) { const a = await ticks(P, 9, 100, 'hash'), b = await ticks(Q, 9, 100, 'hash'); n++; if (a === b) same++; }
      say(same === n, size + ' ' + theme + ' ' + scene + ': ' + same + ' of ' + n + ' pictures the same with a wider search (every running drop a pair, 12.6 s)');
      await errs(Q, 'reach'); await P.ctx.close(); await Q.ctx.close();
    }
    // (the check can see a cut: the same with pairs that travel half a cell too far)
    const P = await bare({}, {}, false, { tune: { share: 1, low: -3 } }), Q = await bare({}, {}, false, { tune: { share: 1, low: -3 }, wide: true });
    let diff = 0;
    for (let i = 0; i < 14; i++) { const a = await ticks(P, 9, 100, 'hash'), b = await ticks(Q, 9, 100, 'hash'); if (a !== b) diff++; }
    say(diff > 0, 'and the check sees a cut when there is one: with the runner never lifted, ' + diff + ' of 14 pictures differ');
    await P.ctx.close(); await Q.ctx.close();
  });

  await run('notes', async () => {
    // the wipe's note reaches far enough for a pair (its runner beads up well above the lower drop's place): with
    // every running drop a pair, the same strokes give the same pictures with every look-up made
    for (const [size, theme, scene] of SCREENS) {
      const o = { size, theme, noadapt: size === 'desk' }, kind = size === 'phone' ? 'touch' : 'mouse';
      const P = await bare(o, { scene }, false, { tune: { share: 1 } }), Q = await bare(o, { scene }, false, { tune: { share: 1 }, notes: true });
      let same = 0, n = 0;
      const both = async (f) => { await f(P); await f(Q); };
      await both((X) => ticks(X, 22));
      await both((X) => stroke(X, 'slant', kind));
      for (const step of [3, 6, 8, 10, 15, 20, 25, 25]) {
        const a = await ticks(P, step, 100, 'hash'), b = await ticks(Q, step, 100, 'hash');
        n++; if (a === b) same++;
        if (n === 2) await both((X) => stroke(X, 'down', kind, 1));
        if (n === 4) await both((X) => stroke(X, 'across', kind, 2));
      }
      say(same === n, size + ' ' + theme + ' ' + scene + ': ' + same + ' of ' + n + ' pictures the same with and without the notes (every running drop a pair, three strokes, 11 s)');
      await errs(Q, 'notes'); await P.ctx.close(); await Q.ctx.close();
    }
  });

  await run('whole', async () => {
    // to the wipe a pair is one thing: after a stroke each pair is gone whole, kept whole, or smaller as one, never
    // one drop of it without the other, at every moment up to its next life. Two pages, one wiped, one not; every
    // pixel of a pair's drop carries the pair's number and which of the two it is, and the pixels are counted.
    for (const [size, kind, apart] of [['desk', 'mouse', false], ['phone', 'touch', false], ['desk', 'mouse', true]]) {
      const o = { size, noadapt: size === 'desk' };
      const P = await bare(o, {}, false, { tune: { share: 0.5 }, ids: true, apart }), Q = await bare(o, {}, false, { tune: { share: 0.5 }, ids: true });
      const tally = { gone: 0, kept: 0, smaller: 0, split: 0, seen: 0 }, splits = [];
      const census = async (label) => {
        const a = await P.tick(100, 'pairs'), b = await Q.tick(100, 'pairs');
        for (const key of Object.keys(b)) {
          const q = b[key], p = a[key] || [0, 0, 0];
          if (q[0] < 40 || q[1] < 40) continue;                        // (both drops of the pair well in sight where nothing was wiped)
          // (how much of each is left; no more than all of it: a wiped neighbour that lay over one of them uncovers it)
          const r0 = Math.min(1, p[0] / q[0]), r1 = Math.min(1, p[1] / q[1]);
          tally.seen++;
          if (Math.abs(r0 - r1) > 0.34) { tally.split++; splits.push(label + ' pair ' + key + ': runner ' + p[0] + '/' + q[0] + ', lower ' + p[1] + '/' + q[1]); }
          else if (r0 < 0.05 && r1 < 0.05) tally.gone++;
          else if (r0 > 0.9 && r1 > 0.9) tally.kept++;
          else tally.smaller++;
        }
      };
      await ticks(P, 25); await ticks(Q, 25);
      let t = 2.5;
      for (const [name, id] of [['across', 0], ['slant', 1], ['down', 2], ['fifth', 3]]) {
        await stroke(P, name, kind, id);
        for (const step of [1, 2, 3, 4, 5, 6, 8, 10]) { await ticks(P, step - 1); await ticks(Q, step - 1); t += step / 10; await census((Math.round(t * 10) / 10) + ' s'); }
      }
      if (apart) say(tally.split > 0, 'and the check sees a pair that is not whole: with each drop judged alone, ' + tally.split + ' of ' + tally.seen + ' looks find one drop missing (' + splits.slice(0, 2).join('; ') + ')');
      else say(tally.split === 0 && tally.gone > 5 && tally.kept > 5, size + ': four strokes over 16 s, ' + tally.seen + ' looks at a pair still two: ' + tally.gone + ' gone whole, ' + tally.kept + ' kept whole, ' + tally.smaller + ' smaller as one, ' + tally.split + ' with one drop missing' + (splits.length ? ' (' + splits.slice(0, 6).join('; ') + ')' : ''));
      await errs(P, 'whole'); await P.ctx.close(); await Q.ctx.close();
    }
  });

  await browser.close();
  console.log(bad ? bad + ' CHECK(S) FAILED' : 'all the merge\'s checks passed');
  process.exitCode = bad ? 1 : 0;
}

// ---------------------------------------------------------------- tour: the real Home page, end to end
// node drops.js tour   A first visit, on the stepped clock, 100 ms a step (the hero's own clocks move 100 ms a picture
// at most): the intro (7 s), 20 s of nothing (the drops that join), a wipe, a scroll away while the path is coming
// back and up again, a second wipe with the menu opened over it and closed, another page and Home met again with a
// third wipe. It prints ok / FAIL for what must hold on the way and writes a contact sheet a part (OUT/TAG-part.png).
// env: SIZE VIEW THEME SCENE SITE NOADAPT TAG as bare/home; PARTS=intro,idle,wipe,away,menu,again (default: all;
// what a part needs before it is still played, unshot); LEAVE=ms goes to another page that early in the intro
// instead (the beading is left half done) and comes back 4 s later.
async function tour() {
  const o = runOpts('home'), scene = o.scene || 'beads';
  const tag = E.TAG || ['tour', o.site, o.size + (E.VIEW ? E.VIEW : ''), o.theme, scene].join('-');
  const parts = (E.PARTS || 'intro,idle,wipe,away,menu,again').split(',');
  await serve(o.site);
  const dir = path.join(OUT, tag);
  fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true });
  const browser = await chromium.launch({ headless: E.HEADED !== '1', args: GL_ARGS });
  const P = await open(browser, Object.assign({}, o, { heroOver: { scene } }));
  await P.settle();
  let bad = 0, t = 0;
  const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) bad++; };
  const phone = o.size === 'phone', kind = phone ? 'touch' : 'mouse';
  const groups = {};
  const shot = async (group) => {
    const g = groups[group] || (groups[group] = { files: [], labels: [] }), f = path.join(dir, group + '-' + String(g.files.length).padStart(3, '0') + '.png');
    await P.page.screenshot({ path: f });
    g.files.push(f); g.labels.push((t / 1000).toFixed(2) + ' s');
  };
  // time passes: `step` ms a picture, a shot of the page every `every` ms into `group`, `before(t)` ahead of each step
  const pass = async (ms, opt) => {
    const step = (opt && opt.step) || 100, every = opt && opt.every, group = opt && opt.group;
    for (let u = 0; u < ms - 1e-6; u += step) {
      if (opt && opt.before) await opt.before(t + step);
      await P.tick(step); t += step;
      if (group && every && Math.round(u + step) % every < step - 1e-6) await shot(group);
    }
  };
  const state = () => P.page.evaluate(() => { const c = document.getElementById('heroGl'), C = window.__clock; return { frames: window.__frames || 0, defs: C.defines(c), map: C.map(), left: C.map(0.1, 0.3), y: Math.round(window.scrollY), met: document.querySelector('.hero').classList.contains('met'), lit: c.classList.contains('lit'), skipped: !!window.__skipped, canvas: c.width + 'x' + c.height, errs: C.errs.slice(0, 3) }; });
  const grab = async (name, ms) => { const f = path.join(dir, name + '.png'); fs.writeFileSync(f, png(await P.tick(ms || 1000 / 30, 'png'))); t += ms || 1000 / 30; return f; };
  // a stroke across the hero now, over `ms`: an S for a cursor, a shallow arc for a finger
  const wipe = async (ms, group, y0) => {
    const path0 = curve(0, ms, 24, (u) => (phone ? [0.10 + 0.80 * u, (y0 || 0.36) + 0.05 * Math.sin(u * Math.PI)] : [0.10 + 0.80 * u, (y0 || 0.44) + 0.15 * Math.sin(u * Math.PI * 2)]));
    INPUTS['tour-' + t] = { kind, pts: path0.concat(phone ? [[ms + 60, path0[24][1], path0[24][2]]] : []) };
    const play = player(P, 'tour-' + t, t);
    await pass(ms + 100, { step: 50, every: 250, group, before: (at) => play(at, 3) });
  };
  // the page scrolled by a visitor: a wheel on a desk, a finger's drags on a phone (real gestures: the browser scrolls)
  const scrollBy = async (dy) => {
    if (!phone) { await P.page.mouse.wheel(0, dy); await P.page.waitForTimeout(250); await P.tick(50); t += 50; return; }   // (the cursor rests where its stroke ended)
    const x = Math.round(P.vw / 2), a = Math.round(P.vh * (dy > 0 ? 0.78 : 0.22)), b = Math.round(P.vh * (dy > 0 ? 0.22 : 0.78));
    const touch = (type, y) => P.cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y == null ? [] : [{ x, y, id: 0 }] });
    await touch('touchStart', a);
    for (let i = 1; i <= 8; i++) { await touch('touchMove', Math.round(a + (b - a) * i / 8)); await P.page.waitForTimeout(16); await P.tick(25); t += 25; }
    await touch('touchMove', b); await P.page.waitForTimeout(60);
    await touch('touchEnd'); await P.page.waitForTimeout(200); await P.tick(50); t += 50;
  };
  const scrollTo = async (down) => {
    for (let i = 0; i < 14; i++) {
      const y = (await state()).y;
      if (down ? y > P.vh * 1.25 : y < 1) break;
      await scrollBy(down ? Math.round(P.vh * 0.5) : -Math.round(P.vh * 0.5));
    }
    await P.page.waitForTimeout(350);   // (the hero's observer answers in real time)
  };

  const s0 = await state();
  console.log(tag + ': Home, ' + o.size + ' ' + P.vw + 'x' + P.vh + ', ' + o.theme + ', ' + scene + ', canvas ' + s0.canvas + ', program ' + s0.defs);
  say(/BEAD/.test(s0.defs) && /WIPE/.test(s0.defs) === !phone, 'a first visit starts with the beading\'s program' + (phone ? ' (a phone: without the wipe)' : ' (a desk: with the wipe in it, ahead of the cursor)'));

  if (E.LEAVE) {
    // another page in the middle of the intro, Home again 4 s later: the beading goes on from where it was left
    await pass(+E.LEAVE, { every: 500, group: 'leave' });
    const a = await state();
    await P.page.evaluate(() => { location.hash = '#services'; });
    await P.page.waitForTimeout(400);
    await pass(4000); await P.page.waitForTimeout(300);
    const b = await state();
    await shot('leave');
    await P.page.evaluate(() => { location.hash = '#home'; });
    await P.page.waitForTimeout(400);
    await pass(1500, { step: 50 }); await P.page.waitForTimeout(300);
    const c = await state();
    say(b.frames - a.frames <= 12, 'away on Services for 4 s: the hero drew ' + (b.frames - a.frames) + ' pictures (the page change\'s own; none once it is hidden)');
    say(c.met && c.frames > b.frames, 'Home again: the hero is met (.hero.met ' + c.met + '), drawing again, program ' + c.defs);
    await pass(2000, { every: 250, group: 'leave' });
    await wipe(phone ? 900 : 1400, 'leave');
    const d = await state();
    say(d.map && d.map.wiped > 0, 'and a wipe is taken there (' + (d.map ? d.map.wiped : 0) + ' texels, program ' + d.defs + ')');
    await pass(7000, { every: 500, group: 'leave' });
    const e = await state();
    say(!/BEAD/.test(e.defs), 'the beading ends in its own time: program ' + e.defs + ' at ' + (t / 1000).toFixed(1) + ' s');
  } else {
    // 1. the intro
    await pass(7000, { every: 250, group: parts.includes('intro') ? 'intro' : null });
    const s1 = await state();
    say(s1.lit && !s1.skipped && /BEAD/.test(s1.defs), 'the intro: ' + s1.frames + ' pictures, the canvas shown, the bar\'s entrance played, program ' + s1.defs);
    // 2. nothing happens for 20 s (the beading ends at 11.5 s; now and then two running drops join)
    await pass(20000, { every: 1000, group: parts.includes('idle') ? 'idle' : null });
    const s2 = await state();
    say(!/BEAD|WIPE/.test(s2.defs) && /MERGE/.test(s2.defs), 'after 27 s: program ' + s2.defs + ' (the everyday one), ' + s2.frames + ' pictures');
    if (parts.includes('wipe') || parts.includes('away')) {
      // 3. a wipe, and 3 s of the beads coming back
      await wipe(phone ? 900 : 1500, 'wipe');
      await pass(3000, { every: 250, group: 'wipe' });
      const s3 = await state();
      say(/WIPE/.test(s3.defs) && s3.map && s3.map.wiped > 0 && s3.y === 0, 'a ' + (phone ? 'finger' : 'cursor') + ' across the hero: ' + (s3.map ? s3.map.wiped : 0) + ' texels wiped, program ' + s3.defs + ', the page did not move (scrollY ' + s3.y + ')');
      if (parts.includes('away')) {
        // 4. scrolled away while the path is coming back, 5 s below, and up again: it goes on from where it was
        const a1 = await grab('away-a1'), a2 = await grab('away-a2');
        const before = await state();
        await scrollTo(true);
        const gone = await state();
        await pass(5000);
        const below = await state();
        await shot('away');
        say(gone.y > P.vh && below.frames === gone.frames, 'scrolled to ' + gone.y + ' px: no picture is drawn while the hero is off the screen (' + (below.frames - gone.frames) + ' in 5 s)');
        await scrollTo(false);
        const r1 = await grab('away-r1'), r2 = await grab('away-r2'), r3 = await grab('away-r3');
        const back = await state();
        await shot('away');
        const d0 = mae(a1, a2), d1 = mae(r1, r2), d2 = mae(r2, r3), jump = mae(a2, r1);
        // (read in the left of the map, where neither the wheel nor the scrolling finger lands; the pictures drawn on the way out and back count)
        say(back.y === 0 && back.left && before.left && before.left.maxR > 0 && before.left.maxR - back.left.maxR <= 45 && back.left.maxR <= before.left.maxR, 'back at the top: the path is where it was left (r ' + before.left.maxR + ' before, ' + (below.left ? below.left.maxR : '-') + ' below, ' + (back.left ? back.left.maxR : '-') + ' after ' + (back.frames - before.frames) + ' pictures on the way; the 5 s away would be 193 steps more), ' + (back.map.wiped - before.map.wiped > 0 ? 'and the ' + (phone ? 'scrolling finger' : 'wheel under the resting cursor') + ' wiped ' + (back.map.wiped - before.map.wiped) + ' texels more' : 'and the wheel under the resting cursor wiped nothing'));
        say(d1 < d0 * 2 + 0.3 && d2 < d0 * 2 + 0.3, 'and nothing pops once it is seen again: a picture differs from the next by ' + d1.toFixed(2) + ' and ' + d2.toFixed(2) + ' (before leaving: ' + d0.toFixed(2) + '; across the absence: ' + jump.toFixed(2) + ', mean of 255)');
        await pass(3000, { every: 500, group: 'away' });
      }
    }
    if (parts.includes('menu')) {
      // 5. a wipe, the menu over it for 4 s, closed again
      await pass(4000);
      await wipe(phone ? 900 : 1500, 'menu', phone ? 0.5 : 0.5);
      await pass(1500, { every: 500, group: 'menu' });
      const m1 = await grab('menu-a1'), m2 = await grab('menu-a2');
      const a = await state();
      await P.page.click('#menuBtn');
      await pass(800, { step: 50 }); await shot('menu');
      const b = await state();
      await pass(4000);
      const c = await state();
      await shot('menu');
      await P.page.keyboard.press('Escape');
      await P.page.waitForTimeout(100);
      const n1 = await grab('menu-r1'), n2 = await grab('menu-r2');
      const d = await state();
      await pass(600, { step: 50 }); await shot('menu');
      say(c.frames === b.frames && b.frames - a.frames <= 2, 'the menu open for 4.8 s: the hero drew ' + (c.frames - a.frames) + ' pictures under it');
      say(a.map && d.map && a.map.maxR - d.map.maxR <= 6 && d.map.maxR <= a.map.maxR, 'closed again: the path is where it was (r ' + a.map.maxR + ' before, ' + d.map.maxR + ' after)');
      const d0 = mae(m1, m2), d1 = mae(n1, n2);
      say(d1 < d0 * 2 + 0.3, 'and nothing pops after it: a picture differs from the next by ' + d1.toFixed(2) + ' (before: ' + d0.toFixed(2) + ')');
      await pass(3000, { every: 500, group: 'menu' });
    }
    if (parts.includes('again')) {
      // 6. another page, and Home met again: the hero set, no intro, the drops there, a wipe taken
      await pass(9000);   // (past what the wipe's map remembers)
      const a = await state();
      await P.page.evaluate(() => { location.hash = '#services'; });
      await P.page.waitForTimeout(400);
      await pass(3000); await P.page.waitForTimeout(300);
      const b = await state();
      await shot('again');
      await P.page.evaluate(() => { location.hash = '#home'; });
      await P.page.waitForTimeout(400);
      await pass(1200, { step: 50 }); await P.page.waitForTimeout(300);
      await pass(300, { every: 100, group: 'again' });
      const c = await state();
      say(c.met && c.frames > b.frames && !/BEAD/.test(c.defs), 'Home met again after Services: .hero.met ' + c.met + ', drawing again (' + (c.frames - b.frames) + ' pictures), program ' + c.defs + ' (no beading)');
      await wipe(phone ? 900 : 1400, 'again');
      const d = await state();
      say(d.map && d.map.wiped > 0 && /WIPE/.test(d.defs), 'and a wipe is taken there (' + (d.map ? d.map.wiped : 0) + ' texels, program ' + d.defs + ')');
      await pass(3000, { every: 500, group: 'again' });
    }
  }
  const end = await state();
  const never = await P.page.evaluate(() => window.__clock.never);
  const errs = P.errs.concat(end.errs);
  say(!errs.length, 'no page errors, no console errors' + (errs.length ? ': ' + errs.join(' | ') : ''));
  const warns = [...new Set(P.warns)].filter((w) => !/ReadPixels/.test(w));   // (this script's own copies of the canvas stall the software GL: not the page's doing)
  say(!warns.some((w) => /WebGL|GL_|RENDER|shader|texture/i.test(w)), 'no WebGL warnings in the console' + (warns.length ? ' (' + warns.length + ' warning(s): ' + warns.slice(0, 3).join(' | ') + ')' : ''));
  console.log('      ' + (t / 1000).toFixed(1) + ' s of the page, ' + end.frames + ' hero pictures; preventDefault on input events ' + never.preventDefault + ', pointer captures ' + never.setPointerCapture + ', scripted scrolls ' + never.scrollTo + ' (the page\'s own: compare SITE=base)');
  for (const g of Object.keys(groups)) {
    const out = path.join(OUT, tag + '-' + g + '.png'), n = groups[g].files.length;
    if (sheet(groups[g].files, groups[g].labels, out, num(E.COLS, phone ? Math.min(n, 10) : Math.min(n, g === 'intro' ? 7 : 5)), num(E.THUMB, phone ? 190 : 420))) console.log('      sheet ' + out);
  }
  await browser.close();
  console.log(bad ? bad + ' CHECK(S) FAILED' : 'the tour passed');
  process.exitCode = bad ? 1 : 0;
}

// ---------------------------------------------------------------- equal: a change that must not change a pixel
// node drops.js equal   This tree's live hero against a copy of site/ as it was before a change (PREV_DIR, served on
// PREV_PORT): the same pictures, by hash, through the entrance's beading, strokes, the pairs that join (as shipped,
// and with every running drop a pair), merge: false and drops that travel 1.2 and 3 cells, on four screens. For a
// change to the shader's structure that is meant to leave every picture as it was. EQ_SCALE (0.4): the hero's
// resolution, low so the 60 pictures take minutes; ONLY=entrance|pairs|plain runs one part.
async function equal() {
  await serve('work'); await serve('prev');
  const browser = await chromium.launch({ args: GL_ARGS });
  const only = E.ONLY || '', scale = num(E.EQ_SCALE, 0.4);
  let bad = 0;
  const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) bad++; };
  const bare = async (site, o, opts, enter, over) => { const P = await open(browser, Object.assign({ kind: 'bare', site, size: 'desk', theme: 'dark', noadapt: true, patch: over ? heroPatch(over) : null }, o)); await P.start(Object.assign({ scene: 'beads', time: 12, entrance: false, scale }, opts), !!enter); await P.settle(); return P; };
  const defs = (P) => P.page.evaluate(() => window.__clock.defines(document.getElementById('heroGl')));
  const stroke = (P, name, kind, id) => P.page.evaluate(([pts, k, i]) => window.__clock.stroke(pts, k, i), [STROKES[name] || name, kind || 'mouse', id || 0]);
  const ticks = async (P, n, ms, how) => { let out = null; for (let i = 0; i < n; i++) out = await P.tick(ms || 100, i === n - 1 ? how : null); return out; };
  const SCREENS = [['desk', 'dark', 'beads'], ['phone', 'dark', 'beads'], ['desk', 'light', 'beads'], ['phone', 'light', 'gloss']];
  // two pages, the same steps and strokes: how many of the pictures are the same
  const pair = async (what, o, opts, enter, over, steps, strokes) => {
    const P = await bare('work', o, opts, enter, over), Q = await bare('prev', o, opts, enter, over), kind = o.size === 'phone' ? 'touch' : 'mouse';
    let same = 0, n = 0;
    const seen = new Set();
    for (const step of steps) {
      const a = await ticks(P, step, 100, 'hash'), b = await ticks(Q, step, 100, 'hash');
      n++; if (a === b) same++;
      seen.add(await defs(P));
      if (strokes[n]) { await stroke(P, strokes[n], kind, n); await stroke(Q, strokes[n], kind, n); }
    }
    const e = P.errs.concat(Q.errs, await P.page.evaluate(() => window.__clock.errs.slice(0, 3)));
    say(same === n && !e.length, what + ': ' + same + ' of ' + n + ' pictures the same (programs: ' + [...seen].join(' | ') + ')' + (e.length ? ' ERRORS ' + e.join(' | ') : ''));
    await P.ctx.close(); await Q.ctx.close();
  };
  for (const [size, theme, scene] of SCREENS) {
    const o = { size, theme, noadapt: size === 'desk' }, name = size + ' ' + theme + ' ' + scene;
    if (!only || only === 'entrance') await pair(name + ', the entrance and two strokes, 20 s', o, { scene, entrance: true }, true, null, [5, 10, 15, 20, 30, 30, 20, 30, 40], { 2: 'slant', 5: 'across' });
    if (!only || only === 'pairs') await pair(name + ', every running drop a pair, two strokes, 11 s', o, { scene }, false, { tune: { share: 1 } }, [10, 12, 15, 20, 25, 30], { 1: 'down', 3: 'fifth' });
  }
  if (!only || only === 'plain') {
    for (const size of ['desk', 'phone']) await pair(size + ', merge: false, one stroke', { size, noadapt: size === 'desk' }, { merge: false }, false, null, [10, 15, 30], { 1: 'slant' });
    await pair('desk, drops that travel 1.2 cells (no pairs)', {}, { flow: [1.2, 1, 0.12] }, false, null, [10, 30, 40], { 1: 'down' });
    await pair('desk, drops that travel 3 cells, every one a pair', {}, { flow: [3, 1, 0.12] }, false, { tune: { share: 1 } }, [10, 30, 40], { 1: 'across' });
    await pair('desk, no running drops at all', {}, { flow: [0, 0, 0] }, false, null, [10, 30], { 1: 'across' });
  }
  await browser.close();
  console.log(bad ? bad + ' CHECK(S) FAILED' : 'every picture is as it was');
  process.exitCode = bad ? 1 : 0;
}

// ---------------------------------------------------------------- plain: where none of the three may exist
// node drops.js plain   Rule R5 on the real Home page: without WebGL, and under reduced motion (the hero is one still),
// this tree's page is the untouched copy's to the pixel, on a desk and a phone, in both themes, with no listener of
// the wipe's on the hero and no page error.
async function plain() {
  await serve('work'); await serve('base');
  const dir = path.join(OUT, 'plain'); fs.mkdirSync(dir, { recursive: true });
  let bad = 0;
  const say = (ok, what) => { console.log((ok ? 'ok    ' : 'FAIL  ') + what); if (!ok) bad++; };
  for (const [what, args, reduce] of [['no WebGL', ['--disable-3d-apis'], false], ['reduced motion', GL_ARGS, true]]) {
    const browser = await chromium.launch({ args });
    for (const size of ['desk', 'phone']) for (const theme of ['dark', 'light']) {
      const got = {};
      for (const site of ['base', 'work']) {
        const P = await open(browser, { kind: 'home', site, size, theme, noadapt: false, reduce, heroOver: { scene: 'beads' } });
        await P.settle();
        for (let i = 0; i < 30; i++) await P.tick(100);
        const f = path.join(dir, [what.replace(/\W+/g, '-'), size, theme, site].join('-') + '.png');
        await P.page.screenshot({ path: f });
        got[site] = { f, sha: sha(fs.readFileSync(f)), errs: P.errs.concat(await P.page.evaluate(() => window.__clock.errs.slice(0, 3))),
          info: await P.page.evaluate(() => ({ hero: window.__hero === undefined ? 'not started' : window.__hero ? 'started' : 'null', opts: window.__heroOpts || null, cls: document.documentElement.className, heard: window.__clock.heard.filter((x) => x.on === 'hero').map((x) => x.type) })) };
        await P.ctx.close();
      }
      const w = got.work, b = got.base, wiped = w.info.heard.filter((t) => /^(pointer|touch|mouse)(move|leave|start|end|cancel)$/.test(t) && !b.info.heard.includes(t));
      say(w.sha === b.sha && !w.errs.length && !wiped.length, what + ', ' + size + ' ' + theme + ': Home is the untouched copy\'s picture (' + w.sha + (w.sha === b.sha ? '' : ' / ' + b.sha) + '), the hero ' + (reduce ? 'a still (' + JSON.stringify(w.info.opts) + ')' : 'not drawn (html.' + (w.info.cls.match(/no-webgl|no-hero-gl/) || ['?'])[0] + ')') + ', no listener of the wipe\'s' + (wiped.length ? ' BUT ' + wiped.join(', ') : '') + (w.errs.length ? ' ERRORS ' + w.errs.join(' | ') : ''));
    }
    await browser.close();
  }
  console.log(bad ? bad + ' CHECK(S) FAILED' : 'where none of the three may exist, the page is as it was');
  process.exitCode = bad ? 1 : 0;
}

// ---------------------------------------------------------------- diff: what a run changed
// node drops.js diff <TAG> <TAG2>   the same moments of two runs (say one with a stroke, one without) and, third in each
// row, their difference times GAIN (8): exactly the pixels the stroke changed. env: AT, CROP, THUMB, NAME as for sheet
function rediff() {
  const a = process.argv[3], b = process.argv[4], da = path.join(OUT, a || ''), db = path.join(OUT, b || '');
  if (!a || !b || !fs.existsSync(path.join(da, 'run.json')) || !fs.existsSync(path.join(db, 'run.json'))) throw new Error('diff: two runs in ' + OUT);
  const run = JSON.parse(fs.readFileSync(path.join(da, 'run.json'), 'utf8')), n = run.labels.length, f0 = run.first || 0;
  const pick = (E.AT || '1000').split(',').map((ms) => Math.min(n - 1 + f0, Math.max(f0, Math.round(+ms / run.step) - 1)));
  const tmp = path.join(OUT, '.diff'); fs.mkdirSync(tmp, { recursive: true });
  const files = [], labels = [];
  for (const i of pick) {
    const f = 'f-' + String(i).padStart(4, '0') + '.png', d = path.join(tmp, a + '-' + f);
    spawnSync('convert', [path.join(da, f), path.join(db, f), '-compose', 'difference', '-composite', '-evaluate', 'multiply', String(num(E.GAIN, 8)), d]);
    files.push(path.join(da, f), path.join(db, f), d); labels.push(run.labels[i - f0] + '  ' + a, b, 'difference x' + num(E.GAIN, 8));
  }
  const out = path.join(OUT, a + '-' + (E.NAME || 'diff') + '.png');
  if (sheet(files, labels, out, 3, num(E.THUMB, 0), E.CROP ? E.CROP.split(',').map(Number) : null)) console.log('sheet ' + out);
}

const mode = process.argv[2] || 'bare';
const modes = { bare: () => shoot('bare'), home: () => shoot('home'), same, stills, cost, sheet: async () => resheet(), inputs: async () => { for (const k of Object.keys(INPUTS)) { const p = INPUTS[k].pts, f = (v) => p[v][0] + 'ms@' + p[v][1].toFixed(2) + ',' + p[v][2].toFixed(2); console.log(k.padEnd(19) + INPUTS[k].kind + '  ' + (p.length > 6 ? f(0) + ' > (a curve of ' + p.length + ' points) > ' + f(p.length - 1) : p.map((q, i) => f(i)).join(' > '))); } },
  diff: async () => rediff(), wipe: wipeChecks, merge: mergeChecks, tour, equal, plain };
if (!modes[mode]) { console.log('modes: ' + Object.keys(modes).join(', ')); process.exit(2); }
modes[mode]().catch((e) => { console.error(e); process.exit(1); });
