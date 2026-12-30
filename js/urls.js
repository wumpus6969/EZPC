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

// A shop's approved affiliate link. The format comes from the agreement and is kept in data/retailers.json:
// "affiliate": { "approvedOn": "YYYY-MM-DD", "link": "https://…{url}…" }. Without an agreement the plain link is used.
// {url} is the encoded address of the product. The link must lead to a host that is listed with the agreement.
export function outLink(offer) {
  const { affiliate } = offer.retailer;
  // A programme's own service returns a finished link for each product.
  const own = affiliate?.approvedOn && safeHttpsUrl(offer.record?.trackedUrl, affiliate.hosts ?? offer.retailer.hosts);
  if (own) return { href: own, sponsored: true };
  if (!affiliate?.approvedOn || !affiliate.link?.includes("{url}")) return { href: offer.url, sponsored: false };
  const href = safeHttpsUrl(affiliate.link.replace("{url}", encodeURIComponent(offer.url)), affiliate.hosts ?? offer.retailer.hosts);
  return href ? { href, sponsored: true } : { href: offer.url, sponsored: false };
}
