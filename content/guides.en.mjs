// The guides of guides.mjs in English, in the same order.
const p = (text) => `<p>${text}</p>`;
const h2 = (text) => `<h2>${text}</h2>`;
const ul = (...items) => `<ul>${items.map((item) => `<li>${item}</li>`).join("")}</ul>`;
const ol = (...items) => `<ol>${items.map((item) => `<li>${item}</li>`).join("")}</ol>`;

export const GUIDES = [
  { slug: "first-build", topic: "Building a PC", title: "How to choose parts for a new PC", lead: "The order that prevents most mistakes.", tool: ["/builder/", "Open the PC builder"], updated: "2026-12-30", body: [
    p("Start from what you will do with the PC, not from one tempting part. A gaming PC needs the graphics card first. Editing also needs a strong processor and plenty of memory. For office work and studies, a processor with integrated graphics is usually enough."),
    h2("The order we suggest"),
    ol("Set a budget and a monitor resolution.", "Choose a graphics card, if you need one.", "Choose a processor, then a motherboard with the same socket.", "Choose the memory type the board takes: DDR4 or DDR5. They cannot be mixed.", "Choose a case that fits the board size and the card length.", "Choose a power supply by the card maker's advice, and a cooler by the processor's power and the case height."),
    h2("Before you pay"),
    ul("Check on the board maker's site that the processor is on the support list, and from which BIOS version.", "Check who the importer is and who gives the warranty.", "Ask about the return policy after the box is opened.")] },
  { slug: "bios-version", topic: "Building a PC", title: "What \"supported from BIOS\" means", lead: "Why a matching processor sometimes will not start in a new board.", tool: ["/components/motherboard/", "Browse motherboards"], updated: "2026-12-30", body: [
    p("The BIOS is the software that starts the motherboard before the operating system. A board made before the processor was released may not recognize it until the BIOS is updated, even when the socket is the same."),
    h2("What to do"),
    ol("Find the board on the maker's site and open the list of supported processors.", "Find the processor and note the lowest BIOS version.", "Ask the store to confirm that the board ships with that version or a later one."),
    p("Some boards can update the BIOS from a USB drive even without a processor. The maker says so on the board's page, usually as BIOS Flashback.")] },
  { slug: "power-supply", topic: "Power supplies", title: "Which power supply you need", lead: "Wattage, connectors and size, without guessing.", tool: ["/components/psu/", "Browse power supplies"], updated: "2026-12-30", body: [
    p("Start from the graphics card maker's recommendation. It is on the model's page and includes a margin for a typical PC. With an especially strong processor, consider one step up."),
    h2("Three checks"),
    ul("<strong>Wattage:</strong> not less than the card maker recommends.", "<strong>Connectors:</strong> newer cards mostly use a 16-pin connector. Others need 8-pin connectors.", "<strong>Size:</strong> ATX or SFX, depending on the case."),
    p("Cables from one power supply do not necessarily fit another, even when the plug looks the same. Replace a power supply together with its own cables."),
    p("An 80 PLUS rating describes efficiency. On its own it says nothing about build quality.")] },
  { slug: "monitor", topic: "Monitors", title: "How to choose a computer monitor", lead: "Size, resolution and refresh rate that suit your PC.", tool: ["/monitors/", "Browse monitors"], updated: "2026-12-30", body: [
    h2("Size and resolution"), p("The larger the screen, the more pixels it needs for text to stay sharp. At 24 inches, 1920×1080 is usually enough. At 27 inches, 2560×1440 is more comfortable."),
    h2("Refresh rate"), p("60Hz is enough for work. For fast games look for 144Hz or more, but it only helps if the graphics card can keep up."),
    h2("Panel type"), ul("<strong>IPS:</strong> stable colors and wide viewing angles.", "<strong>VA:</strong> deeper black, sometimes with smearing in motion.", "<strong>OLED:</strong> very high contrast. Check what the warranty says about burn-in."),
    p("Before you buy, also check that your PC's HDMI or DisplayPort output supports the monitor's resolution and refresh rate.")] },
  { slug: "no-display", topic: "Problems", title: "The PC turns on but shows no picture", lead: "Simple checks, from easy to hard.", tool: ["/builder/", "Check compatibility"], updated: "2026-12-30", body: [
    ol("Make sure the monitor is on and the right input is selected.", "If there is a graphics card, connect the cable to it and not to the motherboard.", "Shut down, unplug, and make sure the card and memory are fully seated.", "Check that the power cables to the card and the processor are connected.", "Try a single memory module.", "If the processor is newer than the board, check whether a BIOS update is needed."),
    p("In a first build with DDR5, the first start can take a few minutes while the board tunes the memory. Do not switch it off in the middle."),
    p("If there is a burning smell, smoke or an unusual noise, unplug the PC and see a technician. Never open a power supply, even when it is unplugged.")] },
  { slug: "windows-checks", topic: "Windows", title: "Find out which parts your PC has", lead: "What you need to know before an upgrade, without installing anything.", tool: ["/upgrade/", "Upgrade your PC"], updated: "2026-12-30", body: [
    ul("<strong>Processor and memory:</strong> press <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Esc</kbd> and open the Performance tab.", "<strong>Graphics card:</strong> the same tab, under GPU.", "<strong>Motherboard:</strong> press <kbd>Win</kbd>+<kbd>R</kbd>, type <kbd>msinfo32</kbd> and look for BaseBoard."),
    p("Windows does not show the power supply's rating. It is printed on the label on its side."),
    p("Look up the socket by the motherboard model on the maker's site.")] },
  { slug: "laptop-care", topic: "Laptops", title: "Looking after a laptop", lead: "Heat, battery and dust.", tool: ["/laptops/", "Browse laptops"], updated: "2026-12-30", body: [
    ul("Keep the air vents clear. Beds and blankets block them.", "If the laptop is plugged in most of the time, turn on the charging limit in the maker's software, if there is one.", "Clean dust with the laptop off and unplugged.", "A swollen battery is dangerous. Stop using the laptop and take it to a repair shop."),
    p("Check the warranty terms before you open the cover.")] },
  { slug: "storage-choice", topic: "Storage", title: "Which drive to buy", lead: "NVMe, SATA and M.2 size.", tool: ["/components/storage/", "Browse storage"], updated: "2026-12-30", body: [
    ul("<strong>NVMe in an M.2 slot:</strong> the usual choice for a new PC.", "<strong>2.5-inch SATA:</strong> suits an older PC without M.2.", "<strong>Size:</strong> 2280 is the common one. Some devices take only 2230, so check before you buy."),
    p("On some boards, using a certain M.2 slot turns off SATA ports. The board's manual has the details."),
    p("A single drive is not a backup. Keep a copy of important files in another place.")] },
  { slug: "common-mistakes", topic: "Building a PC", title: "Seven common building mistakes", lead: "Most of them take five minutes to check before you order.", tool: ["/builder/", "Check my build"], updated: "2026-12-30", body: [
    ol("<strong>The wrong memory type.</strong> DDR4 and DDR5 are not interchangeable, even if the processor supports both. The board decides.", "<strong>A processor without graphics and no graphics card.</strong> Without one of them there is no picture.", "<strong>A cooler taller than the case allows.</strong> Compare the cooler height with the case figure, in millimeters.", "<strong>A radiator where the space is taken.</strong> A front radiator shortens the space for the graphics card.", "<strong>A power supply without the right connector.</strong> Check the number of connectors, not only the wattage.", "<strong>One memory module instead of two.</strong> On most boards two identical modules run in dual channel. The board's manual says which slots to use.", "<strong>Forgetting the monitor.</strong> You will not notice a strong card on a monitor with a low resolution and refresh rate."),
    p("If one of these is unclear, ask the store before you pay, not after the box is open.")] },
  { slug: "importer", topic: "Buying in Israel", title: "Official or parallel import", lead: "Why the same device costs a different amount, and what to ask before you pay.", tool: ["/phones/", "Compare phones"], updated: "2026-12-30", body: [
    p("An official importer is one the maker appointed to sell the product in Israel. A parallel import reaches the country through someone else. Both are legal, but the warranty and the version may differ."),
    h2("What to ask the store"),
    ul("Who gives the warranty, for how long, and where the repair shop is.", "Which market the model was made for. In phones this can affect the SIM type and the charger.", "Whether a laptop keyboard has Hebrew engraving.", "What the cancellation terms are after the box is opened."),
    p("EZPC shows the importer type next to an offer when the store publishes it. If nothing is shown, we did not find it. It does not mean the import is official.")] },
];
