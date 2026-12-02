// Scraped web pages append UI and footer text ("show more", outlet name, social/WhatsApp follow lines).
// None of it is story text, and the owner's order is no source or channel names in posts.
const TRUNCATION = /\s*(?<![\p{L}])(?:عرض\s+المزيد|اقرأ\s+المزيد|إقرأ\s+المزيد|اقرا\s+المزيد|قراءة\s+المزيد|show\s+more|read\s+more|see\s+more)(?![\p{L}\p{N}])(?!\s+(?:من|عن|حول|about|of)\s)[\s\S]*$/iu;
const FOOTERS = [
  /(?:^|[\s،,(])(?:موقعنا|صفحتنا|قناتنا|حسابنا|تابعونا|تابعنا|تابعوا\s+\S+)\s+(?:على|عبر|في)\s+(?:ال)?[A-Za-z\u0600-\u06FF0-9_]+(?:\s+(?:ال)?[A-Za-z\u0600-\u06FF0-9_]+){0,2}(?=$|[\s،.:؛)])/giu,
  /(?:^|[\s،,(])(?:لحظة\s+بلحظة\s+)?عبر\s+(?:ال)?واتس\s*اب(?=$|[\s،.:؛)])/giu,
  /(?:^|[\s،,(])(?:انضم(?:وا)?|اشترك(?:وا)?)\s+(?:إلى|الى|في|ل)\s+(?:قناتنا|مجموعتنا|صفحتنا)[^\n.]*/giu,
];
export function stripScraperJunk(raw) {
  if (!raw) return raw;
  let s = String(raw);
  const m = TRUNCATION.exec(s);
  if (m && m.index >= 20) s = s.slice(0, m.index);
  for (const re of FOOTERS) s = s.replace(re, ' ');
  return s.replace(/[ \t]+/g, ' ').replace(/\s+([.،,:؛!؟])/g, '$1').trim();
}
