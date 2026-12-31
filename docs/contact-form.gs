// Receives the messages of the contact page and sends them to the mailbox of the account it runs in, and nowhere else.
// Setup, signed in to that account: script.google.com > New project > paste this > Deploy > New deployment > Web app,
// "Execute as: Me", "Who has access: Anyone". Then put the address that ends with /exec in js/contact.js (SEND_TO).
const DAILY = 60; // The rest of the day's mail quota stays free. Further messages are refused, and the page offers mail.

function doPost(event) {
  const answer = (ok) => ContentService.createTextOutput(JSON.stringify({ ok })).setMimeType(ContentService.MimeType.JSON);
  const lock = LockService.getScriptLock();
  try {
    const data = JSON.parse(event.postData.contents);
    const line = (value, most) => String(value || "").replace(/[\r\n\t]+/g, " ").trim().slice(0, most);
    const email = line(data.email, 120), message = String(data.message || "").trim().slice(0, 3000);
    if (!/^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(email) || message.length < 5) return answer(false);
    lock.waitLock(10000);
    const store = PropertiesService.getScriptProperties(), day = new Date().toISOString().slice(0, 10);
    const [last, count] = (store.getProperty("count") || "|0").split("|");
    const today = last === day ? Number(count) : 0;
    if (today >= DAILY) return answer(false);
    MailApp.sendEmail({ to: Session.getEffectiveUser().getEmail(), replyTo: email, subject: `EZPC: ${line(data.topic, 60)}`, body: `${message}\n\n${line(data.name, 80)}\n${email}` });
    store.setProperty("count", `${day}|${today + 1}`);
    return answer(true);
  } catch (error) {
    return answer(false);
  } finally {
    lock.releaseLock();
  }
}
