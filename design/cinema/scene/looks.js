// What a product looks like, by the line it belongs to: the number of fans, the shape of its cover, its colours and the
// name written on it. Each look is drawn from the line's known appearance, and no measurement or fact is decided here: a
// size that the product states always wins, and a "typical" one is shown as typical. A product that no line matches gets
// the plain look of its kind.
const SILVER = 0xb9bec6;
const STEEL = 0x6d737d;
const DARK = 0x1a1c21;
const GREY = 0x3a3e46;
const WHITE = 0xd6d9de;

const text = (part) => `${part?.manufacturer ?? ""} ${part?.name ?? ""}`;
const rules = (list) => (name) => Object.assign({}, ...list.filter(([pattern]) => pattern.test(name)).map(([, look]) => look).reverse());
const LIT = /\bA?RGB\b|FRGB|ARGB/i;

// The first lines win over the later ones.
const GPU = rules([
  [/WATERFORCE.*(WB|WATER BLOCK)/i, { form: "block", fans: 0, text: "AORUS", lit: true }],
  [/WATERFORCE/i, { form: "block", fans: 0, text: "AORUS", lit: true }],
  [/INFINITY WOOD/i, { trim: "wood" }],
  [/AORUS.*INFINITY|5070 Ti INFINITY/i, { form: "round", fans: 2, shell: DARK, accent: STEEL, text: "AORUS", flow: "both", lit: true }],
  [/AORUS.*(STEALTH)/i, { form: "sharp", fans: 3, shell: WHITE, accent: SILVER, text: "AORUS", plug: "hidden", lit: true, ring: true }],
  [/AORUS/i, { form: "sharp", fans: 3, shell: 0x24272d, accent: STEEL, text: "AORUS", lit: "rings", ring: true, blades: 11 }],
  [/ROG ASTRAL/i, { form: "sharp", fans: 3, shell: 0x45464b, accent: 0xb4b8bf, text: "ROG ASTRAL", extraFan: true, lit: true, ring: true, blades: 7 }],
  [/ROG STRIX/i, { form: "sharp", fans: 3, accent: STEEL, text: "ROG STRIX", lit: true, ring: true }],
  [/TUF/i, { form: "armour", fans: 3, shell: 0x2b2d31, accent: 0x565b63, text: "TUF GAMING", lit: true, ring: true, blades: 11 }],
  [/ASUS PRIME/i, { form: "plain", fans: 3, shell: 0x23252a, accent: SILVER, text: "PRIME", ring: true, blades: 11 }],
  [/ASUS DUAL/i, { form: "plain", fans: 2, shell: 0x1d1f23, accent: 0x33363d, text: "DUAL", ring: true, blades: 11 }],
  [/GAMING TRIO|\bTRIO\b/i, { form: "sharp", fans: 3, shell: 0x26282d, accent: 0x8d939d, text: "GAMING TRIO", lit: true, ring: true, blades: 7 }],
  [/MSI.*GAMING OC/i, { form: "sharp", fans: 2, shell: 0x26282d, accent: 0x8d939d, text: "GAMING", lit: true, ring: true, blades: 7 }],
  [/VENTUS/i, { form: "armour", fans: 3, shell: 0x202227, accent: 0x7b818b, text: "VENTUS", ring: true, blades: 7 }],
  [/SHADOW/i, { form: "armour", fans: 2, shell: 0x17181b, accent: 0x2b2d33, text: "SHADOW", ring: true, blades: 7 }],
  [/GIGABYTE.*GAMING/i, { form: "sharp", fans: 3, shell: 0x2a2d33, accent: 0x777e8a, text: "GIGABYTE", lit: "rings", blades: 11 }],
  [/EAGLE/i, { form: "sharp", fans: 3, shell: 0x3b3f47, accent: 0x7d8490, text: "EAGLE", blades: 11 }],
  [/AERO/i, { form: "round", fans: 3, shell: WHITE, accent: SILVER, text: "AERO", lit: true, blades: 11 }],
  [/WINDFORCE|N506TWF/i, { form: "armour", fans: 3, shell: 0x1d1f23, accent: 0x3d4149, text: "WINDFORCE", blades: 11 }],
  [/NITRO\+/i, { form: "plain", fans: 3, shell: 0x746d60, accent: 0x2c2e32, text: "NITRO+", lit: "bar", ring: true, plug: "hidden" }],
  [/SAPPHIRE PULSE/i, { form: "plain", fans: 3, shell: 0x1c1d21, accent: 0xa51f2a, text: "PULSE", ring: true }],
  [/SAPPHIRE PURE/i, { form: "plain", fans: 3, shell: WHITE, accent: SILVER, text: "PURE", ring: true, lit: true }],
  [/HELLHOUND/i, { form: "armour", fans: 3, shell: 0x1c1e22, accent: 0x3b3f47, text: "HELLHOUND", lit: "fans", ring: true }],
  [/REAPER/i, { form: "plain", fans: 3, shell: 0x17181b, accent: 0x2f3238, text: "REAPER", ring: true }],
  [/POWERCOLOR/i, { form: "armour", fans: 2, text: "POWERCOLOR" }],
  [/XFX/i, { form: "plain", fans: 3, shell: 0x1a1b1e, accent: 0x44484f, text: "SWIFT", ring: true }],
  [/CHALLENGER/i, { form: "armour", fans: 3, shell: 0x202226, accent: 0x9aa0aa, text: "CHALLENGER" }],
  [/BIFROST/i, { form: "sharp", fans: 2, accent: 0x6b7280, text: "PREDATOR", lit: true }],
  [/ACER NITRO/i, { form: "sharp", fans: 3, accent: 0xa8232d, text: "NITRO" }],
  [/AMP\b/i, { form: "round", fans: 2, shell: 0x2c2f35, accent: 0x6d737d, text: "ZOTAC GAMING", blades: 11 }],
  [/ZOTAC/i, { form: "round", fans: 2, shell: 0x2c2f35, accent: 0x50555f, text: "ZOTAC GAMING", blades: 11 }],
  [/INNO3D/i, { form: "armour", fans: 2, shell: 0x1b1c20, accent: 0x4a4e57, text: "INNO3D" }],
  [/PALIT|GAINWARD/i, { form: "round", fans: 2, shell: 0x202227, accent: 0x565c67, text: "GEFORCE RTX" }],
  [/RTX (PRO|A\d)|AMPER/i, { form: "pro", fans: 1, shell: 0x17181b, accent: 0x8c7a4f, text: "NVIDIA RTX", typical: { lengthMm: 168, slots: 2, heightMm: 69 } }],
  [/RTX A4500|RTX PRO 4000|R9700/i, { form: "blower", typical: { lengthMm: 267, slots: 2, heightMm: 112 } }],
  [/GT 1030|GT 710|N730/i, { form: "small", fans: 1, text: "", typical: { lengthMm: 150, slots: 1.5, heightMm: 69 } }],
]);
function gpu(part) {
  const name = text(part);
  const look = { form: "plain", shell: DARK, accent: 0x4a4f59, text: "", blades: 9, ring: false, lit: false, ...GPU(name) };
  if (/\b2X\b|TWIN|\bDUAL\b|TWF2/i.test(name)) look.fans = 2;
  if (/\b3X\b|WINDFORCE 3/i.test(name)) look.fans = 3;
  if (/\bICE\b/i.test(name) && !/SERVICE/i.test(name)) Object.assign(look, { shell: WHITE, accent: SILVER });
  const chip = part?.specs?.chip?.value ?? name.match(/\b(RTX|RX|GTX|GT) ?\d{3,4}( ?(XT|Ti|GRE|SUPER)\b)*/i)?.[0] ?? "";
  look.maker = /RX|Radeon|R9700/i.test(`${chip} ${name}`) ? "RADEON" : /\bRTX (PRO|A)/i.test(name) ? "" : "GEFORCE";
  look.chip = String(chip).replace(/(RTX|RX)(\d)/i, "$1 $2").toUpperCase().replace("TI", "Ti");
  return look;
}

