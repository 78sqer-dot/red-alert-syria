// Generic alert text strips promotional tags and outlet credits. Factual news copy
// should use cleanAttributedNewsText so attribution to a speaker/institution survives.

import { stripScraperJunk } from './scraper-junk.js';

const MEDIA = [
  'قناة الجزيرة سوريا', 'الجزيرة سوريا', 'الجزيرة مباشر', 'قناة الجزيرة', 'الجزيرة',
  'العربية سوريا', 'قناة العربية', 'العربية الحدث', 'العربية',
  'العربي سوريا', 'التلفزيون العربي', 'قناة العربي', 'العربي الجديد', 'العربي',
  'تلفزيون سوريا', 'سوريا تلفزيون', 'تلفزيون سوريا مباشر',
  'الإخبارية السورية', 'قناة الإخبارية', 'الإخبارية', 'الاخبارية السورية', 'الاخبارية',
  'وكالة سانا', 'سانا', 'وكالة الأنباء السورية',
  'حلب اليوم', 'شبكة المحرر', 'المحرر', 'عنب بلدي', 'السورية نت', 'الحدث سوريا',
  'وكالة أنباء هاوار', 'وكالة هاوار', 'هاوار', 'ANHA', 'Hawar News',
  'Al Jazeera', 'Al Arabiya', 'Al Araby', 'Syria TV', 'SANA', 'Halab Today',
];
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
let extraNames = [];
/** Monitored source names (from the news monitor) are treated as media names too. */
export function setSourceNames(names) {
  extraNames = [...new Set((names || []).map((x) => String(x || '').trim()).filter((x) => x.length >= 3 && x.length <= 40))];
}
function mediaRe() {
  const all = [...new Set([...extraNames, ...MEDIA])].sort((a, b) => b.length - a.length).map(esc);
  return `(?:قناة\\s+|موقع\\s+|شبكة\\s+|وكالة\\s+|مراسل(?:ة)?\\s+)?(?:${all.join('|')})`;
}
const CREDIT = '(?:المصدر|مصدر|نقلاً\\s+عن|نقلا\\s+عن|نقلاً|نقلا|عبر|وفق|وفقاً\\s+لـ?|وفقا\\s+لـ?|حسب|بحسب|عن|via|source)';

