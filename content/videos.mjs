// The videos of EZPC on the home page, in this order. Files: assets/videos/<id>.mp4 and .webp (the cover).
// The spoken words also appear on the picture, in Hebrew. The text below repeats them for whoever cannot see it.
// `partner.url`: the partner's own page, as an owner gave it. Never guessed.
// `ai: true`: the video mentions the AI assistant, so a note is shown as long as the assistant is off.
export const VIDEOS = [
  {
    id: "launch", seconds: 36, ai: true, beforeLaunch: true,
    he: { title: "הכירו את EZPC", text: ["לבנות את מחשב החלומות שלך לא אמור להיות מסובך כל כך.", "עשרות חנויות. מאות רכיבים. אינסוף מחירים. אבל מה אם הייתה דרך אחרת?", "תכירו את EZPC. התקציב שלך. הצרכים שלך. המחשב שלך.", "בינה מלאכותית שעוזרת להרכיב מפרט חכם, להשוות מחירים ולבדוק התאמה בין הרכיבים. במקום אחד.", "פחות חיפושים. פחות ניחושים. יותר ביצועים."] },
    en: { title: "Meet EZPC", text: ["Building your dream PC should not be this complicated.", "Dozens of stores. Hundreds of parts. Endless prices. But what if there were another way?", "Meet EZPC. Your budget. Your needs. Your computer.", "Artificial intelligence that helps to put together a smart build, compare prices and check that the parts fit. In one place.", "Less searching. Less guessing. More performance."] },
  },
  {
    id: "in-this-town", seconds: 50,
    he: { title: "בעיר הזאת", text: ["בעיר הזאת כולם קונים מחשבים במחיר הכי יקר. כולם מחפשים שעות באינטרנט רק כדי לשלם יותר.", "השכן שלי בדק עשרים חנויות. בסוף הוא בחר את הכי יקרה. אפילו ראש העיר, כשגילה שהמחשב שלו עלה אלף שקל יותר.", "כולם... חוץ ממני. אני משתמש באיזי פי סי.", "במקום לעבור בין עשרות אתרים, אני מחפש את המוצר שאני רוצה, משווה הצעות מחנויות שונות, ומוצא את העסקה המשתלמת עבורי.", "ואם אני רוצה להרכיב מחשב חדש? אני בונה מפרט שמתאים לתקציב שלי, בודק שהרכיבים מתאימים אחד לשני, ומשווה מחירים.", "בלי שעות של חיפושים. בלי כאב ראש.", "אבל בעיר הזאת... לשלם יותר זו מסורת. הגיע הזמן לשבור אותה."] },
    en: { title: "In this town", text: ["In this town everyone buys computers at the highest price. Everyone searches the internet for hours only to pay more.", "My neighbour checked twenty stores. In the end he chose the most expensive one. Even the mayor, when he found out that his computer cost a thousand shekels more.", "Everyone... except me. I use EZPC.", "Instead of going through dozens of sites, I search for the product I want, compare offers from different stores, and find the deal that is right for me.", "And if I want to build a new computer? I put together a build that fits my budget, check that the parts fit each other, and compare prices.", "No hours of searching. No headache.", "But in this town... paying more is a tradition. It is time to break it."] },
  },
  {
    id: "klut", seconds: 34, beforeLaunch: true, partner: { he: "קלוט!", en: "Klut!" },
    he: { title: "הלשונית חזרה, השעות לא", text: ["3 שעות. 27 לשוניות פתוחות... וסוף סוף! הוא מצא את האייפון במחיר הכי טוב!", "ואז... הוא סגר בטעות את הדפדפן.", "רגע, בלי לחץ. פתח שוב את הדפדפן, ולחץ על Ctrl, Shift ו־T. ובום! הלשונית חזרה!", "הקיצור לא משחזר חלון גלישה פרטית.", "אבל את שלוש השעות מהחיים שלו? הקיצור הזה לא יחזיר.", "אם רק היה לו איזי פי סי... במקום לחפש שעות, הוא היה יכול למצוא את העסקה במקום אחד."] },
    en: { title: "The tab came back, the hours did not", text: ["3 hours. 27 open tabs... And finally! He found the iPhone at the best price!", "And then... he closed the browser by mistake.", "Wait, no stress. Open the browser again and press Ctrl, Shift and T. And boom! The tab is back!", "The shortcut does not restore a private window.", "But the three hours of his life? This shortcut will not bring them back.", "If only he had EZPC... Instead of searching for hours, he could have found the deal in one place."] },
  },
];
