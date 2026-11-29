#!/usr/bin/env python3
"""Renders site/img/og.jpg (1200 x 630), the picture shown when the site's address is shared: the monogram
(the vector mark #ad-mark of site/index.html, in the one gold, crisp at any size) and the wordmark on black under
the amber light, as on the hero.

The gold is the site's one solid gold (docs 58 section 19 and 61 section 7, Nov 28, 2026): --gold #f2a60e for
the wordmark, the hairlines and the core of the light bar, --gold-hi #f8bc30 (the lighter gold, as on the hero)
for "Detailing", and the ramp's deep gold --au-900 #9a5e06 for the glow and the bar's shoulders (the hero's dim
light has that hue, measured on a screenshot: green/red about .62; the bright gold dimmed on black reads olive).
Nothing fades to white, no letter is a gradient, and a hairline or a glow only fades to nothing. Under the
monogram and the wordmark lies the hero's own soft shade (--shade-rgb, the one it shows while its bar is behind
them), so the mark keeps about 4:1 against the light. The words are the hero's and stay as they are (rule 1: no
invented facts).

The font is the real Archivo, variable, with its width axis (the capitals are set at wdth 125), from one of:
  1. the file named by OG_FONT: a woff2 (or ttf) of Archivo with the wdth and wght axes, embedded in the page.
     The sure way, when Google Fonts can't be reached. In a scratch folder, never in the repo:
         npm pack @fontsource-variable/archivo && tar -xzf fontsource-variable-archivo-*.tgz
         OG_FONT=<scratch>/package/files/archivo-latin-wdth-normal.woff2 python3 tools/make_og.py
     (Archivo is under the SIL Open Font License; fontsource 5.3.0 carries Google Fonts' v25.)
  2. otherwise Google Fonts, the stylesheet the site itself loads. In the cloud container that needs the proxy's
     CA trusted in ~/.pki/nssdb (CLAUDE.md, "Previewing the site").
The script proves the font before it writes anything: a loaded "Archivo" face, the wordmark wider at wdth 125
than at 100 (so the width axis is there) and different from the fallback face. If the proof fails it stops and
og.jpg is left as it was: a fallback face never reaches the picture.

Needs Playwright (set SHOOT_CHROME to a Chromium if Playwright's own isn't installed) and Pillow.
    python3 tools/make_og.py
The JPEG is written at 4:4:4 (thin amber letters on black smear at 4:2:0) and must stay under 60 KB.
OG_PNG=<path> also saves the render before the JPEG, to look at the glow for banding at 100%.
Social apps and chat apps keep their own copy of this picture, often for days or weeks after a deploy; the file
name is fixed (index.html's og:image, twitter:image and the LD+JSON image point at it)."""
import asyncio, base64, io, os, pathlib, re, sys
from PIL import Image
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
site = ROOT / 'site'
out = site / 'img' / 'og.jpg'
LIMIT = 60 * 1024
# the tokens at the top of site/css/alchemist.css, as channels: --gold (#f2a60e), --gold-hi (#f8bc30), --au-900 (#9a5e06)
GOLD, GOLD_HI, DEEP = '242, 166, 14', '248, 188, 48', '154, 94, 6'
SHADE = '10, 7, 3'                                # --shade-rgb: the black showroom's warm shade under the hero's words
INK = '#f4f4f4'                                   # --ink: the place line, as on the hero
# the monogram: the vector mark of site/index.html (#ad-mark), filled with the one gold, as the icons are (make_icons.py)
sym = re.search(r'<symbol id="ad-mark" viewBox="([^"]+)">\s*<path fill="url\(#adGold\)" d="([^"]+)"/>', (site / 'index.html').read_text())
if not sym:
    sys.exit('the monogram (#ad-mark) was not found in site/index.html')
MARK = f'<svg class="mark" xmlns="http://www.w3.org/2000/svg" viewBox="{sym.group(1)}" aria-hidden="true"><path fill="rgb({GOLD})" d="{sym.group(2)}"/></svg>'

