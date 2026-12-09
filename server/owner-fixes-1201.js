import { stripScraperJunk, trimDanglingTail } from './scraper-junk.js';
// Owner-directed channel clean-up of 2026-12-01 (relayed by the operator, not by repo text):
// 1) false "التقدم" locality on the ambassadors' credentials post -> city-level Damascus,
// 2) duplicate channel posts removed once one post per story is kept.
// Each step is guarded by exact post number + content, idempotent through store.state.maint.
import {rememberDeletedContent} from './deleted-content.js';
import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
import {locationFrom,selectedAlertZones,getPlace,getDist,getGov} from './places.js';
const DAMASCUS_CITY=170654;
const byPost=(store,n)=>store.state.alerts.find(a=>a.channel_message_id===n);
const draftOf=(store,n)=>Object.values(store.state.news?.drafts||{}).find(d=>d?.postId===n);
export function damascusCandidate(a,{post,needle}){
 if(!a||a.channel_message_id!==post||a.type!=='political'||a.source!=='news')return null;
 if(!JSON.stringify([a.location,a.place,a.title]).includes('التقدم'))return null;
 if(!String(a.meta?.sourceText||a.description||'').includes(needle))return null;
 const loc=locationFrom({placeId:DAMASCUS_CITY});if(!loc)return null;
 const b=structuredClone(a);b.location=loc;b.extra=[];b.scope='place';
 b.place={scope:'place',place_id:DAMASCUS_CITY,name_ar:'دمشق',name_en:'Damascus',district_ar:'دمشق',district_en:'Damascus',governorate_ar:'دمشق',governorate_en:'Damascus',governorate:'13',short_ar:'دمشق',short_en:'Damascus'};
 for(const k of ['title']) if(typeof b[k]==='string') b[k]=b[k].replace('التقدم','دمشق');
 if(typeof b.title_en==='string') b.title_en=b.title_en.replace(/Taqaddum|Al-Taqaddum|At Taqaddum/g,'Damascus');
 b.zones=selectedAlertZones(b);
 b.meta={...b.meta,localityCorrection20261201:{from:'التقدم',to:'دمشق',reason:'verb in source matched a neighborhood name; source names the People\'s Palace in Damascus only'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};
 return b;
}
export async function correctDamascusLocality({store,api,channel,render,caption,keyboard,post,needle}){
 const key=`locality-${post}-damascus`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=byPost(store,post),b=damascusCandidate(a,{post,needle});if(!b)return{state:'guard-conflict',post};
 const d=draftOf(store,post);
 const png=await render(b),before=structuredClone(a);
 store.updateAlert(a.id,{title:b.title,title_en:b.title_en,location:b.location,extra:[],scope:b.scope,place:b.place,zones:b.zones,meta:b.meta});
 if(d){d.loc=structuredClone(b.location);d.extra=[];d.locationCorrection={at:Date.now(),kind:'verb-not-place',post};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
  const r=await api.editMessageMedia(channel,post,InputMediaBuilder.photo(new InputFile(png,`red-alert-syria-${post}-damascus.png`),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
  if(r?.message_id!==post)throw Error('media result unverified');
  store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post};}
}
/** Remove one duplicate channel post; the kept post must exist and both must contain the same marker text. */
export async function removeDuplicatePost({store,api,channel,post,keep,marker}){
 const key=`duplicate-${post}-of-${keep}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 const prior=store.state.maint?.[key];if(prior?.state==='done')return{state:'done'};
 const a=byPost(store,post),k=byPost(store,keep),d=draftOf(store,post),kd=draftOf(store,keep);
 const has=x=>marker.every(m=>String(x?.meta?.sourceText||x?.description||'').includes(m));
 if(!a||!k||!d||!kd||d.status!=='published'||kd.status!=='published'||!has(a)||!has(k))return{state:'exact-pair-conflict',post,keep};
 const durable=async()=>{store.persist();return !!await store.flushBackup(true);};
 const m=(store.state.maint||={})[key]||={state:'claimed',at:Date.now(),keep:k.id,removed:a.id,post};
 d.status='duplicate';d.duplicateOf=kd.id;d.duplicateMarkedAt||=Date.now();d.undone||=Date.now();d.editorialDuplicateReason='owner-ordered-duplicate-removal-same-story';d.dayAutoAt=null;
 if(!await durable())return{state:'claim-backup-unverified'};
 try{if(await api.deleteMessage(channel,post)!==true)return{state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return{state:'channel-deletion-unverified'};}
 m.channelDeletedAt=Date.now();store.deleteAlert(a.id);
 store.state.news.alerts=(store.state.news.alerts||[]).filter(x=>x.id!==a.id);
 m.state='done';return{state:await durable()?'done':'final-backup-unverified',post,keep};
}

// Owner standing order (2026-12-01): a published post whose category is wrong/doubtful is deleted directly.
// Guarded like removeDuplicatePost: exact post number, the stored text must carry every marker, the draft must be
// recorded as published, the claim is saved to backup before the channel delete, then the alert is removed.
export async function removeWrongCategoryPost({store,api,channel,post,marker,reason='wrong-category'}){
 const key=`owner-delete-${post}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 const prior=store.state.maint?.[key];if(prior?.state==='done')return{state:'done'};
 const a=byPost(store,post),d=draftOf(store,post);
 const has=x=>marker.every(m=>String(x?.meta?.sourceText||x?.description||'').includes(m));
 if(!a||!d||d.status!=='published'||!has(a))return{state:'exact-post-conflict',post};
 const durable=async()=>{store.persist();return !!await store.flushBackup(true);};
 const m=(store.state.maint||={})[key]||={state:'claimed',at:Date.now(),removed:a.id,post};
 d.status='deleted';d.deletedAt=Date.now();d.deleteReason=`owner-policy-2026-12-01:${reason}`;d.undone||=Date.now();d.dayAutoAt=null;
 if(!await durable())return{state:'claim-backup-unverified'};
 try{if(await api.deleteMessage(channel,post)!==true)return{state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return{state:'channel-deletion-unverified'};}
 m.channelDeletedAt=Date.now();rememberDeletedContent(store,a?.meta?.sourceText||a?.description,post);store.deleteAlert(a.id);
 store.state.news.alerts=(store.state.news.alerts||[]).filter(x=>x.id!==a.id);
 m.state='done';return{state:await durable()?'done':'final-backup-unverified',post};
}

/** Live posts whose text carries scraper junk (show-more tail, outlet or social footer). Cleans the stored text and edits the caption. */
export async function cleanScraperJunkPosts({store,api,channel,caption,keyboard,limit=5}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 const hits=(store.state.alerts||[]).filter(a=>a?.source==='news'&&a.channel_message_id&&a.description&&stripScraperJunk(a.description)!==a.description
  &&!store.state.maint?.[`junk-clean-${a.channel_message_id}`]).slice(0,limit);
 const out={};
 for(const a of hits){
  const post=a.channel_message_id,key=`junk-clean-${post}`;
  const cleaned=stripScraperJunk(a.description);
  if(cleaned.length<20){out[post]='skipped-too-short';continue;}
  const m=(store.state.maint||={})[key]={state:'claimed',at:Date.now(),post,before:a.description};
  store.updateAlert(a.id,{description:cleaned});store.persist();
  if(!await store.flushBackup(true)){out[post]='backup-unverified';continue;}
  try{
   const b=store.getAlert(a.id);
   const r=await api.editMessageCaption(channel,post,{caption:caption(b),parse_mode:'HTML',reply_markup:keyboard(b)});
   if(r!==true&&r?.message_id!==post)throw Error('edit unverified');
   m.state='done';store.persist();out[post]=await store.flushBackup(true)?'done':'final-backup-unverified';
  }catch(e){
   if(/not modified/i.test(String(e.description||e.message))){m.state='done';store.persist();await store.flushBackup(true);out[post]='done';}
   else{m.state='edit-unverified';m.error=String(e.description||e.message).slice(0,120);store.persist();await store.flushBackup(true);out[post]='edit-unverified';}
  }
 }
 return out;
}

/** Post 1786: the generic word "المحافظة" matched a village of that name in Hama; the story is in Hama city. Also repairs a stray Hebrew letter in the text. */
const HAMA_CITY=170017,GENERIC_PLACE_ID=8181841;
export function hamaCandidate(a,{post}){
 if(!a||a.channel_message_id!==post||a.source!=='news')return null;
 const blob=JSON.stringify([a.location,a.place,a.extra]);
 if(!blob.includes(String(GENERIC_PLACE_ID))&&!/"name_ar":"المحافظة"/.test(blob))return null;
 const loc=locationFrom({placeId:HAMA_CITY});if(!loc)return null;
 const b=structuredClone(a);b.location=loc;b.extra=[];b.scope='place';
 b.place={scope:'place',place_id:HAMA_CITY,name_ar:'حماة',name_en:'Hama',district_ar:'حماة',district_en:'Hama',governorate_ar:'حماة',governorate_en:'Hama',governorate:'10',short_ar:'حماة',short_en:'Hama'};
 for(const k of ['title','description']) if(typeof b[k]==='string') b[k]=stripScraperJunk(b[k]);
 b.title=String(b.title||'').replace(/\s*[—–-]\s*(?:ال)?محافظة\s*$/u,'').trim();
 b.zones=selectedAlertZones(b);
 b.meta={...b.meta,localityCorrection20261202:{from:'المحافظة',to:'حماة',reason:'generic word "governorate" matched a village; source says Hama city'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};
 return b;
}
export async function correctHamaCity({store,api,channel,render,caption,keyboard,post}){
 const key=`locality-${post}-hama`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=byPost(store,post),b=hamaCandidate(a,{post});if(!b)return{state:'guard-conflict',post};
 const d=draftOf(store,post);
 const png=await render(b),before=structuredClone(a);
 store.updateAlert(a.id,{title:b.title,description:b.description,location:b.location,extra:[],scope:b.scope,place:b.place,zones:b.zones,meta:b.meta});
 if(d){d.loc=structuredClone(b.location);d.extra=[];d.locationCorrection={at:Date.now(),kind:'generic-word-not-place',post};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
  const r=await api.editMessageMedia(channel,post,InputMediaBuilder.photo(new InputFile(png,`red-alert-syria-${post}-hama.png`),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
  if(r?.message_id!==post)throw Error('media result unverified');
  store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post};}
}

/** 1786 follow-up: the stored title still ended with the wrong place word ("مظاهرة — المحافظة"); the channel shows the category only. */
export async function correctTitleTail({store,api,channel,caption,keyboard,post,tail=/\s*[—–-]\s*(?:ال)?محافظة\s*$/u,tailEn=/\s*[—–-]\s*Al[ -]Muh?afaz[ah]+\s*$/i}){
 const key=`title-${post}-tail`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=byPost(store,post);
 if(!a||a.source!=='news'||!(tail.test(String(a.title||''))||tail.test(String(a.meta?.channelTitle||''))))return{state:'guard-conflict',post};
 const b=structuredClone(a);b.title=String(a.title||'').replace(tail,'').trim();
 if(typeof b.title_en==='string')b.title_en=b.title_en.replace(tailEn,'').trim();
 if(b.meta?.approvedPublicCorrection)b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};
 if(b.meta?.channelTitle)b.meta.channelTitle=String(b.meta.channelTitle).replace(tail,'').trim();
 const before={title:a.title,title_en:a.title_en,meta:a.meta};
 store.updateAlert(a.id,{title:b.title,title_en:b.title_en,meta:b.meta});
 (store.state.maint||={})[key]={state:'saved',at:Date.now(),post,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 try{
  const nb=store.getAlert(a.id);
  const r=await api.editMessageCaption(channel,post,{caption:caption(nb),parse_mode:'HTML',reply_markup:keyboard(nb)});
  if(r!==true&&r?.message_id!==post)throw Error('edit unverified');
  store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post};
 }catch(e){
  if(/not modified/i.test(String(e.description||e.message))){store.state.maint[key].state='done';store.persist();await store.flushBackup(true);return{state:'done',post};}
  store.state.maint[key].state='edit-unverified';store.persist();await store.flushBackup(true);return{state:'edit-unverified',post};
 }
}

/** Owner order 2026-12-09 (post 1972): replace a published post's description with one clean sentence. Idempotent, guarded by a needle. */
export async function correctPostDescription({store,api,channel,caption,keyboard,post,needle,description}){
 const key=`desc-${post}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=byPost(store,post);
 if(!a||!String(a.description||'').includes(needle))return{state:'guard-conflict',post,found:!!a};
 const b=structuredClone(a);b.description=description;
 if(b.meta?.approvedPublicCorrection)b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};
 const before={description:a.description,meta:a.meta};
 store.updateAlert(a.id,{description:b.description,meta:b.meta});
 (store.state.maint||={})[key]={state:'saved',at:Date.now(),post,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 try{
  const nb=store.getAlert(a.id);
  const r=await api.editMessageCaption(channel,post,{caption:caption(nb),parse_mode:'HTML',reply_markup:keyboard(nb)});
  if(r!==true&&r?.message_id!==post)throw Error('edit unverified');
  store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post};
 }catch(e){
  if(/not modified/i.test(String(e.description||e.message))){store.state.maint[key].state='done';store.persist();await store.flushBackup(true);return{state:'done',post};}
  store.state.maint[key].state='edit-unverified';store.persist();await store.flushBackup(true);return{state:'edit-unverified',post};
 }
}

/** Post 1794 repeated the daily summary 1793 after a redeploy lost the "already posted" marker. Delete the later copy once. */
export async function removeDuplicateSummary({store,api,channel,post,keep}){
 const key=`owner-delete-${post}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key]?.state==='done')return{state:'done'};
 if(!(post>keep))return{state:'guard-conflict',post};
 const m=(store.state.maint||={})[key]||={state:'claimed',at:Date.now(),post,keep,reason:'duplicate-daily-summary'};
 store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{if(await api.deleteMessage(channel,post)!==true)return{state:'channel-deletion-unverified'};}
 catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return{state:'channel-deletion-failed',post};}
 m.state='done';m.deletedAt=Date.now();store.persist();
 return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post};
}

