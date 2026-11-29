import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1702='bcbab14b-7fdd-46bd-8107-50083c4f3dbd';
const key='1702-road-location-correction',source='https://t.me/TelevisionSyria/99091';
export function candidate1702(a){
 if(a?.id!==ID1702||a.channel_message_id!==1702||a.timestamp!=='2026-11-29T21:49:52.625Z'||a.type!=='accident'||a.location?.latitude!==33.5102||a.location?.longitude!==36.29128||!a.meta?.newsSources?.some(s=>s.url===source)||!a.meta?.sourceText?.includes('عودة حركة السير على طريق المتحلق الجنوبي'))return null;
 const b=structuredClone(a);b.type='breaking';b.title='عودة السير على المتحلق الجنوبي';b.title_en='Traffic resumes on southern ring road';b.location=null;b.extra=[];b.zones=[];b.areas=['المتحلق الجنوبي، دمشق'];b.scope='country';
 b.description='بحسب تقرير إخباري، عادت حركة السير على طريق المتحلق الجنوبي في دمشق بعد إزالة أجزاء من جسر المشاة. وأفاد التقرير بأن الأضرار مادية فقط، دون إصابات. هذا تحديث عن عودة السير، وليس بلاغاً عن حادث جديد.';b.description_en='A news report says traffic resumed on the southern ring road in Damascus after parts of a pedestrian bridge were removed. The report describes material damage only, with no injuries. This is a traffic-resumption update, not a new accident report.';
 b.place={scope:'country',name_ar:'المتحلق الجنوبي، دمشق؛ المقطع غير مثبت بالإحداثيات',name_en:'Southern ring road, Damascus; segment coordinates unverified',short_ar:'المتحلق الجنوبي، بلا دبوس',short_en:'Southern ring road, no pin',head_ar:'عودة السير على المتحلق الجنوبي',head_en:'Traffic resumes on southern ring road',governorate:'13',governorate_ar:'دمشق',governorate_en:'Damascus'};
 b.meta={...b.meta,channelTitle:'عودة السير على المتحلق الجنوبي',roadLocation1702:{source,locationUnverified:true,reference:'Traffic resumption after bridge parts removal, no new crash or citywide hazard. Exact road segment unverified.'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1702({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1702),b=candidate1702(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.['84c4a16b34'];
 if(d?.alertId!==ID1702||d?.postId!==1702||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={description:b.description,description_en:b.description_en,type:b.type,title:b.title,title_en:b.title_en,location:null,extra:[],zones:[],areas:b.areas,scope:b.scope,place:b.place,meta:b.meta};
 store.updateAlert(ID1702,patch);d.type=b.type;d.headline=b.description;d.loc=structuredClone(b.place);d.extra=[];d.locationCorrection={at:Date.now(),kind:'traffic-resumption-not-new-accident',post:1702};
 const cached=store.state.news.alerts?.find(x=>x.id===ID1702);if(cached){cached.where='المتحلق الجنوبي، دمشق';cached.geo={pts:[],dists:[],govs:[],none:true,coarse:false};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1702,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1702,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1702-road.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1702)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1702};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1702};}
}