export function cleanAlertText(raw) {
  if (!raw) return raw;
  let s = stripScraperJunk(String(raw));
  const M = mediaRe();
  s = s.replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+/gi, ' ');
  s = s.replace(/(^|[\s(])@[A-Za-z0-9_]{4,}/g, '$1');
  s = s.replace(/#(?:متداول|عاجل|خاص|حصري|سوريا_الآن|سوريا_الان)(?![\p{L}\p{N}_])/gu, ' ');
  s = s.replace(/(^|\s)(?:متداول|عاجل)\s*[|:：]\s*/gu, '$1');
  s = s.replace(/#([\p{L}\p{N}_]+)/gu, (_, w) => w.replace(/_/g, ' '));
  // "(المصدر: الجزيرة سوريا)", "المصدر: سانا", "نقلاً عن العربية"
  s = s.replace(new RegExp(`[(\\[]\\s*(?:${CREDIT}\\s*[:：]?\\s*)?${M}\\s*[)\\]]`, 'giu'), ' ');
  s = s.replace(new RegExp(`(?:^|[\\s،,|•\\-–—])${CREDIT}\\s*[:：]?\\s*${M}(?=$|[\\s.،,:؛!؟)|])`, 'gimu'), ' ');
  s = s.replace(new RegExp(`(?:^|\\n)\\s*(?:المصدر|مصدر|source)\\s*[:：][^\\n]*`, 'giu'), '\n');
  // "الإخبارية: الاحتلال…", "مراسل الجزيرة: …", "سانا عن مدير…"
  s = s.replace(new RegExp(`(^|\\n)\\s*${M}\\s*[:：|\\-–—]\\s*`, 'giu'), '$1');
  s = s.replace(new RegExp(`(^|\\n)\\s*${M}\\s+عن\\s+`, 'giu'), '$1');
  // trailing "… | الجزيرة سوريا" / "— العربية" / a line that is only a media name
  s = s.replace(new RegExp(`\\s*[|•\\-–—]\\s*${M}\\s*$`, 'gimu'), '');
  s = s.replace(new RegExp(`(^|\\n)\\s*${M}\\s*(?=\\n|$)`, 'giu'), '$1');
  s = s.replace(/[(\[]\s*[)\]]/g, ' ');
  s = s.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n');
  s = s.replace(/\s+([.،,:؛!؟])/g, '$1').replace(/^[\s|•\-–—:،,]+|[\s|•\-–—:،,]+$/g, '');
  return s.trim();
}

const PRIVATE_EDITORIAL_LABEL = /(?:رأي\s*\/\s*تحليل|رأي|تحليل|opinion\s*\/\s*analysis|محاكاة\s+(?:سياسية\s+)?ساخرة(?:\s+خيالية)?(?:\s*[\[(]\s*(?:ليست\s+خبراً|not\s+news)\s*[\])])?|fictional\s+political\s+satire)\s*[:：—-]/iu;
const EDITORIAL_DIAGNOSTIC = /EDITORIAL_REVIEW_REQUIRED|REVIEW_REQUIRED|لا\s+تقدم\s+المادة\s+وقائع\s+موثقة\s+كافية|insufficient\s+(?:verified\s+)?facts\s+for\s+(?:a\s+)?policy\s+criticism/iu;

/** Private opinion/satire and internal review diagnostics are never public news copy. */
export function isPrivateEditorialCopy(raw) {
  const text = String(raw || '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim();
  return Boolean(text && (PRIVATE_EDITORIAL_LABEL.test(text) || EDITORIAL_DIAGNOSTIC.test(text)));
}

/** Sanitize public news copy while preserving story attribution and removing private feed identities. */
export function cleanAttributedNewsText(raw, privateNames = []) {
  if (!raw) return raw;
  let s = stripScraperJunk(String(raw))
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/[\p{Extended_Pictographic}\uFE0F\u200D]/gu, '')
    .replace(/#([\p{L}\p{N}_]+)/gu, (_, word) => word.replace(/_/g, ' '));
  s = s.replace(/https?:\/\/\S+|www\.\S+|t\.me\/\S+/gi, ' ')
    .replace(/(^|[\s(])@[A-Za-z0-9_]{4,}/g, '$1');
  const names = [...new Set([
    ...extraNames,
    ...(Array.isArray(privateNames) ? privateNames : []),
  ].map((value) => String(value || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim())
    .filter((name) => name.length >= 3 && name.length <= 80))].sort((a, b) => b.length - a.length);
  for (const name of names) {
    const privateName = new RegExp(`(?<![\\p{L}\\p{N}_])${esc(name)}(?![\\p{L}\\p{N}_])`, 'giu');
    s = s.replace(privateName, ' ');
  }
  // Owner order 2026-12-01 20:09: no source-channel attribution in post text. Remove "via/according to channel|page|group|account X"
  // (X = up to three words); plain story attribution to officials or ministries is untouched.
  s = s.replace(/(?:^|[\s،,(])(?:نقلا عن|نقلاً عن|عبر|بحسب|حسب|وفق|وفقا ل|وفقاً ل|من خلال)\s+(?:قناة|صفحة|مجموعة|حساب|معرف)\s+(?:[^\s،.:؛()]+)(?:\s+[^\s،.:؛()]+){0,2}/gu, ' ')
    .replace(/(?:^|[\s(])(?:قناة|صفحة|مجموعة)\s+(?:[A-Za-z0-9_]{3,})(?=[\s،.:؛)]|$)/gu, ' ');
  s = s.replace(/(^|\n)\s*(?:المصدر|مصدر|source)\s*[:：]\s*(?=\n|$)/giu, '$1')
    .replace(/(^|\n)\s*[:：|•\-–—]+\s*/gmu, '$1');
  // Owner rule: no outlet names in post text. «مصادر للعربية بأن» -> «مصادر بأن» (the report itself stays, the outlet goes).
  s = s.replace(/(مصادر|مصدر|مصادرها)\s+(?:ل(?:ل)?(?:عربية|حدث|جزيرة|إخبارية|ميادين)|لـ?(?:رويترز|فرانس برس|سكاي نيوز عربية))(?=[\s،.:؛]|$)/gu, '$1');
  s = s.replace(/[ \t]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n');
  s = s.replace(/\s+([.،,:؛!؟])/g, '$1').trim();
  return s;
}

// Post 1972: a description can carry a headline clause followed by the same story again ("A B C. A' B' C'") with no stop between.
// If the text splits into two halves (each 3+ words) that share at least half of the shorter half's word stems, keep only the longer half.
const dupStem = (w) => String(w).replace(/[\u064b-\u065f\u0670\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/^(?:ال|لل|وال|بال)/, '').replace(/^[وبلكف](?=.{4,})/, '').slice(0, 4);
export function dedupeRepeatedClause(text) {
  const s = String(text || '').trim();
  if (!s || /[\n]/.test(s)) return s;
  const words = s.split(/\s+/);
  if (words.length < 8) return s;
  const stems = words.map((w) => dupStem(w.replace(/[.,،؛:!؟?"«»()]/g, ''))).map((x) => (x.length >= 3 ? x : ''));
  let best = null;
  for (let k = 3; k <= words.length - 3; k++) {
    const a = stems.slice(0, k).filter(Boolean), b = stems.slice(k).filter(Boolean);
    if (a.length < 3 || b.length < 3) continue;
    const sa = new Set(a), sb = new Set(b);
    let inter = 0; for (const x of sa) if (sb.has(x)) inter++;
    const score = inter / Math.min(sa.size, sb.size);
    if (score >= 0.5 && inter >= 3 && (!best || score > best.score)) best = { k, score };
  }
  if (!best) return s;
  const first = words.slice(0, best.k).join(' '), second = words.slice(best.k).join(' ');
  return second.length >= first.length ? second : first;
}
