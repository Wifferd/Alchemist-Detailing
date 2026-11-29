Mock-run scripts for the animation work (Nov 28, doc 60). Playwright (already installed in the cloud container), headless Chromium with software GL:

    python3 -m http.server 8080 --directory site &        # the preview server dies now and then: restart it
    node tools/qa/anim/rain.js          # hero drops over time. env: W H DPR TAG N GAP THEME=light CLIP=x,y,w,h (zoom crop)
    node tools/qa/anim/standard3.js     # The Alchemist Standard's gold drips close up. env: LEAD (ms before the first shot) N GAP TAG THEME W H
    node tools/qa/anim/lock.js          # the Reveal press: footer reachable, page locked while the wash plays, free after
    node tools/qa/anim/gold_look.js     # Home, Standard, Services, Booking in one gold look (THEME=light for cream)
    node tools/qa/anim/gold_light.js    # the same in cream, switching the theme after load

The scripts write PNGs to the session's scratchpad: change `OUT` at the top of each to a folder you can open. Software GL runs the
shader far below 60 fps, so a series of shots shows the loop, not its speed. Use `?noadapt` for full quality and `?project=test`.

## The hero's drops, frame by frame: `drops.js` (Nov 29)

For the three drop animations (the beading at the entrance, a finger or cursor through the drops, drops that merge). It replaces
the page's clock with one it steps itself (`performance.now`, `requestAnimationFrame`, `setTimeout`, `setInterval`, `Date.now`;
`Math.random` seeded; CSS animations and transitions paused and moved by the same steps), so every frame is the picture of an exact
moment however slow the machine is, two runs give the same pictures, and ffmpeg plays them back at true speed. It starts its own
preview servers when none answers: this tree on 8101, an untouched copy of the site on 8111 (`BASE_DIR`; make one with
`mkdir base && git archive HEAD site | tar -x -C base`).

    node tools/qa/anim/drops.js bare     # the hero alone (hero-gl.js, one canvas, AlchemistHero.start called directly): frames, a contact sheet, an mp4
    node tools/qa/anim/drops.js home     # the real Home page: the words over the hero, app.js's entrance
    node tools/qa/anim/drops.js same     # the clock's proof: two runs give the same frames, and a screenshot shows the frame asked for
    node tools/qa/anim/drops.js stills   # every still picture (art scenes, the Bead moment, the reduced-motion hero), this tree against the untouched copy, by hash
    node tools/qa/anim/drops.js cost     # ms a frame, the untouched copy against this tree, A B B A in one browser, and whether the frame is the same picture
    node tools/qa/anim/drops.js wipe     # the wipe's rules, by test (about 15 minutes; ONLY=name runs one)
    node tools/qa/anim/drops.js merge    # the merge's rules, by test (about 25 minutes; ONLY=name runs one)
    node tools/qa/anim/drops.js tour     # the real Home page end to end, as a first visit: ok / FAIL on the way, a contact sheet a part
    node tools/qa/anim/drops.js plain    # Home without WebGL, and under reduced motion: the untouched copy's page, to the pixel
    node tools/qa/anim/drops.js equal    # a change meant to leave every picture as it was: this tree against a copy made before it
    node tools/qa/anim/drops_build.js    # ms to build each of the hero's programs and to draw its first picture
    node tools/qa/anim/drops.js inputs   # the scripted cursor and finger paths, by name
    node tools/qa/anim/drops.js sheet TAG   # another contact sheet from a run's frames
    node tools/qa/anim/drops.js diff TAG TAG2   # two runs side by side and their difference: what a stroke changed, to the pixel

- `bare` and `home`. env: `SITE=work|base` (which copy), `SIZE=desk|phone` (1280x800 at 1x; 390x844 at 2x with touch, which compiles
  `LITE`), `THEME=dark|light`, `SCENE=beads|gloss`, `TIME` (a fixed start for the paint's clock; bare: 12), `ENTRANCE=0` (bare:
  `opts.entrance` off; home: Home met again, through another page first), `ENTER=0` (bare: no `hero.enter()`), `REDUCE=1`,
  `NOADAPT=1|0` (default: 1 on desk, 0 on phone, the path a visitor's phone runs), `T1` (ms, default 5500), `STEP` (ms a frame,
  default 33.333 = a 30 fps video; 100 is three times quicker to shoot), `EVERY` (the sheet takes every n-th frame), `CLIP=x,y,w,h`
  (CSS px) with `ZOOM`, `SCALE` (bare: `opts.scale`), `FLOW=a,b,c` (bare: `opts.flow`), `VIDEO=0`, `SHEET=0`, `COLS`, `THUMB`, `TAG`, `OUT`.
