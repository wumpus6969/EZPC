// The drafts of legal.mjs in English. The Hebrew version is the one a lawyer has to review first.
const UPDATED = "<p>Last updated: 30 December 2026.</p>";
export const LEGAL = {
  contact: { title: "Contact", description: "Contact EZPC, report a mistake in a specification or ask about accessibility.", body: `
<p class="notice" data-owner-input="contact operator-identity"><strong>Draft.</strong> The operator's name and contact details have not been published yet. They will appear here before launch.</p>
<h2>What to write</h2>
<ul><li><strong>A mistake in a specification or price:</strong> the page address, what it says and what is right, with a link to the maker if possible.</li><li><strong>Accessibility:</strong> the page address, what you tried to do and which assistive technology you used.</li><li><strong>A store that wants to appear:</strong> a product file or API, and written consent to show the prices.</li></ul>
<h2>A problem with an order</h2><p>EZPC does not sell products. For an order, delivery, cancellation or warranty, contact the store you bought from.</p>` },
  privacy: { title: "Privacy policy", description: "What information is processed when you use EZPC, and by whom.", body: `
<p class="notice" data-owner-input="operator-identity privacy-contact legal-review"><strong>Draft.</strong> The operator's name, address and privacy contact are missing. A lawyer has to review this before it is final.</p>
<h2>In short</h2><p>The site has no accounts, payments, cookies, trackers or advertising. Your choices are kept only in your browser. The hosting provider processes technical information on every visit.</p>
<h2>Information that is processed</h2>
<div class="scroll" tabindex="0" role="region" aria-label="Types of information on the site"><table class="table"><caption>Types of information on the site</caption><thead><tr><th scope="col">Information</th><th scope="col">Where</th><th scope="col">Purpose</th></tr></thead><tbody>
<tr><th scope="row">IP address and technical request details</th><td>GitHub, the hosting provider. EZPC has no access to this log.</td><td>Showing the site and keeping it secure</td></tr>
<tr><th scope="row">Light or dark mode</th><td>In the browser, as <bdi>ezpc-theme</bdi></td><td>Keeping your preference</td></tr>
<tr><th scope="row">Site language</th><td>In the browser, as <bdi>ezpc-lang</bdi></td><td>Showing the language you chose</td></tr>
<tr><th scope="row">Parts, prices and budget entered in the builder</th><td>In the browser, as <bdi>ezpc-build</bdi></td><td>Continuing the build after a refresh</td></tr>
<tr><th scope="row">Saved products</th><td>In the browser, as <bdi>ezpc-saved</bdi></td><td>Showing the list</td></tr>
<tr><th scope="row">Products to compare</th><td>In the browser, as <bdi>ezpc-compare</bdi></td><td>Showing the comparison</td></tr>
<tr><th scope="row">Search text, filters and parts in a link</th><td>In the page address, which is sent to the hosting provider like any address</td><td>Returning to the page and sharing it</td></tr>
</tbody></table></div>
<p>You do not have to give any information to use the site. You can delete what is kept in the browser with the clear buttons on the site or in the browser's settings.</p>
<h2>Help me choose</h2><p>The text you write on the "Help me choose" page is read inside your browser by fixed rules and is not sent to any server. If an artificial intelligence service is turned on in the future, this policy will be updated first, and the page will say what is sent and to whom.</p>
<h2>Transfer abroad</h2><p>GitHub is a US company, so the technical information may be processed outside Israel. See <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener noreferrer external">GitHub's privacy statement</a>.</p>
<h2>Links to stores</h2><p>A link to a store leads to another site with its own privacy policy. The links carry no affiliate id.</p>
<h2>Your rights</h2><p>Israel's Protection of Privacy Law grants, under its conditions, a right to see personal information held in a database and to ask for it to be corrected. EZPC currently holds no database of information about users. Contact details for requests will be published before launch.</p>${UPDATED}` },
  terms: { title: "Terms of use", description: "What EZPC offers, who sells the products and what to check before you buy.", body: `
<p class="notice" data-owner-input="operator-identity contact legal-review"><strong>Draft.</strong> The operator's name, registration number and contact details are missing. A lawyer has to review this before it is final.</p>
<h2>What the site offers</h2><p>EZPC shows prices and specifications, checks whether PC parts fit together by fixed rules, and links to stores. The site does not currently use artificial intelligence.</p>
<h2>Who sells</h2><p>EZPC does not sell products and is not a party to a purchase. The store sets the price and availability, and is responsible for delivery, cancellation and warranty under its terms and the law. On sites with several sellers, check who the actual seller is.</p>
<h2>Prices</h2><ul><li>Every price shows the store and the time it was checked.</li><li>After 24 hours a price is no longer current. The product leaves the lists, and its own page shows the price as "seen" with a date. After 14 days it is not shown.</li><li>"Lowest of the stores checked" refers only to the stores on this site, not to the whole market.</li><li>The price that counts is the one on the store's site when you buy.</li><li>Buying from abroad may add shipping, VAT, customs and handling fees.</li></ul>
<h2>Compatibility check</h2><p>The check is based on the facts in the catalog. Each fact says whether it was verified with the maker. The site says what was checked, what needs confirming and what is missing. Before you buy, confirm the specification, BIOS version and dimensions on the maker's site.</p>
<h2>Order of results</h2><p>By default, products sold by more stores come first, then products with more known facts. There is no paid placement and there are no affiliate links. If that changes, it will be stated next to the link.</p>
<h2>Drawings</h2><p>The drawings are schematic and are not photos of the product.</p>
<h2>Intellectual property</h2><p>Product names and trademarks belong to their owners and are used for identification only. EZPC has no official relationship with the makers or stores that appear on the site.</p>
<h2>Your rights</h2><p>Nothing in these terms takes away rights that the law gives you and that cannot be waived, including under the Consumer Protection Law.</p>${UPDATED}` },
  accessibility: { title: "Accessibility statement", description: "The state of accessibility on EZPC, what was tested and what is still missing.", body: `
<p class="notice" data-owner-input="accessibility-contact"><strong>Draft.</strong> The name and contact details for accessibility requests are missing. The statement is not final until the site's owners complete them.</p>
<p>We want everyone to be able to use EZPC, including with a keyboard or assistive technology.</p>
<h2>Accessibility status</h2><p>The development target is <bdi>WCAG 2.2</bdi> level AA. No licensed accessibility professional has examined the site, so we do not declare full conformance with Israeli Standard 5568.</p>
<h2>What was adapted</h2><ul><li>The site exists in Hebrew and English, each in its own reading direction.</li><li>Full keyboard use, including choosing parts, filtering and comparing.</li><li>Headings, regions, field names and status messages for screen readers.</li><li>Contrast in light and dark mode.</li><li>Adaptation to narrow screens and enlarged text.</li><li>Less motion, according to the device setting.</li><li>Results in words, not only in color.</li></ul>
<h2>How it was tested</h2><p>On 30 December 2026 we ran automated checks with <bdi>axe</bdi> and tests of keyboard use, narrow screens and enlarged text, in both languages and both display modes, using the <bdi>Chromium</bdi>, <bdi>Firefox</bdi> and <bdi>WebKit</bdi> browsers.</p>
<h2>Known limits</h2><ul><li>There was no manual test with a screen reader.</li><li>Stores' and makers' sites are outside our control and may not be accessible.</li><li>Some warranty texts appear in Hebrew, as the store published them.</li></ul>
<h2>Accessibility requests</h2><p>Contact details will be published here before launch. Please include the page address, what you tried to do and which assistive technology you used.</p>${UPDATED}` },
};
