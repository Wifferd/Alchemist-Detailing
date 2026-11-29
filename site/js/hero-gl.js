/* Alchemist Detailing — paint, water and leather, drawn live in WebGL.

   Hero scenes (one is picked per visit):
     "beads"  glossy black paint covered in water beads; a studio light bar
              passes across the clear coat and shows in every drop.
     "gloss"  the same paint after drying off: a few beads left, so the clear
              coat and its metallic flake carry the light.
   Still pictures for the service cards, the wash background and the Bead
   Test come from the same shaders, plus a leather scene for Interior:
     art scenes: gloss, beads, leather, split (paint above, leather below),
                 film (a sheet of water lying flat on bare paint).

   The light is the same everywhere on the site: a warm bar in the one gold
   (the shader's constants: its core CORE 0.975, 0.64, 0.07, its body GOLD
   0.949, 0.625, 0.03, a wide halo AMBER 0.62, 0.36, 0.03; no white in it)
   reflected along the 118deg axis, gliding across the paint and back without
   ever leaving the frame, with a faint cooler panel beside it. The "studio"
   preset turns the black paint into cream paint under a white softbox for
   light mode.

   Live in the hero, a layer of running drops bead up, let go and slide slowly down the paint, each leaving a wet
   line, over and over, and soft specks of light drift up through the air in front of it. Three things more happen
   there, and only there (none in the stills or under reduced motion; each has its numbers in one place below):
     the beading  where the hero's entrance plays, the paint starts clear and the water beads up while the studio
                  light comes on, the finest drops first (BEAD)
     the wipe     a cursor or a finger over the hero clears a path through the drops, which bead up again (WIPE).
                  It only listens: the page scrolls under a finger exactly as it always has
     the merge    now and then a running drop meets a smaller one in its way, the two join, and the bigger drop
                  runs on faster (MERGE)
   What a picture does not need is not in the program that draws it: the beading's program runs for the entrance's
   seconds, the wipe's while a path shows, and otherwise the hero runs its everyday program, at its everyday cost.
   (One exception, on a computer with a mouse: there the beading's program carries the wipe from its first picture,
   so a cursor that moves over the hero while the light is still coming on has nothing to build.)
   The stills' program holds none of the three, and its pictures are, to the pixel, what they were before them.

   Real photos or video of the owner's work can replace these later.
   Usage:
     AlchemistHero.start(canvas, { scene: 'beads' | 'gloss', still?: true, studio?: bool, flow?: [travel, share, rate], motes?: bool,
                                   entrance?: bool, wipe?: element | false, merge?: bool, onFrame?: fn(hero), onSkip?: fn() })
       -> { stop, pause, resume, setStudio(on), setSweep(0..1), enter(rowY, endX), lineX(y) } or null without WebGL
       (it throws where its shader cannot be built at all, leaving nothing behind; stop() lets go of everything it
       made and listens to, so the canvas can be given to start() again)
       studio follows html[data-theme] when the option is left out; flow: how far the running drops travel
       (grid cells), the share of their layer's drops that run, and their lives a second. entrance: the studio
       light comes on with enter() (see there) and the water beads up from clear paint as it does (BEAD); onFrame
       runs after every picture, for what follows the light on the page; onSkip if a slow first picture cancels
       the light's path already planned (the beading still plays, from that first picture). lineX(y): where the light
       bar's centre line crosses the screen row y in the last picture (px, both in the viewport; null until the hero
       has been laid out and seen by its observer). wipe: a cursor or a finger over this element clears a path
       through the drops, which bead up again (WIPE); the canvas's parent when left out (the hero's words lie over
       the canvas), false for none. It only listens (passive): the page scrolls under a finger as it always has.
       merge: false leaves every running drop alone on its way (MERGE: some of them meet another and join it).
     AlchemistHero.art(scene, width, height, time, { studio?, live?, intro?, form?, sweep?, sweepRange?, roll? })
       -> a canvas to copy from: the picture is its lower left width x height corner (the canvas only grows),
       or to show while a sequence is drawn through it, frame by frame
     AlchemistHero.artRoom() -> [width, height] of that canvas, or null before the first still
     AlchemistHero.artBar(scene, width, height, time) -> { rest, level(x, y), line(L, y) }: where the light bar of that
       picture is, for a page that follows it (x and y are 0..1 across and down the frame; see there) */
