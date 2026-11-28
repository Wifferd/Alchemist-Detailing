# 59. Every animation on the site, and everything that could get one (Nov 28, 2026)

The owner: "write down every animation and everything that could get an animation." Part A is what exists today (so the next
session does not rebuild or break it). Part B is what could move and does not yet: every item is **PROPOSED**, nothing in it is
decided; the owner picks. Rules that apply to all of it: one light at `--au-angle` 118deg; five easing curves only (`--ease`,
`--ease-in-out`, `--ease-unveil`, `--ease-glide` for movement, `--ease-fade` for opacity); durations are tokens; nothing bounces; every
moment plays once (some once a visit), stops off screen, and has a designed still under reduced motion, without WebGL and in print;
gold is ONE solid saturated colour (doc 58 section 19), so a pass of light is a lighter gold, never white.

## A. What moves today

### A1. WebGL (canvas)
| Moment | File | What it does |
| --- | --- | --- |
| Hero paint + light bar | `hero-gl.js` (`AlchemistHero`) | Dark paint under a gliding amber studio bar; five layers of water drops (mist, fine, mid, large) with irregular glass-drop shapes, a pin highlight, a crescent and a caustic; the bar drifts about 10 s a pass; specks of light in the air (`uMotes`); the entrance fades the light up. Cream "studio" variant in light mode. |
| **Running drops** (new, Nov 28, branch) | `hero-gl.js` layer 5, `uFlow` | Drops that bead up from nothing, sit, break free, run down with a wet line behind them and thin out off the bottom: a loop with no end, on phones too. Params `flow: [travel cells, share, cycles a second]`, default `[2.4, 1, .12]`. |
| Service-card pictures, art stills | `hero-gl.js` (`still: true`, `scene`) | Gloss, beads, leather, split, film scenes drawn once; the Bead moment rolls drops once (`ROLL`) and forms them (`FORM`). |
| The wash (Reveal) | `foam.js` (`AlchemistWash`) | Press-to-play, 5.8 s on a clock, no pin: cannon in, thick foam sprays (two-pass field texture), sags and drips, a gentle rinse, drops dry. The page locks while it plays (`app.js` `lockPage`). |
| Reveal word dust | `reveal.js` | Light specks leave the letters of REVEAL in every direction on a constant; a rush outward at the press. |
| Gold drips on The Alchemist Standard | `gilt.js` | One flat gold, joined to each gold letter: a letter-by-letter entrance wave once, then **endless**: up to 16 drips at a time, thread and bulb swell, most let go and fall, a few draw back. |

### A2. Type and light (CSS + `app.js`)
- Letter-by-letter heading float (`.hd-chars .lt`, `ltRise`, `ltRiseBlur`, `ltFade`), word-by-word for long headings; heads set at 60% above the lowest 18% of the screen (`hio`).
- Page rise (`viewIn`, `viewInPlace`), block reveals (`data-enter`), staggered lists (`--stagger`), hero lines (`heroIn`, `heroInFlat`, `heroFade`).
- The shared light: `window.AlchemistLight` queue, `.au-run` / `.au-lit`, `auPass`, `auFade`, `auLine`, `auWave`, `markPass`, `letterSweep` (the wordmark), Book Now's `shine` every 8 s (the only repeating light), `glare`, `glareHero`, `sweep`, `spark`.
- Gold Services word arrival + glint (`washIn`, `washInFade`); REVEAL breathing (`revealBreath`).
- Standard glow (`giltGlow`, `giltGlowSoft`), the gilt wave.
- Paint drift under the wordmark (`paintDrift`, `paintDriftIn`, `plateDrift`, `roomDrift`).

### A3. Navigation and chrome
- Glass top bar slides away on scroll down, back on a move up (`--dur-bar`, `--dur-bar-out`); Back button; page name swap.
- Cut through black between pages (view transition `vt-route`: `cutOut`, `cutDark`, `cutRise`, `cutFade`).
- Menu cabinet: rows rising 28 ms apart (`menuWord`), gold line drawn under the chosen row (`menuRule`, `menuChosen`), edge and foot (`menuEdge`, `menuFoot`); Switch sides.
- The gold `.veil` into booking (`veil`), the door (`doorShut`, `seamOut`), the Call + Book Now dock on phones, the first-timer banner and pop-up (`offerRise`, `offerFade`).

### A4. Services page
- The Alchemist's Table (element tiles, `elSwap`, `cardLit`), Ritual (`stepIn`, `stepIn2`, `stepInL`, `pourIn`, `pourOut`, `rinseRun`), the Bead Test, size switch, price cards (`pcCell`, `pcUp`, `pcFade`, `pcLine`), deals (`dealsIn`, `dealsFade`), chapter bar, photo plates, `timesIn`, `stripeIn`.
- Cabin/inspection moments (`cabinCam`, `cabinDim`, `cabinLift`, `inspArm`, `inspCore`, `inspFade`, `inspShade`, `rake*`, `lampCross`, `lightsOn`, `poolOn`, `poolOff`).

