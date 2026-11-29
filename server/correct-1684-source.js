import fs from'node:fs';import crypto from'node:crypto';import{approvedCorrectionFingerprint}from'./approved-public-correction.js';
const copy=JSON.parse(fs.readFileSync(new URL('../data/repairs/1684-source-correction.json',import.meta.url)));const id=copy.alert_id,key='1684-source-and-location-correction';
export async function correct1684Source({store,backupEnabled}){
 if(!store.backup||!backupEnabled||store._backupWritesPaused)return{skipped:true,reason:'backup-not-ready'};
 if(store.state.maint?.[key]?.state==='done')return{state:'done'};
 const a=store.getAlert(id),d=store.state.news?.drafts?.['7ff09063e7'];
 if(!a||a.channel_message_id!==1684||a.timestamp!=='2026-11-29T10:03:43.280Z'||d?.alertId!==id||d.postId!==1684||!a.meta?.newsSources?.some(s=>s.url===copy.source_url)||!d.srcs?.some(s=>s.url===copy.source_url))return{skipped:true,reason:'exact-source-conflict'};
 if(a.description!=='انفجار في محولات سد منبج فجر اليوم أدى إلى عطل في السد وانقطاع الكهرباء عن المدينة وريفها.' && a.description!==copy.description_ar)return{skipped:true,reason:'revision-conflict'};
 const before=structuredClone(a),place={scope:'country',name_ar:'منبج وريفها، منطقة انقطاع الكهرباء',name_en:'Manbij and countryside, reported outage area',governorate:'09',governorate_ar:'حلب',governorate_en:'Aleppo'};
 const patch={title:copy.title_ar,title_en:copy.title_en,description:copy.description_ar,description_en:copy.description_en,location:null,place,scope:'country',extra:[],areas:['منبج وريفها'],zones:[],meta:{...a.meta,locationUnverified:true,affectedArea:{name_ar:'منبج وريفها',name_en:'Manbij and countryside'},sourceCorrection1684:{at:Date.now(),source:copy.source_url,prior:{description:a.description,description_en:a.description_en,location:a.location,place:a.place},channelEditRequired:true}}};
 const candidate={...a,...patch};candidate.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(candidate)};
 Object.assign(a,candidate);delete a.body;d.headline=copy.title_ar;d.body=copy.description_ar;d.loc=place;d.extra=[];d.editorialUpdates=[...(d.editorialUpdates||[]),{at:Date.now(),kind:'source-location-correction',postId:1684}];
 const cached=store.state.news.alerts?.find(x=>x.id===id);if(cached){cached.headline=copy.title_ar+' '+copy.description_ar;cached.where=place.name_ar;cached.geo={pts:[],dists:[],govs:[],none:true,coarse:false};}
 // Preserve historical original in a private correction audit; avoid a fresh publication or channel write.
 (store.state.maint||={})[key]={state:'done',at:Date.now(),post:1684,id,beforeHash:crypto.createHash('sha256').update(JSON.stringify(before)).digest('hex'),channelEditRequired:true};
 store.updateAlert(id,patch);store.persist();return{state:await store.flushBackup(true)?'done':'backup-unverified',id,post:1684,channelEditRequired:true};
}