(function () {
  'use strict';

  // One light for the whole site, written once: the shaders below take these numbers, and the script uses the same
  // ones to say where the bar is (the glass bar's edge, the entrance's timing), so the page and the paint never part.
  // The bar is reflected along the 118deg axis LD and glides across the paint and back (a pass takes about 10 s):
  // DRIFT is its place on that axis over time, CURVE the panel's curvature that bends it, SPAN how much paint a
  // screen height shows, PAN the paint's slow drift a second.
  const LD = [0.82, -0.57];
  const DRIFT = [0.1, 0.5, 0.3, 0.05, 0.11];   // 0.1 + 0.5 sin(0.3 t) + 0.05 sin(0.11 t)
  const CURVE = [0.05, 1.8, 0.4, 0.02, 3.1];   // 0.05 sin(1.8 y + 0.4) + 0.02 sin(3.1 x)
  const SPAN = 1.35, PAN = [0.006, 0.0025];
  const BODY = [60, 160];   // the bar's body across its axis: exp(-d*d*BODY), from BODY[0] on a wide frame to BODY[1] on a tall one
  const drift = (t) => DRIFT[0] + DRIFT[1] * Math.sin(t * DRIFT[2]) + DRIFT[3] * Math.sin(t * DRIFT[4]);
  const curve = (x, y) => CURVE[0] * Math.sin(y * CURVE[1] + CURVE[2]) + CURVE[3] * Math.sin(x * CURVE[4]);
  const glf = (v) => (Number.isInteger(v) ? v.toFixed(1) : String(v));   // as a GLSL float

  // The beading at the entrance (the live hero, where its entrance plays): the paint starts clear and the water beads
  // up while the studio light comes on, the finest drops first. All in seconds of the entrance, counted from the
  // hero's first picture in pictures drawn (see draw()).
  //   turn  one row a size class, in layer()'s order (mist, fine, mid, large, largest, the running drops): when the
  //         first bead of the class starts, how much later its last one starts, how long each takes to grow
  //   lead  the turns are the middle of the screen's: the corner the light comes from is this much ahead of the far
  //         corner (half of it either way), so the beading spreads across the paint the way the light does
  //   size  how far a bead's moment within its turn goes by its size (the smaller of a class first), the rest by chance
  //   fade  the share of its growing over which a bead comes out of the paint (it is faint while it is still tiny)
  //   gate  the running drops are in the middle of their lives when the page opens (grown, or on their way down):
  //         none is shown part way. Each waits, unseen, for its next cycle to begin and beads up from there, as every
  //         running drop does from then on, so the first one lets go a few seconds in and the last has come within
  //         one cycle (about 11 s). `gate` is how long its first speck takes to come, so not even a pixel pops
  //   step  the most one picture moves the clock on: after a pause (the menu, another tab, the hero off the screen)
  //         the beading goes on from where it was seen last
  //   spare when the hero's everyday program is asked for (see start(): the beading has a program of its own), and
  //   over  what the beading's clock is set to should that program fail: every drop there
  const BEAD = {
    turn: [[0, 0.8, 0.9], [0.05, 1, 1.2], [0.3, 1.4, 1.4], [0.7, 1.6, 1.6], [1, 1.6, 1.6], [1, 1.6, 1.6]],
    lead: 0.8, size: 0.5, fade: 0.5, gate: 0.4, step: 0.1, spare: 7, over: 1e4,
  };

  // The wipe (the live hero): a cursor or a finger clears a path through the drops, like a fingertip drawn across a
  // freshly washed, beaded car, and the water beads up again. Where it has passed is kept in a small map that lies
  // on the paint (see start()): each texel remembers how lately it was wiped, and every drop looks up the texel under
  // its centre, so a drop is wiped away whole or not at all, and comes back at its own moment.
  //   mouse  half the width of a cursor's path: a share of the hero's height, at least and at most so many px
  //   touch  half the width of a finger's path, px
  //   wobble how uneven the path's edge is (a share of that half width), over about `grain` px: no ruler-drawn band
  //   soft   how many texels of the map the path takes to fade out beyond that half width (its soft edge), and
  //   warp   how far to one side (texels) a pixel reads the map, by the film's unevenness: the edge seen wanders
  //   gap    a move this long (ms) after the last one starts a new stroke, as does one that lands further away than
  //   jump   (a share of the hero's longer side): the cursor left and came back somewhere else
  //   back   seconds until every bead is back where the path went
  //   turn   as BEAD.turn, for the beads coming back, in seconds since their place was wiped: the path stays clear
  //          for about a second, then the mist, the fine beads, and the larger classes each from nothing; the two
  //          finest come back by the pixel (they are a pixel or two wide), the rest drop by drop. Every turn must
  //          end within `back`: the map remembers no longer, and a drop still growing then would jump to its size
  //   line   a running drop's wet line is cut where the path crosses it, and shows again between these seconds
  //   under  a running drop the finger passes over on its way down is gone, and may come out of the path again
  //          between these seconds after (a drop that runs into an older path simply crosses it); for it the path's
  //          edge is `softer` texels wide, from inside the path out, so it comes out of the path over a moment
  //   hold   no running drop beads up on paint wiped less than this ago: it waits for its next life (one that begins
  //          within `ease` seconds of the hold running out is there, smaller)
  //   run    how long the map remembers a wipe for the running drops (their longest life and `hold`): one whose own
  //          place was wiped during its life is gone for the rest of that life, wet line and all
  //   film   the path is clean and still wet, under a thin, uneven film of water: how far its unevenness bends the
  //          light seen in it (units of paint), the unevenness's scale (waves a unit of paint), the faint haze of the
  //          light it adds on the black paint and the faint shade on the cream, and the seconds between which it dries;
  //          how fast the haze falls off away from the bar (`near`), how much of the haze and the shade is even and
  //          how much goes by the unevenness (`even`), and between which of a texel's values the film comes in at the
  //          path's edge (`edge`)
  //   reach  how far from its centre the largest drop still shows, with its shadow and its run (units of paint), and
  //   travel a running drop gets flow[0] of layer()'s cells from where it beaded up, this many cells to a unit of
  //          paint: a pixel further than that from every wiped texel has nothing to look up
  //   cell   a texel of the map, CSS px (its longer side kept between span[0] and span[1] texels)
  //   step   the most one picture moves the map's clock on (as BEAD.step: after the menu, another tab or a scroll
  //          away, the beads come back from where they were seen last)
  //   spare  the program with the wipe in it is asked for this long after the hero's first picture (where the beading
  //          plays, with the everyday one at BEAD.spare, and it waits this long after the beading for its one pixel:
  //          see warm()), ahead of the first finger, and
  //   wait   a program is put to use this long (ms) after it was asked for, where the browser cannot say that it is
  //          built (eight times as long where it can and has not said so)
  const WIPE = {
    mouse: [0.035, 22, 36], touch: 24, wobble: 0.14, grain: 70, soft: 1.6, softer: 3.2, warp: 1, gap: 120, jump: 0.4,
    back: 6.6, turn: [[0.8, 0.5, 0.6], [1, 1, 0.9], [1.5, 1.8, 1.3], [2.2, 2.4, 1.5], [2.8, 2.2, 1.5]],
    line: [1.4, 2.4], under: [1, 1.6], hold: 1.5, ease: 0.6, run: 13,
    film: { bend: 0.025, waves: 16, haze: 0.03, shade: 0.012, dry: [2.4, 5], near: 1.2, even: [0.6, 0.8], edge: [0.05, 0.75] },
    reach: 0.12, travel: 9, cell: 10, span: [48, 192], step: 0.1, spare: 1.5, wait: 300,
  };

  // The merge (the live hero): two running drops that meet join into a bigger one, as on a window in the rain. A drop
  // creeps down, catches another, they snap together, and the heavier drop runs on faster down one wet line. Nothing
  // is kept from picture to picture: like a lone running drop's, a pair's whole life is worked out from the time (see
  // beads()). In a share of the running drops' lives the cell holds a pair: the runner, where the lone drop would be
  // (or a little above, to keep the whole of the run within the drop search's reach), and a smaller drop that beads
  // up with it straight below, in its way and soon on its way too.
  //   share  the share of the running drops' lives that are a pair's, on the black paint and on the cream (which
  //          carries fewer drops, so more of them are pairs): a join somewhere on a desk's screen every two to
  //          four seconds on average, on a phone's every four to six
  //   room   only where the running drops travel at least this many cells (flow[0]): a pair needs the room
  //   size   the lower drop's radius, a share of the runner's, from and to (so the one drop they make is 7 to 15%
  //          wider than the runner: their volumes add)
  //   reach  the furthest a runner's outline reaches down and a lower drop's up, in radii (the ellipse 1.4, the sag
  //          1.18, the runner drawn out by `long`): the lower drop beads up that far below the runner and
  //   apart  this much further (cells, from and to), so there is always clear paint between the two
  //   side   and up to this far to one side of the runner's line (cells): no pair is ruler-straight
  //   go     the moment of its life (0..1) at which a pair's runner lets go (a lone drop: .46), and
  //   meet   the moment it reaches the lower drop (from and to: the further apart, the later). Until then it creeps:
  //   gather how its creep gathers pace (1: an even pace; 2: from a standstill), and
  //   long   how much it draws out as it creeps (a lone drop reaches 1 at the end of its run)
  //   creep  the lower drop is on its way too: how far it creeps before the runner reaches it (cells; 0: it sits),
  //          leaving a short wet line of its own, and for how long before (a share of its life)
  //   join   seconds the two take to become one: the outlines flow together through a neck, the runner empties into
  //          the lower drop and is drawn into it (six pictures at 30 a second: a snap that is still seen)
  //   neck   how wide the neck between them opens (a share of the lower drop's radius)
  //   speed  cells a second the one drop makes over the rest of the run, on average (a lone drop: about half a
  //          cell, and one at its fastest, for a moment): it is heavier, so it runs on faster than any lone drop
  //          and is gone sooner (its cell is then empty until the next life begins there)
  //   pace   how fast it sets off, against that average: it picks the speed up over the join and keeps most of it
  //          until it thins away
  //   fade   the share of that run's time after which it thins away to nothing. It slows to its end, so the last 55%
  //          of its time is the last 37% of its way: a lone drop thins over the last 38% of its way, and like it the
  //          one drop is still on its way while it goes (thinning only at the very end, it stopped and blinked out)
  //   draw   how much of its drawing out it takes on at the join (the rest comes as it runs)
  //   low    the furthest the one drop's outline reaches down at the end of its run, in the runner's radii (thinned,
  //          drawn out, sagging, its ellipse on end): see pa in beads()
  //   big    the largest running drop's radius, cells (layer()'s .3 and the 8% a drop gains growing heavy): with
  //          reach and apart, how far above a wiped place a pair's runner can be (the wipe's note)
  const MERGE = {
    share: [0.035, 0.055], room: 2, size: [0.6, 0.8], reach: [1.9, 1.4], apart: [0.05, 0.3], side: 0.05,
    go: 0.4, meet: [0.6, 0.7], gather: 1.5, long: 0.3, creep: [0.3, 0.2], join: 0.2, neck: 0.6, speed: 0.9, pace: 1.5, fade: 0.45, draw: 0.5, low: 2, big: 0.33,
  };

  const VERT = `
attribute vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0.0, 1.0); }`;

  const COMMON = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes;
uniform float uTime;
uniform float uIntro;      // 0..1 fade-in of the light
uniform float uDensity;    // how many water beads (1 = wet, ~0.3 = mostly clear paint)
uniform float uZoom;
uniform float uScene;      // art only: 0 gloss, 1 beads, 2 leather, 3 split, 4 film
uniform float uStudio;     // 1 = light mode: cream paint under a white softbox
uniform float uSweep;      // nudges the light bar along its axis by (uSweep - 0.5)*uSweepK (0.5 = at rest)
uniform float uSweepK;     // how far uSweep moves the bar (the stills: 0.5, a quarter of the screen either way; the live hero: 1)
uniform vec4 uFlow;        // the moving drops: travel (cells; 0 = none), share, cycles a second (0: one pass), its progress
uniform float uForm;       // 0..1 the drops forming: each appears small at its own moment and beads up (1 = all formed)
uniform float uMotes;      // 1 = the drifting specks of light in the air (the live hero)
float hash21(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
vec2 hash22(vec2 p){ float n = hash21(p); return vec2(n, hash21(p + n + 19.19)); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); vec2 u = f*f*(3.0 - 2.0*f);
  return mix(mix(hash21(i), hash21(i + vec2(1.0, 0.0)), u.x), mix(hash21(i + vec2(0.0, 1.0)), hash21(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++){ s += a*noise(p); p = p*2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }
// The brand's gold, one saturated amber (--au-500 #f2a60e, --au-200 #f8bc30), the light's core (--au-100 #fac745, still gold: no white) and its deep amber falloff.
const vec3 GOLD = vec3(0.949, 0.625, 0.03);
const vec3 GOLD_HI = vec3(0.973, 0.70, 0.12);
const vec3 CORE = vec3(0.975, 0.64, 0.07);
const vec3 AMBER = vec3(0.62, 0.36, 0.03);
const vec3 COOL = vec3(0.80, 0.82, 0.86);
// One light for the whole site: a studio light bar reflected across the 118deg axis (the numbers come
// from the script's LD, DRIFT and CURVE). It glides across the paint and back (a pass takes about 10 s),
// slowing at the turns, and never leaves the visible paint or jumps: the frame spans about +-1.3 on this
// axis at 1440 wide and +-0.8 on a phone, the bar stays within -0.45..0.65.
const vec2 LD = vec2(${glf(LD[0])}, ${glf(LD[1])});
float lightPos(float t){ return ${glf(DRIFT[0])} + ${glf(DRIFT[1])}*sin(t*${glf(DRIFT[2])}) + ${glf(DRIFT[3])}*sin(t*${glf(DRIFT[4])}) + (uSweep - 0.5)*uSweepK; }
// Signed distance to the bar's centre line. The paint is not a mirror: orange peel
// (fine normals) and the panel's curvature bend the reflection a little.
float curvature(vec2 q){ return ${glf(CURVE[0])}*sin(q.y*${glf(CURVE[1])} + ${glf(CURVE[2])}) + ${glf(CURVE[3])}*sin(q.x*${glf(CURVE[4])}); }
float lightD(vec2 q, float t){
  float w = (noise(q*11.0) - 0.5)*0.008 + (noise(q*47.0) - 0.5)*0.0025;
  return dot(q, LD) - lightPos(t) + w + curvature(q);
}
vec3 finish(vec3 c, vec2 uv){
  // vignette, gentle filmic curve, fine grain (all softer on the cream studio)
  float v = smoothstep(1.25, 0.25, length((uv - 0.5)*vec2(1.15, 1.0)));
  c *= mix(mix(0.55, 0.93, uStudio), 1.0, v);
  // tone-map on brightness only, so the gold keeps its saturation
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c *= 1.0/(1.0 + lum*mix(0.75, 0.05, uStudio));
  c += (hash21(uv*uRes + fract(uTime)*91.7) - 0.5)*mix(0.012, 0.006, uStudio);
  return pow(max(c, 0.0), vec3(0.95));
}`;

  // The drops: beads() finds the nearest one to a pixel and layer() shades it. This text is compiled twice into the
  // live hero's programs (see PAINT, below): once as it stands, for the five classes of drops that stay where they
  // are, and once more as beadsRun() and layerRun() with RUN defined, for the running drops' own layer. Only that
  // second copy carries what moves a drop, joins two (PAIR: MERGE with RUN), holds a running drop back at the
  // entrance or hides it under a fresh path, so a program holds that code once, not once a layer: it builds faster,
  // and a pixel's five other layers never meet it. The stills' program has the first copy only.
  const DROPS = `
// The nearest bead to g in a jittered grid: its offset o from the centre (in radii), its
// radius rr (grid cells) and distance tt (radii). Radii follow a power law (most beads tiny,
// few large); beads sag downward; a few of the large ones trail a run where two merged.
// clr is a clearing (its centre in grid cells, and the scale to its ellipse), hole how much it
// clears: a bead is kept or dropped by its centre, so none is ever cut through.
// Compiled in only where they are used:
//   RUN   the live hero's running drops (FLOW; this text's second copy): a share (flow.y) of the layer's beads
//         slide slowly down by up to flow.x cells, flow.z lives a second, each beading up from nothing at the top
//         and thinning away at the end of its travel (fa), so the search reaches three cells up for them (JMAX)
//   ROLL  the stills' program, for the Bead moment drawn through it: one pass instead, flow.w carrying them from 0
//         to 1, as far as flow.x cells, so the search reaches two cells up for them
//   FORM  the stills' program too: the beads forming (uForm below 1)
//   BEAD  the live hero's program while its entrance plays (it runs its everyday one after): the paint starts clear
//         and the drops bead up, each class in its turn (beadTurn, set by layer(): the first start, the spread of
//         the starts, the time to grow, in seconds)
//   WIPE  the live hero's program while a path wiped through the drops is still to be seen (it runs its everyday
//         one otherwise; on a computer with a mouse the entrance's program has it too, over a clear map): a drop
//         whose centre lies on wiped paint is gone, whole, and beads up again at its own moment (wipeTurn, as
//         beadTurn, in seconds since its place was wiped)
//   PAIR  the running drops where they join (MERGE): a share of their lives are a pair's, two drops that meet and
//         become one (the script's MERGE)
// A still sets flow to 0 and uForm to 1, so neither changes a pixel of it.
// A moving bead takes its run with it, and leaves no track: on a sealed finish the water rolls off clean.
float beads(vec2 g, float density, float rmin, float rmax, float sag, float runs, vec4 clr, float hole, vec4 flow, out vec2 o, out float rr, out float tt, out float fa){
  vec2 id = floor(g);
  float best = 9.0;
  o = vec2(0.0); rr = 0.0; fa = 1.0;
  for (int j = -1; j <= JMAX; j++){
    if (j >= 2 && float(j) > flow.x + 0.45) break;     // only a bead that travels further is found from the cells further below its own
    for (int i = -1; i <= 1; i++){
      vec2 cid = id + vec2(float(i), float(j));
      vec2 c = cid + 0.2 + hash22(cid*1.37 + 3.1)*0.6;
      float kept = hole > 0.0 ? mix(1.0, smoothstep(0.28, 0.58, length((c - clr.xy)*clr.zw)), hole) : 1.0;
      float hv = hash21(cid*0.731 + 4.1);
      if (hv > density*kept) continue;
      float rh = hash21(cid + 7.7);
      float r = mix(rmin, rmax, pow(rh, 2.2));
#ifdef PAIR
      float r0 = r;                              // (its full size, whatever the entrance or a wipe makes of it now)
#endif
#ifdef FORM
      if (uForm < 1.0){
        // each bead starts at its own moment and grows to its size
        float p0 = hv/max(density*kept, 1e-3)*0.6;
        r *= smoothstep(p0, p0 + 0.4, uForm);
        if (r < 1e-3) continue;
      }
#endif
#ifdef BEAD
      // its own moment within its class's turn: the smaller beads of a class before the larger, the rest by chance
      float gr = (uBead.x - beadTurn.x - beadTurn.y*mix(hv/max(density*kept, 1e-3), rh, ${glf(BEAD.size)}))/beadTurn.z;
      if (gr <= 0.0) continue;                   // not there yet: clear paint
      // water gathers fast at first and settles into its size (--ease-glide, which is this cubic), and the drop comes
      // out of the paint as it does (seen), so its first pixels are faint: nothing is suddenly there
      float left = 1.0 - min(gr, 1.0);
      r *= 1.0 - left*left*left;
      float seen = smoothstep(0.0, ${glf(BEAD.fade)}, gr);
#endif
#ifdef WIPE
      // wiped away with the paint under its centre, whole (a drop is never cut by the path's edge), and back from
      // nothing at its own moment within its class's turn, as it first beaded up: the smaller before the larger
      float seenW = 1.0;
      vec4 wc = vec4(0.0);
      if (wipeNear > 0.0) wc = wipeIn(c);
      if (wc.r > 0.0 && wipeTurn.z > 0.0){
        float gw = (wipeAge(wc.r) - wipeTurn.x - wipeTurn.y*mix(hv/max(density*kept, 1e-3), rh, ${glf(BEAD.size)}))/wipeTurn.z;
        if (gw <= 0.0) continue;                   // not back yet: clean paint
        float lw = 1.0 - min(gw, 1.0);
        r *= 1.0 - lw*lw*lw;
        seenW = smoothstep(0.0, ${glf(BEAD.fade)}, gw);
      }
#endif
#if defined(BEAD) || defined(WIPE)
      // (in the first instant of its growing a bead's radius can round to exactly 0: not there yet, and nothing below
      // is divided by it)
      if (r <= 0.0) continue;
#endif
      float f = 1.0, tl = 0.0, go = 0.0;
#ifdef PAIR
      // the runner of a pair (see the running drops, below): its radius now (0: no pair here, or the two are one by
      // now), where it let go, and what the last of its way needs (pr: its full radius, the lower drop's share of
      // it, how far its creep has come, where the lower drop is; pm: the join so far, where the lower drop beaded up)
      float r1 = 0.0; vec2 c1 = c; vec4 pr = vec4(0.0); vec2 pm = vec2(0.0);
#endif
#if defined(RUN) || defined(ROLL)
      if (hv < density*kept*flow.y){
        float h = fract(rh*9.71);
#ifdef ROLL
        float ph = clamp(flow.w*1.5 - h*0.5, 0.0, 1.0);
        c.y -= flow.x*ph*ph;                  // breaks free, then gathers pace
#else
        // the life of a running drop, over and over: it beads up from nothing (0 to .30), sits and grows heavy
        // (to .46), breaks free and runs down gathering pace, thinning and leaving a wet line behind it, and is gone
        // off the bottom of its run (.84 to 1): nothing ever reaches the end of it
        float ph = fract(uTime*flow.z*(0.75 + 0.5*h) + h);
#ifdef PAIR
        // In a share of its lives the drop is not alone: it is the runner of a pair (which lives: by the cell and the
        // life's number, so the pairs turn up all over the paint, never the same ones again and again). A second,
        // smaller drop (q of its radius) beads up with it straight below, in its way (pb: where, from the runner:
        // clear of the longest reach of the two outlines, a little further, a hair to one side). The runner creeps
        // down to it, the two join, and the one drop runs on (the pair's life, below).
        float two = step(fract(hv*173.3 + floor(uTime*flow.z*(0.75 + 0.5*h) + h)*0.618034), mix(${glf(MERGE.share[0])}, ${glf(MERGE.share[1])}, uStudio));
        float hx = fract(h*7.13), q = mix(${glf(MERGE.size[0])}, ${glf(MERGE.size[1])}, fract(h*13.7));
        vec2 pb = vec2((fract(h*23.9) - 0.5)*${glf(MERGE.side * 2)}, -r0*1.08*(${glf(MERGE.reach[0])} + q*${glf(MERGE.reach[1])}) - mix(${glf(MERGE.apart[0])}, ${glf(MERGE.apart[1])}, hx));
        // The one drop is large and whole to the end of its run, and the search above finds a drop no lower than
        // two cells under its own (three where the drops travel further): so that its outline is never cut there,
        // a pair's runner beads up as much higher than the cell's own place (pa) as the one drop would get too low
        // (its reach down at the end of its run: ${glf(MERGE.low)} of the runner's radius).
        vec2 pa = vec2(0.0, max(0.0, flow.x - 1.95 - step(2.55, flow.x) + ${glf(MERGE.low * 1.08)}*r0 - c.y + cid.y));
#ifdef WIPE
        // to the wipe a pair is one thing: wiped at either drop's place or between them, both are gone, and both
        // bead up again together
        if (two > 0.5 && wipeNear > 0.0) wc = max(max(wc, wipeIn(c + pa)), max(wipeIn(c + pa + pb), wipeIn(c + pa + 0.5*pb)));
#endif
#endif
#ifdef WIPE
        // a running drop is gone for the rest of this life, wet line and all, if the paint it beaded up on was wiped
        // during it, or less than WIPE.hold before it began (none beads up in a path that is still clear): what its
        // texel remembers is weighed against how long it has lived, and both move on together, so the answer never
        // changes within a life and no drop blinks. (One that began just as the hold ran out is there, smaller: the
        // answer has no hard edge, so should the two clocks ever part, after a pause, a drop shrinks away, never pops.)
        if (wc.b > 0.0){
          float gone = smoothstep(0.0, ${glf(WIPE.ease)}, ph/max(flow.z*(0.75 + 0.5*h), 1e-4) + ${glf(WIPE.hold)} - (1.0 - wc.b)*${glf(WIPE.run)} - uWipeT.y);
          if (gone >= 1.0) continue;
          r *= 1.0 - gone;
        }
#endif
#ifdef BEAD
        if (flow.z > 0.0){
          // a running drop is never first seen part way through its life (grown, or on its way down with a wet line
          // behind it): it waits, unseen, for its next cycle to begin and beads up from there like every one after it.
          // (Its cycles run on the paint's own clock, so its wait is told on that clock too, from the first picture
          // on, not in pictures drawn: after the menu, or on a device that draws under ten pictures a second, it
          // still comes at the very start of a cycle.)
          float rate = flow.z*(0.75 + 0.5*h);
          float w = (uTime - uBead.y - (1.0 - fract(uBead.y*rate + h))/rate)/${glf(BEAD.gate)};
          if (w <= 0.0) continue;
          r *= smoothstep(0.0, 1.0, w);
        }
#endif
#ifdef PAIR
        if (two > 0.5){
          // The life of a pair. Both bead up and grow heavy as a lone drop does. The runner lets go and creeps down
          // (further on, where its outline is known). At the moment they meet, its outline reaches the lower
          // drop's: over the join (uj, eased: sj) it empties into the lower drop and is drawn into it, and the lower
          // drop, the one drop now, takes the water (volumes add), draws out and sets off: it picks up its pace over
          // the join and runs on faster than the runner came, and than any lone drop, thinning, and is gone off the
          // end of the run (never further than flow.x from where the runner beaded up: the search above reaches no
          // further). Its cell is then empty until the next life begins.
          // From here on this cell's drop (c, r, go) is the lower drop; the runner follows as r1.
          float rate = flow.z*(0.75 + 0.5*h) + 1e-5;                // lives a second
          float meet = mix(${glf(MERGE.meet[0])}, ${glf(MERGE.meet[1])}, hx);
          // The lower drop has let go too by then and creeps, more slowly than the runner comes (cb: how far). What
          // is left of the run from where they meet, the one drop covers at the script's speed: its way on, 0..1 of
          // that, is a cubic that sets off at the script's pace and ends at rest, less the moment it takes to pick
          // that pace up from the creep (its speed rises over the join: no jolt).
          float cb = clamp((ph - meet)/${glf(MERGE.creep[1])} + 1.0, 0.0, 1.0);
          cb *= cb*${glf(MERGE.creep[0])};
          float left = flow.x + pb.y - ${glf(MERGE.creep[0])};
          float s = (ph - meet)*${glf(MERGE.speed)}/(left*rate);
          if (s >= 1.0) continue;
          s = max(s, 0.0);
          float uj = min(s*left*${glf(1 / (MERGE.join * MERGE.speed))}, 1.0), sj = uj*uj*(3.0 - 2.0*uj), m = 1.0 - sj;
          float way = s*(${glf(MERGE.pace)} + s*(${glf(3 - 2 * MERGE.pace)} + s*${glf(MERGE.pace - 2)})) - (${glf(MERGE.pace)} - ${glf(2 * MERGE.creep[0] / MERGE.creep[1] / MERGE.speed)}*rate)*${glf(MERGE.join * MERGE.speed)}/left*uj*(1.0 - uj*uj*(1.0 - 0.5*uj));
          float down = -pb.y + cb + left*way;
          float ra = r*mix(0.04, 1.0, smoothstep(0.0, 0.30, ph))*(1.0 + 0.08*smoothstep(0.3, 0.46, ph));
          pr = vec4(ra, q, max(ph - ${glf(MERGE.go)}, 0.0)/(meet - ${glf(MERGE.go)}), down);
          pm = vec2(sj, -pb.y);
          // the water passes from the runner to the lower drop (their volumes add, at every moment of it); once it
          // has all passed the runner's radius is 0, said outright: pow(0, y) is not exactly 0 on every chip
          r1 = m > 0.0 ? ra*pow(m, 0.3333) : 0.0;
          c1 = c + pa;
          c = c1 + vec2(pb.x*m, -down);                             // (drawn onto the runner's line as they join)
          r = ra*pow(q*q*q + sj, 0.3333)*(1.0 - 0.3*smoothstep(0.0, 1.0, s));
          go = ${glf(MERGE.draw)}*sj + ${glf(1 - MERGE.draw)}*smoothstep(0.0, 1.0, s);
          // its own short wet line, drawn in as they join; then the one line (which is the runner's until then)
          tl = m > 0.0 ? cb*m : down;
          f = 1.0 - smoothstep(${glf(MERGE.fade)}, 1.0, s);
        } else {
#endif
        go = smoothstep(0.46, 1.0, ph);
        tl = flow.x*go*go;
        c.y -= tl;
        r *= mix(0.04, 1.0, smoothstep(0.0, 0.30, ph))*(1.0 - 0.3*smoothstep(0.62, 1.0, ph))*(1.0 + 0.08*smoothstep(0.3, 0.46, ph));
        f = 1.0 - smoothstep(0.84, 1.0, ph);
#ifdef PAIR
        }
#endif
#endif
      }
#endif
#ifdef BEAD
      f *= seen;
#endif
#ifdef WIPE
      f *= seenW;
#endif
      vec2 d0 = g - c;
      // not a perfect circle: each drop is stretched along its own axis (a little, to about 1.4 : 1), draws longer
      // as it runs, and has an uneven edge
      vec2 dv = d0;
      float ang0 = hash21(cid + 2.2)*6.2832, hb = hash21(cid + 3.3), el = 1.0 + 0.4*hb*hb;
      vec2 ax = vec2(cos(ang0), sin(ang0)), ay = vec2(-ax.y, ax.x);
      dv = ax*(dot(d0, ax)/el) + ay*(dot(d0, ay)*sqrt(el));
      dv.y /= 1.0 + 0.5*go;
      if (dv.y < 0.0) dv.y /= 1.0 + sag;          // the lower half bulges with gravity
      float tn = length(dv)/r;
#ifdef PAIR
      // (what the outline's unevenness goes by and the radius the offset is told in: this drop's own, unless it is
      // one of a pair still two)
      vec2 wv = dv; float wa = 1.0, ws = 0.0, ru = r;
      if (r1 > 0.0){
        // The runner of a pair, until the two are one. What it has to close is the paint between their outlines:
        // the way to the lower drop less each one's reach along the line between them (its ellipse, which lies
        // across the other's; the runner sags and is drawn out) and half the neck, so the two just touch at the
        // moment they meet. It closes that at its own gathering pace on top of the lower drop's creep: it is
        // always the faster of the two, and the paint between them only ever narrows.
        float kk = ${glf(MERGE.neck)}*pr.y*pr.x;
        float gap = pm.y - pr.x*inversesqrt(ay.y*ay.y/(el*el) + ax.y*ax.y*el)*(1.0 + sag)*${glf(1 + 0.5 * MERGE.long)} - pr.x*pr.y*inversesqrt(ax.y*ax.y/(el*el) + ay.y*ay.y*el) - 0.5*kk;
        kk *= 1.0 - pm.x;                          // (it closes as the runner sinks in: once inside, one drop, one lens)
        float yr = mix(max(gap, 0.0)*pow(pr.z, ${glf(MERGE.gather)}) + min(pr.w - pm.y, ${glf(MERGE.creep[0])}), pr.w, pm.x);
        c1.y -= yr;
        vec2 d1 = g - c1;
        vec2 dv1 = ay*(dot(d1, ay)/el) + ax*(dot(d1, ax)*sqrt(el));
        dv1.y /= 1.0 + ${glf(0.5 * MERGE.long)}*min(pr.z, 1.0);
        if (dv1.y < 0.0) dv1.y /= 1.0 + sag;
        // one outline round both: where they are nearer than the neck the two flow together, and so do the offsets
        // the drop is shaded by, so the lens of the one passes into the lens of the other with no edge between
        float sa = length(dv) - r, sb = length(dv1) - r1;
        float hh = clamp(0.5 + 0.5*(sb - sa)/kk, 0.0, 1.0);
        ru = mix(r1, r, hh);
        tn = max(1.0 + (mix(sb, sa, hh) - kk*hh*(1.0 - hh))/ru, 0.0);
        if (hh < 0.5){ wv = dv1; ws = 5.7; }
        wa = abs(2.0*hh - 1.0);
        dv = mix(dv1, dv, hh);
        if (yr > 0.0){
          // the runner's wet line, from where it let go: it becomes the one drop's as the runner is drawn in
          vec2 dr = vec2(d1.x, d1.y - clamp(d1.y, 0.0, yr));
          float r2 = mix(pr.x, r, pm.x)*0.38;
#ifdef WIPE
          r2 *= max(wipeLine, 1e-3);
#endif
          float tn2 = length(dr)/r2;
          if (tn2 < best){
            best = tn2; rr = r2; o = dr/r2; fa = f*0.9;
#ifdef WIPE
            wipeRun = 0.0;
#endif
          }
        }
      }
      if (tn < 1.5) tn /= 1.0 + 0.2*wa*(noise(wv/(length(wv) + 1e-5)*1.9 + cid*0.43 + ws) - 0.5);
#else
      if (tn < 1.5) tn /= 1.0 + 0.2*(noise(dv/(length(dv) + 1e-5)*1.9 + cid*0.43) - 0.5);
#endif
      if (tn < best){
        best = tn; rr = r; o = dv/r; fa = f;
#ifdef PAIR
        rr = ru; o = dv/ru;
#endif
#ifdef WIPE
        wipeC = c; wipeRun = 1.0;
#ifdef PAIR
        wipeD = r1 > 0.0 ? c1 : c;
#endif
#endif
      }
#ifdef RUN
      if (tl > 0.0){
        // the wet line it leaves: a thin capsule from the drop up to where it let go
        vec2 dr = vec2(d0.x, d0.y - clamp(d0.y, 0.0, tl));
        float r2 = r*0.38;
#ifdef WIPE
        r2 *= max(wipeLine, 1e-3);                 // cut where a path crosses it: it thins to nothing there
#endif
        float tn2 = length(dr)/r2;
        if (tn2 < best){
          best = tn2; rr = r2; o = dr/r2; fa = f*0.9;
#ifdef WIPE
          wipeRun = 0.0;
#endif
        }
      }
#endif
      if (runs > 0.0 && hash21(cid + 9.3) < 0.06){
        // a run: a thinner capsule from the centre down, with a rounded head
        float len = r*mix(0.6, 1.4, hash21(cid + 1.9));
        vec2 dr = vec2(dv.x, dv.y - clamp(dv.y, -len, 0.0));
        float r2 = r*0.35;
        float tn2 = length(dr)/r2;
        if (tn2 < best){ best = tn2; rr = r2; o = dr/r2; fa = f; }
      }
    }
  }
  tt = best;
  return best < 1.6 ? 1.0 : 0.0;
}
// One layer of drops over col (k: 0 the mist between the beads .. 4 the largest drops; flow: see beads).
vec3 layer(vec3 col, int k, vec2 q, float t, float blur, float sag, float d0, float density, float zoom, float hole, vec2 qc, vec4 flow){
  vec2 LP = vec2(-LD.y, LD.x);     // along the bar
  float sc, dens, rmin, rmax;
  if (k == 0){ sc = 85.0; dens = 0.45; rmin = 0.03; rmax = 0.05; }        // mist between the beads
  else if (k == 1){ sc = 46.0; dens = 0.42; rmin = 0.06; rmax = 0.12; }
  else if (k == 2){ sc = 27.0; dens = 0.46; rmin = 0.11; rmax = 0.26; }
  else if (k == 3){ sc = 14.0; dens = 0.36; rmin = 0.15; rmax = 0.32; }
  else if (k == 4){ sc = 8.5; dens = 0.26; rmin = 0.18; rmax = mix(0.30, 0.22, uStudio); }   // the largest drops: about 55px on a computer (they were 90), and few
  else { sc = 9.0; dens = 0.3; rmin = 0.15; rmax = mix(0.3, 0.22, uStudio); }                // the running drops (live hero only)
  // the two finest layers melt into the blur above and below the focus band
  float keep = k <= 1 ? 1.0 - smoothstep(0.45, 0.65, blur) : 1.0;
  if (keep <= 0.0) return col;
  vec2 o; float rr; float tn; float fa;
  vec4 clr = vec4(qc*sc + float(k)*17.3, vec2(0.7, 1.2)/(${glf(SPAN)}*zoom*sc));   // on screen: length((uv - .5)*vec2(asp*.7, 1.2))
#ifdef BEAD
${BEAD.turn.map((t, k) => `  ${k ? 'else ' : ''}if (k == ${k}) beadTurn = vec3(${t.map(glf).join(', ')});`).join('\n')}
  // the beading spreads from the corner the light comes from: across the frame, along the light's own way
  beadTurn.x += ${glf(BEAD.lead)}*dot(q - qc, LD)/(${glf(SPAN)}*zoom*(uRes.x/uRes.y*LD.x - LD.y));
#endif
#ifdef WIPE
  wipeGrid = vec2(1.0/sc, float(k)*17.3);
  wipeTurn = vec3(0.0); wipeNear = 0.0; wipeRun = 0.0;
  if (k >= 2) wipeNear = wipePix.a;
${WIPE.turn.map((t, k) => (k < 2 ? '' : `  ${k > 2 ? 'else ' : ''}if (k == ${k}) wipeTurn = vec3(${t.map(glf).join(', ')});\n`)).join('')}#endif
  // on cream paint every drop shows, so the studio carries fewer of them and the wordmark keeps its room
  float b = beads(q*sc + float(k)*17.3, dens*density*(1.0 - 0.4*uStudio), rmin, rmax, k == 0 ? 0.0 : sag, (k >= 3 && k < 5) ? RUNS : 0.0, clr, hole, flow, o, rr, tn, fa);
  if (b < 0.5) return col;
#if defined(WIPE) && defined(RUN)
  // a running drop the finger passes over on its way down is gone too, while the paint under its centre is freshly
  // wiped (its wet line above the path stays); one that runs into an older path crosses it. It moves, so it reads
  // the map smoothly, and its own byte of it (g, gone in WIPE.under[1] seconds): it shrinks into a fresh path's soft
  // edge and grows out of the far one, or out of the path as that byte runs down, and never jumps
  if (wipeRun > 0.5 && wipePix.a > 0.0){
    float under = 1.0 - smoothstep(0.0, ${glf(1 - WIPE.under[0] / WIPE.under[1])}, wipeSoft(wipeAt(wipeC)).g);
#ifdef PAIR
    // (a pair still two is one thing here as well: both are gone while either one is on freshly wiped paint)
    if (wipeD != wipeC) under = min(under, 1.0 - smoothstep(0.0, ${glf(1 - WIPE.under[0] / WIPE.under[1])}, wipeSoft(wipeAt(wipeD)).g));
#endif
    if (under <= 0.0) return col;
    tn /= under; o /= under; rr *= under; fa *= under;
    if (tn >= 1.6) return col;
  }
#endif
  float soft = 0.025 + blur*0.30*(k == 4 ? 1.0 : 0.7);
  float a = (1.0 - smoothstep(1.0 - soft, 1.0 + soft, tn))*keep;
#ifdef WIPE
  // the two finest classes are a pixel or two wide: each comes back by the pixel's own value, the smaller ones first
  if (k <= 1 && wipePix.r > 0.0){
    vec3 turn = k == 0 ? vec3(${WIPE.turn[0].map(glf).join(', ')}) : vec3(${WIPE.turn[1].map(glf).join(', ')});
    float back = smoothstep(0.0, 1.0, (wipeAge(wipePix.r) - turn.x - turn.y*clamp((rr - rmin)/(rmax - rmin), 0.0, 1.0))/turn.z);
    if (k == 0) a *= back; else fa *= back;
  }
#endif
  float tt = clamp(tn, 0.0, 1.0);
  float z = sqrt(max(1.0 - tt*tt, 0.0));
  vec3 n = normalize(vec3(o*1.25, z*0.8 + 0.2));      // a flattened dome: broad streak highlights
  float fres = pow(1.0 - z, 2.5);
  // where the bar is for this bead (dc: its centre's distance from the bar). The light comes from the
  // bar's side, weaker the further away, but never gone: every drop keeps a little of the bar.
  float dc = d0 - dot(o*(rr/sc), LD);
  float near = exp(-dc*dc*3.0);
  float lit = max(near, 0.15);
  vec3 L = normalize(vec3(-LD*clamp(dc, -1.0, 1.0)*0.6, 0.8));
  // away from the bar, in the paint's plane: at least a third of a side, so the crescent never vanishes
  vec2 away = LD*clamp(sign(dc)*max(abs(dc)/0.2, 0.35), -1.0, 1.0);
  vec2 on = normalize(o + vec2(1e-4, 0.0));
  float lightSide = max(dot(on, -away), 0.0);
  // the bar reflected in the dome: a short streak along the bar's axis, inside the drop
  vec3 R = reflect(vec3(0.0, 0.0, -1.0), n);
  vec2 dv2 = (R - L).xy;
  float al = dot(dv2, LP), ac = dot(dv2, LD);
  float spec = exp(-(al*al*mix(14.0, 4.0, blur) + ac*ac*mix(110.0, 24.0, blur)))*(1.0 + 1.0*near)*uIntro*(1.0 - blur*0.5);
  vec3 rimCol = mix(GOLD_HI, CORE, near);
  if (k == 0){
    // micro-droplets: just a rim and a glint, no refraction
    float rim0 = fres*(0.3 + 0.7*lightSide);
    vec3 c0 = col*(1.0 - smoothstep(0.5, 0.97, tt)*0.18) + rimCol*rim0*(0.08 + 0.7*near)*uIntro + CORE*spec*0.6;
    return mix(col, c0, a);
  }
  // looking into the drop: a convex lens on a mirror shows the scene upright and squeezed (several
  // radii of paint in each direction), pulled a little toward the light: the half facing the bar
  // carries the bar's halo, the far half the darker paint
  vec2 qr = q + o*(rr/sc)*2.6 - away*0.12*rr;
  vec3 c = envFast(qr, t, 0.6)*mix(0.72, 0.9, uStudio)*(1.0 - fres*0.85)*(1.0 + 0.05*uStudio);
  c = mix(c, col*0.95, 0.24);                          // water is clear: the paint shows through it
  // the meniscus: a dark band just inside the edge (on cream paint a thinner, lighter one)
  c *= 1.0 - mix(smoothstep(0.70, 0.97, tt)*0.58, smoothstep(0.82, 0.98, tt)*0.38, uStudio);
  // a darker crescent on the side away from the bar
  c *= 1.0 - 0.55*smoothstep(0.3, 0.95, dot(o, away))*smoothstep(0.5, 1.0, tt);
  // the bar compressed into the drop: a short warm streak on the bar's side (the lit face of every
  // drop in the reference), falling off slowly with distance so far drops still carry it
  float ib = dot(o, LD) + clamp(dc*2.0, -0.7, 0.7);
  float img = exp(-ib*ib*12.0)*exp(-pow(dot(o, LP), 2.0)*1.5)*(1.0 - smoothstep(0.7, 0.95, tt))*(0.35 + 0.65*exp(-dc*dc*0.6));
  c += mix(GOLD*0.9, CORE, near)*img*0.5*uIntro*(1.0 - uStudio*0.3);
  // fresnel-bright rim, lit on the bar's side (on cream: bright on the bar's side, shaded opposite);
  // the cool panel in the far rim
  float rim = fres*(mix(0.25, 0.15, uStudio) + mix(0.75, 0.85, uStudio)*lightSide);
  c += rimCol*rim*(0.6 + 0.75*near)*uIntro*(1.0 - uStudio*0.8);
  c += vec3(1.0)*rim*0.16*uStudio*uIntro;
  c += COOL*fres*(1.0 - lightSide)*0.02*(1.0 - uStudio)*uIntro;
  c += CORE*spec*(1.0 + 1.2*uStudio);
  // glass drops, as on a window (the owner's raindrop photos): a crisp pin of light on the bar's side, a brighter
  // crescent along that edge, and the light gathered into a soft spot on the far side inside (the caustic)
  vec2 hp = -away*0.52 + vec2(0.0, 0.06);
  float inside = 1.0 - smoothstep(0.8, 1.0, tt);
  c += GOLD_HI*exp(-dot(o - hp, o - hp)*30.0)*2.0*uIntro*(1.0 - blur*0.5)*inside*(1.0 - 0.5*uStudio);
  vec2 cp2 = away*0.5;
  c += GOLD*exp(-dot(o - cp2, o - cp2)*9.0)*0.34*lit*uIntro*inside*(1.0 - 0.6*uStudio);
  c += rimCol*fres*lightSide*0.8*uIntro*(1.0 - uStudio*0.7);
  // on the paint around the drop: a soft contact shadow on the far side, and the bar's light
  // focused through the drop onto the paint just beyond it (a bright lens caustic on cream)
  float outside = step(1.0, tn);
  vec2 cp = o + away*1.15;
  float caus = exp(-dot(cp, cp)*6.8)*smoothstep(1.5, 1.0, tn)*outside*lit;
  float shadow = smoothstep(1.3, 1.0, tn)*outside*(0.5 + 0.5*dot(on, away))*0.35;
  vec3 ground = col*(1.0 - shadow) + GOLD*caus*0.25*uIntro*(1.0 - uStudio) + vec3(1.0)*caus*0.35*uStudio;
  return mix(col, mix(ground, c, a), fa);      // a moving drop fades in and out with its shadow and caustic
}`;

  // Wet paint: what the clear coat reflects (a near-black studio, the warm bar with its
  // bloom, a faint cooler panel beside it), then five layers of beads over it.
  const PAINT = `
// The environment seen in the clear coat at q. d is the distance to the bar; sharp (0..1)
// widens and dims the core where the picture is out of focus. The bar is anisotropic:
// stretched along its axis, soft across it, never a hard-edged band.
vec3 envAt(float d, float sharp){
  float ds = d + 0.42;
  // a tall frame (a phone): the bar's band runs its whole height, so the same band on the paint would cover about
  // twice the share of the screen it does on a desk. There it is drawn narrower, core and body, and its body a little
  // dimmer (and the live hero's paint zooms out a little more), so its gold covers about a desk's share of the screen
  float portrait = 1.0 - min(uRes.x/uRes.y, 1.0);
  vec3 base = mix(vec3(0.003, 0.003, 0.004), vec3(0.94, 0.93, 0.91), uStudio);
  // the studio preset: a wide white softbox panel beside the warm bar
  base = mix(base, vec3(0.985, 0.98, 0.97), smoothstep(0.30, 0.22, abs(ds))*0.95*uStudio);
  float k = mix(80.0, 420.0, sharp)*mix(1.0, 1.5, portrait);
  float core = exp(-d*d*k)*sqrt(k/420.0);
  float body = exp(-d*d*mix(${glf(BODY[0])}, ${glf(BODY[1])}, portrait));
  // the halo: a wide, dim amber spill that keeps the whole panel warm, so the drops have light to bend
  float halo = exp(-d*d*1.8);
  vec3 bar = ((CORE*core*2.4 + GOLD*body*1.2)*mix(1.0, 0.7, portrait) + AMBER*halo*0.26)*mix(1.0, 0.35, uStudio);
  vec3 c = base + bar*uIntro;
  // a second, cooler reflection beside the bar: the soft edge of a panel, a wide gaussian with no edge
  float d2 = d + 0.52;
  c += COOL*exp(-d2*d2*40.0)*0.015*(1.0 - uStudio)*uIntro;   // (the cool panel beside the bar is nearly gone: it turned the amber olive)
  return c;
}
vec3 env(vec2 q, float t, float sharp){ return envAt(lightD(q, t), sharp); }
// the same without the orange peel: for what a drop refracts (cheaper)
vec3 envFast(vec2 q, float t, float sharp){ return envAt(dot(q, LD) - lightPos(t) + curvature(q), sharp); }

#ifdef BEAD
uniform vec2 uBead;        // seconds of the beading shown; the paint's time at its first picture
vec3 beadTurn;
#endif
#ifdef WIPE
// The wipe map (the script's WIPE and start()), a small picture laid on the paint. In each texel: r how lately it was
// wiped (1 just now, falling to 0 over WIPE.back), b the same over the running drops' longer memory (WIPE.run), g the
// same over a second or so (WIPE.under: freshly wiped, for a drop on its way down), and a, a note that spares most
// pixels the looking up: a wiped drop may be near enough to show here (round the path, and down as far as a running
// drop gets from where it beaded up; as long as b lasts).
uniform sampler2D uWipeMap;
uniform vec3 uWipe;        // the map on the paint: its corner, and its texels to a unit of paint
uniform vec2 uWipeN;       // one over its width and its height in texels
uniform vec2 uWipeT;       // r and b fall a step at a time, all texels at once: seconds into the present step of each
vec4 wipePix;              // the map at this pixel
vec3 wipeTurn;             // this layer's turn to come back (z = 0: not drop by drop)
float wipeNear;            // the note at this pixel, for a layer whose drops look themselves up (0: nothing to look up)
vec2 wipeGrid;             // from this layer's grid to the paint: one over its scale, its offset
vec2 wipeC;                // the drop found at this pixel: its centre (in its grid),
float wipeRun;             // and 1 if it is the drop itself (0: its wet line)
#ifdef MERGE
vec2 wipeD;                // and, for one of a pair still two, the other one's centre (else its own again)
#endif
float wipeLine;            // how much of a wet line shows at this pixel
// a place in a layer's grid, in the map's texels; a drop reads the one texel it is in (never a blend of two: the
// steps of two texels blended would make its size tremble), so what it reads moves on evenly
vec2 wipeAt(vec2 c){ return ((c - wipeGrid.y)*wipeGrid.x - uWipe.xy)*uWipe.z; }
vec4 wipeIn(vec2 c){ return texture2D(uWipeMap, (floor(wipeAt(c)) + 0.5)*uWipeN); }
// The map for a pixel, at t (in texels): what is seen by the pixel (the film, the finest beads, a wet line cut) wants
// no trace of the texels, and the plain blend between four of them leaves faint straight lines along a straight
// stroke. This is the smooth one (a cubic B-spline over sixteen texels, read as four blended taps).
vec4 wipeSoft(vec2 t){
  vec2 i = floor(t - 0.5), f = t - 0.5 - i, f2 = f*f, f3 = f2*f;
  vec2 w0 = (1.0 - f)*(1.0 - f)*(1.0 - f)/6.0, w1 = (3.0*f3 - 6.0*f2 + 4.0)/6.0, w3 = f3/6.0;
  vec2 g0 = w0 + w1, g1 = 1.0 - g0;
  vec2 a = (i + 0.5 + w1/g0 - 1.0)*uWipeN, b = (i + 0.5 + w3/g1 + 1.0)*uWipeN;
  return mix(mix(texture2D(uWipeMap, b), texture2D(uWipeMap, vec2(a.x, b.y)), g0.x), mix(texture2D(uWipeMap, vec2(b.x, a.y)), texture2D(uWipeMap, a), g0.x), g0.y);
}
// seconds since a place was wiped, from its r (WIPE.back and more: never, or every bead is back)
float wipeAge(float v){ return (1.0 - v)*${glf(WIPE.back)} + uWipeT.x; }
#endif
#ifdef LITE
#define K0 1     // phones: the mist between the beads is a pixel wide, skip it (keeps the frame cost); the fine beads stay
#define RUNS 0.0
#else
#define K0 0
#define RUNS 1.0
#endif
// The drops (the script's DROPS), for those that stay where they are: JMAX is how many cells above its own a pixel
// looks for a drop (one; two where the Bead moment's drops roll)
#ifdef ROLL
#define JMAX 2
#else
#define JMAX 1
#endif
${DROPS}
#ifdef FLOW
// and once more for the live hero's running drops, as beadsRun() and layerRun(): they come from up to three cells above
#undef JMAX
#define JMAX 3
#define RUN
#ifdef MERGE
#define PAIR
#endif
#define beads beadsRun
#define layer layerRun
${DROPS}
#undef layer
#undef beads
#endif
// hole: 0..1, a clearing behind the hero's text (the studio on a wide screen): the drops thin out
// over an ellipse round the wordmark, tagline and buttons and keep their crisp edges everywhere else
vec3 paint(vec2 uv, float asp, float t, float density, float zoom, float hole){
  vec2 q = (uv - 0.5)*vec2(asp, 1.0)*${glf(SPAN)}*zoom + vec2(t*${glf(PAN[0])}, t*${glf(PAN[1])});
  vec2 qc = vec2(t*${glf(PAN[0])}, t*${glf(PAN[1])});    // the text block's centre: the middle of the screen
  // shallow depth of field: sharp across the middle band, soft above and below
  float blur = smoothstep(0.10, 0.48, abs(uv.y - 0.46 - 0.04*sin(t*0.05)));
  float d0 = lightD(q, t);
  vec3 col = envAt(d0, 1.0 - blur*0.85);
  float body = exp(-d0*d0*60.0);
  // metallic flake: tiny sparkles, only where the bar lights the paint
  float fl = step(0.9955, hash21(floor(q*640.0)));
  col += GOLD_HI*fl*body*(1.0 - blur)*uIntro*(1.0 - uStudio*0.7);
  float sag = 0.18*(1.0 - blur);
#ifdef WIPE
  // (read a little to one side, by the film's own unevenness: the path's edge wanders as water does, with no straight line in it)
  float un = noise(q*${glf(WIPE.film.waves)});
  wipePix = wipeSoft((q - uWipe.xy)*uWipe.z + (un - 0.5)*${glf(WIPE.warp)});
  float wage = wipeAge(wipePix.r);
  wipeLine = smoothstep(${glf(WIPE.line[0])}, ${glf(WIPE.line[1])}, wage);
  if (wipePix.r > 0.0){
    // the path is clean and still wet, never a dry patch: a thin, uneven film of water lies on it. The light shows in
    // it as in the clear coat, bent a little by the film's unevenness (one more look at the room, as film() takes
    // five for the Bead Test's sheet), under a faint haze of the light, strongest near the bar (on cream paint a
    // faint shade). It dries from its edges as the beads come back
    float wet = smoothstep(${glf(WIPE.film.edge[0])}, ${glf(WIPE.film.edge[1])}, wipePix.r)*(1.0 - smoothstep(${glf(WIPE.film.dry[0])}, ${glf(WIPE.film.dry[1])}, wage));
    col = mix(col, envAt(d0 + (un - 0.5)*${glf(WIPE.film.bend)}, 1.0 - blur*0.85), wet);
    col += GOLD*exp(-d0*d0*${glf(WIPE.film.near)})*(${glf(WIPE.film.even[0])} + ${glf(WIPE.film.even[1])}*un)*wet*${glf(WIPE.film.haze)}*uIntro*(1.0 - uStudio);
    col *= 1.0 - (${glf(WIPE.film.even[0])} + ${glf(WIPE.film.even[1])}*un)*wet*${glf(WIPE.film.shade)}*uStudio;
  }
#endif
#ifdef FLOW
  for (int k = K0; k < 5; k++) col = layer(col, k, q, t, blur, sag, d0, density, zoom, hole, qc, vec4(0.0));
  // the running drops on their own layer, so only it carries the code that moves them
  return layerRun(col, 5, q, t, blur, sag, d0, density, zoom, hole, qc, uFlow);
#else
  // (with ROLL, in the stills' program, only the largest drops roll)
  for (int k = K0; k < 5; k++) col = layer(col, k, q, t, blur, sag, d0, density, zoom, hole, qc, k == 4 ? uFlow : vec4(0.0));
  return col;
#endif
}
// A sheet of water lying flat on bare paint (the Bead Test's "before" side): soft
// ripples, the bar smeared along the film, puddle edges that catch the light.
vec3 film(vec2 uv, float asp, float t){
  vec2 q = (uv - 0.5)*vec2(asp, 1.0)*${glf(SPAN)} + vec2(t*${glf(PAN[0])}, t*${glf(PAN[1])});
  float m = fbm(q*1.4 + 5.0) - 0.5;
  float inside = smoothstep(-0.012, 0.012, m);
  float edge = exp(-m*m*1800.0);
  vec2 rip = vec2(noise(q*6.0 + t*0.1), noise(q*6.0 + 7.0 - t*0.08)) - 0.5;
  vec2 qf = q + rip*0.09*inside;
  vec3 dry = env(q, t, 0.9);
  // the bar smeared along the film: five taps across the sheet
  vec3 wet = vec3(0.0);
  for (int i = -2; i <= 2; i++) wet += envFast(qf + vec2(0.0, 0.03*float(i)), t, 0.3);
  wet /= 5.0;
  // the sheet lifts the paint a shade and smears the studio into it
  wet = wet*1.08 + vec3(0.05, 0.05, 0.06)*(1.0 - uStudio) + COOL*(noise(q*2.5 + 1.0) - 0.5)*0.03*(1.0 - uStudio);
  float d = lightD(q, t);
  // one soft, stretched highlight where the ripples face the bar
  vec3 nr = normalize(vec3(-rip*0.6, 1.0));
  vec3 Lf = normalize(vec3(-LD*clamp(d, -1.0, 1.0)*0.6, 0.8));
  vec3 Hf = normalize(Lf + vec3(0.0, 0.0, 1.0));
  wet += CORE*pow(max(dot(nr, Hf), 0.0), 60.0)*0.3*exp(-d*d*4.0)*uIntro;
  vec3 c = mix(dry, wet, inside);
  // the meniscus catches the bar only where the puddle's edge faces it (a real highlight is one-sided),
  // and only near the bar; the edge is a soft sheen, never a drawn outline
  float near = exp(-d*d*14.0);
  const float eps = 0.012;
  vec2 gm = vec2(fbm(q*1.4 + 5.0 + vec2(eps, 0.0)), fbm(q*1.4 + 5.0 + vec2(0.0, eps))) - 0.5 - m;
  float facing = smoothstep(0.0, 0.35, dot(normalize(-gm + vec2(1e-5, 0.0)), -LD*sign(d + 1e-5)));
  c += CORE*edge*facing*(0.012 + 0.3*near)*uIntro*(1.0 - uStudio*0.8);
  c *= 1.0 - edge*0.25*uStudio;                                    // on cream paint the edge reads dark
  return c;
}`;

  // Black quilted leather: diamond-stitched cushions in gold thread, with a
  // soft grain, lit from the upper left with the gold light passing across.
  const LEATHER = `
vec3 cellv(vec2 p){
  vec2 i = floor(p), f = fract(p);
  float d = 8.0; vec2 best = vec2(0.0);
  for (int y = -1; y <= 1; y++){
    for (int x = -1; x <= 1; x++){
      vec2 g = vec2(float(x), float(y));
      vec2 r = g + hash22(i + g)*0.8 + 0.1 - f;
      float dd = dot(r, r);
      if (dd < d){ d = dd; best = r; }
    }
  }
  return vec3(sqrt(d), best);
}
vec3 leather(vec2 uv, float asp, float t){
  vec2 q = (uv - 0.5)*vec2(asp, 1.0)*1.2;
  vec3 L = normalize(vec3(-0.5, 0.62, 0.6));          // light from the upper left
  // diamond quilting: two families of stitch lines
  const vec2 A = vec2(3.2, 2.1);
  float lenA = length(A);
  float u = dot(q, A), v = dot(q, vec2(-A.x, A.y));
  float fu = fract(u) - 0.5, fv = fract(v) - 0.5;
  // cushion height and its slope
  float pu = 1.0 - pow(2.0*abs(fu), 2.4), pv = 1.0 - pow(2.0*abs(fv), 2.4);
  float h = pu*pv;
  float dpu = -2.4*pow(2.0*abs(fu) + 1e-4, 1.4)*2.0*sign(fu);
  float dpv = -2.4*pow(2.0*abs(fv) + 1e-4, 1.4)*2.0*sign(fv);
  vec2 grad = (dpu*pv)*A + (pu*dpv)*vec2(-A.x, A.y);
  // fine grain on top
  vec3 c1 = cellv(q*70.0);
  vec2 grain = -c1.yz*0.22*smoothstep(0.02, 0.45, c1.x);
  vec3 n = normalize(vec3(-grad*0.055 + grain, 1.0));
  float key = exp(-dot(q - vec2(-0.45, 0.55), q - vec2(-0.45, 0.55))*1.1);
  vec3 base = mix(vec3(0.055, 0.055, 0.058), vec3(0.62, 0.60, 0.57), uStudio);
  float diff = clamp(dot(n, L), 0.0, 1.0);
  vec3 col = base*(0.25 + 1.0*key)*(0.35 + 0.95*diff);
  col *= 0.55 + 0.45*smoothstep(0.0, 0.35, h);        // creases at the stitches
  col *= 0.92 + (fbm(q*5.0 + 2.0) - 0.5)*0.3;
  vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
  float spec = pow(max(dot(n, H), 0.0), 14.0);
  col += vec3(0.15, 0.15, 0.16)*spec*(0.25 + key)*0.8;
  float d = dot(q, LD) - lightPos(t)*0.8;
  float band = exp(-d*d*3.5);
  col += GOLD*band*(0.02 + spec*0.42)*uIntro;
  // gold thread along both families of lines
  for (int k = 0; k < 2; k++){
    float f = k == 0 ? fu : fv;
    vec2 dir = k == 0 ? vec2(-A.y, A.x) : vec2(A.y, A.x);
    float along = dot(q, dir)/lenA;
    float dist = (0.5 - abs(f))/lenA;                 // q units from the line
    float a = dist/0.0048;
    float st = fract(along/0.024);
    float dash = smoothstep(0.1, 0.2, st)*(1.0 - smoothstep(0.8, 0.9, st));
    if (a < 1.0){
      float br = sqrt(max(1.0 - a*a, 0.0));
      float sh = 0.45 + 0.7*br*(0.55 + 0.45*sin(st*3.1416));
      vec3 th = GOLD*sh*(0.45 + key*0.75);
      th += vec3(1.0, 0.9, 0.7)*pow(br, 10.0)*(0.12 + band*0.9)*uIntro;
      col = mix(col, th, dash*smoothstep(1.0, 0.7, a));
      col *= 1.0 - (1.0 - dash)*0.5*smoothstep(1.0, 0.0, a);   // needle holes
    }
  }
  // tufts where the lines cross
  float cross = (0.5 - abs(fu))*(0.5 - abs(fv));
  col *= 1.0 - (1.0 - smoothstep(0.0, 0.006, cross))*0.6;
  return col;
}`;

  // Specks of light in the air in front of the paint, out of focus (the owner's "extremely subtle floating
  // particles"): soft discs 16 to 36px across rising slowly, each column of the screen at its own pace, a
  // little brighter where the bar's light is, kept out of the clearing round the text, none on cream paint.
  // One per cell at most, inside its cell, so a pixel looks at one cell only.
  const HERO_MAIN = `
float motes(vec2 uv, float asp, float t){
  vec2 p = (uv - 0.5)*vec2(asp, 1.0);                     // screen heights from the middle
  // the clearing round the text; a little lower on a portrait screen, so a phone keeps a few specks above and below it
  float clear = smoothstep(0.85, 1.2, length(p/vec2(min(0.5, asp*0.45), asp < 1.0 ? 0.26 : 0.31)));
  if (clear <= 0.0) return 0.0;
  // a portrait screen keeps them to the bands above and below the text: there smaller cells, more of them taken
  float CELL = asp < 1.0 ? 0.15 : 0.18;
  float colm = floor(p.x/CELL);
  float rise = mix(0.01, 0.022, hash21(vec2(colm, 3.3)));  // screen heights a second
  vec2 g = vec2(p.x, p.y - t*rise)/CELL;
  vec2 id = floor(g);
  if (hash21(id + 0.7) > (asp < 1.0 ? 0.8 : 0.5)) return 0.0;
  vec2 h = hash22(id*1.7 + 2.3);
  float s = hash21(id + 5.1);
  float r = mix(0.05, 0.11, s*s);                         // 16 to 36px across on a desktop screen
  vec2 c = 0.2 + h*0.6 + vec2(0.05*sin(t*0.21 + h.y*6.283), 0.0);
  float d = length(fract(g) - c)/r;
  float m = smoothstep(1.0, 0.3, d)*(0.8 + 0.2*d);        // a soft disc, its rim a touch brighter: out of focus
  m *= 0.8 + 0.2*sin(t*0.5 + h.x*40.0);
  return m*mix(1.0, 0.55, s)*clear;                       // the larger (nearer) ones fainter
}
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  float asp = uRes.x/uRes.y;
  // the studio's clearing behind the text: whole on wide screens, most of it on a phone (on the black paint a phone's
  // drops leave the text its room; on the ivory, where Home's hero is now in light mode, their grey rims would sit in
  // the gold words' strokes)
  vec3 c = paint(uv, asp, uTime, uDensity, uZoom, uStudio*max(0.7, smoothstep(0.9, 1.2, asp)));
  if (uMotes > 0.0){
    float m = motes(uv, asp, uTime);
    if (m > 0.0){
      vec2 q = (uv - 0.5)*vec2(asp, 1.0)*${glf(SPAN)}*uZoom + vec2(uTime*${glf(PAN[0])}, uTime*${glf(PAN[1])});
      float d = dot(q, LD) - lightPos(uTime);
      c += CORE*m*(0.055 + 0.045*exp(-d*d*10.0))*uIntro*(1.0 - uStudio)*uMotes;
    }
  }
  gl_FragColor = vec4(finish(c, uv), 1.0);
}`;

  const ART_MAIN = `
void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  float asp = uRes.x/uRes.y;
  vec3 c;
  if (uScene < 0.5) c = paint(uv, asp, uTime, 0.32, 1.12, 0.0);
  else if (uScene < 1.5) c = paint(uv, asp, uTime, 1.0, 1.0, 0.0);
  else if (uScene < 2.5) c = leather(uv, asp, uTime);
  else if (uScene < 3.5) {
    // paint above a diagonal, leather below, a thin gold trim between
    vec2 q = (uv - 0.5)*vec2(asp, 1.0);
    float m = q.y + q.x*0.42 - 0.04;
    vec3 a = paint(uv, asp, uTime, 0.55, 1.05, 0.0);
    vec3 b = leather(uv, asp, uTime + 3.0);
    c = mix(b, a, smoothstep(-0.004, 0.004, m));
    float trim = exp(-m*m*26000.0);
    c = mix(c, GOLD_HI, trim*0.9);
    c += GOLD*exp(-m*m*900.0)*0.12;
  }
  else c = film(uv, asp, uTime);
  gl_FragColor = vec4(finish(c, uv), 1.0);
}`;

  // A program is asked for (compiled and linked: a browser does both in the background where it can) and then
  // taken: only taking it waits for it, puts it to use and reads where its uniforms are. program() does both at
  // once; the live hero asks for its everyday program some seconds before it takes it (see start()).
  function ask(gl, frag) {
    const prog = gl.createProgram();
    const sh = [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]].map(([type, src]) => {
      const s = gl.createShader(type);
      gl.shaderSource(s, src);
      gl.compileShader(s);
      gl.attachShader(prog, s);
      return s;
    });
    gl.linkProgram(prog);
    return { prog, sh };
  }
  function take(gl, asked) {
    const prog = asked.prog;
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      for (const s of asked.sh) if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || 'shader error');
      throw new Error(gl.getProgramInfoLog(prog) || 'link error');
    }
    gl.useProgram(prog);
    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const loc = gl.getAttribLocation(prog, 'aPos');
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
    const u = (n) => gl.getUniformLocation(prog, n);
    return { prog, sh: asked.sh, buf, loc, uRes: u('uRes'), uTime: u('uTime'), uIntro: u('uIntro'), uDensity: u('uDensity'), uZoom: u('uZoom'), uScene: u('uScene'), uStudio: u('uStudio'), uSweep: u('uSweep'),
      uSweepK: u('uSweepK'), uFlow: u('uFlow'), uForm: u('uForm'), uMotes: u('uMotes'), uBead: u('uBead'),
      uWipeMap: u('uWipeMap'), uWipe: u('uWipe'), uWipeN: u('uWipeN'), uWipeT: u('uWipeT') };
  }
  const program = (gl, frag) => take(gl, ask(gl, frag));

  const root = document.documentElement;
  const isLight = () => root.dataset.theme === 'light';
  const clamp01 = (v) => Math.min(1, Math.max(0, +v || 0));
  // a CSS cubic-bezier as a function of 0..1 (clamped), so the script's own motion runs on the site's curves
  function bezier(x1, y1, x2, y2) {
    const B = (a, b, t) => 3 * a * (1 - t) * (1 - t) * t + 3 * b * (1 - t) * t * t + t * t * t;
    const dB = (a, b, t) => 3 * a * (1 - t) * (1 - t) + 6 * (b - a) * (1 - t) * t + 3 * (1 - b) * t * t;
    return (x) => {
      if (!(x > 0)) return 0;
      if (x >= 1) return 1;
      // Newton's method: the site's curves are nowhere flat along x, so four steps are exact far below a pixel
      let t = x;
      for (let i = 0; i < 4; i++) { const d = dB(x1, x2, t); if (d < 1e-6) break; t = Math.min(1, Math.max(0, t - (B(x1, x2, t) - x) / d)); }
      return B(y1, y2, t);
    };
  }
  const inOut = bezier(0.65, 0, 0.35, 1);   // --ease-in-out, the curve of every pass of light

  function start(canvas, opts) {
    opts = opts || {};
    const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: !!opts.still, powerPreference: 'high-performance' });
    if (!gl) return null;
    const small = Math.min(window.innerWidth, window.innerHeight) < 700;
    // slower devices render smaller and at 30 fps (?noadapt keeps full quality for checks)
    const noadapt = /[?&]noadapt/.test(location.search);
    const lowEnd = !noadapt && ((navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4);
    const scale = opts.scale || (small ? 0.55 : lowEnd ? 0.6 : 0.75);   // render below screen resolution: soft, fast
    const fps0 = opts.fps || (small || lowEnd ? 30 : 60);
    const preset = opts.scene === 'gloss' ? { density: 0.32, zoom: 1.12 } : { density: 1.0, zoom: 1.0 };
    let studio = opts.studio != null ? !!opts.studio : isLight();
    let sweep = 0.5;
    // live, the running drops travel 2.4 cells in a life of 7 to 11 s (flow: cells, the share that run, lives a
    // second) and the specks drift; a still keeps every drop where it is. Phones run them too: LITE only leaves out
    // the mist and the capsule runs
    const flow = opts.still ? [0, 0, 0] : opts.flow || [2.4, 1, 0.12];
    const motes = !opts.still && opts.motes !== false;
    // some of the running drops meet another and join it (MERGE), where they run far enough for it (and unless no
    // program with the pairs in it can be built: setup())
    let merging = opts.merge !== false && flow[0] >= MERGE.room && flow[0] <= 3.4 && flow[2] > 0;   // (3.4: as far as the drop search reaches)
    let P = null, raf = 0, last = 0, visible = true, lost = false, running = false, paused = false, stopped = false, vw = 0, vh = 0;
    let t0 = performance.now();   // set again once the shader is built, so a slow build never eats the light's fade-up
    let timeOffset = opts.time != null ? opts.time : 4 + Math.random() * 30;
    let zoom = 1, shown = { T: timeOffset, L: drift(timeOffset) }, rect = null;   // the last picture: its paint time, where its bar was

    // portrait screens see less of the surface, so zoom out a little there (and the bar's band takes less of the
    // screen); the cream studio a little more, so its drops stay small on the paint
    function applyZoom() {
      const portrait = canvas.clientHeight > canvas.clientWidth;
      zoom = preset.zoom * (portrait ? 1.45 : 1) * (studio ? 1.2 : 1);
      gl.uniform1f(P.uZoom, zoom);
    }
    // the canvas on the page, kept in page coordinates (so a scroll needs no layout). Its size is the box it is given:
    // the observer's reports below, which come from the page's own layout, so a picture never makes the page lay out
    // (measured only for a still and for enter(), called once the page is laid out; null until then). Its place is
    // the layout's, at rest (the offsets up through its parents, as app.js's pageBox reads the words), not the box's:
    // a report can come while the page is still rising into place (Home opened from the menu), and the box would
    // then say where the canvas was on its way, some pixels off, until the next report. (Read only here, with a
    // report or a measure, never with a picture or a pointer's move. The offsets count no border and no transform
    // of a parent's: none lies on that way today.)
    function place(r) {
      if (!r || !(r.width > 0)) { rect = null; return; }
      let left = 0, top = 0;
      for (let e = canvas; e; e = e.offsetParent) { left += e.offsetLeft; top += e.offsetTop; }
      rect = { left, top, w: r.width, h: r.height || 1 };
    }
    function box(measure) {
      if (!rect && measure) place(canvas.getBoundingClientRect());
      return rect && { left: rect.left - window.scrollX, top: rect.top - window.scrollY, w: rect.w, h: rect.h };
    }
    // a screen point's place on the light's axis at paint time T: the bar's centre line passes through it when the
    // bar is there (the shader's paint() coordinates and lightD(), without the orange peel)
    function axisAt(x, y, T, r) {
      const k = SPAN * zoom;
      const qx = ((x - r.left) / r.w - 0.5) * (r.w / r.h) * k + T * PAN[0], qy = (0.5 - (y - r.top) / r.h) * k + T * PAN[1];
      return qx * LD[0] + qy * LD[1] + curve(qx, qy);
    }
    // where the bar's centre line crosses the screen row y in the last picture (px; null before the canvas is placed)
    function lineX(y) {
      const r = box(!!opts.still), k = SPAN * zoom, { T, L } = shown;
      if (!r) return null;
      const qy = (0.5 - (y - r.top) / r.h) * k + T * PAN[1];
      let qx = 0;
      for (let i = 0; i < 3; i++) qx = (L - qy * LD[1] - curve(qx, qy)) / LD[0];
      return r.left + ((qx - T * PAN[0]) / ((r.w / r.h) * k) + 0.5) * r.w;
    }

    // The studio light comes on (opts.entrance, from enter(rowY, endX) on, which the page calls as the hero's intro
    // starts). Until then the bar rests where it always has, unseen (the light fades up from 0.3 s). From enter() it
    // waits at the left edge on the wordmark's row (rowY), its centre just beyond it, while the light comes up; it glides
    // across the paint until its body has cleared the word's end (endX; at least IN.to, at most IN.over of the width)
    // in IN.glide on --ease-in-out, so the crossing itself takes about IN.glide, and slows there, where its own drift
    // takes it on (over IN.back the two blend), and from then on the hero is as it always was. The path is measured
    // on the wordmark's row in widths of the screen, so a phone sees the light cross at the same pace as a desk. Its
    // clock stops while the hero is paused (the menu over it) and runs on, unseen, off the screen or in a hidden tab.
    // enter() later than 0.35 s after the shader was built (the light already up) plays nothing; a first picture that
    // comes only once the glide is under way (a stalled start, IN.at + 0.3 s after enter()) cancels it (onSkip), so the
    // bar never pops in part way across: it is at rest, as before.
    const IN = { at: 0.5, glide: 3.6, back: 5, tail: 1, from: -0.05, to: 0.86, over: 1.05 };
    let armed = !!opts.entrance && !opts.still, entry = null;
    // The water beads up with it (BEAD, at the top). The beading has a program of its own, built only where an
    // entrance plays (Home met again, or a still, builds the everyday program as it always has) and run only until
    // every drop is there (beadEnd: the last of the turns, or the running drops' longest cycle): then the hero takes
    // its everyday program, the same source as ever, so from there on a frame costs what it always has and nothing
    // of the beading is left in it (pick(), below). That program is asked for at BEAD.spare, when the light has
    // settled, and taken some seconds later, so no picture waits for it. The beading's clock (beadS, seconds) starts
    // at 0 with the first picture, so the paint is clear in it however late it comes, and moves only with pictures
    // drawn, BEAD.step at most each: after the menu, another tab or a scroll away it goes on from where it was seen last.
    // (Where the beading's program cannot be built the hero does without it, setup(): the light still comes on with
    // enter(), and the paint simply opens beaded, as on Home met again.)
    const beadEnd = Math.max(...BEAD.turn.slice(0, flow[0] > 0 ? 6 : 5).map((t) => t[0] + t[1] + t[2] + BEAD.lead / 2), flow[0] > 0 && flow[2] > 0 ? 1 / (flow[2] * 0.75) + BEAD.gate : 0);
    let beading = armed, beadS = -1, beadAt = 0, beadT = 0;
    function bead(now, T) {
      if (beadS < 0) { beadS = 0; beadT = T; } else beadS += Math.min(BEAD.step, Math.max(0, (now - beadAt) / 1000));
      beadAt = now;
      if (beadS >= beadEnd) beading = false;   // every drop is there
      else if (beadS >= BEAD.spare) { want(''); if (wipeEl) want('w'); }
    }

    // The hero's programs. It has its everyday one and, built only when first wanted, the beading's (BEAD, while
    // the entrance plays) and either of them with the wipe compiled in (WIPE, while a wiped path is still to be
    // seen): what a picture does not need is not in the program that draws it, so with no path to show and the
    // entrance over, a frame costs what it always has. A program is asked for (built in the background, where the
    // browser can) and put to use by a later picture once it is built; until then pictures are drawn as before, and
    // the map keeps what was wiped. Only the end of the beading takes its next program at once, built or not: the
    // beading's own would show every drop in the middle of growing again. The beading's programs are let go when it
    // is over; the everyday one and the wipe's are kept, to change between.
    //   One program is in use ahead of its need. A cursor moving over the hero while the light is still coming on is
    // the likeliest thing on a computer, and the program with both the beading and the wipe in it would then be
    // built and first drawn in the middle of the light's glide, which shows as a skip. So where the entrance plays
    // on a device with a mouse (`ahead`: its pointer hovers and is fine), the beading starts on that program, over a
    // clear map (draw()), and a first move builds nothing. A phone keeps the beading's own, the lighter of the two:
    // a first touch there is mostly a scroll, and only then is the other built. When the beading ends the hero takes
    // its everyday program, or the wipe's while a path shows, as ever.
    const progs = {}, asked = {};
    let cur = '', stuck = false, par = null, calm = -1;   // (calm: when the hero was first seen with its entrance over)
    let ahead = armed && !!window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    const KEYS = ['', 'b', 'w', 'bw'];
    const keyNow = () => KEYS[(beading || stuck ? 1 : 0) + (wipe.live || (beading && ahead && !!wipeEl) ? 2 : 0)];
    function want(k) {
      if (progs[k] || asked[k] || gl.isContextLost()) return;
      asked[k] = ask(gl, source(k));
      asked[k].at = performance.now();
    }
    // (where the browser can say, as soon as it says so; else, or should it never say, after WIPE.wait: 0.3 s, or 2.4 s)
    const built = (k) => !!progs[k] || (!!asked[k] && ((!!par && !!gl.getProgramParameter(asked[k].prog, par.COMPLETION_STATUS_KHR)) || performance.now() - asked[k].at >= WIPE.wait * (par ? 8 : 1)));
    function wear(k) {
      if (progs[k]) {
        const p = progs[k];
        gl.useProgram(p.prog);
        gl.bindBuffer(gl.ARRAY_BUFFER, p.buf);
        gl.enableVertexAttribArray(p.loc);
        gl.vertexAttribPointer(p.loc, 2, gl.FLOAT, false, 0, 0);
      } else {
        const a = asked[k] || ask(gl, source(k));
        delete asked[k];
        progs[k] = take(gl, a);   // (throws if it failed)
      }
      P = progs[k];
      cur = k;
      dress();
    }
    function drop(k) {
      const p = progs[k] || asked[k];
      if (!p) return;
      delete progs[k];
      delete asked[k];
      p.sh.forEach((sh) => gl.deleteShader(sh));
      gl.deleteProgram(p.prog);
      if (p.buf) gl.deleteBuffer(p.buf);
    }
    // A program's first picture can take a moment longer than the rest (a browser may build the last of it only
    // then). The wipe's is asked for ahead of the first finger, so it draws one pixel as soon as it is built and the
    // hero has been calm for WIPE.spare: that moment is spent then, unseen, and not under the first finger.
    // (Not on a context that is lost and has not yet said so: a program taken then reads as one that failed.)
    function warm(k) {
      if (gl.isContextLost()) return;
      const key = cur;
      try {
        wear(k);
        gl.viewport(0, 0, 1, 1);
        gl.uniform2f(P.uRes, 1, 1);
        gl.drawArrays(gl.TRIANGLES, 0, 3);
      } catch (err) { wipeEl = null; }   // (no program with the wipe in it: the hero does without, as in pick())
      wear(key);
      gl.viewport(0, 0, canvas.width, canvas.height);
      vw = canvas.width; vh = canvas.height;
    }
    // the program for the next picture (none is taken on a lost context, in the pictures a browser may still ask for
    // before it reports the loss: every build would read as failed, and the wipe or the everyday program be given up
    // for good. Asked only where the program is about to change, so a calm frame makes no call for it)
    function pick() {
      const k = keyNow();
      if (k === cur || gl.isContextLost()) return;
      const over = cur.charAt(0) === 'b' && k.charAt(0) !== 'b';   // the beading has just ended
      want(k);
      if (!over && !built(k)) return;
      try {
        wear(k);
        if (over) { drop('b'); drop('bw'); }
      } catch (err) {
        gl.useProgram(P.prog);
        // no program with the wipe in it: the hero does without (its listeners stay, and do nothing). No everyday
        // program at the beading's end: the beading's stays, its clock set to its end, every drop there
        if (k.indexOf('w') >= 0) { wipeEl = null; wipe.live = false; } else stuck = true;
      }
    }
    function entryAt(s, rest) {
      const g = (s - IN.at) / IN.glide, x = entry.from + (entry.to - entry.from) * inOut(g);
      return g < 1 ? x : x + (rest - x) * inOut((s - IN.at - IN.glide) / IN.back);
    }
    function enter(rowY, endX) {
      if (!armed || lost) return null;
      armed = false;
      const now = performance.now();
      if (now - t0 > 350) return null;
      const r = box(true), turn = IN.at + IN.glide, end = turn + IN.back;
      if (!r) return null;   // (no box: a zero-size canvas, a page printed as it loads)
      // it slows with its body (where it is brighter than half its middle, as envAt draws it) just clear of endX on the
      // row: on a phone, where the word runs nearly to the edge, just beyond the edge
      const portrait = 1 - Math.min(r.w / r.h, 1);
      const reach = Math.sqrt(Math.LN2 / (BODY[0] + (BODY[1] - BODY[0]) * portrait)) * r.h / (SPAN * zoom * LD[0]);
      const toX = r.left + Math.min(IN.over, Math.max(IN.to, ((endX || 0) + reach - r.left) / r.w)) * r.w;
      const tAt = (s) => timeOffset + (now - t0) / 1000 + s;   // paint time s seconds into the entrance
      // the drift takes the bar on where it slows: the paint's clock is set now (unseen, the light still dark) so the
      // drift is there at that moment and on its way back, and from the turn the bar simply drifts on with it
      // (where the turn is beyond the drift's reach, as near as it comes: its own turn). The clock is scanned in
      // half seconds, one of the nearly best is taken at random (each visit sees the paint at another moment),
      // and the best fit is found around it
      if (opts.time == null) {
        const base = (now - t0) / 1000 + turn;
        const miss = (o) => { const T = o + base, d = drift(T); return drift(T + 0.05) <= d ? Math.abs(d - axisAt(toX, rowY, T, r)) : Infinity; };
        const fits = [];
        let best = Infinity;
        for (let o = 4; o <= 34; o += 0.5) { const m = miss(o); fits.push(m); if (m < best) best = m; }
        const near = [];
        fits.forEach((m, i) => { if (m < best + 0.06) near.push(4 + i * 0.5); });
        let pick = near[Math.floor(Math.random() * near.length)], pm = miss(pick);
        for (let o = pick - 0.2, k = 0; k <= 4; k++, o += 0.1) { const m = miss(o); if (m < pm) { pm = m; pick = o; } }
        timeOffset = pick;
      }
      entry = { at: now, held: 0, pausedAt: 0, seen: !wanted(), from: axisAt(r.left + IN.from * r.w, rowY, tAt(IN.at), r), to: axisAt(toX, rowY, tAt(turn), r) };
      // how far the bar's centre is past a screen point s seconds into the entrance (its drift taking it on after)
      const past = (x, y, s) => entryAt(s, drift(tAt(s))) - axisAt(x, y, tAt(s), r);
      // the moment it changes sign between lo and hi, found by halving (ms after enter())
      const halve = (x, y, lo, hi, n) => {
        const sign = past(x, y, lo) < 0;
        for (let i = 0; i < n; i++) { const s = (lo + hi) / 2; if ((past(x, y, s) < 0) === sign) lo = s; else hi = s; }
        return Math.round(hi * 1000);
      };
      // when the bar's centre first reaches a screen point: it only moves on during the glide; null for a point
      // beyond its turn
      function when(x, y) {
        if (past(x, y, turn) < 0) return null;
        return past(x, y, IN.at) >= 0 ? IN.at * 1000 : halve(x, y, IN.at, turn, 9);
      }
      // when it has gone back past that point on its way back (looked for from `after` ms, when it is known not to be
      // back yet), by `until` (the entrance and IN.tail after it); null if not
      function back(x, y, after) {
        if (past(x, y, turn) < 0) return null;
        for (let s = Math.max(turn, (after || 0) / 1000) + 0.5; s <= end + IN.tail + 0.5; s += 0.5) {
          const t = Math.min(s, end + IN.tail);
          if (past(x, y, t) < 0) return halve(x, y, s - 0.5, t, 6);
        }
        return null;
      }
      return { when, back, turn: turn * 1000, end: end * 1000, until: (end + IN.tail) * 1000 };
    }
    // The wipe (WIPE, at the top). The map is a small picture kept here and sent to the shader, four bytes a texel
    // (what each is for: PAINT's uWipeMap). It lies on the paint, not on the screen: its texels are a lattice on the
    // paint, e units of paint each, and it holds the part of the lattice the screen shows, with a margin of clear
    // texels round it. The paint drifts (PAN) and the screen changes (a resize, the other theme's zoom), and then
    // the records are moved to where their texels now are (fit()), so a drop and the record under its centre never
    // part and no drop comes or goes for it.
    //   Its clock (s, seconds) moves only with pictures drawn, WIPE.step at most each, so after the menu, another tab
    // or a scroll away the beads come back from where they were seen last. r falls one of its 255 steps every
    // WIPE.back/255 s and b (with a) every WIPE.run/255 s, all texels in the same picture, and the shader is told
    // how far into the present step each is: so a texel's age is exact and even, however it is rounded here. (g
    // falls its 255 steps in WIPE.under[1]: several a picture, fine enough as they are.)
    //   With every byte back at 0 there is nothing to show: the hero takes its everyday program again (pick()), and
    // from then on nothing here is touched, sent or drawn until the next stroke. (Only the beading's program on a
    // computer, see `ahead`, goes on reading the map while it is clear: one sent at its first picture, none after.)
    let wipeEl = opts.still || opts.wipe === false ? null : opts.wipe || canvas.parentElement;
    const wipe = { live: false, dirty: false, m: null, m32: null, old: null, nx: 0, ny: 0, e: 0, ix: 0, iy: 0, s: 0, nr: 0, nk: 0, nu: 0, at: 0, tex: null, sent: 0, stale: false };
    const STEP_R = WIPE.back / 255, STEP_K = WIPE.run / 255, STEP_U = WIPE.under[1] / 255;
    let cw = 0, ch = 0;   // the canvas's CSS size at the last picture (resize())
    // where the screen is on the paint at paint time T: the lattice and the part of it to hold. A new lattice only
    // when the old texel has become too coarse or too fine by a fifth, or nothing is held
    function fit(T) {
      const k = SPAN * zoom, long = Math.max(cw, ch), ideal = Math.min(Math.max(WIPE.cell, long / WIPE.span[1]), long / WIPE.span[0]);
      const e = wipe.live && wipe.e && Math.abs(wipe.e * ch / k / ideal - 1) <= 0.2 ? wipe.e : k * ideal / ch;
      const nx = Math.ceil(cw / ch * k / e) + 5, ny = Math.ceil(k / e) + 5;   // (two texels of margin each side)
      const ix = Math.floor((T * PAN[0] - cw / ch * k / 2) / e) - 2, iy = Math.floor((T * PAN[1] - k / 2) / e) - 2;
      if (e === wipe.e && nx === wipe.nx && ny === wipe.ny && ix === wipe.ix && iy === wipe.iy && wipe.m) return;
      const n = nx * ny * 4, was = wipe.m, to = wipe.old && wipe.old.length === n ? wipe.old.fill(0) : new Uint8Array(n);
      if (wipe.live && was) {
        // each texel takes the record of the old texel its centre lies in (the same one, on the same lattice); the
        // outermost ring stays clear, so nothing is ever read beyond the map but clear paint
        const r = e / wipe.e;
        for (let j = 1; j < ny - 1; j++) {
          const j0 = Math.floor((iy + j + 0.5) * r) - wipe.iy;
          if (j0 < 0 || j0 >= wipe.ny) continue;
          for (let i = 1; i < nx - 1; i++) {
            const i0 = Math.floor((ix + i + 0.5) * r) - wipe.ix;
            if (i0 < 0 || i0 >= wipe.nx) continue;
            const a = (j0 * wipe.nx + i0) * 4, b = (j * nx + i) * 4;
            to[b] = was[a]; to[b + 1] = was[a + 1]; to[b + 2] = was[a + 2]; to[b + 3] = was[a + 3];
          }
        }
        wipe.dirty = true;
      }
      wipe.old = was; wipe.m = to; wipe.m32 = new Uint32Array(to.buffer);
      wipe.nx = nx; wipe.ny = ny; wipe.e = e; wipe.ix = ix; wipe.iy = iy;
    }
    // its clock moves on with a picture, and what is remembered fades by the steps that have passed
    function wipeTick(now) {
      wipe.s += Math.min(WIPE.step, Math.max(0, (now - wipe.at) / 1000));
      const nr = Math.floor(wipe.s / STEP_R), nk = Math.floor(wipe.s / STEP_K), nu = Math.floor(wipe.s / STEP_U), dr = nr - wipe.nr, dk = nk - wipe.nk, du = nu - wipe.nu;
      if (!dr && !dk && !du) return;
      wipe.nr = nr; wipe.nk = nk; wipe.nu = nu;
      const m = wipe.m, m32 = wipe.m32;
      let any = 0;
      for (let t = 0, n = m32.length; t < n; t++) {
        if (!m32[t]) continue;
        const i = t * 4, r = m[i] - dr, g = m[i + 1] - du, b = m[i + 2] - dk, a = m[i + 3] - dk;
        m[i] = r > 0 ? r : 0; m[i + 1] = g > 0 ? g : 0; m[i + 2] = b > 0 ? b : 0; m[i + 3] = a > 0 ? a : 0;
        any |= m32[t];
      }
      wipe.dirty = true;
      if (!any) { wipe.live = false; wipe.s = 0; wipe.nr = wipe.nk = wipe.nu = 0; }   // all dry: the everyday program again
    }
    function wipeSend() {
      if (!wipe.tex) {
        wipe.tex = gl.createTexture();
        gl.bindTexture(gl.TEXTURE_2D, wipe.tex);   // (the context's only texture: it stays bound)
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
        wipe.sent = 0;
      }
      const size = wipe.nx * 4096 + wipe.ny;
      if (wipe.sent !== size) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, wipe.nx, wipe.ny, 0, gl.RGBA, gl.UNSIGNED_BYTE, wipe.m);
      else gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, wipe.nx, wipe.ny, gl.RGBA, gl.UNSIGNED_BYTE, wipe.m);
      wipe.sent = size;
      wipe.dirty = false;
    }
    // the path's uneven edge: a smooth chance value (-1..1) on the lattice, the same for a texel whenever it is asked
    const chance = (i, j) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };
    function uneven(x, y) {
      const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v);
      const lo = chance(i, j) + (chance(i + 1, j) - chance(i, j)) * a, hi = chance(i, j + 1) + (chance(i + 1, j + 1) - chance(i, j + 1)) * a;
      return (lo + (hi - lo) * b) * 2 - 1;
    }
    // One stretch of a stroke, from (x0, y0) to (x1, y1) on the canvas (CSS px from its top left), half `half` px wide,
    // written into the map: r, g and b where it passed (a texel partly under it holds a part, which reads as wiped
    // longer ago: the path's soft edge), and the note round it, as far as a wiped drop can show and down as far as a
    // running drop gets from where it beaded up (a). Every byte only ever rises here.
    function stroke(x0, y0, x1, y1, half) {
      if (!wipe.live) { wipe.s = 0; wipe.nr = wipe.nk = wipe.nu = 0; fit(shown.T); }
      const { m, nx, ny, e } = wipe, px = e * ch / (SPAN * zoom);   // CSS px a texel
      const ox = shown.T * PAN[0] / e - wipe.ix, oy = shown.T * PAN[1] / e - wipe.iy;
      const ax = (x0 - cw / 2) / px + ox, ay = (ch / 2 - y0) / px + oy, bx = (x1 - cw / 2) / px + ox, by = (ch / 2 - y1) / px + oy;
      const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy, h = half / px, grain = WIPE.grain / px;
      const lox = Math.min(ax, bx), hix = Math.max(ax, bx), loy = Math.min(ay, by), hiy = Math.max(ay, by);
      const rim = h * (1 + WIPE.wobble) + WIPE.soft;
      for (let j = Math.max(1, Math.floor(loy - rim)), j1 = Math.min(ny - 2, Math.ceil(hiy + rim)); j <= j1; j++) {
        for (let i = Math.max(1, Math.floor(lox - rim)), i1 = Math.min(nx - 2, Math.ceil(hix + rim)); i <= i1; i++) {
          const qx = i + 0.5 - ax, qy = j + 0.5 - ay, t = len2 > 0 ? Math.min(1, Math.max(0, (qx * dx + qy * dy) / len2)) : 0;
          const d = Math.hypot(qx - dx * t, qy - dy * t);
          const cover = (h * (1 + WIPE.wobble * uneven((i + wipe.ix) / grain, (j + wipe.iy) / grain)) - d) / WIPE.soft + 1;
          if (cover <= 0) continue;
          const v = cover >= 1 ? 255 : Math.round(cover * 255), o = (j * nx + i) * 4;
          if (m[o] < v) m[o] = v;
          if (m[o + 2] < v) m[o + 2] = v;
          // (g's edge is wider and begins inside the path: a running drop takes a moment to come out of it)
          const fresh = Math.round(Math.min(1, cover * WIPE.soft / WIPE.softer) * 255);
          if (m[o + 1] < fresh) m[o + 1] = fresh;
        }
      }
      // the note, column by column: the rows the stroke crosses within `near` of the column, `near` round them,
      // `down` below them, and `up` above them (a pair's runner is gone with the lower drop's place, that far below it)
      const near = rim + WIPE.reach / e + 2 + WIPE.warp / 2, down = flow[0] / WIPE.travel / e;
      const up = merging ? (MERGE.big * (MERGE.reach[0] + MERGE.size[1] * MERGE.reach[1]) + MERGE.apart[1]) / WIPE.travel / e : 0;
      for (let i = Math.max(1, Math.floor(lox - near)), i1 = Math.min(nx - 2, Math.ceil(hix + near)); i <= i1; i++) {
        let ya = loy, yb = hiy;
        if (hix - lox > 1e-6) {
          ya = ay + dy * (Math.min(hix, Math.max(lox, i + 0.5 - near)) - ax) / dx;
          yb = ay + dy * (Math.min(hix, Math.max(lox, i + 0.5 + near)) - ax) / dx;
        }
        const top = Math.min(ny - 2, Math.ceil(Math.max(ya, yb) + near + up));
        for (let j = Math.max(1, Math.floor(Math.min(ya, yb) - near - down)); j <= top; j++) m[(j * nx + i) * 4 + 3] = 255;
      }
      wipe.live = wipe.dirty = true;
      want(keyNow());
    }
    // A cursor or a finger over the hero. Each has its own stroke (a finger by its touch's number, the cursor -1):
    // where it was last, and when. It is placed by the page coordinates its own event carries (x, y: pageX, pageY)
    // against the canvas's place on the page (place(), above), so a move reads neither the page's scroll nor its
    // layout: none can make the page lay out, and a page that is pinch-zoomed or pulled past its top needs no
    // reckoning here. Nothing is taken while the hero is paused, off the screen, lost, without a size, or its box
    // is not known (before the observer's first report, and between a resize and its next one).
    const strokes = [];
    function moved(id, x, y, half) {
      if (!wipeEl || !rect || wipe.stale || lost || paused || stopped || !visible || document.hidden || !cw || !ch) return;
      // (in the canvas's own px as last drawn, should its box have changed since the observer's report)
      const now = performance.now(), px = (x - rect.left) * cw / rect.w, py = (y - rect.top) * ch / rect.h;
      let st = null;
      for (let i = 0; i < strokes.length; i++) if (strokes[i].id === id) st = strokes[i];
      if (!st) { for (let i = 0; i < strokes.length; i++) if (strokes[i].id === null) st = strokes[i]; }
      if (!st) strokes.push(st = { id: null, x: 0, y: 0, at: 0 });
      // a new stroke (a dab where it lands), or the stretch from where it was
      const on = st.id === id && now - st.at <= WIPE.gap && Math.hypot(px - st.x, py - st.y) <= WIPE.jump * Math.max(rect.w, rect.h);
      stroke(on ? st.x : px, on ? st.y : py, px, py, half);
      st.id = id; st.x = px; st.y = py; st.at = now;
    }
    function lifted(id) { for (let i = 0; i < strokes.length; i++) if (strokes[i].id === id) strokes[i].id = null; }
    const onPointer = (e) => { if (e.pointerType !== 'touch') moved(-1, e.pageX, e.pageY, Math.min(WIPE.mouse[2], Math.max(WIPE.mouse[1], WIPE.mouse[0] * (rect ? rect.h : 0)))); };
    const onLeave = (e) => { if (e.pointerType !== 'touch') lifted(-1); };
    const onTouch = (e) => { for (let i = 0; i < e.changedTouches.length; i++) { const t = e.changedTouches[i]; moved(t.identifier, t.pageX, t.pageY, WIPE.touch); } };
    const onTouchEnd = (e) => { for (let i = 0; i < e.changedTouches.length; i++) lifted(e.changedTouches[i].identifier); };
    // (a cursor's and a pen's moves come as pointer events, which a finger's stop doing once the page scrolls under
    // it: a finger's are taken from the touch events, which go on. All passive: nothing here can hold a scroll back.
    // They are added once the hero's first program is built, below: a start that fails leaves none behind)
    const HEAR = wipeEl ? [[window.PointerEvent ? 'pointermove' : 'mousemove', onPointer], [window.PointerEvent ? 'pointerleave' : 'mouseleave', onLeave],
      ['touchstart', onTouch], ['touchmove', onTouch], ['touchend', onTouchEnd], ['touchcancel', onTouchEnd]] : [];
    const hearOn = wipeEl;
    // the moving drops are compiled in only when they move (and with them the pairs that join), the beading only
    // while it plays, the wipe only while a path shows or, with the beading, ahead of a cursor (k: 'b' and 'w' for
    // those two)
    const source = (k) => (small ? '#define LITE\n' : '') + (flow[0] > 0 ? '#define FLOW\n' : '') + (merging ? '#define MERGE\n' : '') + (k.indexOf('b') >= 0 ? '#define BEAD\n' : '') + (k.indexOf('w') >= 0 ? '#define WIPE\n' : '') + COMMON + PAINT + HERO_MAIN;
    // (at the start, and again when a lost context is given back: nothing built before is left.) A program that
    // cannot be built does not cost the visitor the hero: it steps down to the next plainer one, giving up for good
    // only what that program was for. With the wipe in it: the wipe, if a path was showing (as pick()), else only
    // the wipe ahead of a cursor (the wipe's own program is still tried when it is wanted). The beading's: the
    // beading (the light's entrance still plays, the paint simply opens beaded); not where it is the fallback for
    // an everyday program that failed (stuck). Then the pairs that join. Only where the plainest program fails too
    // does this throw, as it always has. A context that is lost fails every build, and proves nothing: it throws at
    // once, and nothing is given up.
    function setup() {
      for (const k of Object.keys(progs)) delete progs[k];
      for (const k of Object.keys(asked)) delete asked[k];
      par = gl.getExtension('KHR_parallel_shader_compile');
      wipe.tex = null;
      cur = keyNow();
      for (;;) {
        try { P = program(gl, source(cur)); break; } catch (err) {
          if (gl.isContextLost()) throw err;
          if (cur.indexOf('w') >= 0) { if (wipe.live) { wipeEl = null; wipe.live = false; } else ahead = false; }
          else if (cur === 'b' && !stuck) beading = false;
          else if (merging) merging = false;
          else throw err;
          cur = keyNow();
        }
      }
      progs[cur] = P;
      dress();
      applyZoom();
    }
    // what a program is told once, as things stand (a new program, one changed to, or the context given back):
    // draw() sends the rest with every picture
    function dress() {
      gl.uniform1f(P.uDensity, preset.density);
      gl.uniform1f(P.uZoom, zoom);
      gl.uniform1f(P.uStudio, studio ? 1 : 0);
      gl.uniform1f(P.uSweep, 0.5);
      gl.uniform1f(P.uSweepK, 1);   // draw() places the bar: uSweep carries its offset from the drift
      gl.uniform4f(P.uFlow, flow[0], flow[1], flow[2], 0);
      gl.uniform1f(P.uForm, 1);
      gl.uniform1f(P.uMotes, motes ? 1 : 0);
      if (P.uWipeMap) gl.uniform1i(P.uWipeMap, 0);
      vw = vh = 0;
    }
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cw = canvas.clientWidth; ch = canvas.clientHeight;
      const w = Math.max(2, Math.round(cw * dpr * scale));
      const h = Math.max(2, Math.round(ch * dpr * scale));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      if (vw !== w || vh !== h) { vw = w; vh = h; gl.viewport(0, 0, w, h); }
    }
    function draw(now) {
      if (lost) return;
      resize();
      const secs = (now - t0) / 1000, T = timeOffset + (opts.still ? 0 : secs);
      // The beading's program with the wipe in it (`ahead`) reads the map from its first picture on, before any
      // stroke has made one: it is given a clear one, laid on the paint as the screen shows it now (sent once, below;
      // the first stroke lays its own). A canvas with no size has no paint to lay a map on: nothing is drawn, and no
      // clock started, until it has one, so a map of no size is never sent or read
      if (P.uWipeMap && !wipe.m) { if (!cw || !ch) return; fit(T); }
      if (beading) bead(now, T);
      if (wipeEl) {
        if (wipe.live && ch > 0) { fit(T); wipeTick(now); } else if (!beading && !progs.w) {
          if (calm < 0) calm = secs;
          if (secs - calm >= WIPE.spare) { want('w'); if (built('w')) warm('w'); }
        }
        wipe.at = now;
      }
      pick();
      if (cur.charAt(0) === 'b') gl.uniform2f(P.uBead, beading ? beadS : BEAD.over, beadT);
      if (P.uWipeMap) {
        if (wipe.dirty || !wipe.tex) wipeSend();
        gl.uniform3f(P.uWipe, wipe.ix * wipe.e, wipe.iy * wipe.e, 1 / wipe.e);
        gl.uniform2f(P.uWipeN, 1 / wipe.nx, 1 / wipe.ny);
        gl.uniform2f(P.uWipeT, wipe.s - wipe.nr * STEP_R, wipe.s - wipe.nk * STEP_K);
      }
      // where the bar is: its drift (setSweep nudges it by up to a quarter of the screen), or the entrance's path
      let L = drift(T) + (sweep - 0.5) * 0.5;
      if (entry) {
        const s = (now - entry.at - entry.held) / 1000;
        if (!entry.seen) {
          entry.seen = true;
          if (s > IN.at + 0.3) { entry = null; if (opts.onSkip) opts.onSkip(); }
        }
        if (entry && s >= IN.at + IN.glide + IN.back) entry = null;
        else if (entry) L = entryAt(s, L);
      }
      gl.uniform2f(P.uRes, canvas.width, canvas.height);
      gl.uniform1f(P.uTime, T);
      gl.uniform1f(P.uIntro, opts.still ? 1 : Math.min(1, Math.max(0, (secs - 0.3) / 1.6)));
      gl.uniform1f(P.uSweep, 0.5 + L - drift(T));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      shown = { T, L };
      if (opts.onFrame) opts.onFrame(api);
    }
    function loop(now) {
      raf = requestAnimationFrame(loop);
      // after the intro the light only drifts: 30 fps is plenty, and half the cost
      const fps = now - t0 > 3000 ? Math.min(fps0, 30) : fps0;
      if (!visible || document.hidden || now - last < 1000 / fps - 2) return;
      last = now;
      draw(now);
    }
    function run() {
      if (running || lost || stopped || opts.still) return;
      running = true;
      raf = requestAnimationFrame(loop);
    }
    function halt() {
      running = false;
      cancelAnimationFrame(raf);
    }
    // the loop runs only while it can be seen: on the screen (the observer below), the tab shown, the menu closed
    const wanted = () => visible && !paused && !document.hidden;
    const follow = () => { if (wanted()) run(); else halt(); };
    const drawNow = () => draw(performance.now());
    function setStudio(on) {
      studio = !!on;
      if (lost || stopped) return;   // (stopped: its program is let go)
      gl.uniform1f(P.uStudio, studio ? 1 : 0);
      applyZoom();
      if (opts.still) drawNow();
    }
    function setSweep(v) {
      sweep = clamp01(v);
      if (!lost && !stopped && opts.still) drawNow();   // live, the next picture takes it
    }
    // A lost context (the tab in the background too long, the GPU reset): the loop stops and
    // the CSS fallback shows (html.no-hero-gl) until the browser gives the context back.
    const onLost = (e) => {
      e.preventDefault();
      lost = true;
      halt();
      root.classList.add('no-hero-gl');
    };
    const onBack = () => {
      try { setup(); } catch (err) { return; }
      lost = false;
      root.classList.remove('no-hero-gl');
      if (opts.still) drawNow(); else follow();
    };
    setup();
    t0 = performance.now();
    // only a hero that has its program listens, for its context and for the wipe: a start that threw (above) has
    // left nothing on the canvas or on its parent
    canvas.addEventListener('webglcontextlost', onLost);
    canvas.addEventListener('webglcontextrestored', onBack);
    for (const [type, fn] of HEAR) hearOn.addEventListener(type, fn, { passive: true });
    if (armed) box(true);   // the entrance needs the canvas's place: read now, while the page is laid out (app.js)

    const api = {
      // stopped for good: nothing of the hero is left on the canvas, its parent, the window or the document, and what
      // it made in the context is let go (every program, built or asked for, and the map's texture; a lost context
      // has let them go already), so the canvas can be given to start() again
      stop() {
        stopped = true; halt(); if (io) io.disconnect(); document.removeEventListener('visibilitychange', follow); if (themeWatch) themeWatch.disconnect(); window.removeEventListener('resize', onResize);
        for (const [type, fn] of HEAR) hearOn.removeEventListener(type, fn, { passive: true });
        canvas.removeEventListener('webglcontextlost', onLost);
        canvas.removeEventListener('webglcontextrestored', onBack);
        if (!gl.isContextLost()) { for (const k of KEYS) drop(k); if (wipe.tex) { gl.deleteTexture(wipe.tex); wipe.tex = null; } }
      },
      pause() {
        paused = true; halt();
        if (entry && !entry.pausedAt) entry.pausedAt = performance.now();
      },
      resume() {
        if (entry && entry.pausedAt) { entry.held += performance.now() - entry.pausedAt; entry.pausedAt = 0; }
        paused = false; follow();
      },
      setStudio,
      setSweep,
      enter,
      lineX,
    };
    // the studio preset follows the site's theme unless the caller chose
    let themeWatch = null;
    if (opts.studio == null && window.MutationObserver) {
      themeWatch = new MutationObserver(() => setStudio(isLight()));
      themeWatch.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    }
    // a new size: the still is measured again as it is drawn; the live hero waits for the observer's next report
    // (observed afresh), and its glass light holds still until then
    const onResize = () => {
      if (opts.still) { rect = null; drawNow(); return; }
      resize();
      wipe.stale = true;   // (no stroke is placed by the old box)
      if (io) { io.unobserve(canvas); io.observe(canvas); }
    };
    window.addEventListener('resize', onResize);
    let io = null;
    if (opts.still) drawNow();
    else {
      io = new IntersectionObserver((es) => { const e = es[es.length - 1]; visible = e.isIntersecting; place(e.boundingClientRect); wipe.stale = false; follow(); }, { threshold: 0 });
      io.observe(canvas);
      document.addEventListener('visibilitychange', follow);
      run();
    }
    return api;
  }

  // One shared offscreen context for every still picture. Its canvas only grows: each picture is drawn into its
  // lower left corner and the caller copies that corner, so a resize (it waits for the GPU process) comes only with a
  // picture larger than any before it. The Bead moment on Services is drawn through it too, frame by frame, by the
  // same program (its drops forming and rolling are compiled in and stay still for a still), so the moment needs no
  // program or context of its own, nothing to compile, wait for or let go. opts: studio; for the sequence live,
  // intro (the light, 0..1), form (the drops forming, 0..1), sweep with sweepRange (where the bar is), roll (0..1,
  // a fifth of the largest drops rolling down 1.1 cells).
  let artGL = null;
  function art(scene, w, h, time, opts) {
    opts = opts || {};
    const names = { gloss: 0, beads: 1, leather: 2, split: 3, film: 4 };
    if (artGL && artGL.gl.isContextLost()) artGL = null;
    if (!artGL) {
      const canvas = document.createElement('canvas');
      const gl = canvas.getContext('webgl', { antialias: false, alpha: false, preserveDrawingBuffer: true });
      if (!gl) return null;
      artGL = { canvas, gl, P: program(gl, '#define FORM\n#define ROLL\n' + COMMON + PAINT + LEATHER + ART_MAIN) };
    }
    const { canvas, gl, P } = artGL;
    const W = Math.max(2, Math.round(w)), H = Math.max(2, Math.round(h));
    if (canvas.width < W || canvas.height < H) { canvas.width = Math.max(canvas.width, W); canvas.height = Math.max(canvas.height, H); }
    gl.viewport(0, 0, W, H);
    gl.uniform2f(P.uRes, W, H);
    gl.uniform1f(P.uTime, time);
    gl.uniform1f(P.uIntro, opts.intro != null ? clamp01(opts.intro) : 1);
    gl.uniform1f(P.uScene, names[scene] || 0);
    gl.uniform1f(P.uStudio, (opts.studio != null ? !!opts.studio : isLight()) ? 1 : 0);
    gl.uniform1f(P.uSweep, opts.sweep != null ? clamp01(opts.sweep) : 0.5);
    gl.uniform1f(P.uSweepK, opts.sweepRange || 0.5);
    if (opts.live) gl.uniform4f(P.uFlow, 1.1, 0.2, 0, clamp01(opts.roll));
    else gl.uniform4f(P.uFlow, 0, 0, 0, 0);
    gl.uniform1f(P.uForm, opts.live && opts.form != null ? clamp01(opts.form) : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  }
  const artRoom = () => (artGL && !artGL.gl.isContextLost() ? [artGL.canvas.width, artGL.canvas.height] : null);
  // The stills' light bar in a w x h picture of a scene at a time, for a page that follows it (the closing band's
  // letters take the light where the bar is): the bar is at rest + (sweep - 0.5) * sweepRange on its way (the shader's
  // lightPos); level(x, y) is where on its way it is when its centre line passes through the point (x, y), and
  // line(L, y) where (0..1 across) that line crosses the row y (0..1 down the frame) when the bar is at L. The same
  // numbers as the shader (its orange peel aside, a pixel or two), as the live hero's lineX.
  function artBar(scene, w, h, time) {
    const k = SPAN * ({ gloss: 1.12, split: 1.05 }[scene] || 1), asp = Math.max(2, w) / Math.max(2, h);
    const qx = (x) => (x - 0.5) * asp * k + time * PAN[0], qy = (y) => (0.5 - y) * k + time * PAN[1];
    return {
      rest: drift(time),
      level(x, y) { const a = qx(x), b = qy(y); return a * LD[0] + b * LD[1] + curve(a, b); },
      line(L, y) {
        const b = qy(y);
        let a = 0;
        for (let i = 0; i < 3; i++) a = (L - b * LD[1] - curve(a, b)) / LD[0];
        return (a - time * PAN[0]) / (asp * k) + 0.5;
      },
    };
  }

  window.AlchemistHero = { start, art, artRoom, artBar };
})();
