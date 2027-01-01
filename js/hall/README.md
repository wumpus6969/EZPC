# The showroom on the home page

The links over the products are plain HTML (`hall()` in `scripts/build-pages.mjs`), and `assets/hall/hero-*.webp` is the picture behind them. `index.js` replaces the picture with the 3D hall when the visitor's choice (`js/graphics.js`) and the computer allow it. Nothing here is used by the PC builder, whose 3D view lives in `js/scene/` and stays as it is. `kit.js` and `models.js` began as copies of its parts, so that a change here cannot touch it.

- `stage.js`: the hall, its light, its camera and its springs. The camera rests and moves only towards a chosen product.
- `devices.js`, `models.js`, `kit.js`, `sample.js`: the models, drawn in code for EZPC. They are illustrations, not maker models.
- `three.js`: [three.js](https://threejs.org) 0.188.0 (MIT, `three-LICENSE.txt`) with Reflector, EffectComposer, RenderPass, UnrealBloomPass and OutputPass. It is bundled like `js/vendor/README.md` describes, with the same replacement of `Math.random`.

If the camera or a product moves, render both pictures again and check the places of the links (`.at-…` in `assets/site.css`).

## The computer that opens (`tour.js`, `js/home-tour.js`)

`js/home-tour.js` reads the place of the page and says where the camera is, how far the computer is open and which parts it wears. `tour.js` draws that, in the same hall and with the same models. The scroll is never held, and the way up is the same way back.

- The eight parts come from `tour` in `data/home.json`. `scripts/lib/shop.mjs` picks them from what shops sell now, and only if they fit together.
- The budget uses `planBuild` in `js/recommend.js`, which is the engine of "Help me choose". The button opens the builder with the same parts.
- Without 3D (performance, no movement, a slow computer) the same section is a picture, a list of parts with prices and the same budget tool. The pictures are `assets/hall/tour-*.webp`. Draw them again if `OUT` or the parts change.
- On a phone the showroom is a tall room with one product in the middle (`slim` in `stage.js`), with `gate-*.webp` behind it.

`assets/spin/*.webp` holds 12 views of a typical product of each category, four in a row. `js/pages/home.js` shows one of them by the place of the page or the pointer.
