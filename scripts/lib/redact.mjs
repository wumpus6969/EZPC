// Keys of shops and services, kept out of everything that is public: the logs of a run, its files and data/.
// A feed link is hidden whole, and so is every long part of it, because a shop's error can repeat the key alone.
const SECRET = /^(?:FEED_\w+|\w+_(?:API_KEY|CLIENT_ID|CLIENT_SECRET|ACCOUNT_ID|PASSWORD|TOKEN))$/;
const KEY_NAME = /^k$|key|token|secret|auth|pass|pwd|sign?$|signature|hash|access|code/i;
const MIN = 8;

const forms = (value) => {
  const all = [value, encodeURIComponent(value), encodeURI(value)];
  try { all.push(decodeURIComponent(value)); } catch { /* Not encoded. */ }
  return all;
};
// The values to hide, longest first, so that a whole link goes before its parts.
export function secretValues(env = process.env) {
  const found = new Set();
  for (const [name, value] of Object.entries(env)) {
    if (!SECRET.test(name) || !value?.trim()) continue;
    const secret = value.trim();
    for (const form of forms(secret)) found.add(form);
    if (!URL.canParse(secret)) continue;
    const url = new URL(secret);
    found.add(url.href);
    // A value under a name such as "key" is one. Elsewhere only a long mix of digits and letters is: the rest are ordinary words,
    // which also stand in our own data.
    const random = (part) => part.length >= 12 && /\d/.test(part) && /[a-z]/i.test(part);
    const query = url.search.slice(1).split("&").map((pair) => { const at = pair.indexOf("="); return [pair.slice(0, Math.max(at, 0)), pair.slice(at + 1)]; }).filter(([name, value]) => KEY_NAME.test(name) || random(value)).map(([, value]) => value);
    for (const part of [...query, ...[...url.pathname.split("/"), url.hash.slice(1)].filter(random), url.username, url.password]) if (part.length >= MIN) for (const form of forms(part)) found.add(form);
  }
  return [...found].filter((value) => value.length >= MIN).sort((a, b) => b.length - a.length);
}
export const redact = (text, secrets = secretValues()) => secrets.reduce((result, secret) => result.replaceAll(secret, "***"), String(text));
