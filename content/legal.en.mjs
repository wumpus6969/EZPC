// The texts of legal.mjs in English.
const UPDATED = "<p>If we change what we collect or keep, we update this page first. Last updated: 1 January 2027.</p>";
const TERMS_UPDATED = "<p>Last updated: 1 January 2027.</p>";
export const LEGAL = {
  contact: { title: "Contact", description: "A question, a wrong price or specification, or an idea? Write to us.", body: `
<div id="app"><p>Write to us: <a href="mailto:ezpc.co.il@gmail.com"><bdi>ezpc.co.il@gmail.com</bdi></a></p></div>
<h2>Email works too</h2><p><a href="mailto:ezpc.co.il@gmail.com"><bdi>ezpc.co.il@gmail.com</bdi></a></p>
<h2>A problem with an order</h2><p>EZPC does not sell products. For an order, delivery, cancellation or warranty, contact the store you bought from.</p>` },
  privacy: { title: "Privacy policy", description: "What information is processed when you use EZPC, and by whom.", body: `
<h2>In short</h2><p>The site has no accounts, payments, cookies, trackers or advertising. Your choices are kept only in your browser. We receive personal information only if you send us a message. The hosting provider processes technical information on every visit.</p>
<h2>Information that is processed</h2>
<div class="scroll" tabindex="0" role="region" aria-label="Types of information on the site"><table class="table"><caption>Types of information on the site</caption><thead><tr><th scope="col">Information</th><th scope="col">Where</th><th scope="col">Purpose</th></tr></thead><tbody>
<tr><th scope="row">IP address and technical request details</th><td>GitHub, the hosting provider. EZPC has no access to this log.</td><td>Showing the site and keeping it secure</td></tr>
<tr><th scope="row">Light or dark mode</th><td>In the browser, as <bdi>ezpc-theme</bdi></td><td>Keeping your preference</td></tr>
<tr><th scope="row">Site language</th><td>In the browser, as <bdi>ezpc-lang</bdi></td><td>Showing the language you chose</td></tr>
<tr><th scope="row">Parts, prices and budget entered in the builder</th><td>In the browser, as <bdi>ezpc-build</bdi></td><td>Continuing the build after a refresh</td></tr>
<tr><th scope="row">Saved products</th><td>In the browser, as <bdi>ezpc-saved</bdi></td><td>Showing the list</td></tr>
<tr><th scope="row">Products to compare</th><td>In the browser, as <bdi>ezpc-compare</bdi></td><td>Showing the comparison</td></tr>
<tr><th scope="row">A message in the form: topic, name, email address and text</th><td>The EZPC mailbox at <bdi>Gmail</bdi>, a Google service</td><td>Handling the message and answering</td></tr>
<tr><th scope="row">Permission to enter the site</th><td>In the browser, as <bdi>ezpc-soon</bdi>, after the entry code was typed</td><td>Opening the site next time</td></tr>
<tr><th scope="row">Search text, filters and parts in a link</th><td>In the page address, which is sent to the hosting provider like any address</td><td>Returning to the page and sharing it</td></tr>
</tbody></table></div>
<p>You do not have to give any information to use the site. You can delete what is kept in the browser with the clear buttons on the site or in the browser's settings.</p>
<h2>Help me choose</h2><p>The text you write on the "Help me choose" page is read inside your browser by fixed rules and is not sent to any server.</p>
<h2 id="assistant">The artificial intelligence assistant</h2><p>The assistant is off right now, so no question is sent or kept.</p>
<h2>Writing to us</h2><p>Sending a message is your choice. The name is optional, and the email address is needed so that we can answer. We use the details only to handle your message, and do not pass them to stores or advertisers. You can ask us to delete a message.</p>
<h2>Transfer abroad</h2><p>GitHub and Google also work outside Israel, so the information may be processed there. See <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener noreferrer external">GitHub's privacy statement</a>.</p>
<h2>Links to stores</h2><p>A link to a store leads to another site with its own privacy policy. The links carry no affiliate id.</p>
<h2>Your rights</h2><p>Israel's Protection of Privacy Law grants, under its conditions, a right to see personal information held in a database and to ask for it to be corrected. For such a request, or to delete a message you sent, <a href="/en/contact/">write to us</a>.</p>${UPDATED}` },
  terms: { title: "Terms of use", description: "What EZPC offers, who sells the products and what to check before you buy.", body: `
<h2>What the site offers</h2><p>EZPC shows prices and specifications, checks whether PC parts fit together by fixed rules, and links to stores.</p>
<h2>Who sells</h2><p>EZPC does not sell products and is not a party to a purchase. The store sets the price and availability, and is responsible for delivery, cancellation and warranty under its terms and the law. On sites with several sellers, check who the actual seller is.</p>
<h2>Prices</h2><ul><li>Every price shows the store and the time it was checked.</li><li>After 24 hours a price is no longer current. The product leaves the lists, and its own page shows the price as "seen" with a date. After 14 days it is not shown.</li><li>"Lowest of the stores checked" refers only to the stores on this site, not to the whole market.</li><li>The price that counts is the one on the store's site when you buy.</li><li>Buying from abroad may add shipping, VAT, customs and handling fees.</li></ul>
<h2>Compatibility check</h2><p>The check is based on the facts in the catalog. Each fact says whether it was verified with the maker. The site says what was checked, what needs confirming and what is missing. Before you buy, confirm the specification, BIOS version and dimensions on the maker's site.</p>
<h2>Order of results</h2><p>By default, products sold by more stores come first, then products with more known facts. There is no paid placement and there are no affiliate links. If that changes, it will be stated next to the link.</p>
<h2>Drawings</h2><p>The drawings are schematic and are not photos of the product.</p>
<h2>Intellectual property</h2><p>Product names and trademarks belong to their owners and are used for identification only. EZPC has no official relationship with the makers or stores that appear on the site.</p>
<h2>Your rights</h2><p>Nothing in these terms takes away rights that the law gives you and that cannot be waived, including under the Consumer Protection Law.</p>${TERMS_UPDATED}` },
};

