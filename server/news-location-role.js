import {normalizeArabic as N} from './places.js';
// Presence of a place name is not evidence of its role in an event.
export function isAccidentReceptionReport(text,{type}={}){
 if(type!=='accident')return false;
 const s=N(String(text||''));
 // A separate explicit new collision takes precedence over follow-up cues.
 if(/(?:وقع|وقوع|حدوث|شهد) (?:حادث|تصادم|انقلاب)/u.test(s)&&!/(?:مصابي|مصابين|جرحي) (?:حادث|انقلاب)/u.test(s))return false;
 const transfer=/(?:نقل|اجلاء|ترحيل)/u.test(s)&&/(?:مصاب|جرحي|جريح|اصاب)/u.test(s)&&/(?:حادث|حافل)/u.test(s)&&/(?:منفذ|معبر)/u.test(s);
 if(transfer)return true;
 const resumed=/(?:عوده|استئناف) حركه السير/u.test(s)&&/(?:ازاله|رفع)/u.test(s)&&/(?:اجزاء|انقاض|جسر)/u.test(s);
 if(resumed)return true;
 return /(?:مشفي|مستشفي|مستشفى|مشفى)/u.test(s)&&/(?:استقبال|يستقبل|استقبل|استقبلت|استقبلنا|نقل|اسعاف)/u.test(s)&&/(?:مصاب|جرحي|جريح|اصاب)/u.test(s)&&/(?:حادث|انقلاب|تدهور|تصادم|حافل)/u.test(s);
}
export function accidentReceptionDraft(d){return isAccidentReceptionReport(d?.sourceText||d?.meta?.sourceText||d?.body||d?.details||d?.description||d?.headline,{type:d?.type});}
export const RECEPTION_LOCATION_REASON='medical-reception-not-incident-location';

// A road named after a city is not a point inside that city. Hold only when
// that selected locality occurs solely in a road label, without a separate occurrence.
export function roadOnlyLocalityDraft(d){
 if(!d?.type||['road','political','air_movement','civil_plane','weather'].includes(d.type))return false;
 const loc=d.loc||d.place||d.location;const name=N(loc?.name_ar||'');if(!name)return false;
 const text=N(d.sourceText||d.meta?.sourceText||d.details||d.description||d.headline||'');
 const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 const road=new RegExp('(?:طريق|اوتوستراد) '+escaped+'(?=$|[^\\p{L}])','gu');
 const roadSpan=/(?:الطريق|طريق|اوتوستراد)(?: الدولي| السريع)?(?: الواصل)?(?: ما)? بين [^.!؟\n،؛]+? و[^\s.!؟،؛]+/gu;
 const spans=[...text.matchAll(roadSpan)].map(m=>m[0]);
 const withoutSpans=text.replace(roadSpan,' ');
 if(spans.some(s=>s.includes(name))&&!withoutSpans.includes(name))return true;
 const rest=text.replace(road,' ');return rest!==text&&!rest.includes(name);
}
export const ROAD_ONLY_LOCATION_REASON='road-label-not-incident-point';

export function sourceSignatureOrFabricatedKidnapping(d){
 const text=String(d?.sourceText||d?.meta?.sourceText||d?.description||'');
 const body=text.replace(/(?:^|\n)\s*مراسل الشرقية(?: الرسمي)?[^\n]*$/u,'');
 const name=(d?.loc||d?.place||d?.location)?.name_ar;
 if(name==='الشرقية'&&body!==text&&!N(body).includes(N(name)))return true;
 return d?.type==='kidnapping'&&/(?:تلفيق|مفبرك)/u.test(text)&&/(?:بلاغ|اختطاف)/u.test(text);
}
