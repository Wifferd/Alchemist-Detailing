#!/usr/bin/env python3
"""Looks for anything that pops in a run of drops.js: a drop that appears, goes or changes size within one frame.

    python3 tools/qa/anim/drops_pops.py OUT/RUN-WITH-A-STROKE OUT/THE-SAME-RUN-WITHOUT AFTER_MS [BLOCK]

Shoot the same run twice with drops.js (30 fps, the same SIZE, THEME, SCENE, TIME), once with INPUT and once without.
What the stroke does is (with - without); its change from one frame to the next, averaged over BLOCK x BLOCK pixels
(12; 16 for a phone's 2x frames), is large only where something changes at once. Prints the eight largest after
AFTER_MS (give the moment the stroke ends: under the finger drops do go at once) and where they are, to crop and
look at. A running drop the stroke took away shows up too, moving down in the run without it: the same x, y
growing, 60 or so. Nov 29: the two real pops this found were 97 and 103 in a run whose moving drops gave 65.
Needs numpy and Pillow."""
import json
import sys

import numpy as np
from PIL import Image

if len(sys.argv) < 4:
    sys.exit(__doc__)
w, n, after = sys.argv[1], sys.argv[2], float(sys.argv[3])
B = int(sys.argv[4]) if len(sys.argv) > 4 else 12
run = json.load(open(w + '/run.json'))
step, count, first = run['step'], len(run['labels']), run.get('first', 0)   # (first: a run shot with FROM)


def load(d, i):
    return np.asarray(Image.open('%s/f-%04d.png' % (d, i)).convert('RGB'), dtype=np.int16)


prev, rows = None, []
for i in range(first, first + count):
    t = (i + 1) * step
    if t < after - step:
        continue
    try:
        d = load(w, i) - load(n, i)
    except FileNotFoundError:
        break
    if prev is not None:
        c = np.abs(d - prev).sum(axis=2).astype(np.float32)   # how much the stroke's effect changed in this frame
        hb, wb = c.shape[0] // B, c.shape[1] // B
        blocks = c[:hb * B, :wb * B].reshape(hb, B, wb, B).mean(axis=(1, 3))
        j = np.unravel_index(blocks.argmax(), blocks.shape)
        rows.append((t, float(blocks.max()), int(j[1]) * B, int(j[0]) * B))
    prev = d
if not rows:
    sys.exit('no frames after %d ms in both runs' % after)
rows.sort(key=lambda r: -r[1])
print('largest change of the stroke\'s effect between two frames %d ms apart, mean of a %dx%d block' % (round(step), B, B))
print('(sum of R, G and B; 765 is black to white):')
for t, m, x, y in rows[:8]:
    print('  %6.2f s  %6.1f at (%d, %d)' % (t / 1000, m, x, y))
print('median of %d frames: %.1f' % (len(rows), sorted(r[1] for r in rows)[len(rows) // 2]))
