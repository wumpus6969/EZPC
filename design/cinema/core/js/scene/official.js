// A maker's own model. data/models-3d.json lists only models that EZPC has permission to show, each with its licence.
import { loadModels } from "../store.js";

const FILE = /^\/assets\/models\/[a-z0-9-]+\.glb$/;
let registry = null;

export const allowed = (entry) => Boolean(entry && FILE.test(entry.file) && entry.license && entry.source && entry.approvedOn);

export async function official(part) {
  if (!part) return null;
  registry ??= loadModels();
  const entry = (await registry).models?.[part.id];
  if (!allowed(entry)) return null;
  const { GLTFLoader } = await import("../vendor/gltf.js");
  const model = await new GLTFLoader().loadAsync(entry.file);
  model.scene.scale.setScalar(entry.unit === "m" ? 1000 : 1);
  return model;
}