export const ASSISTANT = [
  ['<p>The text you write on the "Help me choose" page is read inside your browser by fixed rules and is not sent to any server.</p>', '<p>The button "Fill in the fields" sends the text to the artificial intelligence assistant, as described in the next section. You can fill in the fields yourself, and then no text is sent.</p>'],
  ['<h2 id="assistant">The artificial intelligence assistant</h2><p>The assistant is off right now, so no question is sent or kept.</p>', `<h2 id="assistant">The artificial intelligence assistant</h2><p>EZPC does not keep the conversations with the assistant, does not build profiles from them and does not use them commercially. The assistant is optional, and the rest of the site works without it.</p><ul><li>Only after you send a question, it goes through our server to an outside artificial intelligence provider, together with the earlier part of that conversation and the products on the page or in your saved build.</li><li>The provider may keep the question and the answer for a limited time, under its own terms, where the law requires it or to deal with misuse. They may be processed outside Israel.</li><li>In your browser the conversation exists only on the open page, and is gone when you close or refresh it.</li><li>We keep only daily totals, such as the number of requests and the cost. Your IP address is used to limit unusual use, in memory only and for up to one hour, and we do not pass it to the artificial intelligence provider. The host of the server may keep technical details of the request.</li><li>Do not write personal, medical, identifying or sensitive information.</li></ul>`],
  ['checks whether PC parts fit together by fixed rules, and links to stores.', "checks whether PC parts fit together by fixed rules, and links to stores. The EZPC assistant uses artificial intelligence and is in beta. Its answers can be wrong and are not professional advice. The prices and the compatibility on the cards next to them come from the site's own system. Before you buy, check them on the store's site and in the maker's specifications."],
  ["<p>The site has no accounts, payments, cookies, trackers or advertising. Your choices are kept only in your browser.", "<p>The site has no accounts, payments, cookies, trackers or advertising. Your choices are kept only in your browser. A question to the assistant is sent to an artificial intelligence provider, as described below."],
];