const CASE = rules([
  [/NORTH/i, { form: "wood", text: "", trim: 0x6b523c }],
  [/B4 WOOD|A3 WOOD|C6 WOOD/i, { form: "wood", trim: 0x745943 }],
  [/LANCOOL 217(?!X| INF)/i, { form: "mesh", pattern: "bars", edge: true, big: 2, trim: 0x6b523c }],
  [/LANCOOL 217/i, { form: "mesh", pattern: "bars", big: 2 }],
  [/O11 VISION/i, { form: "pano", roof: true }],
  [/C8.*WOOD|BAMBOO/i, { form: "pano", wood: true, trim: 0x86704f }],
  [/CURVE|HS 360/i, { form: "pano" }],
  [/O11|PC-?011|011 DYNAMIC|ODYSSEY|VISION|VECTOR V1|SUP01|\bC[2378]M?\b|\bC5\b|CX ?MIRROR|CX\d{2,3}M?|VCX|DARK CUBE|H6 FLOW|H9|[2358]500X|2800X|4500X|AIR 5400|PANO|LIGHT BASE|PANORAMIC|C[24]0[01]|C700 GLASS|C102 GLASS|ATLAS|NESO|UV6|RT7|BV[567]|GM7|K501L|SETA H2|ALTA|POP 2 VISION/i, { form: "pano" }],
  [/TORRENT/i, { form: "mesh", pattern: "slats", big: 2, text: "" }],
  [/MESHIFY/i, { form: "mesh", pattern: "facets", text: "" }],
  [/TD[35]00/i, { form: "mesh", pattern: "facets", lit: true }],
  [/5000D TG|DEFINE|P7 SILENT|SILENT|VSK|H[25]10|H210|PS13|PURE BASE (500|501|600)(?!.*(FX|DX))|NODE|ISK|ERA|ML03|GD09|MILO|RIDGE|MOOD|RAVEN|P120|SL600|COSMOS|NR200|DP505/i, { form: "solid" }],
  [/FRAME|5000D|4000D|3200D/i, { form: "mesh", pattern: "triangle" }],
  [/[457]000[XT]|MASTERBOX (LITE|PRO)|EPOCH|RGB TG/i, { form: "glass", lit: true }],
  [/A4-?H2O|TU150|SG13|SUGO|LUCID|H100/i, { form: "mesh", pattern: "fine" }],
]);
function chassis(part) {
  const name = text(part);
  return { form: "mesh", pattern: "round", text: (part?.manufacturer ?? "").toUpperCase(), lit: LIT.test(name) || /RAINBOW|FX\b|\bLX\b|PRISM/i.test(name), wood: false, edge: false, roof: false, big: 0, ...CASE(name), dual: CASE(name).form === "pano" };
}