### A5. Gallery, reviews, account, booking, consoles
- Gallery: lightbox, `galSwap`, `glideNext` / `glidePrev`; the Transmutation before/after slider (`tmBloom`, `tmEdge`, `tmFade`, `tmSpread`); Home's slider and photo strip.
- Reviews: gold certificate (`foilLay`, `sealFoil`, `sealPress`, `rimDraw`, `rimIn`, `rimOnce`, `rimOpen`, `rimTravel`, `penDraw`).
- Account: Gold client card, sent row (`sentRow`, `sentFade`), tracker (`trkGlow`), `ldLap` / `ldRing` / `ldShow` (loading ring), `soonIn`.
- Booking: step progress (`dotLit`, `tickDraw`), step transitions, re-fit notes, `drip` (the receipt), "Are you sure?" arming (`sureArm`).
- Consoles (admin, team): rise 600 ms, stagger 60 ms; `suOpen`.

## B. PROPOSED: could move, does not yet

Ordered by how much a visitor would notice. None is built.

### B1. Home
1. **Hero drops react to the pointer or tilt**: a finger or cursor wipes a clear path through the drops (a "wiper" that leaves a wet trail, then the drops re-bead); on phones, device tilt makes the running drops lean. (Needs a pointer uniform; the shader already has the trail capsule.)
2. **Drops merge**: two running drops that meet join into a bigger one (the lifecycle is per grid cell now, so a merge would be a second pass or a particle layer).
3. **Beading at the entrance**: drops form from a clear glass while the light fades up (`uForm` exists for the stills; the live hero starts fully beaded).
4. **Hero parallax**: the paint, the drops and the wordmark at three depths on scroll or tilt.
5. **Wordmark light**: the sweep already crosses ALCHEMIST once; add a slow repeat only when the bar passes behind it.
6. **First Timer banner**: a thin light run along its border once per visit.
7. **Scroll cue**: the line draws itself and a gold bead runs down it.
8. **Standard**: the monogram circle draws as a ring (like the loading ring) when the section arrives; the facts row ticks in one by one.
9. **Gold liquid reveal** (the owner's earlier idea, "later"): chemicals mix, burst into liquid gold and drizzle off the screen to reveal the services, as a choice beside the foam (doc 58).

### B2. Reveal and Services
10. **Reveal press**: the word's letters scatter into the specks (the rush exists) and the Services word catches the foam; a haptic tap on phones (`navigator.vibrate`, Android only).
11. **After the wash**: the service cards land one by one with a sheen; the size switch's pill slides between sizes (a shared-element move) and prices count to the new figure.
12. **Price changes**: digits roll (odometer) when the size or deal changes; the saving line draws its underline.
13. **Deal cards**: the gold outline travels once round the card on first view; "Book this deal" arrows nudge.
14. **Table**: tiles flip to show the element; the transmutation (Hw + Id to Au) animates as a short reaction with gold liquid.
15. **Ritual / steps**: a rail that fills as you scroll; product bottles that tilt and pour (CSS or Lottie).
16. **Add-on chips**: a satisfying toggle (a gold fill grows from the touch point).

### B3. Booking
17. **Step transitions**: a shared gold thread that carries from step to step; the progress dots fill like liquid.
18. **Calendar**: days that are available shimmer once; the chosen day's ring draws; times appear in a fan.
19. **Totals**: the price card rolls when add-ons change; the First Timer saving "peels" off.
20. **Send**: the button becomes a ring that closes, the receipt rises, a gold seal presses (the certificate's `sealPress` could be reused); confetti is NOT proposed (off brand).
21. **Errors**: a short sideways shake on a refused field (reduced motion: a colour change only).
22. **Receipt**: "Add to calendar" and "Save our number" slide in after the seal.

### B4. Gallery, reviews, account, appointments
23. **Gallery**: a masonry that eases in by row; the lightbox zooms from the tapped photo (shared element); the slider handle breathes until touched.
24. **Reviews**: real gold reviews get the certificate foil; a slow gold dust on hover; the Google link as a gold button.
25. **Account**: the Gold client card tilts to the finger (a 3D foil); appointment cards expand with a spring-free ease; the tracker line fills as a job moves.
26. **Appointments**: status chips pulse once when they change.

### B5. Consoles (staff)
27. **Admin**: a new request slides into its lane with a gold edge that fades after 3 s; the Morning view's numbers count up; drag between lanes with a settle.
28. **Calendar**: a "now" line that moves; 200+ bookings carry the gold rim; a time change shows the old slot dissolving and the new one lighting.
29. **Team**: job cards with a start/complete ring.
30. **Products guide**: steps reveal as you scroll; the "have vs after you buy" toggle.

### B6. Global
31. **Theme switch**: a circular reveal from the toggle (View Transitions API) between dark and cream.
32. **Page transitions**: the cut through black could carry a gold line drawn across it.
33. **Loading**: a branded skeleton (gold shimmer, solid colour) where the database is slow; the outage card's Call button pulses once.
34. **Cursor** (desktop): a small gold lens that magnifies drops on the hero.
35. **Sound**: none proposed (autoplay rules, and the owner has not asked).
36. **Footer**: hours "open now" dot that breathes when the shop is open (the hours are in the database).
37. **Menu**: rows follow the finger with a soft magnet on desktop.

### B7. Performance and accessibility rules for any of the above
- A phone renders the hero at 55% and 30 fps (`hero-gl.js` `scale`, `fps0`); measure any new shader on a 4x CPU slowdown (`tools/qa/budget.py`) before it goes live.
- Reduced motion: a still, not a slower motion. No WebGL: the CSS fallback already used.
- Never scroll-hijack: the Reveal lock takes wheel, touch and keys away only while the wash plays, and lets go on end, page change, or after 12 s.
- Every animation is a token (duration, curve) so the owner can change the pace in one place.
