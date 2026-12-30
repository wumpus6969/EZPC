// Accessible video element for future guides. Not used on the site yet.
// It refuses to build without captions, a transcript and an audio-description decision.
import { h } from "../js/dom.js";

export function createVideo({ title, src, poster, captions, transcriptUrl, audioDescription }) {
  if (!title || !src) throw new Error("Video needs a title and a source");
  if (!captions?.length || !captions.every((track) => track.src && track.lang && track.label)) throw new Error("Video needs captions");
  if (!transcriptUrl) throw new Error("Video needs a transcript");
  if (!audioDescription || !(audioDescription.src || audioDescription.notNeededBecause)) throw new Error("Provide an audio-described version or the reason it is not needed");
  return h(
    "figure",
    { class: "video" },
    // Native controls support the keyboard. No autoplay.
    h("video", { controls: true, preload: "metadata", poster, "aria-label": title }, h("source", { src, type: "video/mp4" }), captions.map((track, index) => h("track", { kind: "captions", src: track.src, srclang: track.lang, label: track.label, default: index === 0 }))),
    h("figcaption", {}, h("strong", {}, title), " ", h("a", { href: transcriptUrl }, "Transcript"), audioDescription.src && [" ", h("a", { href: audioDescription.src }, "Version with audio description")]),
  );
}
