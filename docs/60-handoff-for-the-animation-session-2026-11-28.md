# 60. Handoff for the animation session (Nov 28, 2026)

Written at the owner's request, so the next session (an animation session) can start without this conversation. Read
`docs/59-animation-inventory-2026-11-28.md` next to this: it lists every animation that exists and every idea for more.

## 1. Where things stand

- **Live** (main `5ff2574`, Nov 28, on the owner's "Push"): the press-to-play Reveal with a 5.8 s bubble-free foam and no pin;
  the page ends at the Reveal stage with the footer under it; **the page locks from the press until the wash ends**; a stronger
  REVEAL word and specks; five new Gallery photos (the first interior ones); the first real before/after pair; Home shows
  the slider and photos above Services; the Hand Wash includes Wheels & Tire Shine ("Included"); bookings from 7 AM; The Alchemist
  Standard's glow and **gold drips joined to each gold letter in one flat colour, with a letter-by-letter entrance wave**; the
  smaller, scattered hero droplets (doc 58 sections 13 to 18).
- **On the branch `claude/zen-fermat-59sjyv`, NOT live** (waiting for the owner's "push"):
  1. `e28d550` **one solid, heavily saturated gold** from the owner's liquid-gold photo (doc 58 section 19): the ramp, no white tints,
     no gradients, an amber hero light and foam, a recoloured hero monogram (`img/mono-metallic.webp`, original in git).
  2. The commit made right after this handoff (**rain**): `hero-gl.js` glass-style drops (irregular outlines, pin highlight, crescent,
     caustic, no olive cast), a new **running-drops layer** (drops bead up, run down leaving a wet line, thin out and are gone, forever,
     phones included), and `gilt.js` **endless** gold drips (up to 16 at a time, a drip every 0.2 to 0.7 s, most fall). Doc 58 section 20.
- **Test database**: paused. The owner said on Nov 28: **"Test database will stay paused."** Do not resume it. The test Vercel site
  therefore shows the outage card for booking and account (that is expected); local previews (`localhost`, `?project=test`) run in preview
  mode with example data. Live Supabase has Migrations 001 to 015; nothing in this handoff needs a database change.
- Rollback ids (Vercel): live `dpl_7KT2q16UeRRwuYBnuPw6qzoLbUQP` is the current main build; before the last push live was
  `dpl_F1Bhu2vwKYx2CruHx2LYrp3P1k21`, test `dpl_DMWC4RbsCAZX8qErmrVYxAdADR1C` (both `8bedfdc`).

## 2. What the owner asked for, in his order (all done on the branch unless marked)

1. Fix the water droplets using his three raindrop photos as the reference (clear glass drops, dark rim, bright edge, uneven shapes, thin
   streaks); make water **beading and flowing down into nowhere**; a mock run, then refine until beautiful. Done as above; the mock-run
   scripts are in `tools/qa/anim/` (README there). Not yet seen on a real iPhone.
2. Make the gold falling off the text an **infinite animation**. Done (`gilt.js`).
3. Write down every animation and everything that could get one: doc 59.
4. A handoff, then a new session "with animations": this file.

## 3. For the animation session: how to work

- Preview: `python3 -m http.server 8080 --directory site` (it dies now and then), `?noadapt` keeps full quality, `?project=test` for the
  test project's code path. Software GL in the cloud container is slow: a time series shows the loop, not the speed.
- Headless screenshots of the hero need fonts (Google Fonts is blocked in the container; the fallback faces are metric-matched, so
  layout is right).
- **Hero shader** (`hero-gl.js`, template-literal GLSL in `COMMON` + `PAINT` + `HERO_MAIN`): `beads()` finds the nearest drop in a jittered
  grid; `layer(k)` shades one size class (0 mist, 1 fine, 2 mid, 3 large, 4 largest, 5 the running layer); `uFlow = [travel in cells, share
  moving, cycles a second]`. The life of a running drop is in `beads()` (the `ph` block): 0 to .30 beads up, to .46 sits, then runs
  gathering pace (`go`), `tl` is the distance run and the wet line behind it, gone by 1.0. To change the feel, change those numbers first.
  Phones set `#define LITE` (no mist layer, no capsule runs) and render at 55% and 30 fps: measure on a 4x CPU slowdown
  (`tools/qa/budget.py`) after any shader change.
- **Gold**: one colour. Do not add a white or a gradient; a "light" is `--au-200` or lighter *gold*. Tokens at the top of `alchemist.css`.
- **Gold drips** (`gilt.js`): `anchors()` reads every gold letter's foot from a canvas probe; `waveSpawn()` is the entrance wave;
  `spawn()` the endless ones (cap and rate in it); `frame()` the phases (swell, stretch, pinch, fall or draw back).
- **Reveal lock** (`app.js` `lockPage`): do not replace it with `overflow: hidden` (the scrollbar's width would shift the page) or a scripted scroll
  (doc 35: iOS undoes scripts under a finger).
- Rules that always apply: no invented business facts, no fake reviews; the owner's home address is private; live database changes only on his
  OK; the owner decides what ships ("push" = fast-forward main, check both Vercel builds by full sha, record the ids in the docs).

## 4. Open questions for the owner (none blocks the animation session)

1. Which of doc 59's proposals does he want first? (Recommended: B1 items 1 to 3, the drops that respond to a finger, merge and bead at the
   entrance; B2 item 11, the size switch and price rolls; B6 item 31, the theme reveal.)
2. The social image (`og.jpg`), the app icons, the favicons and `brand/` logos are still the old metallic gold: recolour them to the one gold?
3. The gold-liquid reveal (chemicals mixed, explode into liquid gold, drizzle off) as a choice next to the foam: still "later"?
4. The rebrand: the owner has no name yet; nothing to do.
5. Footer: decided (always shown). Test database: decided (stays paused).

## 5. Not done, so nobody assumes it was

- No real-iPhone check of: the page lock, the running drops, the new gold. The owner is asked to look.
- The cream theme's hero still has a white studio light (not gold; left alone). The cream hero's drops were checked only once, in
  the darker frame the preview gave.
- `tools/qa/check_site.sh` was not re-run on the branch; run it (and `heads.py`, `budget.py`) before the next push.
