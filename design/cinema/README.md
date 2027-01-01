# EZPC prototype: the exhibition

One interactive prototype for the new look of EZPC. It is a design proposal. The live site does not use anything in this folder.

- `index.html`, `app.js`, `ui.js`, `style.css`: shell, routes, footer, design language. `home.js`: home page. `finder.js`: search. `catalog.js`: catalogue, product, comparison. `studio.js`: what stands around the 3D builder. `helper.js`: assistant.
- `core/js`: an exact copy of the site's `js`, including the 3D builder. It is never edited here. `node design/cinema/check-core.mjs` proves that it is the same, byte for byte.
- `data.js`, `data/`: real products and prices, copied from the site's data by `export.mjs`. `pics.mjs` then gives each product its picture number. `text.mjs` copies the approved legal texts and guides word for word.
- `stage.js`, `scene/`, `booth.js`: the exhibition hall and the drawings. The drawings are EZPC's own and are not product photos.
- `check.cjs`: the checks. Serve this folder, then `node check.cjs pages|wide|flow|builder|calm`.

What it does not do: it does not refresh prices, the assistant answers by rules and not by AI, and it lists only products that have a price (the site's picker can also show the others, and takes a typed price for them), and a build is copied as a list and not as a link.

Before any of this reaches the site: both owners approve the design, scripts and styles that are written inside the page move to files because of the site's security policy, and the site's own tests pass.
