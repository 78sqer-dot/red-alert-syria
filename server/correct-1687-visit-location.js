import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1687='20f6c7ca-c50e-4099-adae-2260b632c72d';
const key='1687-visit-location-correction',source='https://t.me/AlekhbariahSY/242575';
export function candidate1687(a){
 if(a?.id!==ID1687||a.channel_message_id!==1687||a.timestamp!=='2026-11-29T11:47:46.952Z'||a.type!=='political'||a.meta?.political?.category!=='visit'||a.location!==null||a.title!=='تطور سياسي — دوما'||!a.meta?.political?.sources?.some(s=>s.url===source)||!a.meta?.sourceText?.includes('مشفى الشرطة في حرستا')||!a.description?.includes('مشفى الشرطة في حرستا')||!a.description_en?.includes('hospital in Harasta'))return null;
 const b=structuredClone(a);b.title='زيارة — حرستا';b.title_en='Visit — Harasta';b.location=null;b.extra=[];b.zones=[];b.areas=['حرستا'];b.scope='country';
 b.place={scope:'country',name_ar:'حرستا',name_en:'Harasta',short_ar:'حرستا - ريف دمشق',short_en:'Harasta - Rif Dimashq',head_ar:'زيارة',head_en:'Visit',governorate:'08',governorate_ar:'ريف دمشق',governorate_en:'Rif Dimashq'};
 b.meta={...b.meta,channelTitle:'زيارة',visitLocation1687:{source,locationUnverified:true,reference:'Visit locality only. Hospital coordinates not established.'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1687({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1687),b=candidate1687(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.b6ad306f79;
 if(d?.alertId!==ID1687||d?.postId!==1687||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={title:b.title,title_en:b.title_en,location:null,extra:[],zones:[],areas:b.areas,scope:b.scope,place:b.place,meta:b.meta};
 store.updateAlert(ID1687,patch);d.loc=structuredClone(b.place);d.extra=[];d.locationCorrection={at:Date.now(),kind:'visit-locality-not-background-accident',post:1687};
 const cached=store.state.news.alerts?.find(x=>x.id===ID1687);if(cached){cached.where='حرستا';cached.geo={pts:[],dists:[],govs:[],none:true,coarse:false};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1687,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1687,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1687-harasta.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1687)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1687};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1687};}
}