const COOLER = rules([
  [/NL-LC1/i, { pump: "round", fan: 0xcdb492, blade: 0x6a4330, pads: 0x6a4330, tone: DARK, text: "NOCTUA" }],
  [/NOCTUA.*(CHROMAX|BLACK)/i, { fan: DARK, blade: 0x1f2126, pads: 0x1f2126, fins: 0x26282d, text: "NOCTUA" }],
  [/NOCTUA/i, { fan: 0xcdb492, blade: 0x6a4330, pads: 0x6a4330, fins: SILVER, text: "NOCTUA" }],
  [/NH-P1|PASSIVE/i, { fans: 0 }],
  [/NH-D15 ?G2|NH-D15(?!S)|D12L/i, { towers: 2, fans: 2 }],
  [/NH-D15S/i, { towers: 2, fans: 1 }],
  [/NH-L9|NH-L12|NH-C14|TF 2|ALPINE|G200P|A30\b(?! PRO)|H410R NOT|1700\b.*100349|T200 NOT/i, { shape: "low" }],
  [/WRAITH|INTEL.*(65W|LGA1700|E41997)|ANTEC A30 1700/i, { shape: "stock" }],
  [/AK620|AK700|ASSASSIN|A115|620|622|621|612 NOT|DARK ROCK (PRO|ELITE)|MA6\d\dP|P60T|P70|B60|FF135|V8 ACE|ROCK PRO|FROST MAGE/i, { towers: 2, fans: 2, top: "cover" }],
  [/HYPER 212|HYPER 6|MA410|MA612|AG400|PURE ROCK|SHADOW ROCK|DARK ROCK|A500|T120/i, { top: "cover" }],
  [/HYDROSHIFT|CORE LCD|LCD 3\.95|VISION|DIGITAL 360|OLED/i, { pump: "square", screen: true }],
  [/KRAKEN|LCD/i, { pump: "round", screen: true }],
  [/CAPELLIX|TITAN|H1\d\di|NAUTILUS/i, { pump: "square" }],
  [/LOOP/i, { pump: "square" }],
  [/CORELIQUID|MAG/i, { pump: "round" }],
]);
const COOLER_HEIGHTS = [[/L9x65/i, 65], [/NH-L9/i, 37], [/L12S/i, 70], [/C14S/i, 115], [/WRAITH/i, 54], [/INTEL.*(65W|LGA1700|E41997)/i, 47], [/NH-D15/i, 165], [/U12/i, 158], [/NH-U9/i, 125]];
function cooler(part) {
  const name = text(part);
  return { shape: "tower", towers: 1, fans: 1, pump: "round", screen: false, top: "plate", fan: null, blade: null, pads: null, fins: null, tone: null, text: (part?.manufacturer ?? "").toUpperCase(), lit: LIT.test(name) || /\b(LX|FX|HALO|LED|SPECTRUM|MIRAGE|ILLUSION|VIVID|ATMOS|TRINITY|KRAKEN.*RGB)\b/i.test(name), ...COOLER(name), typicalHeight: COOLER_HEIGHTS.find(([pattern]) => pattern.test(name))?.[1] ?? null };
}

