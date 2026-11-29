#!/usr/bin/env python3
"""Where and when the hero's drops join, read from a run shot with PAIRS=1 (drops.js paints every pair flat: green
while they are two, red from the moment they touch until 0.6 s after, blue from then on).

    PAIRS=1 ENTRANCE=0 STEP=100 T1=20000 VIDEO=0 SHEET=0 TAG=pairs node tools/qa/anim/drops.js bare
    python3 tools/qa/anim/drops_pairs.py OUT/pairs [FROM_MS TO_MS]

Prints one line a join (the moment the red first shows, where in the frame's own pixels, how large the blob) and
how often one happens somewhere on the screen. A join is counted once: a red blob near where one was in the frame
before (it runs down) is the same join. Shoot the same run without PAIRS to see them as they are: the clock is
stepped, so the same drops join at the same moments."""
import json, os, sys
import numpy as np
from PIL import Image

run_dir = sys.argv[1]
run = json.load(open(os.path.join(run_dir, 'run.json')))
step, first, n = run['step'], run.get('first', 0), len(run['labels'])
t_from = float(sys.argv[2]) if len(sys.argv) > 2 else 0
t_to = float(sys.argv[3]) if len(sys.argv) > 3 else 1e12
MIN_AREA = 12


def blobs(mask):
    """connected blobs of a mask (4 neighbours): [(x, y, area)] by their centres"""
    left = set(zip(*np.nonzero(mask)))
    out = []
    while left:
        seed = left.pop()
        stack, ys, xs = [seed], [seed[0]], [seed[1]]
        while stack:
            y, x = stack.pop()
            for q in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if q in left:
                    left.remove(q); stack.append(q); ys.append(q[0]); xs.append(q[1])
        if len(ys) >= MIN_AREA:
            out.append((sum(xs) / len(xs), sum(ys) / len(ys), len(ys)))
    return out


events, pairs_seen = [], []
size = None
for i in range(n):
    f = os.path.join(run_dir, 'f-%04d.png' % (i + first))
    im = np.asarray(Image.open(f).convert('RGB')).astype(np.int16)
    size = im.shape[1], im.shape[0]
    r, g, b = im[..., 0], im[..., 1], im[..., 2]
    t = (i + first + 1) * step
    red = (r > 150) & (g < 70) & (b < 70)
    green = (g > 130) & (r < 90) & (b < 90)
    pairs_seen.append(len(blobs(green)))
    for (x, y, a) in blobs(red):
        for e in events:
            if i - e['last'] <= 3 and abs(x - e['x']) < 30 and -15 < y - e['y'] < 160:
                e.update(last=i, x=x, y=y, area=max(e['area'], a))
                break
        else:
            events.append(dict(t=t, x0=x, y0=y, x=x, y=y, last=i, first=i, area=a))

scale = size[0] / 1  # frames' own pixels
kept = [e for e in events if e['first'] > 0 and t_from <= e['t'] <= t_to]
for e in kept:
    print('%7.0f ms  at %4.0f, %4.0f  (blob %4d px, red for %d frames)' % (e['t'], e['x0'], e['y0'], e['area'], e['last'] - e['first'] + 1))
t0 = max(t_from, (first + 1) * step)
t1 = min(t_to, (first + n) * step)
secs = (t1 - t0) / 1000
print('%d joins in %.1f s on a %dx%d frame: one every %.1f s (green blobs a frame: %.1f on average)'
      % (len(kept), secs, size[0], size[1], secs / max(1, len(kept)), sum(pairs_seen) / max(1, len(pairs_seen))))
