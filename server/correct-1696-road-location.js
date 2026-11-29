import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1696='6225898b-f79f-49b6-b97e-1a9c649fd893';
const key='1696-road-location-correction',source='https://t.me/AlarabyTvSy/65910';
export function candidate1696(a){
 if(a?.id!==ID1696||a.channel_message_id!==1696||a.timestamp!=='2026-11-29T16:17:27.882Z'||a.type!=='accident'||a.location?.latitude!==34.72405||a.location?.longitude!==36.72559||!a.meta?.newsSources?.some(s=>s.url===source)||!a.meta?.sourceText?.includes('على الطريق الدولي بين حمص ودمشق'))return null;
 const b=structuredClone(a);b.type='accident';b.title='انقلاب حافلة — طريق حمص–دمشق';b.title_en='Bus rollover — Homs–Damascus highway';b.location=null;b.extra=[];b.zones=[];b.areas=['طريق حمص–دمشق، قرب دوما'];b.scope='country';
 b.description='بحسب تقرير إخباري، أُصيب 29 شخصاً إثر انقلاب حافلة سياحية على طريق حمص–دمشق الدولي قرب جسر ضاحية الشام في منطقة دوما بريف دمشق. لم تُثبّت إحداثيات موقع الحادث.';b.description_en='A news report says 29 people were injured in a tourist bus rollover on the Homs–Damascus international highway near Dahiyat al-Sham bridge in the Douma area, Rif Dimashq. The incident coordinates have not been verified.';
 b.place={scope:'country',name_ar:'قرب جسر ضاحية الشام، دوما، ريف دمشق؛ الإحداثيات غير مثبتة',name_en:'Near Dahiyat al-Sham bridge, Douma, Rif Dimashq; coordinates unverified',short_ar:'قرب دوما، الإحداثيات غير مثبتة',short_en:'Near Douma, coordinates unverified',head_ar:'انقلاب حافلة سياحية',head_en:'Tourist bus rollover',governorate:'08',governorate_ar:'ريف دمشق',governorate_en:'Rif Dimashq'};
 b.meta={...b.meta,channelTitle:'انقلاب حافلة سياحية',roadLocation1696:{source,article:'https://alaraby.io/ODZngg',locationUnverified:true,reference:'Feed gives highway endpoints, linked article reports bridge vicinity near Douma. No verified bridge coordinates; no endpoint incident pins.'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1696({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1696),b=candidate1696(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.['667fca4b6d'];
 if(d?.alertId!==ID1696||d?.postId!==1696||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={description:b.description,description_en:b.description_en,type:b.type,title:b.title,title_en:b.title_en,location:null,extra:[],zones:[],areas:b.areas,scope:b.scope,place:b.place,meta:b.meta};
 store.updateAlert(ID1696,patch);d.loc=structuredClone(b.place);d.extra=[];d.locationCorrection={at:Date.now(),kind:'road-label-not-incident-point',post:1696};
 const cached=store.state.news.alerts?.find(x=>x.id===ID1696);if(cached){cached.where='قرب دوما، ريف دمشق';cached.geo={pts:[],dists:[],govs:[],none:true,coarse:false};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1696,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1696,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1696-road.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1696)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1696};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1696};}
}
