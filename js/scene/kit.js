// The workshop behind js/scene/models.js: materials, shapes and lettering. Everything a part is made of is collected by
// material and joined, so that a part with a thousand fins and screws is still drawn in a handful of steps.
import * as T from "../vendor/three.js";

export const TONE = { black: 0x17191e, white: 0xd3d6db, silver: 0xb4bac3, gray: 0x50555e, blue: 0x2b50b8, red: 0xa82630, green: 0x3f7557, pink: 0xdc9bae, purple: 0x6b58a8, gold: 0xc19a52, orange: 0xd0642a, yellow: 0xd8b432, brown: 0x6a4330, beige: 0xcdbb9a };
export const GLOWS = { blue: 0x2f7bff, white: 0xdfeaff, red: 0xff3b46, green: 0x2be08a, purple: 0xa05bff, rainbow: "rainbow", off: null };
const WRITES = typeof document !== "undefined"; // The tests measure the drawings without a browser.
const TURN = Math.PI * 2;

// Each side of a part: where "right" and "up" point for someone who looks straight at it.
const FACES = { "+z": [[1, 0, 0], [0, 1, 0]], "-z": [[-1, 0, 0], [0, 1, 0]], "+y": [[1, 0, 0], [0, 0, -1]], "-y": [[1, 0, 0], [0, 0, 1]], "+x": [[0, 0, -1], [0, 1, 0]], "-x": [[0, 0, 1], [0, 1, 0]] };
function facing(face, x, y, z, turn = 0) {
  const [right, up] = FACES[face].map((axis) => new T.Vector3(...axis));
  const matrix = new T.Matrix4().makeBasis(right, up, new T.Vector3().crossVectors(right, up));
  if (turn) matrix.multiply(new T.Matrix4().makeRotationZ(turn));
  return matrix.setPosition(x, y, z);
}

// Outlines, as lists of points.
export const rect = (x, y, width, height, r = 0) => {
  if (!r) return [[x, y], [x + width, y], [x + width, y + height], [x, y + height]];
  const radius = Math.min(r, width / 2.01, height / 2.01);
  return [[x + width - radius, y + radius, -1], [x + width - radius, y + height - radius, 0], [x + radius, y + height - radius, 1], [x + radius, y + radius, 2]]
    .flatMap(([cx, cy, quarter]) => Array.from({ length: 5 }, (_, index) => { const angle = ((quarter + index / 4) * Math.PI) / 2; return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]; }));
};
export const chamfered = (x, y, width, height, c) => [[x + c, y], [x + width - c, y], [x + width, y + c], [x + width, y + height - c], [x + width - c, y + height], [x + c, y + height], [x, y + height - c], [x, y + c]];
export const round = (x, y, radius, steps = 40, from = 0) => Array.from({ length: steps }, (_, index) => [x + radius * Math.cos(from + (index / steps) * TURN), y + radius * Math.sin(from + (index / steps) * TURN)]);