FONT_FILE = os.environ.get('OG_FONT')
if FONT_FILE:
    f = pathlib.Path(FONT_FILE)
    if not f.is_file():
        sys.exit(f'OG_FONT: {f} is not a file')
    kind = {'.woff2': ('font/woff2', 'woff2'), '.ttf': ('font/ttf', 'truetype')}.get(f.suffix.lower())
    if not kind:
        sys.exit('OG_FONT must be a .woff2 or a .ttf of Archivo with the wdth and wght axes')
    FACE = ('<style>@font-face { font-family: "Archivo"; font-style: normal; font-weight: 100 900; font-stretch: 62% 125%; font-display: block; '
            f'src: url(data:{kind[0]};base64,{base64.b64encode(f.read_bytes()).decode()}) format("{kind[1]}"); }}</style>')
    SOURCE = f'the file in OG_FONT ({f.name})'
else:
    FACE = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,300..600&display=block">'
    SOURCE = 'Google Fonts'

HTML = f'''<!doctype html><html><head><meta charset="utf-8">{FACE}<style>
html, body {{ margin: 0; }}
body {{ position: relative; width: 1200px; height: 630px; overflow: hidden; display: grid; place-items: center; background: #000; color: {INK}; font-family: "Archivo", monospace; }}
/* the amber glow behind the monogram, and the light bar at the site's one angle (--au-angle, 118deg): the deep gold at an alpha, the gold at the bar's core */
.glow {{ position: absolute; inset: 0; background: radial-gradient(55% 60% at 50% 44%, rgba({DEEP}, .52), rgba({DEEP}, .12) 55%, rgba({DEEP}, 0) 78%); }}
.light {{ position: absolute; inset: -30%; background: linear-gradient(118deg, rgba({DEEP}, 0) 38%, rgba({DEEP}, .22) 46%, rgba({GOLD}, .36) 50%, rgba({DEEP}, .22) 54%, rgba({DEEP}, 0) 62%); }}
.in {{ position: relative; z-index: 0; display: grid; justify-items: center; text-align: center; }}
/* as on the hero while the bar's core is behind them (.hero-mono::before, .hero h1::before): a soft warm shade under the
   monogram and under the wordmark keeps their gold clear of the light (the mark's deeper: thin metal needs the most) */
.mono, h1 {{ position: relative; }}
.mono::before, h1::before {{ content: ""; position: absolute; z-index: -1; }}
.mono::before {{ inset: -130px; background: radial-gradient(closest-side, rgba({SHADE}, .55), rgba({SHADE}, .28) 50%, rgba({SHADE}, 0)); }}
h1::before {{ inset: -20% -8% -12%; background: radial-gradient(closest-side, rgba({SHADE}, .45), rgba({SHADE}, .26) 62%, rgba({SHADE}, 0)); }}
.mono {{ display: block; }}
.mark {{ display: block; width: 216px; height: auto; filter: drop-shadow(0 14px 40px rgba({GOLD}, .3)); }}
h1 {{ margin: 26px 0 0; display: grid; justify-items: center; }}
.l1 {{ font: 300 96px/.92 "Archivo", monospace; font-stretch: 125%; letter-spacing: .06em; text-indent: .06em; text-transform: uppercase; color: rgb({GOLD}); }}
.l2 {{ margin-top: 18px; display: flex; align-items: center; gap: 22px; font: 500 20px/1 "Archivo", monospace; font-stretch: 125%; letter-spacing: .48em; text-indent: .48em; text-transform: uppercase; color: rgb({GOLD_HI}); }}
.l2::before, .l2::after {{ content: ""; width: 90px; height: 1px; background: linear-gradient(90deg, rgba({GOLD}, 0), rgb({GOLD})); }}
.l2::after {{ background: linear-gradient(90deg, rgb({GOLD}), rgba({GOLD}, 0)); }}
.place {{ margin: 34px 0 0; font: 600 18px/1.5 "Archivo", monospace; letter-spacing: .14em; text-indent: .14em; text-transform: uppercase; color: {INK}; }}
</style></head><body><div class="glow"></div><div class="light"></div>
<div class="in"><span class="mono">{MARK}</span><h1><span class="l1">Alchemist</span><span class="l2">Detailing</span></h1><p class="place">Parker, Texas · Mobile within about 10 miles</p></div>
</body></html>'''