- What happens to the hero on the way: `STALL=ms` (the first picture comes that late), `PAUSE=a,b` (`hero.pause()` at a ms, `resume()`
  at b), `HIDE=a,b` (bare: scrolled off the screen from a to b), `LOSE=a,b` (the WebGL context lost at a, given back at b).
- `INPUT=name` plays a cursor path (`mouse-*`: `page.mouse.move`) or a finger (`touch-*`: CDP `Input.dispatchTouchEvent`, one touch
  start, moves, one end) on the stepped clock, `SUB` events a frame (default 2), and prints `scrollY` frame by frame: run `touch-scroll`
  on both copies (`SITE=base`, then `SITE=work`) to show a finger still scrolls the page the same. A pointer event's own `timeStamp` is
  real time, not the stepped clock: hero code must take its times from `performance.now()` or from the pictures it draws.
- For the wipe: the `mouse-s`, `mouse-line`, `mouse-scribble`, `mouse-twice`, `touch-drag`, `touch-s` and `touch-scroll-late` paths
  start at 2.2 s, when the hero has asked for the program with the wipe in it (it does so 1.5 s after its first picture; the older
  paths start at 0.7 s and show a first move that comes before it). `DELAY=ms` starts a path later, `RESIZE=t,w,h` gives the window a new
  size at t ms and `FLIP=t` the other theme. The hero puts a program to use when the browser says it is built
  (`KHR_parallel_shader_compile`), which happens in real time: the harness hides that extension so the hero falls back to its timed
  wait (0.3 s on the stepped clock) and two runs change programs in the same frame; `PAR=1` leaves it on.