/** Post 1798 (Jaramana fire): the caption text was clipped mid-sentence. Trims the dangling tail and edits the caption. */
export async function trimClippedPost({store,api,channel,caption,keyboard,post}){
 const key=`clip-trim-${post}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=(store.state.alerts||[]).find(x=>x?.channel_message_id===post&&x.source==='news');
 if(!a||!a.description)return{state:'not-found'};
 const fixed=trimDanglingTail(a.description);
 if(fixed===a.description||fixed.length<40)return{state:'nothing-to-trim'};
 const m=(store.state.maint||={})[key]={state:'claimed',at:Date.now(),post,before:a.description};
 store.updateAlert(a.id,{description:fixed});store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 try{
  const b=store.getAlert(a.id);
  const r=await api.editMessageCaption(channel,post,{caption:caption(b),parse_mode:'HTML',reply_markup:keyboard(b)});
  if(r!==true&&r?.message_id!==post)throw Error('edit unverified');
  m.state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified'};
 }catch(e){
  if(/not modified/i.test(String(e.description||e.message))){m.state='done';store.persist();await store.flushBackup(true);return{state:'done'};}
  m.state='edit-unverified';m.error=String(e.description||e.message).slice(0,120);store.persist();await store.flushBackup(true);return{state:'edit-unverified'};
 }
}

/** Post 1804: the country word "السعودية" matched a hamlet of that name in Hasakah. The venue is not stated, so the post goes to the Syria-wide place with no pin. */
export async function correctForeignCountryPlace({store,api,channel,render,caption,keyboard,post,word='السعودية'}){
 const key=`foreign-place-${post}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=(store.state.alerts||[]).find(x=>x?.channel_message_id===post&&x.source==='news');
 if(!a||a.place?.name_ar!==word)return{state:'guard-conflict',post};
 const b=structuredClone(a);
 b.title=String(a.title||'').replace(new RegExp(`\\s*[—–-]\\s*${word}\\s*$`,'u'),'').trim()||a.title;
 b.title_en=String(a.title_en||'').replace(/\s*[—–-]\s*As Suudiyah\s*$/i,'').trim()||a.title_en;
 b.location=null;b.extra=[];b.zones=[];b.areas=[];b.scope='country';
 b.place={scope:'country',name_ar:'سوريا',name_en:'Syria',short_ar:'سوريا',short_en:'Syria'};
 b.meta={...b.meta,localityCorrection20261203:{from:word,to:'Syria-wide',reason:'country name matched a hamlet; venue not stated'}};
 if(b.meta.approvedPublicCorrection)b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};
 const d=draftOf(store,post);
 const png=await render(b),before=structuredClone(a);
 store.updateAlert(a.id,{title:b.title,title_en:b.title_en,location:null,extra:[],zones:[],areas:[],scope:'country',place:b.place,meta:b.meta});
 if(d){d.loc=locationFrom({});d.extra=[];d.locationCorrection={at:Date.now(),kind:'country-word-not-place',post};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
  const r=await api.editMessageMedia(channel,post,InputMediaBuilder.photo(new InputFile(png,`red-alert-syria-${post}-place.png`),{caption:caption(store.getAlert(a.id)),parse_mode:'HTML'}),{reply_markup:keyboard(store.getAlert(a.id))});
  if(r?.message_id!==post)throw Error('media result unverified');
  store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post};}
}

