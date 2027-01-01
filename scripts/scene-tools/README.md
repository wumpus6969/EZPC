# Tools for the 3D builder (T-39)

Working scripts, not part of the site and not for `main`. Run them from the root of the repository, with `node scripts/serve.mjs` running on port 4173. On Windows set `CHANNEL=msedge`; elsewhere Playwright's own browser is used.

- `node scripts/scene-tools/clash.mjs`: 350 random builds. Lists parts that run into each other or leave the case. Needs no browser.
- `node scripts/scene-tools/shot.mjs '<jobs>'`: pictures of builds. Jobs are JSON, for example `[{"out":"a.png","q":"gpu=<id>&case=<id>","en":true,"dpr":2,"wait":3000,"steps":["#scene-gpu"]}]`. `view:3` is the top view.
- `node scripts/scene-tools/perf.mjs [soft]`: load, frames per second, memory and download for each quality. `soft` is without a graphics card. Numbers from a machine without one cannot be compared with those in PROJECT.txt.
- `node scripts/scene-tools/home-tour.mjs`: the computer on the home page with the present `layout.js` and with an older one saved as `old-layout.js`.
- Outer sizes: clone `buildcores/buildcores-open-db`, check out `2ec94628fa91bcd175742da900b89d56ddcb810d` only, then `node scripts/import-shapes.mjs <checkout>/open-db [--missing]`.

On a machine without a graphics card the Direct3D switches in `shot.mjs` and `perf.mjs` have to be removed.
