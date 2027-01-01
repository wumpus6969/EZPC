// How the scene becomes a picture. While something moves, each frame is drawn once. When it rests, the same view is drawn
// again and again with the lamps and the lens moved a little, and the average of all those pictures is shown: soft shadows
// from large lamps, dark corners where little light comes in, and smooth edges, like a photograph with a long exposure.
// After the last one nothing is drawn any more, so a page that rests uses no power.
import * as T from "../vendor/three.js";

export const QUALITY = {
  // pixels: the most screen dots for each CSS dot. samples: pictures in the long exposure. shadow: the size of a shadow map.
  saver: { pixels: 1.25, samples: 0, shadow: 1024, rich: false, mirror: false },
  balanced: { pixels: 1.5, samples: 16, shadow: 1024, rich: true, mirror: false },
  high: { pixels: 2, samples: 48, shadow: 2048, rich: true, mirror: true },
};

// What this computer probably manages. Real frames correct the guess later (view.js). Nothing of this leaves the browser.
export function guess(renderer) {
  const gl = renderer.getContext();
  const info = gl.getExtension("WEBGL_debug_renderer_info");
  const card = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(card)) return "saver";
  if (navigator.connection?.saveData || (navigator.deviceMemory ?? 8) <= 2) return "saver";
  return matchMedia("(pointer: coarse)").matches || (navigator.deviceMemory ?? 8) <= 4 || (navigator.hardwareConcurrency ?? 8) <= 4 ? "balanced" : "high";
}

// Numbers that fill a range evenly, in any length of series.
export const halton = (index, base) => { let result = 0; let part = 1 / base; for (let rest = index; rest > 0; rest = Math.floor(rest / base)) { result += (rest % base) * part; part /= base; } return result; };

const PLAIN = "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 1., 1.); }";
const FLOOR = {
  name: "FloorShader",
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, shift: { value: null }, middle: { value: null }, reach: { value: 1 }, power: { value: 0.3 } },
  vertexShader: "uniform mat4 textureMatrix; varying vec4 at; varying vec3 place; void main() { at = textureMatrix * vec4(position, 1.); place = (modelMatrix * vec4(position, 1.)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
  // A satin floor: the further up the mirrored thing is, the softer it gets. The long exposure smooths the steps.
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 shift; uniform vec3 middle; uniform float reach; uniform float power; varying vec4 at; varying vec3 place;
    void main() {
      vec2 uv = at.xy / at.w; vec4 sum = vec4(0.);
      for (int i = 0; i < 9; i++) { float a = float(i) * 2.4 + shift.x * 6.283; float r = sqrt((float(i) + shift.y) / 9.) * .011; sum += texture2D(tDiffuse, uv + vec2(cos(a), sin(a)) * r); }
      sum /= 9.; float far = length((place - middle).xz) / reach; float slant = 1. - abs(normalize(cameraPosition - place).y);
      float k = power * (.35 + .65 * slant) * smoothstep(1.25, .45, far);
      gl_FragColor = vec4(min(sum.rgb, vec3(4.)) * k, sum.a * k * .55);
    }`,
};

// post: js/vendor/post.js, loaded only when it is used.
export function pipeline(renderer, scene, camera, post) {
  const floats = Boolean(renderer.getContext().getExtension("EXT_color_buffer_float"));
  const target = (samples) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples });
  const live = target(4);
  const one = target(0);
  const sum = target(0);
  const shown = target(0);
  const bloom = new post.UnrealBloomPass(new T.Vector2(4, 4), 0.22, 0.45, 1.8);
  // By the strongest of the three colours: a pure blue lamp glows like a white one.
  bloom.materialHighPassFilter.fragmentShader = bloom.materialHighPassFilter.fragmentShader.replace(/float v = [^;]+;/, "float v = max(texel.r, max(texel.g, texel.b));");
  const copy = new T.ShaderMaterial({ uniforms: { tex: { value: null }, part: { value: 1 } }, vertexShader: PLAIN, fragmentShader: "uniform sampler2D tex; uniform float part; varying vec2 at; void main() { gl_FragColor = vec4(min(texture2D(tex, at).rgb, vec3(24.)), part); }", transparent: true, blending: T.NormalBlending, depthTest: false, depthWrite: false });
  const finish = new T.ShaderMaterial({
    uniforms: { tex: { value: null } }, vertexShader: PLAIN, depthTest: false, depthWrite: false, blending: T.NoBlending,
    // A little darker towards the corners, and a grain too fine to see, so that the soft background has no stripes.
    fragmentShader: `uniform sampler2D tex; varying vec2 at;
      void main() {
        vec2 off = at - .5; gl_FragColor = vec4(texture2D(tex, at).rgb * (1. - dot(off, off) * .42), 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        gl_FragColor.rgb += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) - .5) / 255.;
      }`,
  });
  const quad = new post.FullScreenQuad(copy);
  let taken = 0;
  let size = [4, 4];
  let scale = 1;
  const pass = (material, from, to) => { quad.material = material; material.uniforms.tex.value = from.texture; renderer.setRenderTarget(to); quad.render(renderer); };
  const show = (from) => { bloom.render(renderer, null, from); pass(finish, from, null); };
  return {
    floats,
    get taken() { return taken; },
    size(width, height) { size = [width, height]; for (const item of [one, sum, shown]) item.setSize(width, height); bloom.setSize(width, height); this.scale(scale); },
    scale(next) { scale = next; live.setSize(Math.round(size[0] * next), Math.round(size[1] * next)); },
    live() { taken = 0; renderer.setRenderTarget(live); renderer.clear(); renderer.render(scene, camera); show(live); },
    // One more picture of the long exposure. "set" moves the lamps, and "last" says whether the result is shown.
    expose(set, last = true) {
      const [width, height] = size;
      const clean = renderer.autoClear;
      set(taken);
      camera.setViewOffset(width, height, halton(taken + 1, 2) - 0.5, halton(taken + 1, 3) - 0.5, width, height);
      renderer.setRenderTarget(one); renderer.clear(); renderer.render(scene, camera);
      camera.clearViewOffset();
      renderer.autoClear = false;
      taken += 1;
      copy.uniforms.part.value = 1 / taken;
      pass(copy, one, sum);
      if (last) { copy.uniforms.part.value = 1; pass(copy, sum, shown); show(shown); }
      renderer.autoClear = clean;
    },
    restart() { taken = 0; },
    dispose() { for (const item of [live, one, sum, shown, bloom, copy, finish, quad]) item.dispose(); },
  };
}

// The mirror in the floor. It shows the things that stand on it and nothing of the room.
export function mirror(post, scene) {
  const floor = new post.Reflector(new T.PlaneGeometry(6000, 6000), { shader: FLOOR, textureWidth: 1024, textureHeight: 768, clipBias: 0.002, multisample: 0 });
  Object.assign(floor.material, { transparent: true, depthWrite: false, premultipliedAlpha: true, blending: T.CustomBlending, blendSrc: T.OneFactor });
  floor.material.uniforms.shift.value = new T.Vector2();
  floor.material.uniforms.middle.value = new T.Vector3();
  floor.rotation.x = -Math.PI / 2;
  const draw = floor.onBeforeRender;
  floor.onBeforeRender = (...args) => { const room = scene.background; scene.background = null; draw.apply(floor, args); scene.background = room; };
  return floor;
}
