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
const TITLES='(?:اللواء|العميد|العقيد|المقدم|الرائد|النقيب|الفريق|المشير|الشيخ|الدكتور|الاستاذ|الحاج|المهندس|السيد|الشهيد|المرحوم|الفقيد)';
function personNameOnly(text,escaped){
 const occ=new RegExp('(?:^|[^\\p{L}])(?:ال)?'+escaped+'(?=$|[^\\p{L}])','gu');
 if(!occ.test(text))return false;
 const person=new RegExp(TITLES+'(?: [^\\s.!؟،؛]+){1,2} (?:ال)?'+escaped+'(?=$|[^\\p{L}])','gu');
 const rest=text.replace(person,' ');
 return rest!==text&&!new RegExp('(?:^|[^\\p{L}])(?:ال)?'+escaped+'(?=$|[^\\p{L}])','u').test(rest);
}
// «قنوات اتصال» (contact channels) is not the Damascus quarter «القنوات».
function commonNounOnly(text,escaped){
 escaped=escaped.replace(/^ال/u,'');
 const occ=new RegExp('(?:^|[^\\p{L}])(?:ال)?'+escaped+'(?=$|[^\\p{L}])','u');
 if(!occ.test(text))return false;
 const phrase=/(?:فتح )?قنوات (?:اتصال|تواصل|دبلوماسيه|حوار|تنسيق|رسميه)/gu;
 // «إدارة مكافحة المخدرات» / «الإدارة الذاتية»: the word «الإدارة» is an office, not the Rif Dimashq locality (post 1893),
 // unless the text introduces it as a place (بلدة / قرية / منطقة / حي الإدارة).
 const office=/(?<!(?:بلده|قريه|منطقه|حي) )(?<![\p{L}])(?:ال)?اداره(?![\p{L}])/gu;
 // «ساحة الجندي المجهول» / «الساحة»: a square or yard is a generic noun, not the locality «الساحة» (post 1907), unless introduced as a place.
 const yard=/(?<!(?:بلده|قريه|منطقه|حي) )(?<![\p{L}])(?:ال)?ساحه(?![\p{L}])/gu;
 const rest=(escaped==='اداره'?text.replace(office,' '):escaped==='ساحه'?text.replace(yard,' '):text).replace(phrase,' ');
 return rest!==text&&!occ.test(rest);
}
// A foreign capital/city name that is also a Syrian village (الدوحة in Latakia) is not the place when the text carries no Syrian
// anchor (post 1861: "Doha Forum 2026" pinned to Doha village, Latakia). Applies to every type, political included.
const FOREIGN_CITIES=['الدوحة','الرياض','جدة','مسقط','المنامة','الكويت','ابوظبي','دبي','عمان','القاهرة','بغداد','طهران','انقره','اسطنبول','باريس','جنيف','بروكسل','برلين','لندن','موسكو','واشنطن','نيويورك','مدريد','روما','فيينا','اوسلو'];
const SYRIA_ANCHORS=['سوريا','سورية','دمشق','حلب','حمص','حماه','اللاذقيه','طرطوس','ادلب','درعا','السويداء','القنيطره','دير الزور','الرقه','الحسكه','ريف','قريه','بلده','محافظه'];
export function foreignCityPlaceDraft(d){
 const loc=d?.loc||d?.place||d?.location;const raw=N(loc?.name_ar||'');if(!raw)return false;
 const name=raw.replace(/^ال/u,'');
 if(!FOREIGN_CITIES.some(c=>N(c).replace(/^ال/u,'')===name))return false;
 const text=N(d.sourceText||d.meta?.sourceText||d.details||d.description||d.headline||'');
 return !SYRIA_ANCHORS.some(a=>text.includes(N(a)));
}
// A claim about a place outside the pinned city is not an incident at the pin (post 1869: Israeli army on gunmen in the Golan,
// pinned on Damascus because Damascus appeared as a diplomatic actor). Golan text needs a Quneitra pin; claims about other
// countries' territory (south Lebanon, Gaza, West Bank, Galilee) never get a Syrian pin.
const OUTSIDE_MARKERS=[{m:['الجولان'],gov:'القنيطره'},{m:['جنوب لبنان','قطاع غزه','الضفه الغربيه','الجليل'],gov:null}];
export function outsidePinClaimDraft(d){
 const loc=d?.loc||d?.place||d?.location;if(!loc||!(loc.name_ar||loc.governorate_ar))return false;
 const text=N(d.sourceText||d.meta?.sourceText||d.details||d.description||d.headline||'');
 const gov=N(loc.governorate_ar||'');
 return OUTSIDE_MARKERS.some(o=>o.m.some(w=>text.includes(N(w)))&&(o.gov===null||gov!==N(o.gov)));
}
// A statement made at a forum/conference/summit in a foreign city (post 1880: al-Sharaa at the Doha Forum, pinned on Damascus
// because the text names Damascus) is not a Syrian field event and takes no Syrian pin.
const EVENT_WORDS=['منتدى','مؤتمر','قمة','ندوة','هامش'];
export function abroadStatementDraft(d){
 const loc=d?.loc||d?.place||d?.location;if(!loc||!(loc.name_ar||loc.governorate_ar))return false;
 if(FOREIGN_CITIES.some(c=>N(c).replace(/^ال/u,'')===N(loc.name_ar||'').replace(/^ال/u,'')))return false; // foreignCityPlaceDraft owns that
 const text=' '+N(d.sourceText||d.meta?.sourceText||d.details||d.description||d.headline||'')+' ';
 if(!EVENT_WORDS.some(w=>text.includes(N(w))))return false;
 return FOREIGN_CITIES.some(c=>{const n=N(c);return text.includes(' '+n+' ')||text.includes(' ب'+n+' ')||text.includes(' ال'+n.replace(/^ال/u,'')+' ');});
}
// Posts 1880/1884: the president's 1974-agreement / Israeli-withdrawal speech was said in Doha, but "تمسك دمشق" (Damascus as the
// government) pinned it on Damascus. A leader's statement on these topics gets a Damascus pin only when the text itself says it
// was said in Damascus (في دمشق / بدمشق / قصر ...). Damascus as a metonym for the state is not a venue.
const SPEECH_TOPIC=['1974','انسحاب اسرائيل','الانسحاب الاسرائيل','انسحاب القوات الاسرائيل','فض الاشتباك','التوغل الاسرائيل'];
const SPEECH_CUES=['يؤكد','اكد','قال','صرح','يصرح','كلمه','خطاب','تصريح','يشدد','شدد'];
const LEADER_CUES=['الرئيس','الشرع','وزير الخارجيه','الشيباني'];
export function unvenuedStatementDraft(d){
 const loc=d?.loc||d?.place||d?.location;if(!loc||!/دمشق/.test(loc.name_ar||loc.governorate_ar||''))return false;
 const text=' '+N(d.sourceText||d.meta?.sourceText||d.details||d.description||d.headline||'')+' ';
 if(!SPEECH_TOPIC.some(w=>text.includes(N(w)))||!SPEECH_CUES.some(w=>text.includes(N(w)))||!LEADER_CUES.some(w=>text.includes(N(w))))return false;
 return !/(?:في|ب|من|داخل|امام)\s?(?:ال)?(?:عاصمه\s)?دمشق|قصر|وزاره/.test(text);
}
export const OUTSIDE_PIN_REASON='claim-outside-pinned-place';
export const FOREIGN_CITY_REASON='foreign-city-not-syrian-place';
export function roadOnlyLocalityDraft(d){
 if(foreignCityPlaceDraft(d)||outsidePinClaimDraft(d)||abroadStatementDraft(d)||unvenuedStatementDraft(d))return true;
 if(!d?.type||['road','political','air_movement','civil_plane','weather'].includes(d.type))return false;
 const loc=d.loc||d.place||d.location;const name=N(loc?.name_ar||'');if(!name)return false;
 const text=N(d.sourceText||d.meta?.sourceText||d.details||d.description||d.headline||'');
 const escaped=name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
 // A locality whose name occurs only as part of a person's name (rank/title + given name + surname, e.g. «اللواء محمد السعود») is not the incident place (post 1830).
 if(personNameOnly(text,escaped))return true;
 if(commonNounOnly(text,escaped))return true;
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
