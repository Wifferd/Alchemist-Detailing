#!/usr/bin/env python3
"""A copy of a run's video with a thin ring round each place where two drops join, from a little before the join to
a little after: an aid for finding them, never the site. The joins come from drops_pairs.py's list of the same run
shot with PAIRS=1 (lines "  23200 ms  at  574,  371 ...", in the frames' own pixels).

    python3 tools/qa/anim/drops_mark.py OUT/TAG joins.txt out.mp4 [CRF]"""
import json, os, re, subprocess, sys, tempfile
from PIL import Image, ImageDraw

run_dir, joins_file, out = sys.argv[1], sys.argv[2], sys.argv[3]
crf = sys.argv[4] if len(sys.argv) > 4 else '20'
run = json.load(open(os.path.join(run_dir, 'run.json')))
step, first, n = run['step'], run.get('first', 0), len(run['labels'])
joins = [tuple(map(int, m.groups())) for m in re.finditer(r'^\s*(\d+) ms\s+at\s+(\d+),\s+(\d+)', open(joins_file).read(), re.M)]
BEFORE, AFTER, R = 1500, 1300, 46          # ms the ring shows before and after a join, its radius in the frame's pixels
with tempfile.TemporaryDirectory() as tmp:
    for i in range(n):
        t = (first + i + 1) * step
        im = Image.open(os.path.join(run_dir, 'f-%04d.png' % (first + i))).convert('RGB')
        d = ImageDraw.Draw(im)
        for (tj, x, y) in joins:
            if tj - BEFORE <= t <= tj + AFTER:
                # (the one drop runs on down: the ring is drawn tall enough to hold it)
                d.ellipse((x - R, y - R * 1.4, x + R, y + R * 2.2), outline=(200, 200, 200), width=2)
        im.save(os.path.join(tmp, 'f-%04d.png' % i))
    fps = round(1000 / step * 1000) / 1000
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', str(fps), '-i', os.path.join(tmp, 'f-%04d.png'), '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2',
                    '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', crf, '-movflags', '+faststart', out], check=True)
print(out, 'with', sum(1 for j in joins if first * step <= j[0] <= (first + n) * step), 'joins ringed')
