// Receives the messages of the contact page and sends them to the mailbox of the account it runs in, and nowhere else.
// Setup, signed in to that account: script.google.com > New project > paste this > Deploy > New deployment > Web app,
// "Execute as: Me", "Who has access: Anyone". Then put the address that ends with /exec in js/contact.js (SEND_TO).
const DAILY = 60, HOURLY = 15, EACH = 3, LINKS = 3; // In all a day, in all an hour, from one address an hour, and links in one message.
// The rest of the day's mail quota stays free. Further messages are refused, and the page offers mail.

function doPost(event) {
  // A short code of a text, kept for an hour at most, so that no address and no message is stored.
  const code = (text) => Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, text));
  const answer = (ok) => ContentService.createTextOutput(JSON.stringify({ ok })).setMimeType(ContentService.MimeType.JSON);
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(event.postData.contents);
    const line = (value, most) => String(value || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, most);
    const email = line(data.email, 120), message = String(data.message || "").trim().slice(0, 3000);
    if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email) || message.length < 5 || (message.match(/https?:|www\./gi) || []).length > LINKS) return answer(false);
    lock.waitLock(10000);
    const store = PropertiesService.getScriptProperties(), day = new Date().toISOString().slice(0, 10);
    const [last, count] = (store.getProperty("count") || "|0").split("|");
    const today = last === day ? Number(count) : 0;
    const cache = CacheService.getScriptCache(), hour = `hour ${new Date().toISOString().slice(0, 13)}`, sender = code(`from ${email.toLowerCase()}`), same = code(`text ${message}`);
    const inHour = Number(cache.get(hour) || 0), fromSender = Number(cache.get(sender) || 0);
    if (today >= DAILY || inHour >= HOURLY || fromSender >= EACH) return answer(false);
    if (cache.get(same)) return answer(true); // The same text again within ten minutes: it has arrived already.
    MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), replyTo: email, subject: `EZPC: ${line(data.topic, 60)}`, body: `${message}\n\n${line(data.name, 80)}\n${email}` });
    store.setProperty("count", `${day}|${today + 1}`);
    cache.put(hour, String(inHour + 1), 3600);
    cache.put(sender, String(fromSender + 1), 3600);
    cache.put(same, "1", 600);
    return answer(true);
  } catch (error) {
    return answer(false);
  } finally {
    lock.releaseLock();
  }
}