const MEMORY = rules([
  [/DOMINATOR TITANIUM/i, { top: "bars", side: "groove", text: "DOMINATOR", height: 56 }],
  [/DOMINATOR|PLATINUM RGB/i, { top: "dots", side: "groove", text: "DOMINATOR", height: 56 }],
  [/VENG\w+ ?LPX/i, { top: "notched", side: "fins", text: "VENGEANCE", height: 34 }],
  [/CORSAIR.*RGB/i, { top: "glow", side: "facets", text: "VENGEANCE", height: 45 }],
  [/CORSAIR/i, { top: "notched", side: "facets", text: "VENGEANCE", height: 35 }],
  [/ROYAL/i, { top: "crystal", side: "mirror", text: "TRIDENT Z5", tone: 0xcfd3da, height: 44 }],
  [/TRIDENT.*RGB/i, { top: "glow", side: "sweep", text: "TRIDENT Z", height: 44 }],
  [/TRIDENT/i, { top: "strip", side: "sweep", text: "TRIDENT Z5", height: 42 }],
  [/RIPJAWS M5/i, { top: "glow", side: "facets", text: "RIPJAWS", height: 42 }],
  [/RIPJAWS|FLARE|AEGIS/i, { top: "plain", side: "facets", text: "G.SKILL", height: 33 }],
  [/FURY.*RGB/i, { top: "glow", side: "fins", text: "FURY", height: 42 }],
  [/FURY/i, { top: "notched", side: "fins", text: "FURY", height: 35 }],
  [/CRUCIAL.*PRO/i, { top: "plain", side: "facets", text: "CRUCIAL PRO", height: 33 }],
  [/LANCER|SPECTRIX|ARMAX/i, { top: "glow", side: "sweep", text: "XPG", height: 40 }],
  [/CRAS|URBAN|BOLT|FIT V|KLEVV.*KIT/i, { top: "plain", side: "facets", text: "KLEVV", height: 38 }],
  [/ORION|SPEAR|GEMINI/i, { top: "plain", side: "fins", text: "GEIL", height: 40 }],
  [/VIPER/i, { top: "plain", side: "fins", text: "VIPER", height: 42 }],
  [/NETAC/i, { top: "plain", side: "facets", text: "NETAC", height: 37 }],
  [/MANTA/i, { top: "glow", side: "sweep", text: "V-COLOR", height: 44 }],
]);
function memory(part) {
  const name = text(part);
  const look = MEMORY(name);
  if (!look.side && LIT.test(name)) Object.assign(look, { top: "glow", side: "fins", text: (part?.manufacturer ?? "").toUpperCase(), height: 40 });
  if (!look.side) return { bare: true, height: 31.25, text: (part?.manufacturer ?? "").toUpperCase(), lit: false };
  if (LIT.test(name) && look.top !== "crystal" && !["bars", "dots"].includes(look.top)) look.top = "glow";
  return { bare: false, tone: null, lit: LIT.test(name) || ["crystal", "dots", "bars", "glow"].includes(look.top), ...look };
}

