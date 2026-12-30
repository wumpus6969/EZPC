# Third-party scripts

`three.js`, `gltf.js` and the shared chunk are [three.js](https://threejs.org) 0.188.0 (MIT, `three-LICENSE.txt`), served from this site and loaded only when someone opens the 3D view. They hold only what `js/scene/` uses.

To rebuild, in an empty folder outside the repository:

1. `npm i three@0.188.0 esbuild`
2. `three.js`: `export { <the names imported in js/scene/> } from "three";`
3. `gltf.js`: `export { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";`
4. `npx esbuild three.js gltf.js --bundle --splitting --format=esm --minify --legal-comments=inline --target=es2022 --chunk-names=three-[hash] --outdir=js/vendor`
