// What is wrong with one shop, or null. Each shop is judged by itself, so a small shop that stops is not hidden by a large one.
export const MAX_SHOP_LOSS = 0.3;
const HOUR = 3_600_000;

// scan: the shop's row in status.json. fresh: its current offers. was and is: its offers before and after this update.
export function shopProblem({ scan, fresh, was, is }, { freshnessHours = 24, now = Date.now() } = {}) {
  if (!scan) return "it was never read";
  if (["failed", "refused"].includes(scan.result)) return `the last read ${scan.result === "refused" ? "was refused" : "failed"}${scan.error ? `: ${scan.error}` : ""}`;
  if (!scan.lastSuccess || now - Date.parse(scan.lastSuccess) > freshnessHours * HOUR) return `no successful read in ${freshnessHours} hours`;
  if (fresh === 0) return "it has no current offer";
  const catalogue = scan.failed?.find((item) => item.itemId === "catalogue");
  if (catalogue) return catalogue.reason;
  if (scan.failed?.length > 5 && scan.failed.length > scan.read * 0.25) return `${scan.failed.length} pages could not be read, ${scan.read} could`;
  if (was !== undefined && was - is >= 5 && is < was * (1 - MAX_SHOP_LOSS)) return `${was} offers became ${is}`;
  return null;
}
