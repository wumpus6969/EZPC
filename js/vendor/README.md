# Third-party scripts

`three.js`, `gltf.js`, `post.js` and the shared chunk are [three.js](https://threejs.org) 0.188.0 (MIT, `three-LICENSE.txt`), served from this site and loaded only when someone opens the 3D view. They hold only what `js/scene/` uses.

To rebuild, in an empty folder outside the repository:

1. `npm i three@0.188.0 esbuild`
2. `three.js`: `export { <the names imported in js/scene/> } from "three";`
3. `gltf.js`: `export { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";`
4. `post.js`, loaded only in the two better quality modes: `Reflector`, `FullScreenQuad` and `UnrealBloomPass` from `three/examples/jsm/`, with the other names of `three` that `picture.js` uses
5. `random.js`, so that the library does not use the weak `Math.random`:

   ```js
   const pool = new Uint32Array(256);
   let next = pool.length;
   // The same range as Math.random, from the secure generator of the browser.
   export function secureRandom() {
     if (next === pool.length) { crypto.getRandomValues(pool); next = 0; }
     return pool[next++] / 4294967296;
   }
   ```

6. `npx esbuild three.js gltf.js post.js --bundle --splitting --format=esm --minify --legal-comments=inline --target=es2022 "--chunk-names=three-[hash]" --inject:random.js --define:Math.random=secureRandom --outdir=js/vendor`
