import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1689='3ccf9246-0e0b-456d-b16d-1c22271fb8fc';
const key='1689-treatment-location-correction',source='https://t.me/alarabiya_sy/209101';
export function candidate1689(a){
 if(a?.id!==ID1689||a.channel_message_id!==1689||a.timestamp!=='2026-11-29T12:12:26.219Z'||a.type!=='accident'||a.location?.latitude!==33.55869||a.location?.longitude!==36.36515||a.title!=='حادث سير — حرستا'||!a.meta?.newsSources?.some(s=>s.url===source)||!a.meta?.sourceText?.includes('مشفى الشرطة بحرستا')||!a.meta?.sourceText?.includes('استقبال نحو 35'))return null;
 const b=structuredClone(a);b.title='استقبال مصابين في مشفى الشرطة بحرستا';b.title_en='Casualties received at Harasta Police Hospital';b.location=null;b.extra=[];b.zones=[];b.areas=['حرستا'];b.scope='country';
 b.place={scope:'country',name_ar:'حرستا، مكان استقبال المصابين',name_en:'Harasta, casualty reception location',short_ar:'مشفى الشرطة بحرستا',short_en:'Harasta Police Hospital',head_ar:'استقبال مصابين',head_en:'Casualties received',governorate:'08',governorate_ar:'ريف دمشق',governorate_en:'Rif Dimashq'};
 b.meta={...b.meta,channelTitle:'استقبال مصابين',treatmentLocation1689:{source,locationUnverified:true,reference:'Hospital reception locality only. Accident location absent from source.'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1689({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1689),b=candidate1689(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.b0510bc008;
 if(d?.alertId!==ID1689||d?.postId!==1689||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={title:b.title,title_en:b.title_en,location:null,extra:[],zones:[],areas:b.areas,scope:b.scope,place:b.place,meta:b.meta};
 store.updateAlert(ID1689,patch);d.loc=structuredClone(b.place);d.extra=[];d.locationCorrection={at:Date.now(),kind:'treatment-locality-not-incident',post:1689};
 const cached=store.state.news.alerts?.find(x=>x.id===ID1689);if(cached){cached.where='حرستا';cached.geo={pts:[],dists:[],govs:[],none:true,coarse:false};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1689,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1689,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1689-harasta.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1689)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1689};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1689};}
}