/** Post 1834 (Maariya incursion): the caption was cut mid-sentence and credited an outlet. Restores the source's own full wording with the outlet name removed. */
export async function restoreClippedPost({store,api,channel,caption,keyboard,post,id,text}){
 const key=`clip-restore-${post}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=(store.state.alerts||[]).find(x=>x?.channel_message_id===post&&x.source==='news');
 if(!a||a.id!==id||!a.description||a.description===text||!text.startsWith(a.description.slice(0,100)))return{state:'guard-conflict',post};
 if(!a.description.includes('\n'))text=text.replace(/\n/g,' ');
 const m=(store.state.maint||={})[key]={state:'claimed',at:Date.now(),post,before:a.description};
 store.updateAlert(a.id,{description:text});store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 try{
  const b=store.getAlert(a.id);
  const r=await api.editMessageCaption(channel,post,{caption:caption(b),parse_mode:'HTML',reply_markup:keyboard(b)});
  if(r!==true&&r?.message_id!==post)throw Error('edit unverified');
  m.state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified'};
 }catch(e){
  if(/not modified/i.test(String(e.description||e.message))){m.state='done';store.persist();await store.flushBackup(true);return{state:'done'};}
  m.state='edit-unverified';m.error=String(e.description||e.message).slice(0,120);store.persist();await store.flushBackup(true);return{state:'edit-unverified'};
 }
}


// Owner standing order (duplicates deleted directly). Lenient variant for a duplicate whose original may already be pruned
// from the store (removeDuplicatePost needs both records): exact post number, the text markers must match whichever of the
// alert/draft still exists, at least one must exist, and the duplicate is recorded before the channel delete.
export async function removeDuplicatePostLenient({store,api,channel,post,keep,marker}){
 const key=`duplicate-lenient-${post}-of-${keep}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key]?.state==='done')return{state:'done'};
 const a=byPost(store,post),d=draftOf(store,post);
 const has=x=>marker.every(m=>String(x?.meta?.sourceText||x?.sourceText||x?.description||x?.headline||'').includes(m));
 if((!a&&!d)||(a&&!has(a))||(d&&!has(d)))return{state:'exact-post-conflict',post,hasAlert:!!a,hasDraft:!!d};
 const durable=async()=>{store.persist();return !!await store.flushBackup(true);};
 const m=(store.state.maint||={})[key]||={state:'claimed',at:Date.now(),post,keep,removed:a?.id};
 if(d){d.status='duplicate';d.duplicateOf=d.duplicateOf||`channel-post-${keep}`;d.duplicateMarkedAt||=Date.now();d.undone||=Date.now();d.editorialDuplicateReason='owner-ordered-duplicate-removal-same-story';d.dayAutoAt=null;}
 if(!await durable())return{state:'claim-backup-unverified'};
 try{if(await api.deleteMessage(channel,post)!==true)return{state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return{state:'channel-deletion-unverified'};}
 m.channelDeletedAt=Date.now();
 if(a){store.deleteAlert(a.id);store.state.news.alerts=(store.state.news.alerts||[]).filter(x=>x.id!==a.id);}
 m.state='done';return{state:await durable()?'done':'final-backup-unverified',post,keep};
}