- `wipe` runs nine checks with made-up events sent straight to the hero (`window.__clock.stroke(points, 'mouse' | 'touch' | 'pen', id)`)
  and the map read as the hero sends it to the shader (`window.__clock.map()`, `mapText()`): **listeners** (six on the hero's section,
  all passive, no `preventDefault`, pointer capture or scripted scroll, all gone after `stop()`, none for a still or `wipe: false`),
  **programs** (the wipe's program only while a path shows, then the everyday one and the very pixels of the same hero never wiped,
  and the map no longer sent), **notes** (the same pictures with the shader's "nothing to look up here" tests taken out: desk and phone, both paints),
  **clock** (pause, off screen, a late frame, a hidden tab: the path is where it was), **lost** (the context lost and given back),
  **resize** (two new window sizes and the other theme), **entrance** (strokes while the water is still beading up), **fingers** (two
  fingers, a pen), **scroll** (a real finger drag scrolls the page as far as on the untouched copy, and the hero wiped where it landed).
- `diff TAG TAG2`: shoot the same run twice, once with `INPUT` and once without, and this shows exactly the pixels the stroke changed
  (whole drops, never a cut one). env as `sheet`, and `GAIN` (8). The same pair of runs shows anything that pops:
  `python3 tools/qa/anim/drops_pops.py OUT/WITH OUT/WITHOUT AFTER_MS` prints where (with - without) changes most from one 30 fps frame
  to the next (a drop that appears, goes or changes size at once); it found two real pops on Nov 29 that no contact sheet showed.
- For the merge (two running drops that meet and join, `MERGE` in hero-gl.js). A pair is a matter of chance (a share of the running
  drops' lives), so first find one: `PAIRS=1` paints every pair flat (green while they are two, red from the touch until 0.6 s after,
  blue from then on) and `python3 tools/qa/anim/drops_pairs.py OUT/TAG [FROM_MS TO_MS]` lists every join in such a run (when, where in
  the frame's own pixels) and how often one happens. The clock is stepped, so the same run without `PAIRS` shows the same drops joining
  at the same moments, as they are:

      PAIRS=1 ENTRANCE=0 SCALE=0.3 STEP=200 T1=60000 VIDEO=0 SHEET=0 TAG=pairs node tools/qa/anim/drops.js bare   # quick: a third of the pixels
      python3 tools/qa/anim/drops_pairs.py OUT/pairs                    # say "23200 ms  at  574,  371"
      ENTRANCE=0 SCALE=1 FROM=21300 T1=24900 CLIP=514,190,120,320 ZOOM=4 TAG=close node tools/qa/anim/drops.js bare   # that pair's whole life, 4x
      AT=23067,23100,23133,23167,23200,23233 COLS=6 THUMB=0 NAME=join node tools/qa/anim/drops.js sheet close       # the join, frame by frame

  `FROM=ms` starts the pictures there (what comes before is stepped 100 ms at a time on a canvas of a few pixels, and not kept).
  `TUNE='{"join":0.3,"neck":0.8}'` sets `MERGE`'s numbers for one run without touching the file; `SHARE=1` makes every running drop a
  pair, `SHARE=0` none; `MERGE=0` passes `merge: false` (the twin of a run). `VIEW=1440x900` gives the screen another size.
  `INPUT=mouse-through THROUGH=x,y` (or `touch-through`) wipes a short level stroke through a point at 2.2 s + `DELAY`: across a pair
  before, while and after it joins.
- `merge` runs six checks: **off** (`merge: false` is the baseline's program and picture), **lone** (with the pairs compiled in and none
  chosen, every picture is that of `merge: false`, through the entrance and two strokes: a drop that is not one of a pair runs exactly
  as it always has), **programs** (every program of the live hero carries `MERGE`; a still, drops that travel under two cells and
  `merge: false` do not), **reach** (with every running drop a pair, the same pictures when the drop search looks a cell further each
  way: no drop of a pair is ever cut by its edge; and the check does see a cut when the runner's lift is taken out), **notes** (the
  wipe's note reaches far enough for a pair: the same pictures with every look-up made), **whole** (two pages, one wiped by four
  strokes, one not, every pair's pixels counted by drop: after a stroke a pair is gone whole, kept whole or smaller as one, never one
  drop without the other; and the check does find halves when each drop is judged by its own centre).
- `tour` walks Home as a first-time visitor does, 100 ms a step (the hero's own clocks move 100 ms a picture at most): the intro
  (7 s), 20 s of nothing (the beading's program gives way to the everyday one; drops join), a wipe (a cursor's S on a desk, a
  finger's arc on a phone), a scroll away while the path is coming back and up again (a wheel under the resting cursor, a finger's
  drags), a second wipe with the menu opened over it and closed, Services and Home met again with a third wipe. On the way it
  checks the programs in use, that nothing is drawn off the screen or under the menu, that the path is where it was left (the
  map's `r` in its left quarter, where no later stroke lands) and that no picture jumps from the next once the hero is seen again,
  and at the end that the page and the console are clean (the `GPU stall due to ReadPixels` warning is the site's own stills
  being copied, on the untouched copy too). env: `SIZE` `VIEW` (`SIZE=phone VIEW=360x640`, `VIEW=1440x900`) `THEME` `SCENE` `TAG`,
  `PARTS=intro,idle,wipe,away,menu,again` (what a part needs before it is still played), `LEAVE=ms` (another page that early in
  the intro and back 4 s later: the beading goes on from where it was left). Sheets: `OUT/TAG-intro.png`, `-idle`, `-wipe`, ...
- More that can happen to a page, with `bare` or `home`: `BG=ms` (opened in a background tab and looked at that much later: no
  frame until then), `STALL=ms` on `home` (the first picture that late: the light's entrance is skipped, the beading plays).
  `INPUT=a,b` plays several paths; `mouse-natural`, `touch-natural` and `touch-natural-2` move as a hand does; `MARK=1` draws the
  pointer on the page (an arrow, or a disc while a finger is down: a screenshot shows neither; an aid for a video). `DPR=2` gives
  the desk a dense screen. Each run now prints the console's warnings beside the page's errors.
- `plain` (rule R5): Home with WebGL off (`--disable-3d-apis`) and Home under reduced motion, a desk and a phone, both themes:
  each must be the untouched copy's screenshot to the byte, with no listener of the wipe's on the hero.
- `equal`: for a change to the shader's structure that must not change a pixel (Nov 29: the drops' text compiled twice, see
  below). Serve a copy of `site/` made before the change (`PREV_DIR`, default the scratchpad's `split/site`; `PREV_PORT` 8121) and
  it compares 60 pictures by hash: the entrance with two strokes on four screens, every running drop a pair with two strokes,
  `merge: false`, drops that travel 1.2 and 3 cells, no running drops. `EQ_SCALE` (0.4) keeps it to minutes; `ONLY=entrance|pairs|plain`.
- `drops_build.js`: the untouched copy's one program against this tree's four, built and drawn once each in a fresh context
  (salted, so nothing comes from a cache). In software GL the build itself is 10 to 20 ms and the first picture the rest.
  Nov 29, first picture, desk and phone (two runs; they vary by a fifth): the untouched copy 370 to 450 ms; this tree's
  everyday program 460 to 530, the beading's 590 to 600, the wipe's 710 to 770, both 830 to 880. With the drops' text
  compiled once (before the change above) they were 580, 730 to 770, 810 to 920 and 840 to 880.
- `drops_mark.py OUT/TAG joins.txt out.mp4`: a copy of a run's video with a thin ring round each join (from `drops_pairs.py`'s
  list): an aid for finding them, never the site.
- **For whoever patches the hero's source in a run** (`heroPatch`): the drops' GLSL (`DROPS`: `beads()` and `layer()`) is one text
  compiled twice, as it stands for the drops that stay and as `beadsRun()` / `layerRun()` with `RUN` defined for the running
  drops (and `PAIR` where they join). A global a patch adds must be declared before `${DROPS}` (in `PAINT`), never inside it.
- `sheet TAG`. env: `AT=500,1000,...` (ms: the frames nearest those moments; else `EVERY`), `CROP=x,y,w,h` (the frames' own pixels: a
  phone's are 2x), `THUMB` (px a picture; 0 = as it is), `COLS`, `NAME` (the file is `OUT/TAG-NAME.png`).
- `stills` prints identical / DIFFERENT for each of 32 pictures and compares them with `drops-stills.json` (this tree's hashes, saved
  on Nov 29 from the untouched tree with `STILLS=save`; software GL in this container: another machine's hashes may differ, the
  comparison with the untouched copy is what counts). Pictures go to `OUT/stills/`.
- `cost`. env: `SIZE=phone|desk|both`, `N` (draws a batch, 10), `ROUNDS` (2), `AT` (ms of the entrance played before measuring, 6000;
  the beading's own program runs for the first 11.5 s, so `AT=12000` measures what comes after it), `ENTRANCE=0`, `THEME`, `SCENE`.
  `WIPE=1` wipes a path on this tree's page first (`STROKE=fifth`, four passes across) and measures a frame while it shows.
  The live hero is no longer the baseline's picture (some of its drops are pairs): `MERGE=0` measures it with `merge: false`, which is.
  `SHARE=1` (or `TUNE`) is applied to this tree's page: a frame's cost with every running drop a pair, the most the pairs can cost.
  Nov 29, as it ended the day (the drops' text compiled twice, so only the running drops' layer carries what moves and joins
  them): idle 0.93 of the untouched copy's frame on a phone and 0.91 to 0.92 on a desk (0.97 on a phone's cream), the same
  during the beading; with `MERGE=0` 0.93 and 0.88 and the untouched copy's very pixels; with `WIPE=1` 1.14 on a phone and
  1.08 on a desk (a stroke over 43% and 37% of the screen). Before that change: 1.00 idle, 1.23 to 1.27 with `WIPE=1`.
  Noise on this machine: about 1.5% between the medians of two equal copies.
- The long-task budget (`BUDGET_WAIT=2.5 BUDGET_LABELS=live,head python3 tools/qa/budget.py home <untouched copy> site 6 <out>`:
  a phone, the CPU slowed 4x, a first visit walked down Home, its first drag starting on the hero). Nov 29, six walks each:
  the untouched copy 55, 55, 54, 53, 56, 55 long tasks a walk (opening 22, 21, 19, 23, 19, 20), this tree 56, 51, 53, 53, 56,
  53 (opening 20, 19, 21, 20, 21, 21). In software GL every hero picture is a long task on both copies (about 0.28 s), so the
  count mostly counts pictures. What differs, read from the walks' JSON: where the finger lands on the hero while the water
  is still beading up, one picture takes about 1 s (0.93 to 1.15: the first from the program with both the beading and the
  wipe in it), and the pictures after it are about a fifth longer for as long as the hero is in view (`WIPE=1 AT=3000` with
  `cost`: 1.17 to 1.21). A real GPU builds a program off the main thread where the browser can; nothing here says what a phone does.
- Output: `OUT/TAG/f-NNNN.png` with `run.json`, `OUT/TAG-sheet.png`, `OUT/TAG.mp4` (H.264, yuv420p, an iPhone plays it). `OUT`
  defaults to the session's scratchpad (`drops/`), else the system's temp folder.
- In the page: `window.__clock` (`step(ms)`, `tick(ms, 'png' | 'hash')`, `stall(ms)`, `now()`, `defines(canvas)`, `stroke(...)`, `map()`,
  `mapText()` (`map(x0, x1)`: only the columns between those shares of its width), `show()` (with `BG`: the tab is looked at), `heard` (the listeners added to the hero, the canvas, the window and the document), `never` (counts of `preventDefault`
  on input events, `setPointerCapture`, scripted scrolls)), `window.__hero` (what `AlchemistHero.start` returned), `window.__frames`
  (pictures drawn), `window.__heroOpts`.
