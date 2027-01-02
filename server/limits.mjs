// Spending and request limits. Spending is stored on disk, so a restart does not reset it.
import { DatabaseSync } from "node:sqlite";
import { createHmac, randomBytes } from "node:crypto";
import { isIP } from "node:net";

const month = (now) => new Date(now).toISOString().slice(0, 7);
const day = (now) => new Date(now).toISOString().slice(0, 10);

export function createBudget({ path = ":memory:", dailyUsd, monthlyUsd, hourShare = 0.2, now = Date.now }) {
  const db = new DatabaseSync(path);
  // Totals per day only. Nothing here describes a single question or a single visitor.
  db.exec("CREATE TABLE IF NOT EXISTS totals (day TEXT PRIMARY KEY, usd REAL NOT NULL, calls INTEGER NOT NULL)");
  db.exec("CREATE TABLE IF NOT EXISTS outcomes (day TEXT NOT NULL, kind TEXT NOT NULL, code TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, code))");
  db.exec("CREATE TABLE IF NOT EXISTS durations (day TEXT NOT NULL, kind TEXT NOT NULL, seconds INTEGER NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, seconds))");
  db.exec("CREATE TABLE IF NOT EXISTS switches (name TEXT PRIMARY KEY, value TEXT NOT NULL)");
  // Earlier versions kept a row per call. The money that was spent is carried over, and the rows are removed.
  if (db.prepare("SELECT 1 FROM sqlite_master WHERE name = 'spending'").get()) {
    db.exec("BEGIN; INSERT INTO totals SELECT day, SUM(usd), COUNT(*) FROM spending GROUP BY day ON CONFLICT DO UPDATE SET usd = usd + excluded.usd, calls = calls + excluded.calls; DROP TABLE spending; DROP TABLE IF EXISTS times; COMMIT; VACUUM");
  }
  const time = db.prepare("INSERT INTO durations VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1");
  const times = db.prepare("SELECT seconds, SUM(n) AS n FROM durations WHERE day LIKE ? AND kind = ? GROUP BY seconds ORDER BY seconds");
  const readSwitch = db.prepare("SELECT value FROM switches WHERE name = ?");
  const setSwitch = db.prepare("INSERT INTO switches VALUES (?, ?) ON CONFLICT DO UPDATE SET value = excluded.value");
  const note = db.prepare("INSERT INTO outcomes VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1");
  const outcomes = db.prepare("SELECT kind, code, SUM(n) AS n FROM outcomes WHERE day LIKE ? GROUP BY kind, code ORDER BY kind, n DESC");
  const total = db.prepare("SELECT COALESCE(SUM(usd), 0) AS usd, COALESCE(SUM(calls), 0) AS calls FROM totals WHERE day LIKE ?");
  const add = db.prepare("INSERT INTO totals VALUES (?, ?, 1) ON CONFLICT DO UPDATE SET usd = usd + excluded.usd, calls = calls + 1");
  const correct = db.prepare("UPDATE totals SET usd = MAX(0, usd + ?) WHERE day = ?");
  const middle = (kind) => {
    const rows = times.all(`${month(now())}%`, kind);
    const count = rows.reduce((sum, { n }) => sum + n, 0);
    const at = (place) => { let seen = 0; return rows.find(({ n }) => (seen += n) > place).seconds; };
    return count ? { median: at(count >> 1), slow: at(Math.floor(count * 0.9)), count } : null;
  };
  // One hour cannot use up the whole day, however many visitors ask. Money only: nothing about who asked.
  let pace = { hour: 0, usd: 0 };
  const thisHour = () => { const hour = Math.floor(now() / 3_600_000); if (pace.hour !== hour) pace = { hour, usd: 0 }; return pace; };
  const usage = () => ({ today: total.get(day(now())), month: total.get(`${month(now())}%`), dailyUsd, monthlyUsd, outcomes: outcomes.all(`${month(now())}%`), seconds: middle("advise") });
  return {
    usage,
    // The owner's switch. It is stored, so a restart does not turn the assistant on again.
    get stopped() { return readSwitch.get("stopped")?.value === "yes"; },
    set stopped(value) { setSwitch.run("stopped", value ? "yes" : "no"); },
    // Whether a usual question still fits in today's and this month's money.
    get spent() { const { today, month: all } = usage(); return today.usd >= dailyUsd * 0.98 || all.usd >= monthlyUsd * 0.98; },
    // Whether only this hour's share is used up, so that the visitor is told to come back soon and not tomorrow.
    fast: (usd = 0) => thisHour().usd + usd > dailyUsd * hourShare,
    // Synchronous on purpose: two requests cannot both take the last of the budget.
    reserve(usd) {
      const { today, month: thisMonth } = usage();
      if (today.usd + usd > dailyUsd || thisMonth.usd + usd > monthlyUsd || thisHour().usd + usd > dailyUsd * hourShare) return null;
      const receipt = { day: day(now()), usd, pace };
      pace.usd += usd;
      add.run(receipt.day, usd);
      return receipt;
    },
    settle: (receipt, usd) => { correct.run(usd - receipt.usd, receipt.day); receipt.pace.usd += usd - receipt.usd; receipt.usd = usd; },
    // How requests ended. Never what was asked.
    note: (kind, code, ms) => { note.run(day(now()), kind, code); if (ms !== undefined) time.run(day(now()), kind, Math.round(ms / 1000)); },
    close: () => db.close(),
  };
}

// One visitor holds a whole IPv6 network (/64) and can take a new address from it for every request, so the network counts.
export function visitorOf(address) {
  const text = String(address).toLowerCase().replace(/^::ffff:(?=\d+\.)/, "").split("%")[0];
  if (isIP(text) !== 6) return text;
  const [head, tail] = text.split("::").map((part) => (part ? part.split(":") : []));
  const groups = tail ? [...head, ...Array(Math.max(0, 8 - head.length - tail.length)).fill("0"), ...tail] : head;
  return groups.slice(0, 4).map((group) => group.replace(/^0+(?=.)/, "")).join(":");
}

// Counts requests per visitor. Addresses are kept only as a keyed hash, in memory, for one window.
export function createRateLimit({ limit, windowMs, maxVisitors = 10_000, now = Date.now }) {
  const secret = randomBytes(32);
  let visitors = new Map();
  let started = now();
  const idOf = (address) => createHmac("sha256", secret).update(visitorOf(address)).digest("base64");
  const roll = () => { if (now() - started > windowMs) { visitors = new Map(); started = now(); } };
  const allow = (address) => {
    roll();
    const id = idOf(address);
    const count = (visitors.get(id) ?? 0) + 1;
    if (!visitors.has(id) && visitors.size >= maxVisitors) return false;
    visitors.set(id, count);
    return count <= limit;
  };
  allow.reached = (address) => { roll(); return (visitors.get(idOf(address)) ?? 0) >= limit; }; // Looks without counting.
  allow.undo = (address) => { const id = idOf(address); if (visitors.get(id) > 0) visitors.set(id, visitors.get(id) - 1); };
  return allow;
}
