# 61. Everything added in the Nov 28 session, in detail

One session, Nov 28, 2026, driven by the owner's messages. Everything below is **live** on thealchemistdetailing.com unless it says
otherwise. Commits are on `main` (live), the order is the order the owner asked. Deeper notes: doc 58 (sections 1 to 20), doc 59 (animation
inventory), doc 60 (handoff).

## 1. The Reveal replaces the scroll wash (live)
The scroll-driven foam (a long pinned scroll the visitor had to drag through) is gone.
- On Home, under the gold **Services** word, sits a thin ghostly **REVEAL** (a button). Pressing it plays the foam: the cannon comes in,
  thick foam sprays the stage, then a gentle rinse and the services appear. The wash runs on a clock (about 5.8 s), not on scroll.
- Light specks drift off the letters of REVEAL on a constant (`reveal.js`); at the press they rush outward once.
- Services in gold arrives as the stage comes up (rise, then one pass of light).
- No pin, no scroll hijack: this avoids the iPhone jump bug from doc 35.

## 2. The page stops at the Reveal (live), then keeps the footer (live)
- Until Reveal is pressed, everything after the stage on Home is left out of the page (CSS `html.wash-gate`), so it can't be scrolled
  past. **The footer stays** (hours, phone number, links, Team sign-in): the owner asked for it.
- **When Reveal is pressed the page locks** until the wash ends: wheel, touch drag and the scroll keys are not taken, a scrollbar drag is put
  back, the menu still scrolls, and it lets go on the wash's end, a page change, or after 12 s (`app.js` `lockPage`).
- Gate details: a jump over the whole stage (End key) returns to the stage; scrolling up is free; no gate without a wash to press (no WebGL,
  reduced motion).

## 3. A better foam (live)
Rebuilt on the owner's feedback ("doesn't feel thick", "sprays too fast and too strong", "less bubbly", "dripping blobs because thick foam makes ripples"):
- Longer (5.8 s, was about 3), softer water, no bubbles at all: matte heavy cream with soft contour ripples and downward ridges.
- Foam thins and slides behind the water line in vertical runs; chunkier dripping blobs hang and fall off the bottom; on phones the blobs are smaller.
- The water rinse is gentle; drops dry last.

## 4. Photos and before/after (live)
- Five of the owner's photos (foam on the car front, two interior seat shots, wheel in foam, trunk) added to the **Gallery**: the first
  **interior** photos. Burned-in text removed by multi-frame inpainting, full frame kept, caption removed.
- The first real **before/after pair** (paint; the white side is the *after*) in the Gallery's slider.
- **Home reorder**: the before/after slider and the photo strip now sit **above Services**, so visitors see results before the menu.

## 5. Services and hours (live, with database changes)
- **"Included"** label: the Hand Wash includes Wheels & Tire Shine, shown "Included" and greyed (it only said greyed before). Migration 014
  (`service_includes`) on live; the preview data mirrors it.
- **Bookings open from 7 AM**, weekends too (Migration 015, `first_start_min`): Mon to Thu 7 AM to 4 PM, Fri 7 AM to 12 PM and 5 to 8 PM, Sat and Sun
  7 AM to 8 PM; the footer, Contact, FAQ and the LD+JSON hours follow.
- Migrations 014 and 015 were applied to the **live** database only; the test database is paused and stays so (owner, Nov 28).

## 6. The Alchemist Standard: glow and gold that drips (live)
- The gold words (the gold phrase, the promise line, the label) have a soft glow (`giltGlow`).
- **Gold drips** (`gilt.js`, a canvas laid on the section): each drip starts at the real bottom edge of a gold letter (the letter is measured
  off screen), is **one flat colour, exactly the letter's gold**, joined to the letter, never crossing the next line.
- **A letter-by-letter entrance wave** (once per visit): each gold letter, left to right, swells a short thread from its foot and draws it
  back in, then the text just stands there.
