// Spending and request limits. Spending is stored on disk, so a restart does not reset it.
import { DatabaseSync } from "node:sqlite";
import { createHmac, randomBytes } from "node:crypto";

const month = (now) => new Date(now).toISOString().slice(0, 7);
const day = (now) => new Date(now).toISOString().slice(0, 10);

export function createBudget({ path = ":memory:", dailyUsd, monthlyUsd, now = Date.now }) {
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE IF NOT EXISTS spending (id INTEGER PRIMARY KEY, day TEXT NOT NULL, usd REAL NOT NULL)");
  db.exec("CREATE TABLE IF NOT EXISTS outcomes (day TEXT NOT NULL, kind TEXT NOT NULL, code TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, kind, code))");
  const note = db.prepare("INSERT INTO outcomes VALUES (?, ?, ?, 1) ON CONFLICT DO UPDATE SET n = n + 1");
  const outcomes = db.prepare("SELECT kind, code, SUM(n) AS n FROM outcomes WHERE day LIKE ? GROUP BY kind, code ORDER BY kind, n DESC");
  const total = db.prepare("SELECT COALESCE(SUM(usd), 0) AS usd, COUNT(*) AS calls FROM spending WHERE day LIKE ?");
  const insert = db.prepare("INSERT INTO spending (day, usd) VALUES (?, ?)");
  const update = db.prepare("UPDATE spending SET usd = ? WHERE id = ?");
  const usage = () => ({ today: total.get(day(now())), month: total.get(`${month(now())}%`), dailyUsd, monthlyUsd, outcomes: outcomes.all(`${month(now())}%`) });
  return {
    usage,
    // Synchronous on purpose: two requests cannot both take the last of the budget.
    reserve(usd) {
      const { today, month: thisMonth } = usage();
      if (today.usd + usd > dailyUsd || thisMonth.usd + usd > monthlyUsd) return null;
      return insert.run(day(now()), usd).lastInsertRowid;
    },
    settle: (receipt, usd) => { update.run(usd, receipt); },
    // How requests ended. Never what was asked.
    note: (kind, code) => { note.run(day(now()), kind, code); },
    close: () => db.close(),
  };
}

// Counts requests per visitor. Addresses are kept only as a keyed hash, in memory, for one window.
export function createRateLimit({ limit, windowMs, maxVisitors = 10_000, now = Date.now }) {
  const secret = randomBytes(32);
  let visitors = new Map();
  let started = now();
  const idOf = (address) => createHmac("sha256", secret).update(String(address)).digest("base64");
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
  return allow;
}
