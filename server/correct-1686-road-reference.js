import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1686='4aeca67a-c862-46bb-8a74-75e1e7a7ea78';
const key='1686-road-reference-correction';
export function candidate1686(a) {
 if(a?.id!==ID1686||a.channel_message_id!==1686||a.timestamp!=='2026-11-29T11:20:56.474Z'||a.type!=='accident'||a.location?.latitude!==33.57175||a.location?.longitude!==36.4027||!a.meta?.newsSources?.some(s=>s.url==='https://t.me/HoranFreeMedia/35267')||!a.meta?.sourceText?.includes('بالقرب من منطقة دوما'))return null;
 const b=structuredClone(a);b.location_display='approximate_point';b.extra=[];b.zones=[];b.areas=['قرب دوما'];
 b.place={...b.place,name_ar:'قرب دوما',name_en:'Near Douma',short_ar:'قرب دوما - ريف دمشق',short_en:'Near Douma - Rif Dimashq'};
 b.meta={...b.meta,roadReference1686:{source:'https://t.me/HoranFreeMedia/35267',reference:'Douma locality only, not precise motorway incident coordinates'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1686({store,api,channel,render,caption,keyboard}) {
 if(!store.backup||store._backupWritesPaused)return {state:'waiting-backup'};
 if(store.state.maint?.[key])return {state:store.state.maint[key].state};
 const a=store.getAlert(ID1686),b=candidate1686(a);if(!b)return {state:'guard-conflict'};
 const png=await render(b);
 const d=Object.values(store.state.news?.drafts||{}).find(d=>d.alertId===ID1686);
 if(d?.postId!==1686||d.status!=='published')return {state:'draft-conflict'};
 const before=structuredClone(a);
 const patch={location_display:b.location_display,extra:[],zones:[],areas:b.areas,place:b.place,meta:b.meta};
 store.updateAlert(ID1686,patch);
 d.loc=structuredClone(b.place);d.extra=[];
 d.locationCorrection={at:Date.now(),kind:'road-endpoints-not-incident-sites',post:1686};
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1686,before};
 store.persist();if(!await store.flushBackup(true))return {state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return {state:'claim-backup-unverified'};
 try {
  const r=await api.editMessageMedia(channel,1686,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1686-corrected.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
  if(!r?.message_id)throw Error('media result unverified');
  store.state.maint[key].state='done';store.state.maint[key].mediaAt=Date.now();store.persist();
  return {state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1686};
 }catch(e){store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return {state:'media-unverified',post:1686};}
}
