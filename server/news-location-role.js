import {normalizeArabic as N} from './places.js';
// Presence of a place name is not evidence of its role in an event.
export function isAccidentReceptionReport(text,{type}={}){
 if(type!=='accident')return false;
 const s=N(String(text||''));
 return /(?:مشفي|مستشفي|مستشفى|مشفى)/u.test(s)&&/(?:استقبال|يستقبل|استقبل|استقبلت|استقبلنا|نقل|اسعاف)/u.test(s)&&/(?:مصاب|جرحي|جريح|اصاب)/u.test(s)&&/(?:حادث|انقلاب|تدهور|تصادم|حافل)/u.test(s);
}
export function accidentReceptionDraft(d){return isAccidentReceptionReport(d?.sourceText||d?.meta?.sourceText||d?.body||d?.details||d?.description||d?.headline,{type:d?.type});}
export const RECEPTION_LOCATION_REASON='medical-reception-not-incident-location';
