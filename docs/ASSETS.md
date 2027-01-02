# Asset register

| Asset | Origin | Rights | Action |
| --- | --- | --- | --- |
| `assets/icons/*.svg` | Drawn for EZPC, December 2026 | Original work | None |
| Product drawings (`js/art.js`) and hero drawing (`content/hero.mjs`) | Drawn for EZPC, December 2026. They show the kind of product, not the exact model | Original work | Replace with licensed photos when available |
| Specifications of components | [BuildCores OpenDB](https://github.com/buildcores/buildcores-open-db), commit `2ec94628fa91bcd175742da900b89d56ddcb810d` only | ODC-By 1.0. "Contains information from BuildCores OpenDB, which is made available under the ODC Attribution License." Later versions have another licence | Keep the credit on `/methodology/`. Do not update the import. Lawyer to confirm |
| Outer sizes for the 3D view (`data/shapes.json`, `scripts/import-shapes.mjs`) | The same commit of BuildCores OpenDB | ODC-By 1.0, credit in the file and on `/methodology/` | Used for drawing only. Do not copy into the catalogue |
| 3D parts (`js/scene/models.js`, `details.js`) | Drawn for EZPC in code, December 2026. Sizes come from the product's known facts or a common size, and the page says which. They are not maker models | Original work | Add licensed maker files through `data/models-3d.json` |
| `js/vendor/three*.js`, `gltf.js`, `post.js` | [three.js](https://github.com/mrdoob/three.js) 0.188.0, only the parts in use. One change, made while bundling: `Math.random` is replaced by the secure random generator of the browser | MIT, `js/vendor/three-LICENSE.txt` | Keep the licence file |
| `assets/products/`, `assets/hall/`, `assets/spin/`, `assets/soon/` and the 3D showroom (`js/hall/`) | Rendered for EZPC from its own 3D models, January 2027. One picture stands for all products that look alike (`scripts/lib/pictures.mjs`), and every use is marked as an illustration | Original work | Replace with licensed photos when available |
| `js/hall/three.js` | three.js 0.188.0, see `js/hall/README.md` | MIT, `js/hall/three-LICENSE.txt` | Keep the licence file |
| "EZPC" wordmark and the mark of three gates | Styled text and a drawing made for EZPC, January 2027 | See trademark note | Professional search |
| `assets/fonts/*.woff2` | Google Sans, variable, Hebrew and Latin | SIL Open Font License, `assets/fonts/OFL.txt` | Keep the licence file |
| Product names | Manufacturers' names, used to identify products | Not affiliated | Lawyer to review |
| Guides in `content/guides*.mjs` | Written for EZPC, December 2026 | Original text | Owner to review |
| Videos in `assets/videos` | Made for EZPC and supplied by the owners | Owners to record the tools used and their terms, and the source of the sound | Lawyer to review what was made with AI tools |

Product photos and retailer images were removed because no permission was recorded. Add a photo only with a written licence, and record the holder, scope and expiry here.

**Maker 3D files:** `data/models-3d.json` links a product id to a `.glb` in this repository, with its holder, licence and date. An entry without a recorded licence is refused by the viewer. Files with embedded textures also need `blob:` in the image policy, so ask for files with plain materials first. No maker file is registered today.

**Code licence:** the repository has none, so others have no permission to reuse the code. Owners should choose one or keep it that way on purpose.

**Trademark:** a preliminary web search found one abandoned United States record for "EZPC" (serial 75240655). The Israeli register was not checked. This is not clearance to use the name.