const PSU = rules([
  [/SHIFT/i, { sockets: "side" }],
  [/CSK|\bVS\d|CX\d|CV\d|ATOM|BRONZE|MWE|W700|\bRB\b|SYSTEM POWER|P750BS|P650SS/i, { sockets: "loose" }],
  [/FULL|MODULAR/i, { sockets: "end" }],
]);
function psu(part) {
  const name = text(part);
  const series = name.match(/\b(RM\d+\w*|HX\d+\w*|SF\d+\w*|CX\d+\w*|SP\d+\w*|SX\d+\w*|RS\d+\w*|EG\d+\w*|MAG A\d+\w*|MPG A\d+\w*|GX-?\d+|TX-?\d+|BC-?\d+|UD\d+GM|P\d{3,4}W|NE\d+\w*|HCG\d*|GSK ?\d+|CSK ?\d+|V\d{3,4}|MWE|EDGE|LEADEX \w+|ZILLION|TRITON|HELA|EXTREME|NGDP|DARK POWER|STRAIGHT POWER|SYSTEM POWER|ATOM|ELITE)\b/i)?.[0] ?? "";
  return { sockets: "end", text: (part?.manufacturer ?? "").toUpperCase(), series: series.toUpperCase().replace(/(\d)([EXI])$/, (_, digit, letter) => digit + letter.toLowerCase()), watt: part?.specs?.wattageW?.value ?? null, lit: LIT.test(name), ...PSU(name) };
}

const BOARD = rules([
  [/ROG (MAXIMUS|CROSSHAIR).*(BTF)/i, { heat: WHITE, pcb: 0xd9dce1, text: "ROG", accent: SILVER, lit: true }],
  [/ROG (MAXIMUS|CROSSHAIR)/i, { heat: 0x1b1d21, text: "ROG", accent: 0x8a8f99, lit: true }],
  [/ROG STRIX.*-A\b/i, { heat: 0xd5d8dd, pcb: 0xc9ccd2, text: "ROG STRIX", accent: 0x9ba1ab, lit: true }],
  [/ROG STRIX/i, { heat: 0x22242a, text: "ROG STRIX", accent: 0x5c616b, lit: true }],
  [/TUF.*(BTF| W NEO)/i, { heat: WHITE, pcb: 0xd9dce1, text: "TUF GAMING", accent: SILVER }],
  [/TUF/i, { heat: 0x36393f, text: "TUF GAMING", accent: 0xb98a2e }],
  [/PRIME (A520|H[4-8]10|B\d+M-[KR])/i, { heat: 0xb5bac2, text: "PRIME", accent: 0xdfe2e6, lean: true }],
  [/PRIME/i, { heat: 0xc3c7ce, text: "PRIME", accent: 0xeef0f2 }],
  [/MAX GAMING/i, { heat: 0x2a2c31, text: "MAX GAMING", accent: 0x8f959f }],
  [/AORUS.*(ICE|STEALTH)|AERO/i, { heat: WHITE, pcb: 0xd3d6dc, text: "AORUS", accent: SILVER, lit: true }],
  [/AORUS/i, { heat: 0x2a2d33, text: "AORUS", accent: 0x8c929c, lit: true }],
  [/EAGLE.*ICE|ICE\b/i, { heat: WHITE, pcb: 0xd3d6dc, text: "", accent: SILVER }],
  [/EAGLE/i, { heat: 0x4d525b, text: "EAGLE", accent: 0x858b96 }],
  [/GIGABYTE.*GAMING/i, { heat: 0x3a3e45, text: "GAMING", accent: 0x7d838e }],
  [/DS3H|UD\b|S2H|\bH\b DDR|H[4-8]10M? /i, { heat: 0x83899a, text: "ULTRA DURABLE", accent: 0xaab0bd, lean: true }],
  [/TOMAHAWK|MAG\b/i, { heat: 0x25272c, text: "MAG", accent: 0x6c727d }],
  [/MPG|CARBON/i, { heat: 0x1e2025, text: "MPG", accent: 0x5f6570, lit: true }],
  [/MSI PRO (A|H|B\d+M-[BE])/i, { heat: 0x8f959f, text: "PRO", accent: 0xc5cad2, lean: true }],
  [/MSI.*PRO/i, { heat: 0xa4aab4, text: "PRO", accent: 0xd5d9df }],
  [/MSI.*(GAMING|BOMBER)/i, { heat: 0x2c2f35, text: "GAMING", accent: 0xa82630 }],
  [/CHALLENGER|TERMINATOR/i, { heat: 0x4c515b, text: "MAXSUN", accent: 0x9299a5, lean: true }],
  [/ICRAFT|ESPORT/i, { heat: 0xcfd3da, text: "MAXSUN", accent: 0x8f96a3, lit: true }],
  [/ARKTEK/i, { heat: 0x7f8592, text: "", lean: true, pcb: 0x12345c }],
]);
const motherboard = (part) => ({ heat: GREY, pcb: null, accent: 0x7d838e, text: (part?.manufacturer ?? "").toUpperCase(), lean: false, lit: false, chipset: part?.specs?.chipset?.value ?? "", ...BOARD(text(part)) });

