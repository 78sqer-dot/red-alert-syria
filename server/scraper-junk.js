import { places, governorates } from './places.js';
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
  let s = repairMixedScript(String(raw));
  const m = TRUNCATION.exec(s);
  if (m && m.index >= 20) s = s.slice(0, m.index);
  for (const re of FOOTERS) s = s.replace(re, ' ');
  return s.replace(/[ \t]+/g, ' ').replace(/\s+([.،,:؛!؟])/g, '$1').trim();
}

// Stray Hebrew/Cyrillic/Greek/CJK letters inside an Arabic word (e.g. "حמה" for "حماة") come from scraped or generated text.
const FOREIGN = '\\u0590-\\u05FF\\u0400-\\u04FF\\u0370-\\u03FF\\u0E00-\\u0E7F\\u3040-\\u30FF\\u4E00-\\u9FFF';
const MIXED_WORD = new RegExp(`[\\u0600-\\u06FF]*(?:[${FOREIGN}]+[\\u0600-\\u06FF]*)+`, 'gu');
const LOOKALIKE = { 'א': 'ا', 'ב': 'ب', 'ג': 'ج', 'ד': 'د', 'ה': 'هةا', 'ו': 'و', 'ז': 'ز', 'ח': 'ح', 'ט': 'ط', 'י': 'يى', 'כ': 'ك', 'ך': 'ك', 'ל': 'ل', 'מ': 'م', 'ם': 'م', 'נ': 'ن', 'ן': 'ن', 'ס': 'سص', 'ע': 'ع', 'פ': 'ف', 'ף': 'ف', 'צ': 'صض', 'ץ': 'صض', 'ק': 'ق', 'ר': 'ر', 'ש': 'شس', 'ת': 'تة' };
let knownNames = null;
const known = () => knownNames ||= [...new Set([...governorates, ...places].flatMap((p) => [p.ar, ...(p.alt || [])]).filter((n) => typeof n === 'string' && /^[\u0600-\u06FF]{2,}$/u.test(n)))];
export function repairMixedScript(raw) {
  if (!raw) return raw;
  return String(raw).replace(MIXED_WORD, (word) => {
    const arabicOnly = word.replace(new RegExp(`[${FOREIGN}]`, 'gu'), '');
    if (!arabicOnly) return '';
    // Rebuild the word from lookalike letters (a missing alef before ه/ة is allowed) and accept only a single known name.
    let pattern = '';
    for (const ch of word) {
      if (LOOKALIKE[ch]) pattern += `(?:ا?[${LOOKALIKE[ch]}]|[${LOOKALIKE[ch]}])`;
      else if (new RegExp(`[${FOREIGN}]`, 'u').test(ch)) { pattern = null; break; }
      else pattern += ch;
    }
    if (pattern) {
      const re = new RegExp(`^${pattern}$`, 'u');
      const hits = [...new Set(known().filter((n) => re.test(n)))];
      const stems = new Set(hits.map((n) => n.replace(/[اأإآ]/g, 'ا').replace(/[ةه]$/u, 'ه')));
      if (hits.length && stems.size === 1) return hits[0];
    }
    return arabicOnly;
  });
}
