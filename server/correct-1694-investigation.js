import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1694='230e4b3f-59e7-4750-bb6b-6f2103f3490f';
const key='1694-investigation-correction',source='https://t.me/AbomosaabSharkea/183395';
export function candidate1694(a){
 if(a?.id!==ID1694||a.channel_message_id!==1694||a.timestamp!=='2026-11-29T15:18:40.725Z'||a.type!=='kidnapping'||a.location?.latitude!==33.41307||a.location?.longitude!==36.1352||!a.meta?.newsSources?.some(s=>s.url===source)||!a.meta?.sourceText?.includes('تلفيق بلاغ اختطافها'))return null;
 const b=structuredClone(a);b.type='breaking';b.title='توقيف في قضية وفاة طفلة — ريف دمشق';b.title_en='Arrest in a child death investigation — Rif Dimashq';b.description='بحسب مراسل الشرقية، أوقف فرع المباحث الجنائية في ريف دمشق والدة طفلة على خلفية اتهامها بقتل ابنتها وتلفيق بلاغ اختطافها، فيما يتواصل التحقيق معها.';b.description_en='According to Murasel al-Sharqiyah, criminal investigators in Rif Dimashq detained a mother on allegations of killing her daughter and fabricating a kidnapping report. The investigation is ongoing.';b.location=null;b.extra=[];b.zones=[];b.areas=['ريف دمشق'];b.scope='country';
 b.place={scope:'country',name_ar:'ريف دمشق، الموقع غير محدد',name_en:'Rif Dimashq, location unspecified',short_ar:'ريف دمشق، موقع غير محدد',short_en:'Rif Dimashq, location unspecified',head_ar:'توقيف في قضية وفاة طفلة',head_en:'Arrest in a child death investigation',governorate:'08',governorate_ar:'ريف دمشق',governorate_en:'Rif Dimashq'};
 b.meta={...b.meta,channelTitle:'توقيف في قضية وفاة طفلة',investigation1694:{source,locationUnverified:true,reference:'Source signature is not incident locality. Allegations remain attributed; investigation ongoing.'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1694({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1694),b=candidate1694(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.['7c9178b746'];
 if(d?.alertId!==ID1694||d?.postId!==1694||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={type:b.type,description:b.description,description_en:b.description_en,title:b.title,title_en:b.title_en,location:null,extra:[],zones:[],areas:b.areas,scope:b.scope,place:b.place,meta:b.meta};
 store.updateAlert(ID1694,patch);d.loc=structuredClone(b.place);d.extra=[];d.locationCorrection={at:Date.now(),kind:'outlet-signature-not-incident-point',post:1694};
 const cached=store.state.news.alerts?.find(x=>x.id===ID1694);if(cached){cached.where='ريف دمشق';cached.geo={pts:[],dists:[],govs:[],none:true,coarse:false};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1694,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1694,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1694-investigation.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1694)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1694};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1694};}
}