export function workshop(glow) {
  const store = new Map();
  const surfaces = typeof document === "undefined" ? {} : grains();
  const keep = (key, make) => { if (!store.has(key)) store.set(key, make()); return store.get(key); };
  const standard = (key, options) => keep(`m-${key}`, () => new T.MeshStandardMaterial(options));

  // Materials. The names say what the thing is made of.
  // Pure white leaves no room for light and shadow, so pale colours are toned down a little.
  const calm = (color) => { const own = new T.Color(color); return own.r + own.g + own.b > 1.35 ? own.multiplyScalar(0.5) : own; };
  // "grain" gives the surface its own fine texture: powder on painted steel, brush marks on metal, the skin of moulded plastic.
  const grain = (kind, cell, depth) => (surfaces[kind] ? { ...surfaces[kind], normalScale: new T.Vector2(depth, depth), userData: { cell } } : {});
  const paint = (color) => standard(`paint${color}`, { color: calm(color), roughness: 0.52, metalness: 0.3, ...grain("powder", 9, 0.16) });
  const plastic = (color) => standard(`plastic${color}`, { color: calm(color), roughness: 0.62, metalness: 0, ...grain("powder", 14, 0.1) });
  const gloss = (color) => standard(`gloss${color}`, { color, roughness: 0.16, metalness: 0.1 });
  const metal = (color, roughness = 0.34) => standard(`metal${color}-${roughness}`, { color, roughness, metalness: 1, ...(roughness > 0.33 ? grain("brushed", 26, 0.12) : {}) });
  const rubber = standard("rubber", { color: 0x101114, roughness: 0.9 });
  const gold = metal(0xd9a93f, 0.3);
  const copper = metal(0xc47a4a, 0.25);
  const steel = metal(0xc3c8d0, 0.3);
  const clear = (color, opacity) => keep(`clear${color}${opacity}`, () => new T.MeshPhysicalMaterial({ color, transparent: true, opacity, roughness: 0.06, metalness: 0, clearcoat: 1, depthWrite: false, side: T.DoubleSide }));
  // A clear pane only adds what it mirrors and takes a little light away, as real glass does.
  const glass = (key, tint) => keep(`glass${key}`, () => new T.MeshPhysicalMaterial({ color: 0x000000, roughness: 0.03, metalness: 0, envMapIntensity: 0.6, transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.ConstantColorFactor, blendColor: new T.Color(...tint) }));
  const rainbow = glow === "rainbow";
  const unlit = glow === null;
  // Diffusers: white plastic that is lit from behind, or plain when the lighting is off.
  const light = unlit ? standard("unlit", { color: 0xb9c0cc, roughness: 0.5 }) : keep("light", () => new T.MeshBasicMaterial({ color: rainbow ? 0xffffff : glow, vertexColors: rainbow, toneMapped: false }));
  const halo = unlit ? standard("frost", { color: 0xc4cad4, roughness: 0.45, side: T.DoubleSide }) : keep("halo", () => rainbow
    ? new T.MeshBasicMaterial({ color: 0x8c8c8c, vertexColors: true, side: T.DoubleSide })
    : new T.MeshStandardMaterial({ color: 0x5d6470, roughness: 0.45, emissive: glow, emissiveIntensity: 0.55, side: T.DoubleSide }));
  const double = (color) => standard(`blade${color}`, { color: calm(color), roughness: 0.42, metalness: 0.05, side: T.DoubleSide });

  // A picture made in the browser. Nothing is loaded.
  function picture(key, width, height, paintIt, { color = true, repeat = false } = {}) {
    if (!WRITES) return null;
    return keep(`p-${key}`, () => {
      const canvas = Object.assign(document.createElement("canvas"), { width, height });
      paintIt(canvas.getContext("2d"), width, height);
      const texture = new T.CanvasTexture(canvas);
      texture.anisotropy = 8;
      if (color) texture.colorSpace = T.SRGBColorSpace;
      if (repeat) texture.wrapS = texture.wrapT = T.RepeatWrapping;
      return texture;
    });
  }
  // Punched or woven metal. One picture of a few holes is repeated over the whole sheet.
  function mesh(color, pattern = "round") {
    const alpha = picture(`mesh-${pattern}`, 128, 128, (pen) => {
      pen.fillStyle = "#fff"; pen.fillRect(0, 0, 128, 128); pen.fillStyle = "#000";
      const dot = (x, y, r, sides) => { pen.beginPath(); for (let index = 0; index <= sides; index += 1) pen.lineTo(x + r * Math.cos((index / sides) * TURN + Math.PI / 6), y + r * Math.sin((index / sides) * TURN + Math.PI / 6)); pen.fill(); };
      if (pattern === "round") for (const [x, y] of [[32, 32], [96, 32], [0, 96], [64, 96], [128, 96]]) dot(x, y, 21, 20);
      if (pattern === "fine") for (let x = 8; x < 128; x += 16) for (let y = 8; y < 128; y += 16) pen.fillRect(x - 4, y - 4, 8, 8);
      if (pattern === "hex") for (const [x, y] of [[32, 32], [96, 32], [0, 96], [64, 96], [128, 96]]) dot(x, y, 29, 6);
      if (pattern === "triangle") for (const [x, y] of [[32, 30], [96, 30], [0, 94], [64, 94], [128, 94]]) { pen.beginPath(); pen.moveTo(x - 25, y + 22); pen.lineTo(x + 25, y + 22); pen.lineTo(x, y - 24); pen.fill(); }
      if (pattern === "open") for (let x = 8; x < 128; x += 16) for (let y = 8; y < 128; y += 16) pen.fillRect(x - 6.2, y - 6.2, 12.4, 12.4);
      if (pattern === "dash") for (const [x, y] of [[16, 32], [48, 96], [80, 32], [112, 96]]) { pen.beginPath(); pen.roundRect(x - 9, y - 27, 18, 54, 8); pen.fill(); }
      if (pattern === "slot") for (const y of [32, 96]) { pen.beginPath(); pen.roundRect(y === 32 ? 8 : 72, y - 22, 48, 44, 12); pen.fill(); pen.beginPath(); pen.roundRect(y === 32 ? 72 : 8, y - 22, 48, 44, 12); pen.fill(); }
    }, { color: false, repeat: true });
    return keep(`mesh${color}${pattern}`, () => new T.MeshStandardMaterial({ color: calm(color), roughness: 0.5, metalness: 0.4, side: T.DoubleSide, ...(alpha ? { alphaMap: alpha, transparent: true, depthWrite: false } : {}) }));
  }
  const wood = (color = 0x7b583c) => {
    const grain = picture("wood", 256, 256, (pen) => {
      pen.fillStyle = "#e9dccb"; pen.fillRect(0, 0, 256, 256);
      for (let x = 0; x < 256; x += 1) { const shade = 0.05 + 0.13 * Math.abs(Math.sin(x * 0.19) * Math.sin(x * 0.043 + 2) + 0.35 * Math.sin(x * 1.7)); pen.fillStyle = `rgba(70,38,16,${shade.toFixed(3)})`; pen.fillRect(x, 0, 1, 256); }
      for (let index = 0; index < 90; index += 1) { pen.fillStyle = "rgba(60,30,12,.16)"; pen.fillRect((index * 97) % 256, (index * 53) % 256, 1, 18 + ((index * 31) % 40)); }
    }, { repeat: true });
    return keep(`wood${color}`, () => { if (grain) grain.repeat.set(1 / 40, 1 / 90); return new T.MeshStandardMaterial({ color, roughness: 0.6, metalness: 0, map: grain }); });
  };

  // Ready shapes, each kept once.
  const flat = (geometry) => (geometry.index ? geometry.toNonIndexed() : geometry);
  const cube = keep("cube", () => flat(new T.BoxGeometry(1, 1, 1)));
  const tube = (r1, r2, height, sides) => keep(`tube${r1}|${r2}|${height}|${sides}`, () => flat(new T.CylinderGeometry(r1, r2, height, sides)));

  // One part under construction.
  function bench() {
    const piles = new Map();
    const signs = [];
    const add = (material, geometry, matrix = null) => { if (!piles.has(material)) piles.set(material, []); piles.get(material).push([geometry, matrix]); return self; };
    const self = {
      add,
      // A plain block, placed by its low corner.
      box: (material, x, y, z, width, height, depth) => add(material, cube, new T.Matrix4().makeScale(width, height, depth).setPosition(x + width / 2, y + height / 2, z + depth / 2)),
      // A block that is turned around its own middle.
      tilted: (material, x, y, z, width, height, depth, axis, angle) => add(material, cube, new T.Matrix4()[`makeRotation${axis}`](angle).scale(new T.Vector3(width, height, depth)).setPosition(x, y, z)),
      // An outline with thickness and soft edges. The outline lies in the two axes that are left, in the order x, y, z.
      plate(material, axis, outline, from, thick, { holes = [], soft = Math.min(0.8, thick / 3) } = {}) {
        const place = axis === "y" ? ([a, b]) => [a, -b] : axis === "x" ? ([a, b]) => [-b, a] : (point) => point;
        const draw = (path, points) => { points.map(place).forEach(([a, b], index) => (index ? path.lineTo(a, b) : path.moveTo(a, b))); path.closePath(); return path; };
        const key = `plate${axis}|${from}|${thick}|${soft}|${[outline, ...holes].map((points) => points.map(([a, b]) => `${a.toFixed(2)},${b.toFixed(2)}`).join(" ")).join("/")}`;
        return add(material, keep(key, () => {
          const shape = draw(new T.Shape(), outline);
          shape.holes = holes.map((points) => draw(new T.Path(), points));
          const geometry = new T.ExtrudeGeometry(shape, { depth: thick - soft * 2, bevelEnabled: soft > 0, bevelSize: soft, bevelOffset: -soft, bevelThickness: soft, bevelSegments: 2, curveSegments: 4 }).translate(0, 0, from + soft);
          if (axis === "y") geometry.rotateX(-Math.PI / 2);
          if (axis === "x") geometry.rotateY(Math.PI / 2);
          return flat(geometry);
        }));
      },
      // A block with rounded corners, "r", seen along "axis".
      block(material, x, y, z, width, height, depth, { axis = "z", r = 3, soft } = {}) {
        const [outline, from, thick] = axis === "z" ? [rect(x, y, width, height, r), z, depth] : axis === "y" ? [rect(x, z, width, depth, r), y, height] : [rect(y, z, height, depth, r), x, width];
        return self.plate(material, axis, outline, from, thick, soft === undefined ? {} : { soft });
      },
      // A rod whose middle is at x, y, z.
      rod(material, axis, x, y, z, radius, length, { end = radius, sides = 20 } = {}) {
        const matrix = new T.Matrix4();
        if (axis === "x") matrix.makeRotationZ(-Math.PI / 2);
        if (axis === "z") matrix.makeRotationX(Math.PI / 2);
        return add(material, tube(end, radius, length, sides), matrix.setPosition(x, y, z));
      },
      ring(material, axis, x, y, z, radius, thick, { sides = 8, steps = 56 } = {}) {
        const matrix = new T.Matrix4();
        if (axis === "x") matrix.makeRotationY(Math.PI / 2);
        if (axis === "y") matrix.makeRotationX(Math.PI / 2);
        return add(material, keep(`ring${radius}|${thick}|${sides}|${steps}`, () => flat(new T.TorusGeometry(radius, thick, sides, steps))), matrix.setPosition(x, y, z));
      },
      hose: (material, points, radius, { steps = 36, sides = 10 } = {}) => add(material, flat(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((point) => new T.Vector3(...point))), steps, radius, sides))),
      screw(axis, x, y, z, radius = 2.6) { self.rod(steel, axis, x, y, z, radius, 1.4, { sides: 12 }); return self.rod(rubber, axis, x + (axis === "x" ? 0.35 : 0), y + (axis === "y" ? 0.35 : 0), z + (axis === "z" ? 0.35 : 0), radius * 0.45, 1.4, { sides: 6 }); },
      // A thin sheet in front of a side. Its picture repeats every "cell" millimetres, or covers it once.
      sheet(material, face, x, y, z, width, height, cell = 0) {
        return add(material, keep(`sheet${width}|${height}|${cell}`, () => { const geometry = flat(new T.PlaneGeometry(width, height)); const uv = geometry.attributes.uv; if (cell) for (let index = 0; index < uv.count; index += 1) uv.setXY(index, (uv.getX(index) * width) / cell, (uv.getY(index) * height) / cell); return geometry; }), facing(face, x, y, z));
      },
      // Lettering: plain type, never a maker's logo. "draw" paints anything else.
      sign(face, x, y, z, width, height, content, { color = "#e8ebf0", weight = 700, back = null, align = "center", turn = 0, lit = false, font = "'IBM Plex Sans Hebrew', 'Segoe UI', Arial, sans-serif", slant = false } = {}) {
        if (!WRITES || !content) return self;
        const lines = typeof content === "function" ? null : [content].flat();
        const scale = Math.min(12, 1024 / width, 1024 / height);
        const key = `sign${width}|${height}|${color}|${back}|${align}|${weight}|${slant}|${lines ? lines.join("\n") : content.key ?? content}`;
        const image = picture(key, Math.max(8, Math.round(width * scale)), Math.max(8, Math.round(height * scale)), (pen, w, h) => {
          if (back) { pen.fillStyle = back; pen.fillRect(0, 0, w, h); }
          if (!lines) return content(pen, w, h);
          pen.fillStyle = color; pen.textBaseline = "middle"; pen.textAlign = align;
          const step = h / lines.length;
          lines.forEach((line, index) => {
            let size = step * (lines.length > 1 && index ? 0.66 : 0.84);
            const write = () => { pen.font = `${slant ? "italic " : ""}${weight} ${size}px ${font}`; };
            write();
            const wide = pen.measureText(line).width;
            if (wide > w * 0.96) { size *= (w * 0.96) / wide; write(); }
            pen.fillText(line, align === "center" ? w / 2 : align === "right" ? w * 0.98 : w * 0.02, step * (index + 0.54));
          });
        });
        const material = keep(`signm${key}${lit}`, () => (lit && !unlit
          ? new T.MeshBasicMaterial({ map: image, transparent: !back, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
          : new T.MeshStandardMaterial({ map: image, color: 0xa4a4a4, transparent: !back, roughness: 0.5, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
        signs.push([material, width, height, facing(face, x, y, z, turn)]);
        return self;
      },
      // Joins everything into one mesh for each material.
      done(group = new T.Group(), { lasting = false } = {}) {
        for (const [material, pieces] of piles) {
          const geometry = join(pieces, material.vertexColors, material.userData.cell);
          geometry.userData.own = !lasting;
          store.set(geometry, geometry);
          const made = new T.Mesh(geometry, material);
          made.castShadow = !material.transparent && material !== light;
          made.receiveShadow = !material.transparent && material !== light;
          made.userData.light = material === light || material === halo;
          group.add(made);
        }
        for (const [material, width, height, matrix] of signs) {
          const made = new T.Mesh(keep(`signg${width}|${height}`, () => new T.PlaneGeometry(width, height)), material);
          made.applyMatrix4(matrix);
          made.receiveShadow = true;
          group.add(made);
        }
        return group;
      },
    };
    return self;
  }

  // In a rainbow each point of a light has its own colour: around the middle for a ring, along the length for a bar.
  // "cell": the material has a fine texture that repeats every so many millimetres, laid on from the side a surface faces.
  function join(pieces, colored, cell = 0) {
    const count = pieces.reduce((sum, [geometry]) => sum + geometry.attributes.position.count, 0);
    const position = new Float32Array(count * 3);
    const normal = new Float32Array(count * 3);
    const uv = new Float32Array(count * 2);
    const color = colored ? new Float32Array(count * 3) : null;
    const point = new T.Vector3();
    const shade = new T.Color();
    let at = 0;
    for (const [geometry, matrix] of pieces) {
      const own = geometry.attributes;
      const turn = matrix && new T.Matrix4().copy(matrix).invert().transpose();
      for (let index = 0; index < own.position.count; index += 1, at += 1) {
        point.fromBufferAttribute(own.position, index);
        if (matrix) point.applyMatrix4(matrix);
        point.toArray(position, at * 3);
        if (color) shade.setHSL((Math.atan2(point.y, point.x) / TURN + 2 + (point.x + point.y + point.z) / 420) % 1, 1, 0.56).toArray(color, at * 3);
        point.fromBufferAttribute(own.normal, index);
        if (turn) { const e = turn.elements; point.set(e[0] * point.x + e[4] * point.y + e[8] * point.z, e[1] * point.x + e[5] * point.y + e[9] * point.z, e[2] * point.x + e[6] * point.y + e[10] * point.z).normalize(); }
        point.toArray(normal, at * 3);
        if (cell) {
          const [x, y, z] = [position[at * 3], position[at * 3 + 1], position[at * 3 + 2]];
          const [a, b, c] = [Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)];
          uv[at * 2] = (a >= b && a >= c ? z : x) / cell;
          uv[at * 2 + 1] = (b >= a && b >= c ? z : y) / cell;
        } else { uv[at * 2] = own.uv.getX(index); uv[at * 2 + 1] = own.uv.getY(index); }
      }
    }
    const joined = new T.BufferGeometry();
    joined.setAttribute("position", new T.Float32BufferAttribute(position, 3));
    joined.setAttribute("normal", new T.Float32BufferAttribute(normal, 3));
    joined.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    if (color) joined.setAttribute("color", new T.Float32BufferAttribute(color, 3));
    return joined;
  }

  // One blade: curved, twisted and thin, like a moulded one.
  function blade(inner, outer, wide, depth, sweep) {
    return keep(`blade${inner}|${outer}|${wide}|${depth}|${sweep}`, () => {
      const points = [];
      const uv = [];
      const at = (i, j) => { const far = i / 7; const over = j / 5; const r = inner + (outer - inner) * far; const angle = over * wide * (1 - far * 0.18) + sweep * far * far; return [r * Math.cos(angle), r * Math.sin(angle), (over - 0.5) * depth * (1 - far * 0.3) + Math.sin(over * Math.PI) * depth * 0.14]; };
      const corners = [];
      for (let i = 0; i <= 7; i += 1) for (let j = 0; j <= 5; j += 1) { points.push(...at(i, j)); uv.push(i / 7, j / 5); if (i < 7 && j < 5) { const a = i * 6 + j; corners.push(a, a + 6, a + 7, a, a + 7, a + 1); } }
      const geometry = new T.BufferGeometry();
      geometry.setAttribute("position", new T.Float32BufferAttribute(points, 3));
      geometry.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
      geometry.setIndex(corners);
      geometry.computeVertexNormals();
      return geometry.toNonIndexed();
    });
  }

  // A fan lies in x and y, blows along z and is centred on zero. lit: "ring", "blades", "hub" or nothing.
  function fan(size, depth = 25, { frame = TONE.black, blades = 9, color = 0x22252b, lit = null, ring = false, hub = null, pads = null } = {}) {
    const build = (key, make) => keep(`fan-${key}`, () => { const group = make(bench()).done(undefined, { lasting: true }); return group; });
    const id = [size, depth, frame, blades, color, lit, ring, hub, pads].join("|");
    const r = size / 2 - (frame === null ? 1 : 3.5);
    const group = new T.Group();
    if (frame !== null) group.add(build(`frame${id}`, (b) => {
      const s = size - 0.6;
      const far = size / 2 - 7.5;
      const corners = [[-far, -far], [far, -far], [far, far], [-far, far]];
      for (const [from, thick] of [[-depth / 2, 4], [depth / 2 - 4, 4]]) b.plate(paint(frame), "z", rect(-s / 2, -s / 2, s, s, 8), from, thick, { holes: [round(0, 0, r, 48), ...corners.map(([x, y]) => round(x, y, 2.4, 10))] });
      b.plate(paint(frame), "z", round(0, 0, r + 2.2, 48), -depth / 2 + 3, depth - 6, { holes: [round(0, 0, r, 48)], soft: 0 });
      for (const [x, y] of corners) { b.rod(paint(frame), "z", x, y, 0, 4, depth - 2, { sides: 10 }); for (const z of [-1, 1]) b.block(pads === null ? rubber : plastic(pads), x - 5.5, y - 5.5, z > 0 ? depth / 2 - 0.2 : -depth / 2 - 0.5, 11, 11, 0.7, { r: 4 }); }
      for (let index = 0; index < 4; index += 1) b.tilted(paint(frame), Math.cos(index * 1.571 + 0.5) * r * 0.64, Math.sin(index * 1.571 + 0.5) * r * 0.64, -depth / 2 + 2, r * 0.76, 4, 3, "Z", index * 1.571 + 0.62);
      b.rod(paint(frame), "z", 0, 0, -depth / 2 + 2.4, r * 0.31, 4, { sides: 28 });
      if (lit === "ring") for (const z of [-1, 1]) b.ring(light, "z", 0, 0, (depth / 2 - 0.6) * z, r - 0.4, 1.7, { sides: 6 });
      return b;
    }).clone());
    const rotor = build(`rotor${id}`, (b) => {
      const inner = r * 0.3;
      const thin = Math.min(depth * 0.62, 15);
      const skin = lit === "blades" || lit === "ring" || lit === "hub" ? halo : double(color);
      for (let index = 0; index < blades; index += 1) b.add(lit && lit !== "blades" && lit !== "ring" ? double(color) : skin, blade(inner * 0.96, r * (ring ? 0.94 : 0.965), (TURN / blades) * 0.86, thin, 0.42), new T.Matrix4().makeRotationZ((index * TURN) / blades));
      if (ring) b.plate(double(color), "z", round(0, 0, r * 0.97, 48), -thin * 0.3, thin * 0.6, { holes: [round(0, 0, r * 0.935, 48)], soft: 0.3 });
      b.rod(plastic(hub ?? color), "z", 0, 0, depth * 0.06, inner, depth * 0.62, { sides: 32 });
      b.rod(hub === null ? gloss(color) : metal(hub), "z", 0, 0, depth * 0.06 + depth * 0.31 + 0.2, inner * 0.8, 0.8, { sides: 32 });
      if (lit === "hub") b.ring(light, "z", 0, 0, depth * 0.37 + 0.4, inner * 0.88, 0.9, { sides: 6, steps: 32 });
      return b;
    }).clone();
    rotor.name = "rotor";
    group.add(rotor);
    return group;
  }

  // Another colour or strength of the lights, without building anything again.
  const relight = (color, power) => {
    if (unlit) return;
    light.color.set(rainbow ? 0xffffff : color).multiplyScalar(power);
    if (!rainbow) halo.emissive.set(color);
  };
  // Gives back the memory of one part. What it shares with others stays.
  const release = (group) => group.traverse((item) => { if (item.geometry?.userData.own) { store.delete(item.geometry); item.geometry.dispose(); } });

  return { relight, release, keep, paint, plastic, gloss, metal, rubber, gold, copper, steel, clear, glass, light, halo, mesh, wood, picture, bench, fan, unlit, dispose: () => { for (const item of [...store.values(), ...Object.values(surfaces).flatMap((maps) => Object.values(maps))]) item.dispose?.(); } };
}

// Fine surfaces, worked out once: a height for each point, and from it the slope that the light sees.
function grains() {
  const size = 128;
  let state = 4711;
  const next = () => { state = (state * 16807) % 2147483647; return state / 2147483647; };
  const wrap = (value) => (value + size) % size;
  const map = (height, strength) => {
    const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
    const pen = canvas.getContext("2d");
    const image = pen.createImageData(size, size);
    for (let y = 0; y < size; y += 1) for (let x = 0; x < size; x += 1) {
      const slope = [height[y * size + wrap(x - 1)] - height[y * size + wrap(x + 1)], height[wrap(y + 1) * size + x] - height[wrap(y - 1) * size + x]].map((value) => value * strength);
      const long = Math.hypot(...slope, 1);
      image.data.set([...slope.map((value) => 127.5 + (127.5 * value) / long), 127.5 + 127.5 / long, 255], (y * size + x) * 4);
    }
    pen.putImageData(image, 0, 0);
    const texture = new T.CanvasTexture(canvas);
    texture.wrapS = texture.wrapT = T.RepeatWrapping;
    texture.anisotropy = 4;
    return texture;
  };
  const soft = (list, across, along) => list.map((_, index) => { const x = index % size; const y = Math.floor(index / size); let sum = 0; for (let i = -across; i <= across; i += 1) for (let j = -along; j <= along; j += 1) sum += list[wrap(y + j) * size + wrap(x + i)]; return sum / ((across * 2 + 1) * (along * 2 + 1)); });
  const noise = Array.from({ length: size * size }, next);
  return { powder: { normalMap: map(soft(noise, 1, 1), 5) }, brushed: { normalMap: map(soft(noise, 14, 0), 6) } };
}
