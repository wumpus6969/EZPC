# The showroom on the home page

The links over the products are plain HTML (`hall()` in `scripts/build-pages.mjs`), and `assets/hall/hero-*.webp` is the picture behind them. `index.js` replaces the picture with the 3D hall when the visitor's choice (`js/graphics.js`) and the computer allow it. Nothing here is used by the PC builder, whose 3D view lives in `js/scene/` and stays as it is. `kit.js` and `models.js` began as copies of its parts, so that a change here cannot touch it.

- `stage.js`: the hall, its light, its camera and its springs. The camera rests and moves only towards a chosen product.
- `devices.js`, `models.js`, `kit.js`, `sample.js`: the models, drawn in code for EZPC. They are illustrations, not maker models.
- `three.js`: [three.js](https://threejs.org) 0.188.0 (MIT, `three-LICENSE.txt`) with Reflector, EffectComposer, RenderPass, UnrealBloomPass and OutputPass. It is bundled like `js/vendor/README.md` describes, with the same replacement of `Math.random`.

If the camera or a product moves, render both pictures again and check the places of the links (`.at-…` in `assets/site.css`).
