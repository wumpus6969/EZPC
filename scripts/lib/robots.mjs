// A small robots.txt reader: groups, Allow/Disallow, * and $, longest match wins.
export function parseRobots(text) {
  const groups = [];
  let current = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const key = line.slice(0, colon).trim().toLowerCase();
    const value = line.slice(colon + 1).trim();
    if (key === "user-agent") {
      if (!current || current.rules.length || current.delay) groups.push((current = { agents: [], rules: [], delay: null }));
      current.agents.push(value.toLowerCase());
    } else if (current && (key === "allow" || key === "disallow")) {
      if (value) current.rules.push({ allow: key === "allow", path: value });
      else current.rules.push({ allow: true, path: "/" });
    } else if (current && key === "crawl-delay" && Number(value) > 0) current.delay = Number(value);
  }
  return groups;
}

const toPattern = (path) => new RegExp(`^${path.replace(/\$$/, "").split("*").map((part) => part.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join(".*")}${path.endsWith("$") ? "$" : ""}`);

export function robotsRules(groups, agent) {
  const name = agent.toLowerCase();
  const own = groups.filter((group) => group.agents.some((item) => item !== "*" && name.includes(item)));
  const used = own.length ? own : groups.filter((group) => group.agents.includes("*"));
  const rules = used.flatMap((group) => group.rules).map((rule) => ({ ...rule, pattern: toPattern(rule.path) }));
  return {
    delay: Math.max(0, ...used.map((group) => group.delay ?? 0)),
    allows(path) {
      const hits = rules.filter((rule) => rule.pattern.test(path)).sort((a, b) => b.path.length - a.path.length || b.allow - a.allow);
      return hits.length ? hits[0].allow : true;
    },
  };
}
