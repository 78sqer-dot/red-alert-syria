import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1691='9c5a0fee-a14b-4313-aa28-cc56608eff3f';
const key='1691-road-location-correction',source='https://t.me/zainaldinmaham1/143955';
export function candidate1691(a){
 if(a?.id!==ID1691||a.channel_message_id!==1691||a.timestamp!=='2026-11-29T13:43:38.937Z'||a.type!=='targeted_strike'||a.location?.latitude!==35.95283||a.location?.longitude!==39.00788||!a.meta?.newsSources?.some(s=>s.url===source)||!a.meta?.sourceText?.includes('على طريق الرقة'))return null;
 const b=structuredClone(a);b.type='breaking';b.title='هجوم على حافلة مبيت — طريق الرقة';b.title_en='Attack on a personnel bus — Raqqa road';b.location=null;b.extra=[];b.zones=[];b.areas=['طريق الرقة'];b.scope='country';
 b.place={scope:'country',name_ar:'طريق الرقة، موقع الهجوم غير محدد',name_en:'Raqqa road, attack location unspecified',short_ar:'طريق الرقة، موقع غير محدد',short_en:'Raqqa road, location unspecified',head_ar:'هجوم على حافلة مبيت',head_en:'Attack on a personnel bus',governorate:'04',governorate_ar:'الرقة',governorate_en:'Ar-Raqqah'};
 b.meta={...b.meta,channelTitle:'هجوم على حافلة مبيت',roadLocation1691:{source,locationUnverified:true,reference:'Road name only, no Raqqa city hazard geometry or attack-method evidence'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1691({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1691),b=candidate1691(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.['4f2e50b2e4'];
 if(d?.alertId!==ID1691||d?.postId!==1691||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={type:b.type,title:b.title,title_en:b.title_en,location:null,extra:[],zones:[],areas:b.areas,scope:b.scope,place:b.place,meta:b.meta};
 store.updateAlert(ID1691,patch);d.loc=structuredClone(b.place);d.extra=[];d.locationCorrection={at:Date.now(),kind:'road-label-not-incident-point',post:1691};
 const cached=store.state.news.alerts?.find(x=>x.id===ID1691);if(cached){cached.where='طريق الرقة';cached.geo={pts:[],dists:[],govs:[],none:true,coarse:false};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1691,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1691,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1691-road.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1691)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1691};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1691};}
}