const STORAGE = rules([
  [/SAMSUNG.*(HEATSINK|WITH? ?HE)|9100 PRO.*HEAT/i, { sink: true, tone: 0x1b1d21 }],
  [/SAMSUNG/i, { label: "#15171b", ink: "#ffffff", bar: "#c8432b", text: "SAMSUNG" }],
  [/PURPLE/i, { label: "#f4f4f6", bar: "#6b3f97", text: "WD PURPLE" }],
  [/\bRED\b/i, { label: "#f4f4f6", bar: "#c3272f", text: "WD RED" }],
  [/WD BLUE/i, { label: "#f4f4f6", bar: "#1f68b3", text: "WD BLUE" }],
  [/GOLD/i, { label: "#f4f4f6", bar: "#b48a35", text: "WD GOLD" }],
  [/GREEN/i, { label: "#f4f4f6", bar: "#3b8f4a", text: "WD GREEN" }],
  [/ULTRASTAR/i, { label: "#f4f4f6", bar: "#3a4048", text: "ULTRASTAR" }],
  [/SKYHAWK/i, { label: "#f4f4f6", bar: "#1d7f8c", text: "SKYHAWK" }],
  [/IRONWOLF/i, { label: "#f4f4f6", bar: "#b4202a", text: "IRONWOLF" }],
  [/BARRACUDA/i, { label: "#f4f4f6", bar: "#2f7d3a", text: "BARRACUDA" }],
  [/EXOS|SEAGATE/i, { label: "#f4f4f6", bar: "#4aa336", text: "SEAGATE" }],
  [/TOSHIBA/i, { label: "#f4f4f6", bar: "#c6202c", text: "TOSHIBA" }],
  [/CORSAIR/i, { label: "#121316", bar: "#e6c11f", text: "CORSAIR" }],
  [/KINGSTON/i, { label: "#1a1b1e", bar: "#c5202b", text: "KINGSTON" }],
  [/CRUCIAL/i, { label: "#14161a", bar: "#2c6fd6", text: "CRUCIAL" }],
]);
// A drive whose place is not stated is drawn as the kind its line is sold as.
const DISKS = /PURPLE|\bRED\b|WD BLUE|WD GOLD|ULTRASTAR|SKYHAWK|IRONWOLF|BARRACUDA|EXOS|SEAGATE|TOSHIBA|\b(5400|5640|7200) ?RPM/i;
const storage = (part) => ({ kind: DISKS.test(text(part)) ? '3.5"' : part?.specs?.interface?.value === "SATA" ? '2.5"' : "M.2", label: "#1a1c21", bar: "#5b6472", tone: 0x26282d, sink: /HEATSINK|WITH HE|BLADE|RENEGADE|MARS 980|LEGEND 9/i.test(text(part)), text: (part?.manufacturer ?? "").toUpperCase(), size: part?.specs?.capacityGb?.value ?? null, ...STORAGE(text(part)) });

const cpu = (part) => {
  const name = text(part);
  const amd = /AMD|RYZEN|ATHLON|THREADRIPPER/i.test(name);
  const model = name.match(/(Ryzen \d|Core Ultra \d|Core i\d|Pentium\w*|Celeron|Athlon)[ -]*([\w-]+)?( Plus)?/i);
  const socket = part?.specs?.socket?.value ?? (amd ? "AM5" : "LGA1700");
  return { amd, socket, lines: amd ? ["AMD RYZEN", (model?.[1] ?? "").toUpperCase(), model?.[2] ?? ""] : ["INTEL", (model?.[1] ?? "CORE").toUpperCase(), model?.[2] ?? ""] };
};

export const LOOKS = { gpu, case: chassis, cooler, memory, psu, motherboard, storage, cpu };
export const look = (slot, part) => LOOKS[slot](part);
