// Official Syrian weather products: CAP warnings and the National Meteorological Center's daily bulletin.
// Public weather panels and bulletins use these government products only; third-party numeric forecasts are excluded.
import crypto from 'node:crypto';
import {officialWarningAvailability} from '../shared/official-weather-status.js';
import {fetchBoundedCap} from './cap-network.js';
import { governorates } from './places.js';
import {capKey,reconcileCapMessages} from './cap-lifecycle.js';

export const CAP_FEED_URL = 'https://climweb.med.gov.sy/api/cap/rss.xml';
export const DAILY_BULLETIN_INDEX = 'https://climweb.med.gov.sy/منتجاتنا/النشرة-اليومية/';
const UA = 'RedAlertSyria/1.0 (+https://red-alert-syria-3lls.onrender.com)';
const TTL = 20 * 60_000;
const ERROR_RETRY_TTL = 5 * 60_000;
const cache = { attemptAt: 0, successAt: 0, failureAt: 0, at: 0, warnings: [], busy: null, errAt: 0, metaAt: Date.now(), feedItems: 0, candidates: 0, parsed: 0, settled: 0, itemErrors: 0, err: '' };
const CAP_CACHE = new Map();
let persistence=null, restored=false;
const CAP_SUPPRESSED=new Map();
const RETAIN_MS=8*86400_000;
let safetyFloor=Date.now()-48*3600_000,publicationBlocked=false;
function advanceSafetyFloor(){safetyFloor=Math.max(safetyFloor,Date.now());}
export function configureOfficialCapPersistence(adapter){persistence=adapter;restored=false;}
function restoreCapCache(){
 if(restored||!persistence)return;if(persistence.ready&&!persistence.ready())return;
 const saved=persistence.load?.();restored=true;
 if(saved?.v!==1||!Array.isArray(saved.entries))return;
 if(!Number.isFinite(saved.safetyFloor)){advanceSafetyFloor();return;}
 safetyFloor=Math.max(safetyFloor,saved.safetyFloor);publicationBlocked=true;
 if((saved.suppressed||[]).some(([,until])=>until<=Date.now())||saved.entries.some(([,value])=>Date.now()-value.fetchedAt>=RETAIN_MS))advanceSafetyFloor();
 for(const [key,until]of (saved.suppressed||[]).slice(-512))if(typeof key==='string'&&until>Date.now())CAP_SUPPRESSED.set(key,until);
 persistedSuccessAt=Math.max(persistedSuccessAt,Number(saved.successAt)||0);
 for(const [url,value]of saved.entries.slice(-32))if(officialCapUrl(url)&&value&&Date.now()-value.fetchedAt<RETAIN_MS&&typeof value.xml==='string'&&value.xml.length<=262144){try{const source={link:url,...value.source};CAP_CACHE.set(url,{...value,envelope:{...parseCapEnvelope(value.xml,source),fetchedAt:value.fetchedAt},warning:parseOfficialCapAlert(value.xml,source)});}catch{}}
}
async function saveCapCache(blocked=publicationBlocked){if(persistence&&(!persistence.ready||persistence.ready()))await persistence.save?.({v:1,safetyFloor,successAt:cache.successAt||persistedSuccessAt||0,publicationBlocked:blocked,entries:[...CAP_CACHE.entries()].map(([u,{envelope,warning,...rest}])=>[u,rest]),suppressed:[...CAP_SUPPRESSED]});}
export function officialCapUrl(value){try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='climweb.med.gov.sy'&&!u.username&&!u.password&&!u.port&&/^\/api\/cap\/.+\.xml$/.test(u.pathname);}catch{return false;}}
export function parseCapEnvelope(xml,source){
 const header=/<(?:[A-Za-z0-9_.-]+:)?alert\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_.-]+:)?alert>/i.exec(xml)?.[1];
 if(!header)throw Error('invalid CAP document');
 const references=tag(header,'references').split(/\s+/).filter(Boolean).map(v=>{const [sender,identifier,sent,...extra]=v.split(',');return extra.length?{}:{sender,identifier,sent};});
 return {sender:tag(header,'sender'),identifier:tag(header,'identifier'),sent:tag(header,'sent'),status:tag(header,'status'),scope:tag(header,'scope'),msgType:tag(header,'msgType')||'Alert',references,documentHash:crypto.createHash('sha256').update(xml).digest('hex'),fetchedAt:Date.now()};
}

