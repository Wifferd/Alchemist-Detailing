Mock-run scripts for the animation work (Nov 28, doc 60). Playwright (already installed in the cloud container), headless Chromium with software GL:

    python3 -m http.server 8080 --directory site &        # the preview server dies now and then: restart it
    node tools/qa/anim/rain.js          # hero drops over time. env: W H DPR TAG N GAP THEME=light CLIP=x,y,w,h (zoom crop)
    node tools/qa/anim/standard3.js     # The Alchemist Standard's gold drips close up. env: LEAD (ms before the first shot) N GAP TAG THEME W H
    node tools/qa/anim/lock.js          # the Reveal press: footer reachable, page locked while the wash plays, free after
    node tools/qa/anim/gold_look.js     # Home, Standard, Services, Booking in one gold look (THEME=light for cream)
    node tools/qa/anim/gold_light.js    # the same in cream, switching the theme after load

The scripts write PNGs to the session's scratchpad: change `OUT` at the top of each to a folder you can open. Software GL runs the
shader far below 60 fps, so a series of shots shows the loop, not its speed. Use `?noadapt` for full quality and `?project=test`.
