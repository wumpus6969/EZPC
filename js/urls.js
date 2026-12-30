// Shared by the site, the update job and the tests.
const FORBIDDEN = /[\s"'<>`\\\u0000-\u001f\u007f]/;

// Returns a normalised https URL on one of the allowed hosts, or null.
export function safeHttpsUrl(value, allowedHosts) {
  if (typeof value !== "string" || value.length > 2048 || FORBIDDEN.test(value)) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "https:" || url.username || url.password || url.port) return null;
  if (allowedHosts && !allowedHosts.includes(url.hostname)) return null;
  return url.href;
}

const TRACKING = /^(tag|ascsubtag|linkcode|campid|mkcid|mkrid|mkevt|toolid|customid|siteid|affid|aff_id|clickid|utm_.*)$/i;

export function hasTrackingId(value) {
  return [...new URL(value).searchParams.keys()].some((key) => TRACKING.test(key));
}