# the proof that the words are set in Archivo with its width axis, not in a fallback face
PROOF = '''async () => {
  await Promise.all([document.fonts.load('300 96px "Archivo"', 'ALCHEMIST'), document.fonts.load('500 20px "Archivo"', 'DETAILING'), document.fonts.load('600 18px "Archivo"', 'PARKER, TEXAS · MOBILE WITHIN ABOUT 10 MILES')]).catch(() => {});
  await document.fonts.ready;
  const faces = [...document.fonts].filter(f => f.family.replace(/["']/g, '') === 'Archivo' && f.status === 'loaded');
  const s = document.createElement('span');
  s.textContent = 'ALCHEMIST';
  s.style.cssText = 'position:absolute;left:-9999px;top:0;white-space:nowrap;font:300 96px "Archivo", monospace';
  document.body.appendChild(s);
  const w = (family, stretch) => { s.style.fontFamily = family; s.style.fontStretch = stretch; return s.getBoundingClientRect().width; };
  const r = { faces: faces.length, check: ['300 96px "Archivo"', '500 20px "Archivo"', '600 18px "Archivo"'].every(f => document.fonts.check(f)),
              wide: w('"Archivo", monospace', '125%'), plain: w('"Archivo", monospace', '100%'), fallback: w('monospace', '125%') };
  s.remove();
  return r;
}'''


async def main():
    async with async_playwright() as p:
        # --disable-lcd-text: grey antialiasing, so the letters' edges keep the gold's hue (no red and blue fringes)
        b = await p.chromium.launch(executable_path=os.environ.get('SHOOT_CHROME') or None, args=['--disable-lcd-text'])
        pg = await b.new_page(viewport={'width': 1200, 'height': 630}, device_scale_factor=1)
        await pg.set_content(HTML, wait_until='load')
        proof = await pg.evaluate(PROOF)
        await pg.wait_for_timeout(400)
        png = await pg.screenshot(clip={'x': 0, 'y': 0, 'width': 1200, 'height': 630})
        await b.close()
    ok = proof['faces'] > 0 and proof['check'] and proof['wide'] > proof['plain'] * 1.12 and abs(proof['plain'] - proof['fallback']) > 1 and abs(proof['wide'] - proof['fallback']) > 1
    line = (f"Archivo from {SOURCE}: {proof['faces']} face(s) loaded; ALCHEMIST at 96 px is {proof['wide']:.1f} px wide at wdth 125, "
            f"{proof['plain']:.1f} at wdth 100, {proof['fallback']:.1f} in the fallback face")
    if not ok:
        sys.exit('og.jpg NOT written: Archivo with its width axis did not load (' + line + ').\n'
                 'Give the font as a file: in a scratch folder, npm pack @fontsource-variable/archivo, unpack it, then\n'
                 '  OG_FONT=<scratch>/package/files/archivo-latin-wdth-normal.woff2 python3 tools/make_og.py')
    img = Image.open(io.BytesIO(png)).convert('RGB')
    if os.environ.get('OG_PNG'):
        img.save(os.environ['OG_PNG'])
    buf = io.BytesIO()
    img.save(buf, format='JPEG', quality=84, subsampling=0, optimize=True)
    if buf.tell() > LIMIT:
        sys.exit(f'og.jpg NOT written: {buf.tell()} bytes, over {LIMIT}')
    out.write_bytes(buf.getvalue())
    print(f'{out.relative_to(ROOT)}  {img.size[0]}x{img.size[1]}  {out.stat().st_size} bytes')
    print(line)


asyncio.run(main())