- **Endless**: afterwards up to **16 drips at a time** run forever, a new one every 0.2 to 0.7 s, thread and bulb swell, most let go and fall, a
  few draw back. Nothing plays under reduced motion or off screen.

## 7. One solid, heavily saturated gold (live)
From the owner's liquid-gold photo (hue 35 to 40 degrees, 80 to 95% saturation):
- The whole ramp is **one amber**: `--gold` #f2a60e (10.2:1 on black), deep #9a5e06, no tint that fades to white. Every "warm white" token
  (rim, sheen, foil, glare) is gold.
- **Solid**: gold gradients are flat fills (Services, Standard, the wordmark, buttons, tiles, marks); Book Now's bright streak is gone; the light
  that crosses letters is a lighter *gold*.
- Cream theme: the same hue, deeper for contrast (`--gold` #a66400, ink #8a5200, 4.8:1 on the floor).
- The hero monogram image (`mono-metallic.webp`) recoloured to the one gold; the small SVG marks are single colour.
- The hero light bar, the foam and the drops use the same amber (GLSL constants), with the cool panel that turned it olive nearly removed.
- **Not changed**: the social image `og.jpg`, app icons, favicons and `brand/` logos (still the old metallic gold: the owner is asked).

## 8. Glass drops that run forever on the hero (live)
From the owner's three raindrop photos and his phone screenshot (the old drops were soap-bubble circles):
- Every drop is **uneven**: stretched along its own axis (to about 1.4:1), a noisy edge, tilt, sag.
- Lens shading like a window: a crisp pin of light and a brighter crescent on the light's side, a soft caustic on the far side inside, a darker
  interior, dark rim.
- **Running drops** (a new layer, also on phones): each drop beads up from nothing, sits, breaks free, runs down gathering pace leaving a **wet
  line behind it**, thins out and is gone off the bottom, then starts again: no end. (`flow` default `[2.4, 1, .12]`; was `[.4, .12, .08]` and off on phones.)
- Mock runs at 1280 x 800 and 390 x 844 (zoomed crops, time series). Not seen on a real iPhone, and not at real frame rate.

## 9. The Reveal word has presence (live)
Bigger (24 to 38 px), white (gold in the cream theme) instead of grey, a stronger gold glow, breathes between 80 and 100%, and many more, bigger,
brighter specks (up to 150, a new one about 46 a second).

## 10. Docs, handoff and tools (live)
- `docs/58` (sections 1 to 20: every change with its reason), `docs/59` (every animation that exists, 37 proposals), `docs/60` (handoff for the
  animation session), this file; `CLAUDE.md` points to the handoff first.
- `tools/qa/anim/` mock-run scripts (hero drops over time, the Standard close up, the page lock, the gold look in dark and cream) with a README.

## 11. Things that were decided, and things still open
- Decided: keep "Next pair" tiles as they were; footer always shown; test database stays paused; no CAPTCHA (earlier); rebrand later (the owner has no name yet).
- Open: which animations from doc 59 to build first; recolour the social image, icons and favicons?; the gold-liquid reveal "later"?
- Not verified: anything on a real iPhone this session (the page lock, running drops, new gold); `tools/qa/check_site.sh`, `budget.py` and `heads.py` were
  not re-run on the final code.

## 12. Rollback ids (Vercel)
Current: live `dpl_HqapT8foT3WZ9xyGRJV8T9r3kTAZ`, test `dpl_69UDd94EcpVj1hP9X3f9ast3DDY6` (main `3b9b14a`, pushed on the owner's "Push"). Previous: live `dpl_7KT2q16UeRRwuYBnuPw6qzoLbUQP` and test `dpl_46k7mGCN7k4w47RxwPMXzMRsWjB7` (main `bb828bb`, before the solid gold and the drops); before that
live `dpl_F1Bhu2vwKYx2CruHx2LYrp3P1k21` and test `dpl_DMWC4RbsCAZX8qErmrVYxAdADR1C` (`8bedfdc`). To go back: promote them.
