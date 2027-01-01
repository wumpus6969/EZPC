// The model library: a drawing of each kind of part, built from its measurements and colours. These are EZPC's own
// illustrations. They are not the makers' models, and the page says so. An official model replaces one of them only
// through data/models-3d.json (see docs/ASSETS.md).
import * as T from "../vendor/three.js";

const TONE = { black: 0x1b2131, white: 0xcfd6e2, silver: 0xb9c3d3, gray: 0x6d788c, blue: 0x3357c4, red: 0xb6323d, green: 0x4c8268, pink: 0xdc9bae, purple: 0x7c69b8, gold: 0xc5a269, orange: 0xd76d2e, yellow: 0xdcbc3c, brown: 0x70513d, beige: 0xcfc2ab };
export const GLOWS = { blue: 0x2f7bff, white: 0xdfeaff, red: 0xff3b46, green: 0x2be08a, purple: 0xa05bff, off: null };

export function library({ glow = GLOWS.blue } = {}) {
  const store = new Map();
  const keep = (key, make) => { if (!store.has(key)) store.set(key, make()); return store.get(key); };
  const metal = (color, roughness = 0.42, metalness = 0.75) => keep(`m${color}-${roughness}-${metalness}`, () => new T.MeshStandardMaterial({ color, roughness, metalness }));
  const matte = (color, roughness = 0.7) => metal(color, roughness, 0.15);
  const light = keep("light", () => new T.MeshStandardMaterial(glow === null ? { color: 0x39435c, roughness: 0.6 } : { color: 0x000000, emissive: glow, emissiveIntensity: 1.15, toneMapped: false }));
  const gold = metal(0xd2a63c, 0.35, 0.9);
  const tone = (color, fallback = "black") => TONE[color] ?? TONE[fallback];

  const put = (group, geometry, material, x = 0, y = 0, z = 0) => { const mesh = new T.Mesh(geometry, material); mesh.position.set(x, y, z); group.add(mesh); return mesh; };
  // Placed by its low corner, like every part in the layout.
  const box = (group, material, x, y, z, width, height, depth) => put(group, keep(`b${width}|${height}|${depth}`, () => new T.BoxGeometry(width, height, depth)), material, x + width / 2, y + height / 2, z + depth / 2);
  function rounded(width, height, r) {
    const shape = new T.Shape();
    shape.moveTo(r, 0).lineTo(width - r, 0).quadraticCurveTo(width, 0, width, r).lineTo(width, height - r).quadraticCurveTo(width, height, width - r, height).lineTo(r, height).quadraticCurveTo(0, height, 0, height - r).lineTo(0, r).quadraticCurveTo(0, 0, r, 0);
    return shape;
  }
  // A plate with rounded corners and a soft edge, lying in x and y and as thick as "depth".
  const slab = (group, material, x, y, z, width, height, depth, r = 4) => put(group, keep(`s${width}|${height}|${depth}|${r}`, () => {
    const edge = Math.min(1.2, depth / 4);
    return new T.ExtrudeGeometry(rounded(width - edge * 2, height - edge * 2, Math.min(r, height / 3, width / 3)), { depth: depth - edge * 2, bevelSize: edge, bevelThickness: edge, bevelSegments: 2, curveSegments: 5 }).translate(edge, edge, edge);
  }), material, x, y, z);

  // A fan lies in x and y, blows along z and is centred on zero.
  function fan(size, depth = 25, { frame = true, color = 0x1b2131, lit = true } = {}) {
    const group = new T.Group();
    const r = size / 2 - (frame ? 5 : 1);
    if (frame) put(group, keep(`frame${size}|${depth}`, () => {
      const shape = rounded(size, size, 7);
      const hole = new T.Path();
      hole.absarc(size / 2, size / 2, r, 0, Math.PI * 2, true);
      shape.holes.push(hole);
      return new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 20 }).translate(-size / 2, -size / 2, -depth / 2);
    }), matte(color));
    if (lit) for (const z of frame ? [depth / 2, -depth / 2] : [depth / 2]) put(group, keep(`ring${r}`, () => new T.TorusGeometry(r - 1, 1.3, 6, 48)), light, 0, 0, z);
    const blade = keep(`blade${r}`, () => {
      const shape = new T.Shape();
      const p = (radius, angle) => [radius * Math.cos(angle), radius * Math.sin(angle)];
      shape.moveTo(...p(r * 0.28, 0)).quadraticCurveTo(...p(r * 0.65, 0.05), ...p(r * 0.94, 0.42)).lineTo(...p(r * 0.94, 0.86)).quadraticCurveTo(...p(r * 0.6, 0.5), ...p(r * 0.28, 0.55));
      return new T.ExtrudeGeometry(shape, { depth: 1.6, bevelEnabled: false, curveSegments: 6 });
    });
    for (let index = 0; index < 9; index += 1) { const mesh = put(group, blade, matte(color === 0x1b2131 ? 0x39435c : 0xe6ebf4, 0.5)); mesh.rotation.set(0, 0, (index * Math.PI * 2) / 9); }
    const hub = put(group, keep(`hub${r}|${depth}`, () => new T.CylinderGeometry(r * 0.3, r * 0.3, depth * 0.6, 24)), matte(color, 0.5));
    hub.rotation.x = Math.PI / 2;
    return group;
  }

  const parts = {
    motherboard({ size: [width, height, thick] }, part, { slots = 4, slotY }) {
      const group = new T.Group();
      const color = tone(part.specs.color?.value);
      const heat = metal(color === TONE.white ? 0xd8deea : 0x343e55, 0.5, 0.6);
      box(group, matte(color === TONE.white ? 0xdfe4ee : 0x10172a, 0.75), 0, 0, 0, width, height, thick);
      const small = width === 170;
      const cx = small ? 78 : 104;
      const cy = height - (small ? 68 : 84);
      box(group, metal(0xaeb9ca, 0.35), cx - 27, cy - 27, thick, 54, 54, 4);
      box(group, matte(0x2a3348), cx - 20, cy - 20, thick + 4, 40, 40, 1);
      slab(group, heat, 2, cy - 45, thick, small ? 22 : 34, 108, 30, 5);
      slab(group, heat, cx - 45, height - 28, thick, 90, 22, 28, 5);
      box(group, metal(0x8d99ad), -4, height - 158, thick, 14, 150, 34); // Connectors at the back.
      for (let index = 0; index < slots; index += 1) box(group, matte(index % 2 ? 0x2b3650 : 0x465273), cx + 62 + index * 9.4, cy - 69, thick, 6.6, 138, 5);
      const lanes = small ? [slotY] : [slotY, slotY - 61, slotY - 102].filter((y) => y > 14);
      for (const [index, y] of lanes.entries()) box(group, index ? matte(0x2b3650) : metal(0x9aa6ba), 46, y - 4, thick, 89, 7.5, 9);
      if (!small) { slab(group, heat, 34, cy - 92, thick, 100, 26, 6, 3); slab(group, heat, width - 74, 58, thick, 56, 62, 9, 5); box(group, light, width - 74, 62, thick + 9, 2, 54, 1); }
      box(group, matte(0x2b3650), width - 10, cy - 60, thick, 9, 52, 11); // Main power connector.
      return group;
    },
    cpu({ size: [width, height, depth] }) {
      const group = new T.Group();
      box(group, matte(0x1c6b56), -width / 2, -height / 2, 4.5, width, height, 1.2);
      slab(group, metal(0xd5dce8, 0.28), -width / 2 + 3, -height / 2 + 3, 5.7, width - 6, height - 6, depth - 3, 3);
      return group;
    },
    memory({ size: [thick, length, height], sticks }, part) {
      const group = new T.Group();
      const color = tone(part.specs.color?.value);
      for (const x of sticks) {
        box(group, matte(0x14523f), x + thick / 2 - 0.7, 0, 0, 1.4, length, 26);
        box(group, gold, x + thick / 2 - 0.9, 5, 0, 1.8, length - 10, 3);
        const cover = slab(group, metal(color), x + thick, 3, 6, height - 9, length - 6, thick, 3);
        cover.rotation.y = -Math.PI / 2;
        box(group, light, x + 0.8, 5, height - 3.4, thick - 1.6, length - 10, 3.4);
      }
      return group;
    },
    gpu({ size: [length, thick, height], fans }, part) {
      const group = new T.Group();
      const color = tone(part.specs.color?.value);
      const shell = metal(color, 0.5, 0.55);
      box(group, matte(0x0f3d33), 6, thick - 6, 0, length - 14, 1.6, height - 12);
      box(group, gold, 48, thick - 6, -6, 84, 1.6, 6);
      box(group, metal(0xaeb9ca, 0.35), 0, 0, -8, 1.2, thick, height); // The bracket at the back of the case.
      for (let index = 0; index < Math.floor(length / 9) - 3; index += 1) box(group, metal(0x99a5b8, 0.4), 16 + index * 9, 6, 8, 1.2, thick - 14, height - 14);
      const cover = slab(group, shell, 6, thick - 4, 0, length - 6, height, 4, 8);
      cover.rotation.x = Math.PI / 2; cover.position.set(6, thick, 0);
      const rail = slab(group, shell, 6, 1, height - 9, length - 6, thick - 5, 9, 6);
      rail.name = "rail";
      box(group, shell, length - 4, 3, 2, 4, thick - 6, height - 4);
      box(group, light, length * 0.42, thick * 0.6, height - 0.4, length * 0.34, 3, 1);
      box(group, matte(0x2b3650), length * 0.62, thick - 8, height - 12, 20, 9, 13);
      const face = slab(group, shell, 6, 0, 0, length - 6, height, 3, 8);
      face.rotation.x = Math.PI / 2; face.position.set(6, 6, 0);
      const span = (length - 20) / fans;
      const size = Math.min(span - 4, height - 10);
      for (let index = 0; index < fans; index += 1) {
        const wheel = fan(size, 2, { frame: false, color });
        wheel.rotation.x = Math.PI / 2;
        wheel.position.set(12 + span * (index + 0.5), 3, height / 2);
        group.add(wheel);
      }
      return group;
    },
    cooler(place, part, { inside }) {
      const group = new T.Group();
      const color = tone(part.specs.color?.value);
      if (place.kind === "air") {
        const [deep, wide, height] = place.size;
        if (height <= 100) { // A low cooler blows down onto the processor.
          for (let index = 0; index < 18; index += 1) box(group, metal(0xb9c3d3, 0.4), -deep / 2 + index * (deep / 18), -wide / 2, 14, 1, wide, Math.max(6, height - 40));
          const wheel = fan(Math.min(92, wide), 22, { color });
          wheel.position.set(0, 0, height - 11);
          group.add(wheel);
          return group;
        }
        box(group, metal(0xb87545, 0.3, 0.9), -20, -20, 8, 40, 40, 9);
        for (let index = 0; index < 4; index += 1) for (const x of [-26, 14]) { const pipe = put(group, keep(`pipe${height}`, () => new T.CylinderGeometry(3, 3, height - 14, 12)), metal(0xb87545, 0.3, 0.9), x + 4, -30 + index * 20, (height - 14) / 2 + 12); pipe.rotation.x = Math.PI / 2; }
        for (let z = 38; z < height - 4; z += 5) box(group, metal(0xc3ccda, 0.35), -deep / 2, -wide / 2, z, 50, wide, 0.9);
        slab(group, metal(color), -deep / 2, -wide / 2, height - 3, 50, wide, 3, 5);
        const wheel = fan(120, 25, { color });
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(deep / 2 - 14.5, 0, Math.min(height - 60, 38 + (height - 38) / 2));
        group.add(wheel);
        return group;
      }
      // The block stands on the processor, the radiator at the top of the case or at its front.
      const block = put(group, keep("block", () => new T.CylinderGeometry(33, 36, 48, 40)), metal(color, 0.45), 0, 0, 32);
      block.rotation.x = Math.PI / 2;
      const ring = put(group, keep("blockring", () => new T.TorusGeometry(28, 2, 8, 48)), light, 0, 0, 57);
      ring.name = "ring";
      const { long, unit, count, above } = place;
      const radiator = new T.Group();
      slab(radiator, metal(color), 0, 0, 0, long, unit, 27, 4);
      for (let x = 24; x < long - 20; x += 5) box(radiator, metal(0x5f6b82, 0.5), x, 5, -0.4, 0.9, unit - 10, 27.8);
      for (let index = 0; index < count; index += 1) { const wheel = fan(unit, 25, { color }); wheel.position.set(18.5 + unit * (index + 0.5), unit / 2, -12.8); radiator.add(wheel); }
      if (above) { radiator.rotation.x = -Math.PI / 2; radiator.position.set(place.x - place.block.x, place.y - place.block.y, place.z + unit - place.block.z); }
      else { radiator.rotation.set(Math.PI / 2, Math.PI / 2, 0, "YXZ"); radiator.position.set(place.x + 27 - place.block.x, place.y + long - place.block.y, place.z - place.block.z); }
      group.add(radiator);
      const end = above ? new T.Vector3(place.x + long - 12 - place.block.x, place.y + 8 - place.block.y, place.z + 26 - place.block.z) : new T.Vector3(place.x + 6 - place.block.x, place.y + long - 14 - place.block.y, place.z + 26 - place.block.z);
      for (const side of [0, 20]) {
        const curve = new T.CatmullRomCurve3([new T.Vector3(26, side - 10, 38), new T.Vector3(80, side + 6, Math.min(96, inside.width - 60)), new T.Vector3(end.x + (above ? 4 : -26), (above ? end.y - 60 : end.y - 20) + side, end.z + 26), end.clone().add(new T.Vector3(0, above ? 0 : side, above ? side : 0))]);
        put(group, new T.TubeGeometry(curve, 40, 5.5, 10), matte(color === TONE.white ? 0xdfe4ee : 0x141a29, 0.85));
      }
      return group;
    },
    storage({ size: [width, height, depth], kind }, part) {
      const group = new T.Group();
      if (kind === "M.2") { box(group, matte(0x101a33), 0, 0, 0, width, height, 1); slab(group, metal(0x3a4664, 0.5), 5, 1, 1, width - 9, height - 2, depth - 0.4, 2); box(group, light, 7, 3, depth + 0.5, 1.6, height - 6, 0.5); box(group, gold, width - 4, 2, 0, 4, height - 4, 1.1); return group; }
      box(group, metal(kind === '3.5"' ? 0xb9c3d3 : 0x2a3348, 0.4), 0, 0, 0, width, height, depth);
      box(group, matte(kind === '3.5"' ? 0x26324d : 0x3a4664), width * 0.15, height, depth * 0.2, width * 0.6, 0.6, depth * 0.55);
      void part;
      return group;
    },
    psu({ size: [length, height, depth] }, part) {
      const group = new T.Group();
      const color = tone(part.specs.color?.value);
      slab(group, metal(color, 0.6, 0.5), 0, 0, 0, length, height, depth, 3);
      const wheel = fan(Math.min(depth, length) - 14, 4, { frame: false, color, lit: false });
      wheel.rotation.x = Math.PI / 2; wheel.position.set(length / 2, height + 1, depth / 2);
      group.add(wheel);
      box(group, matte(0x2b3650), length, height * 0.25, depth * 0.12, 1.4, height * 0.5, depth * 0.76);
      box(group, light, length * 0.2, height * 0.45, depth, length * 0.6, 3, 0.6);
      return group;
    },
    case(place, part, { inside: { depth, height, width }, floor, compact, slotY, color: chosen }) {
      const group = new T.Group();
      const color = tone(chosen ?? part?.specs?.color?.value);
      const shell = metal(color, 0.55, 0.45);
      const wall = 1.6;
      const tray = matte(color === TONE.white ? 0xccd4e2 : 0x232b3f);
      box(group, tray, 0, 0, 0, depth, height, wall);
      box(group, shell, -wall, -wall, -22, depth + wall * 2, height + wall * 2, wall); // The far side, with room for cables.
      box(group, shell, -wall, -wall, -22, depth + wall * 2, wall, width + 22);
      box(group, shell, -wall, height, -22, depth + wall * 2, wall, 26);
      box(group, shell, -wall, height, width - 14, depth + wall * 2, wall, 14);
      for (let x = 8; x < depth - 6; x += 9) box(group, shell, x, height, 4, 2.2, wall, width - 18); // An open top.
      box(group, shell, -wall, -wall, -22, wall, height + wall * 2, 30);
      box(group, shell, -wall, -wall, width - 8, wall, height + wall * 2, 8);
      for (let index = 0; index < 5; index += 1) box(group, shell, -wall, slotY - 12 - index * 20.32, 8, wall, 17, width - 16);
      if (!compact) { box(group, tray, 0, floor - 4, wall, depth - 34, 2, width - 6); }
      // The front: a frame with fans behind a mesh.
      for (const [y, tall] of [[-wall, 12], [height - 10, 12]]) box(group, shell, depth, y, -22, 8, tall, width + 22);
      box(group, shell, depth, 0, -22, 8, height, 34);
      box(group, shell, depth, 0, width - 10, 8, height, 10);
      for (let y = 14; y < height - 12; y += 7) box(group, shell, depth + 5, y, 12, 1.6, 2, width - 22);
      const size = width >= 145 ? 140 : 120;
      for (let index = 0, count = Math.min(3, Math.floor((height - 8) / size)); index < count; index += 1) {
        const wheel = fan(size, 25, { color });
        wheel.rotation.y = Math.PI / 2;
        wheel.position.set(depth - 14, height - 6 - size * (index + 0.5), Math.max(size / 2 + 2, width / 2));
        wheel.name = "front-fan";
        group.add(wheel);
      }
      const back = fan(120, 25, { color });
      back.rotation.y = Math.PI / 2;
      back.position.set(14, height - 146, Math.min(width - 62, 108));
      back.name = "back-fan";
      group.add(back);
      for (const x of [16, depth - 46]) box(group, matte(0x141a29), x, -14, 0, 30, 12, width);
      void place;
      return group;
    },
    glass({ inside: { depth, height, width } }) {
      const pane = new T.Mesh(new T.BoxGeometry(depth + 3, height + 3, 3), new T.MeshPhysicalMaterial({ color: 0xa9c2ef, transparent: true, opacity: 0.13, roughness: 0.05, metalness: 0, clearcoat: 1, depthWrite: false }));
      pane.position.set(depth / 2, height / 2, width + 1.5);
      return pane;
    },
  };
  return { ...parts, fan, dispose: () => { for (const item of store.values()) item.dispose(); } };
}
