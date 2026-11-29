import crypto from'node:crypto';import{governorates,locationFrom}from'./places.js';import{newsIncidentLocations}from'./news-incident-location.js';
export const WEATHER1675_ID='3c716163-d1a0-49c9-a2a5-92da37c089fb';
export const WEATHER1675_BODY_HASH='c23995e27d6de26a379d8bf2da4c0baa5a49683e8c42dbdd3ed8a82874b6fc07';
export function weather1675Candidate(a,d){
 if(!a||a.id!==WEATHER1675_ID||a.channel_message_id!==1675||a.type!=='weather'||a.channel_delivery?.status!=='confirmed'||a.timestamp!=='2026-11-29T03:49:20.152Z'||crypto.createHash('sha256').update(a.description||'').digest('hex')!==WEATHER1675_BODY_HASH||!d||d.id!=='69b805d226'||!['editing','published'].includes(d.status)||!d.srcs?.some(x=>x.url==='https://t.me/ZAMANALWSLnews/17557')||(d.postId&&d.postId!==1675)||(d.alertId&&d.alertId!==a.id))return null;
 const all=governorates.map(g=>locationFrom({govCode:g.code}));const main=all.find(l=>l.governorate==='13');
 const source=d.sourceText||a.description;const extra=newsIncidentLocations(source,main,all.filter(l=>l.governorate!=='13'),{type:'weather'}).extra;
 if(extra.length!==13)return null;
 return {...a,title:'تحذير جوي متعدد المخاطر — مناطق سورية متعددة',title_en:'Multi-hazard weather warning — Multiple Syrian regions',place:main,extra,areas:[main,...extra].map(x=>x.name_ar),meta:{...a.meta,channelTitle:'تحذير جوي متعدد المناطق',weatherScope:'source-listed-multiple-regions'},zones:null};
}
export async function bindWeather1675({store,editExisting,now=Date.now()}){
 const key='weather-1675-area-and-terminal-binding';const marker=store.state.maint?.[key];if(marker)return {skipped:true,state:marker.state};
 if(store._backupWritesPaused||!store._sweepsStarted||!store.backup)return {skipped:true,reason:'backup-not-ready'};
 const a=store.getAlert(WEATHER1675_ID),d=store.state.news?.drafts?.['69b805d226'];const candidate=weather1675Candidate(a,d);if(!candidate)return {skipped:true,reason:'exact-published-revision-guard'};
 (store.state.maint||={})[key]={at:now,state:'claimed'};
 const durable=async()=>{store.persist();try{return !!await store.flushBackup(true);}catch{return false;}};
 // Actual confirmed published IDs advance the original edit record, never release it.
 d.status='published';d.alertId=a.id;d.postId=1675;d.nativeReview={at:now,result:'published'};d.approvedAt=a.timestamp;delete d.editorialHold;delete d.editorialHoldReason;
 d.reconciliation={at:now,result:'confirmed-edited-preview-publication',alertId:a.id,postId:1675};
 if(!await durable())return {ok:false,state:'binding-backup-unverified'};
 try{await editExisting(candidate);}catch{store.state.maint[key].state='channel-edit-unverified';await durable();return {ok:false,state:'channel-edit-unverified'};}
 // Same alert/post and original expiry, no send, deletion, map-lifetime change or new notification.
 store.updateAlert(a.id,{title:candidate.title,title_en:candidate.title_en,place:candidate.place,extra:candidate.extra,areas:candidate.areas,meta:candidate.meta,zones:null});
 store.state.maint[key].state='done';const saved=await durable();return {ok:saved,state:saved?'done':'final-backup-unverified',alertId:a.id,postId:1675,areas:candidate.areas.length};
}