/** Owner order 2026-12-08 (post 1946): a person's surname «صالح» was read as a village. Move one post to the real place the text names. */
export async function correctPlaceTo({store,api,channel,render,caption,keyboard,post,fromName,toPlaceId}){
 const key=`place-to-${post}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key]?.state==='done')return{state:'done'};
 const a=(store.state.alerts||[]).find(x=>x?.channel_message_id===post);
 const pl=getPlace(toPlaceId),dist=pl&&getDist(pl.dist),gov=pl&&getGov(pl.gov);
 if(!a||!pl||!dist||!gov||(a.place?.name_ar!==fromName&&!JSON.stringify([a.title,a.place]).includes(fromName)&&store.state.maint?.[key]?.state!=='media-unverified'))return{state:'guard-conflict',post,found:!!a,place:a?.place?.name_ar||null,title:String(a?.title||'').slice(0,60)};
 const loc=locationFrom({placeId:toPlaceId});if(!loc)return{state:'guard-conflict',post};
 const b=structuredClone(a);
 b.location=loc;b.extra=[];b.scope='place';
 b.place={scope:'place',place_id:toPlaceId,name_ar:pl.ar,name_en:pl.en,district_ar:dist.ar,district_en:dist.en,governorate_ar:gov.ar,governorate_en:gov.en,governorate:pl.gov,short_ar:pl.ar,short_en:pl.en};
 if(typeof b.title==='string')b.title=b.title.split(fromName).join(pl.ar);
 if(typeof b.title_en==='string')b.title_en=b.title_en.replace(/\bSalih\b|\bSaleh\b|\bAs Salih\b/g,pl.en);
 b.zones=selectedAlertZones(b);
 b.meta={...b.meta,placeCorrection20261208:{from:fromName,to:pl.ar,reason:'a person\'s name matched a village; the text names the city'}};
 if(b.meta.approvedPublicCorrection)b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};
 const d=draftOf(store,post);
 const png=await render(b),before=structuredClone(a);
 store.updateAlert(a.id,{title:b.title,title_en:b.title_en,location:b.location,extra:[],scope:b.scope,place:b.place,zones:b.zones,meta:b.meta});
 if(d){d.loc=structuredClone(b.location);d.extra=[];d.locationCorrection={at:Date.now(),kind:'person-name-not-place',post};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 try{
  const nb=store.getAlert(a.id);
  const r=await api.editMessageMedia(channel,post,InputMediaBuilder.photo(new InputFile(png,`red-alert-syria-${post}-place.png`),{caption:caption(nb),parse_mode:'HTML'}),{reply_markup:keyboard(nb)});
  if(r?.message_id!==post)throw Error('media result unverified');
  store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post};
 }catch(e){store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post,err:String(e.description||e.message).slice(0,80)};}
}

/** Owner order 2026-12-08: delete one channel post whatever state its alert/draft is in (ended, no draft, other source). Idempotent. */
export async function removePostForce({store,api,channel,post,reason='owner-order'}){
 const key=`owner-delete-${post}`;
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key]?.state==='done')return{state:'done'};
 const a=byPost(store,post),d=draftOf(store,post);
 (store.state.maint||={})[key]={state:'claimed',at:Date.now(),post,removed:a?.id||null,forced:true};
 if(d){d.status='deleted';d.deletedAt=Date.now();d.deleteReason=`owner-order-2026-12-08:${reason}`;d.undone||=Date.now();d.dayAutoAt=null;}
 store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{if(await api.deleteMessage(channel,post)!==true)return{state:'channel-deletion-unverified'};}catch(e){if(!/message to delete not found/i.test(String(e.description||e.message)))return{state:'channel-deletion-unverified',err:String(e.description||e.message).slice(0,80)};}
 if(a){rememberDeletedContent(store,a?.meta?.sourceText||a?.description,post);store.deleteAlert(a.id);store.state.news.alerts=(store.state.news?.alerts||[]).filter(x=>x.id!==a.id);}
 store.state.maint[key].state='done';store.persist();
 return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post,found:{alert:!!a,draft:!!d}};
}
