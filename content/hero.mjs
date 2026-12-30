// The original EZPC illustration on the home page: an open PC next to a monitor. Drawn for EZPC, no outside asset.
const fan = (x, y, r) => `<g transform="translate(${x} ${y})"><circle r="${r}" fill="#0a1230"/><circle r="${r}" fill="none" stroke="url(#h-ring)" stroke-width="${r * 0.13}"/>${[0, 51, 103, 154, 206, 257, 309].map((angle) => `<path transform="rotate(${angle})" d="M0 0C${r * 0.35} ${-r * 0.15} ${r * 0.7} ${-r * 0.35} ${r * 0.62} ${-r * 0.62}C${r * 0.3} ${-r * 0.55} ${r * 0.05} ${-r * 0.4} 0 0z" fill="#31457f"/>`).join("")}<circle r="${r * 0.24}" fill="#1a2856"/></g>`;
export const HERO = `<svg class="hero-art" viewBox="0 0 600 440" aria-hidden="true" focusable="false">
<defs>
<linearGradient id="h-case" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#3a4d8c"/><stop offset="1" stop-color="#141f47"/></linearGradient>
<linearGradient id="h-front" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#0f1838"/><stop offset="1" stop-color="#22316a"/></linearGradient>
<linearGradient id="h-in" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0b1436"/><stop offset="1" stop-color="#132a6e"/></linearGradient>
<linearGradient id="h-ring" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fd4ff"/><stop offset="1" stop-color="#2f6bff"/></linearGradient>
<linearGradient id="h-gpu" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9f0ff"/><stop offset="1" stop-color="#9fb4e6"/></linearGradient>
<linearGradient id="h-glass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".35" stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#fff" stop-opacity=".07"/></linearGradient>
<linearGradient id="h-screen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1b3fae"/><stop offset="1" stop-color="#091440"/></linearGradient>
<radialGradient id="h-floor"><stop offset="0" stop-color="#2f6bff" stop-opacity=".55"/><stop offset="1" stop-color="#2f6bff" stop-opacity="0"/></radialGradient>
<clipPath id="h-clip"><rect x="26" y="146" width="250" height="150" rx="6"/></clipPath>
</defs>
<ellipse cx="320" cy="404" rx="280" ry="32" fill="url(#h-floor)"/>
<g><path d="M132 304h38l10 66h-58z" fill="#27376f"/><rect x="96" y="368" width="110" height="10" rx="5" fill="#3a4d8c"/><rect x="18" y="138" width="266" height="170" rx="12" fill="#2b3b76"/><rect x="26" y="146" width="250" height="150" rx="6" fill="url(#h-screen)"/>
<g clip-path="url(#h-clip)"><path d="M26 268c50-58 86-10 126-46s76-54 124-26v110H26z" fill="#2f6bff" opacity=".55"/><path d="M26 286c60-34 98-8 140-28s72-40 110-20v66H26z" fill="#6cc6ff" opacity=".55"/><circle cx="216" cy="188" r="17" fill="#dbeaff" opacity=".9"/></g></g>
<path d="M286 52h196l72 22v292l-72 28H286z" fill="url(#h-case)"/>
<path d="M482 52l72 22v292l-72 28z" fill="url(#h-front)"/>
${[130, 220, 310].map((y) => `<g transform="translate(518 ${y}) scale(.72 1)">${fan(0, 0, 37)}</g>`).join("")}
<rect x="298" y="66" width="172" height="314" rx="8" fill="url(#h-in)"/>
<rect x="312" y="80" width="118" height="196" rx="4" fill="#1a2a5c"/>
<g fill="#2c4186"><rect x="318" y="88" width="20" height="56" rx="3"/><rect x="342" y="86" width="60" height="12" rx="3"/><rect x="320" y="238" width="92" height="9" rx="2"/><rect x="320" y="256" width="92" height="9" rx="2"/></g>
${[398, 407, 416].map((x) => `<rect x="${x}" y="100" width="6" height="76" rx="1.5" fill="#dfe8ff"/><rect x="${x}" y="100" width="6" height="11" rx="1.5" fill="#58b8ff"/>`).join("")}
${fan(366, 138, 30)}
<path d="M392 150c26 6 34-18 62-14M392 126c24-10 36-26 62-24" fill="none" stroke="#0a1230" stroke-width="6"/>
<rect x="306" y="190" width="156" height="46" rx="8" fill="url(#h-gpu)"/><rect x="306" y="190" width="156" height="6" rx="3" fill="#2f6bff"/>
${fan(340, 215, 16)}${fan(384, 215, 16)}${fan(428, 215, 16)}
<rect x="298" y="306" width="172" height="74" rx="6" fill="#0c1535"/><rect x="312" y="322" width="74" height="42" rx="4" fill="#25366f"/><path d="M324 334h50M324 343h50M324 352h50" stroke="#0c1535" stroke-width="3"/>
<rect x="298" y="66" width="172" height="314" rx="8" fill="url(#h-glass)"/>
<path d="M286 394h24v12h-24zM462 394h20l14-6v12l-14 6h-20z" fill="#0c1535"/>
<path d="M286 52h196l72 22" fill="none" stroke="#8fb2ff" stroke-width="1.5" opacity=".7"/>
</svg>`;