const FIRST_SEEN = new WeakMap();
const DAILY_META = { url: DAILY_BULLETIN_INDEX, title: 'النشرة اليومية الصادرة عن المركز الوطني للأرصاد الجوية' };

function decodeXml(s) {
  return String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([\da-f]+);/gi, (_, x) => String.fromCodePoint(parseInt(x, 16)))
    .replace(/&#(\d+);/g, (_, x) => String.fromCodePoint(Number(x)))
    .replace(/&nbsp;|&#160;/gi, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'");
}
function tag(block, name) {
  const q = `(?:[A-Za-z0-9_.-]+:)?${name}`;
  const m = String(block || '').match(new RegExp(`<${q}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${q}>`, 'i'));
  return m ? decodeXml(m[1]).trim() : '';
}
function text(s) { return decodeXml(s).replace(/<[^>]+>/g, ' ').replace(/[\u200e\u200f\u202a-\u202e]/g, '').replace(/\s+/g, ' ').trim(); }
function norm(s) { return String(s || '').toLowerCase().replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/[ـًٌٍَُِّْ]/g, '').replace(/[\u200e\u200f]/g, '').replace(/\s+/g, ' ').trim(); }
function findGovs(s) {
  let t = norm(s); const out = new Set();
  const rural = governorates.find((g) => norm(g.ar).includes('ريف دمشق'));
  if (rural && t.includes('ريف دمشق')) { out.add(rural.code); t = t.replace(/ريف دمشق/g, ' '); }
  for (const g of governorates) {
    if (g === rural) continue;
    const names = [g.ar, g.en, ...(Array.isArray(g.aliases) ? g.aliases : [])].filter(Boolean).map(norm).filter((x) => x.length > 2);
    if (names.some((name) => t.includes(name))) out.add(g.code);
  }
  if (/(جبال الساحل|الساحل|سواحل)/.test(t)) {
    for (const g of governorates.filter((x) => /(اللاذقيه|طرطوس)/.test(norm(x.ar)))) out.add(g.code);
  }
  if (/(الجزيره)/.test(t)) {
    for (const g of governorates.filter((x) => /(الحسكه|الرقه|ديرالزور)/.test(norm(x.ar).replace(/ /g, '')))) out.add(g.code);
  }
  if (/(سوريا|كافه المحافظات|جميع المحافظات|عموم البلاد|كافه انحاء البلاد|الجمهوريه العربيه السوريه)/.test(t)) {
    for (const g of governorates) out.add(g.code);
  }
  return [...out];
}
function hazardOf(s) {
  const t = norm(s);
  if (/(ثلج|ثلوج|تساقط ثلجي|جليد)/.test(t)) return { hazard: 'snow', emoji: '❄️' };
  if (/(ضباب|شبوره)/.test(t)) return { hazard: 'fog', emoji: '🌫' };
  if (/(غبار|اتربه|عاصفه ترابيه|عاصفه غباريه)/.test(t)) return { hazard: 'dust', emoji: '🌫' };
  if (/(عاصفه|عواصف|رعد|برق|برد|حبات البرد)/.test(t)) return { hazard: 'storm', emoji: '⛈' };
  if (/(مطر|امطار|هطول|سيول|فيضانات)/.test(t)) return { hazard: 'rain', emoji: '🌧' };
  if (/(حراره مرتفعه|موجه حر|ارتفاع درجات الحراره)/.test(t)) return { hazard: 'heat', emoji: '🌡' };
  if (/(صقيع|انجماد)/.test(t)) return { hazard: 'frost', emoji: '🥶' };
  if (/(البحر|امواج|بحري)/.test(t)) return { hazard: 'wind', emoji: '💨' };
  if (/(رياح|هبات|سرعه الرياح)/.test(t)) return { hazard: 'wind', emoji: '💨' };
  return null;
}
export function classifyWeatherHazard(s) { return hazardOf(s) || { hazard: '', emoji: '⛈' }; }
function feedItems(xml) {
  return [...String(xml).matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)].map((m) => {
    const b = m[1];
    return { title: text(tag(b, 'title')), link: text(tag(b, 'link')), description: text(tag(b, 'description')), pubDate: tag(b, 'pubDate') };
  });
}
const AR_MONTHS = ['كانون الثاني', 'شباط', 'آذار', 'نيسان', 'أيار', 'حزيران', 'تموز', 'آب', 'أيلول', 'تشرين الأول', 'تشرين الثاني', 'كانون الأول'];
function correctHeadlineMonth(headline, ...dates) {
  const refs = dates.map((value) => /^(\d{4})-(\d{2})-(\d{2})/.exec(String(value || ''))).filter(Boolean)
    .map((m) => ({ day: Number(m[3]), month: AR_MONTHS[Number(m[2]) - 1] }));
  const digit = (s) => String(s).replace(/[٠-٩]/g, (c) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)));
  return String(headline || '').replace(/(\d{1,2}|[٠-٩]{1,2})\s+(كانون الثاني|شباط|آذار|نيسان|أيار|حزيران|تموز|آب|أيلول|تشرين الأول|تشرين الثاني|كانون الأول)/g,
    (whole, rawDay, month) => {
      const ref = refs.find((x) => x.day === Number(digit(rawDay)));
      return ref && ref.month !== month ? `${rawDay} ${ref.month}` : whole;
    });
}
export function parseOfficialCapAlert(xml, source) {
  const header = /<(?:[A-Za-z0-9_.-]+:)?alert\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_.-]+:)?alert>/i.exec(xml)?.[1] || xml;
  const blocks = [...header.matchAll(/<(?:[A-Za-z0-9_.-]+:)?info\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_.-]+:)?info>/gi)].map((m) => m[1]);
  const info = blocks.find((b) => /[\u0600-\u06ff]/.test(b)) || blocks[0] || header;
  const enInfo = blocks.find((b) => /^en(?:-|$)/i.test(tag(b, 'language'))) || blocks.find((b) => /[A-Za-z]/.test(b) && !/[\u0600-\u06ff]/.test(b)) || null;
  const status = tag(header, 'status'); const msgType = tag(header, 'msgType');
  const category = tag(info, 'category');
  const severity = tag(info, 'severity'); const certainty = tag(info, 'certainty');
  const event = text(tag(info, 'event')); const headlineRaw = text(tag(info, 'headline'));
  const description = text(tag(info, 'description'));
  const enEvent = enInfo ? text(tag(enInfo, 'event')) : '';
  const enHeadline = enInfo ? text(tag(enInfo, 'headline')) : '';
  const enDescription = enInfo ? text(tag(enInfo, 'description')) : '';
  const areaBlocks = [...info.matchAll(/<(?:[A-Za-z0-9_.-]+:)?area\b[^>]*>([\s\S]*?)<\/(?:[A-Za-z0-9_.-]+:)?area>/gi)].map((m) => m[1]);
  const areas = areaBlocks.map((b) => text(tag(b, 'areaDesc'))).filter(Boolean);
  const onset = tag(info, 'onset') || tag(info, 'effective'); const expires = tag(info, 'expires');
  const headline = correctHeadlineMonth(headlineRaw, onset, expires);
  const sent = tag(header, 'sent') || source.pubDate;
  const now = Date.now(); const expireAt = Date.parse(expires);
  if (status && !/^Actual$/.test(status)) return null;
  if(tag(header,'scope')&&tag(header,'scope')!=='Public')return null;
  if(Number.isFinite(Date.parse(sent))&&Date.parse(sent)>now)return null;
  if (/cancel|ack/i.test(msgType)) return null;
  if (Number.isFinite(expireAt) && expireAt <= now) return null;
  if (!Number.isFinite(expireAt) && Number.isFinite(Date.parse(sent)) && now - Date.parse(sent) > 48 * 60 * 60_000) return null;
  if (category && !/\bmet\b|meteorolog|weather/i.test(category)) return null;
  const severityLevel = /extreme|severe/i.test(severity) ? 2 : 1;
  const primaryHazard = hazardOf([headline, event].filter(Boolean).join(' · '));
  const detailHazard = hazardOf([description, ...areas].filter(Boolean).join(' · '));
  const h = primaryHazard || detailHazard || { hazard: '', emoji: '⛈' };
  const enHazard = { storm: 'thunderstorm', rain: 'heavy rain', snow: 'snow', wind: 'strong wind', dust: 'dust', fog: 'fog', heat: 'heat', frost: 'frost' }[h.hazard] || 'weather';
  const govs = findGovs(areas.length ? areas.join(' · ') : [headline, event, description].filter(Boolean).join(' · '));
  const officialUrl = tag(info, 'web');
  const url = /^https:\/\//i.test(officialUrl) && new URL(officialUrl).hostname==='climweb.med.gov.sy' ? officialUrl : source.link;
  const pub = Date.parse(source.pubDate || '');
  return {
    id: `cap:${tag(header, 'identifier') || source.link}`, official: true, source: 'المركز الوطني للأرصاد الجوية', source_en: 'National Meteorological Center',
    url, hazard: h.hazard, emoji: h.emoji, level: severityLevel, severity: severity || 'Unknown', certainty: certainty || '',
    govs, ar: headline || event || source.title || 'تحذير جوي رسمي',
    en: enHeadline || enEvent || `${severityLevel === 2 ? 'Severe' : 'Official'} ${enHazard} warning`,
    details: description.slice(0, 600), details_en: enDescription.slice(0, 600), areas, day: onset ? onset.slice(0, 10) : '',
    onset: onset || null, expires_at: expires || null, at: Number.isFinite(pub) ? new Date(pub).toISOString() : null,
  };
}
async function get(url, timeout = 12_000, attempts = 2) {
  let last;
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const {response:r,text:body}=await fetchBoundedCap(url,{timeoutMs:timeout,maxBytes:1048576,headers:{'User-Agent':UA,Accept:'application/rss+xml,application/xml,text/xml'}});
      if(!r.ok){last=Error('HTTP '+r.status);if(r.status<500&&r.status!==429){last.noRetry=true;throw last;}}else return body;
    } catch (e) { last = e; if (e.noRetry) throw e; }
    if (attempt + 1 < attempts) await new Promise((resolve) => setTimeout(resolve, 350));
  }
  throw last || new Error('official weather source unavailable');
}
async function loadCapItem(item){
 if(!officialCapUrl(item.link))throw Error('unapproved CAP document origin');
 const old=CAP_CACHE.get(item.link);let url=item.link,response,body;
 const headers={'User-Agent':UA,Accept:'application/xml,text/xml'};
 if(old?.etag)headers['If-None-Match']=old.etag;if(old?.modified)headers['If-Modified-Since']=old.modified;
 for(let redirects=0;redirects<=2;redirects++){
  const result=await fetchBoundedCap(url,{headers,redirect:'manual',timeoutMs:30000,maxBytes:262144});response=result.response;body=result.text;
  if([301,302,303,307,308].includes(response.status)){const next=new URL(response.headers?.get('location')||'',url).href;if(!officialCapUrl(next)||redirects===2)throw Error('unapproved CAP redirect');url=next;continue;}break;
 }
 let xml;if(response.status===304){if(!old?.xml)throw Error('304 without cached CAP');xml=old.xml;}else{if(!response.ok)throw Error('CAP HTTP '+response.status);xml=body;}
 const envelope=parseCapEnvelope(xml,item);const warning=parseOfficialCapAlert(xml,item);
 if(!capKey(envelope)&&envelope.msgType!=='Alert')throw Error('invalid lifecycle identity');
 envelope.fetchedAt=Date.now();const entry={xml,envelope,warning,source:item,fetchedAt:Date.now(),etag:response.headers?.get('etag')||(response.status===304?old?.etag:null)||null,modified:response.headers?.get('last-modified')||(response.status===304?old?.modified:null)||null};
 CAP_CACHE.set(item.link,entry);if(warning)FIRST_SEEN.set(warning,Date.now());return entry;
}
function reconciledWarnings(){
 const entries=[...CAP_CACHE.values()];for(const [key,until]of CAP_SUPPRESSED)if(until<=Date.now()){advanceSafetyFloor();CAP_SUPPRESSED.delete(key);}
 const lifecycle=reconcileCapMessages(entries.map(x=>x.envelope),{suppressed:[...CAP_SUPPRESSED.keys()]});
 for(const key of lifecycle.suppressed){const original=entries.find(x=>capKey(x.envelope)===key);if(!CAP_SUPPRESSED.has(key))CAP_SUPPRESSED.set(key,Math.max(Date.now()+RETAIN_MS,(Date.parse(original?.warning?.expires_at)||0)+86400_000));}
 if(CAP_SUPPRESSED.size>512){advanceSafetyFloor();const sorted=[...CAP_SUPPRESSED].sort((a,b)=>a[1]-b[1]);for(const [key]of sorted.slice(0,CAP_SUPPRESSED.size-512))CAP_SUPPRESSED.delete(key);}
 cache.lifecycleErrors=lifecycle.diagnostics.length+entries.filter(x=>!capKey(x.envelope)||!x.envelope.scope||!['Alert','Update','Cancel','Ack','Error'].includes(x.envelope.msgType)||!['Actual','Exercise','System','Test','Draft'].includes(x.envelope.status)).length;
 cache.floorOmissions=lifecycle.active.filter(x=>Date.parse(x.sent)<=safetyFloor).length;
 const active=new Set(lifecycle.active.filter(x=>Date.parse(x.sent)>safetyFloor).map(capKey));
 if(cache.lifecycleErrors)return [];
 return entries.filter(x=>x.warning&&capKey(x.envelope)&&active.has(capKey(x.envelope))&&!entries.some(y=>y!==x&&capKey(y.envelope)===capKey(x.envelope)&&y.fetchedAt>x.fetchedAt)).map(x=>x.warning);
}
function orderedWarnings(list) {
  const now = Date.now();
  return list.filter((x) => Number.isFinite(Date.parse(x.expires_at || '')) ? Date.parse(x.expires_at) > now : now - (Date.parse(x.at || '') || FIRST_SEEN.get(x) || 0) <= 48 * 60 * 60_000)
    .filter((x, i, a) => a.findIndex((y) => y.id === x.id) === i)
    .sort((a, b) => (b.level || 1) - (a.level || 1) || (Date.parse(a.onset || '') || Infinity) - (Date.parse(b.onset || '') || Infinity) || (b.at || '').localeCompare(a.at || ''));
}
const liveCachedWarnings = () => publicationBlocked?[]:orderedWarnings(cache.warnings);
export async function officialWeatherWarnings({ force = false, waitMs = 0 } = {}) {
  if(persistence?.ready&&!persistence.ready())return liveCachedWarnings();
  restoreCapCache();
  if(!cache.warnings.length&&CAP_CACHE.size)cache.warnings=orderedWarnings(reconciledWarnings());
  if (!force && cache.errAt && Date.now() - cache.errAt < ERROR_RETRY_TTL) return liveCachedWarnings();
  if (!force && cache.at && Date.now() - cache.at < TTL) return liveCachedWarnings();
  if (!cache.busy) {
    cache.busy = (async () => {
      cache.attemptAt = Date.now();
      // Previous valid envelopes remain in CAP_CACHE on transient failures.
      cache.feedItems = 0; cache.candidates = 0; cache.parsed = 0; cache.settled = 0; cache.itemErrors = 0;
      const xml = await get(CAP_FEED_URL, 12_000);
      const cutoff = Date.now() - 7 * 86_400_000;
      const items = feedItems(xml);
      cache.feedItems = items.length;
      const candidates = items.filter((x) => officialCapUrl(x.link)
        && (!Date.parse(x.pubDate) || Date.parse(x.pubDate) >= cutoff))
        .sort((a, b) => (Date.parse(b.pubDate) || 0) - (Date.parse(a.pubDate) || 0)).slice(0, 8);
      cache.candidates = candidates.length;
      const parsed = [];
      for (const item of candidates) {
        try { const entry = await loadCapItem(item); if (entry.warning) parsed.push(entry.warning); }
        catch (e) { cache.itemErrors += 1; cache.err = e.message; }
        cache.settled += 1;
        const current = orderedWarnings(parsed);
        cache.parsed = current.length;
        // Commit only after the complete pass; never replace a valid cache with partial results.
      }
      // Keep lifecycle envelopes beyond feed disappearance and across partial failures.
      // Reconcile before projection, so old warnings cannot revive after Cancel.
      for(const [url,entry]of CAP_CACHE)if(Date.now()-entry.fetchedAt>=RETAIN_MS){advanceSafetyFloor();CAP_CACHE.delete(url);}
      if(CAP_CACHE.size>32){advanceSafetyFloor();const sorted=[...CAP_CACHE].sort((a,b)=>a[1].fetchedAt-b[1].fetchedAt);for(const [url]of sorted.slice(0,CAP_CACHE.size-32))CAP_CACHE.delete(url);}
      const nextWarnings=orderedWarnings(reconciledWarnings());
      const nextBlocked=cache.itemErrors>0;publicationBlocked=true;
      await saveCapCache(nextBlocked);
      cache.warnings=nextWarnings;publicationBlocked=nextBlocked;
      if (cache.itemErrors) { cache.failureAt = Date.now(); cache.errAt = Date.now(); cache.at = Date.now() - TTL; if (!cache.err) cache.err = `${cache.itemErrors} CAP document(s) could not be read`; }
      else { cache.successAt = Date.now(); cache.at = Date.now(); cache.errAt = 0; cache.err = ''; }
      return liveCachedWarnings();
    })().catch((e) => { publicationBlocked=true;cache.failureAt = Date.now(); cache.err = e.message; cache.errAt = Date.now(); cache.at = Date.now() - TTL; return liveCachedWarnings(); }).finally(() => { cache.busy = null; });
  }
  if (!waitMs) return liveCachedWarnings();
  let timer;
  try { return await Promise.race([cache.busy, new Promise((resolve) => { timer = setTimeout(() => resolve(liveCachedWarnings()), waitMs); })]); }
  finally { clearTimeout(timer); }
}
// The last time a document was actually fetched from the official source. A process restart clears cache.successAt but
// the restored CAP cache still carries each document's fetchedAt, so a display can stay truthful across deploys.
let persistedSuccessAt = 0; // last successful feed pass, kept in the saved cache so a restart does not erase it for display
const restoredFetchedAt = () => { let max = persistedSuccessAt; for (const e of CAP_CACHE.values()) if (Number(e?.fetchedAt) > max) max = Number(e.fetchedAt); return max || null; };
export async function officialWeatherMeta() {
  return { ...DAILY_META, alertsUrl: CAP_FEED_URL, fetchedAt: cache.metaAt, lastSuccessAt: cache.successAt || persistedSuccessAt || restoredFetchedAt(), availability:officialWarningAvailability(officialWeatherDebug()) };
}
export const officialWeatherDebug = () => ({
  persistenceReady:!persistence?.ready||persistence.ready(),floorOmissions:cache.floorOmissions||0,
  attemptAt: cache.attemptAt || null, successAt: cache.successAt || null, failureAt: cache.failureAt || null,
  fetching: Boolean(cache.busy), stale: !cache.successAt || Date.now() - cache.successAt >= TTL,
  lifecycle: 'exact-reference-reconciliation', sameUrlDocumentRevalidation: true, cancellationReconciliation: true, lifecycleErrors:cache.lifecycleErrors||0,safetyFloor:new Date(safetyFloor).toISOString(),publicationBlocked,
  health: cache.errAt ? (cache.itemErrors ? 'partial' : 'feed-failed') : !cache.successAt ? 'unverified' : Date.now() - cache.successAt >= TTL ? 'stale' : !cache.feedItems || !cache.candidates ? 'ok-empty' : cache.lifecycleErrors ? 'lifecycle-partial' : 'ok',
  ttlMs: TTL, warningsAt: cache.at || null, warnings: liveCachedWarnings().length, feedItems: cache.feedItems, candidates: cache.candidates, settled: cache.settled, parsed: cache.parsed, itemErrors: cache.itemErrors, metaAt: cache.metaAt || null, retryAfter: cache.errAt ? new Date(cache.errAt + ERROR_RETRY_TTL).toISOString() : null, err: cache.err || '' });
