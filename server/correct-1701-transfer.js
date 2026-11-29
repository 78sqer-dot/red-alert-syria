import {InputFile,InputMediaBuilder} from 'grammy';
import {approvedCorrectionFingerprint} from './approved-public-correction.js';
export const ID1701='618d3735-f0d8-423c-beed-994636bdf683';
const key='1701-road-location-correction',source='https://t.me/AlekhbariahSY/242646';
export function candidate1701(a){
 if(a?.id!==ID1701||a.channel_message_id!==1701||a.timestamp!=='2026-11-29T21:43:59.416Z'||a.type!=='accident'||a.location?.latitude!==32.5518||a.location?.longitude!==36.18813||!a.meta?.newsSources?.some(s=>s.url===source)||!a.meta?.sourceText?.includes('نقل مصابي حادث الحافلة'))return null;
 const b=structuredClone(a);b.type='breaking';b.title='نقل مصابي الحافلة إلى الأردن';b.title_en='Transfer of injured bus passengers to Jordan';b.location=null;b.extra=[];b.zones=[];b.areas=['منفذ نصيب'];b.scope='country';
 b.description='بحسب تقرير إخباري، جرى نقل مصابي حادث الحافلة السياحية الأردنية إلى الأردن عبر منفذ نصيب، بعد تلقيهم الإسعافات والعلاج. الخبر متابعة لنقل المصابين، وليس بلاغاً عن حادث جديد عند المنفذ.';b.description_en='A news report describes injured passengers from the Jordanian tourist bus accident being transferred to Jordan through Nassib crossing after receiving first aid and treatment. This is a transfer follow-up, not a report of a new accident at the crossing.';
 b.place={scope:'country',name_ar:'منفذ نصيب، دون إحداثيات مثبتة',name_en:'Nassib crossing, coordinates unverified',short_ar:'منفذ نصيب، بلا دبوس',short_en:'Nassib crossing, no pin',head_ar:'نقل مصابي الحافلة إلى الأردن',head_en:'Injured bus passengers transferred to Jordan',governorate:'06',governorate_ar:'درعا',governorate_en:'Daraa'};
 b.meta={...b.meta,channelTitle:'نقل مصابي الحافلة إلى الأردن',roadLocation1701:{source,locationUnverified:true,reference:'Transfer after treatment through a crossing, not an accident at Nasib town. No crossing coordinates asserted.'}};
 b.meta.approvedPublicCorrection={version:1,fingerprint:approvedCorrectionFingerprint(b)};return b;
}
export async function correct1701({store,api,channel,render,caption,keyboard}){
 if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
 if(store.state.maint?.[key])return{state:store.state.maint[key].state};
 const a=store.getAlert(ID1701),b=candidate1701(a);if(!b)return{state:'guard-conflict'};
 const d=store.state.news?.drafts?.['2c9a9df3b0'];
 if(d?.alertId!==ID1701||d?.postId!==1701||d.status!=='published'||!d.srcs?.some(s=>s.url===source))return{state:'draft-conflict'};
 const png=await render(b),before=structuredClone(a);
 const patch={description:b.description,description_en:b.description_en,type:b.type,title:b.title,title_en:b.title_en,location:null,extra:[],zones:[],areas:b.areas,scope:b.scope,place:b.place,meta:b.meta};
 store.updateAlert(ID1701,patch);d.type=b.type;d.headline=b.description;d.loc=structuredClone(b.place);d.extra=[];d.locationCorrection={at:Date.now(),kind:'medical-transfer-not-new-accident',post:1701};
 const cached=store.state.news.alerts?.find(x=>x.id===ID1701);if(cached){cached.where='منفذ نصيب';cached.geo={pts:[],dists:[],govs:[],none:true,coarse:false};}
 (store.state.maint||={})[key]={state:'geometry-saved',at:Date.now(),post:1701,before};store.persist();
 if(!await store.flushBackup(true))return{state:'backup-unverified'};
 store.state.maint[key].state='media-claimed';store.persist();if(!await store.flushBackup(true))return{state:'claim-backup-unverified'};
 try{
 const r=await api.editMessageMedia(channel,1701,InputMediaBuilder.photo(new InputFile(png,'red-alert-syria-1701-road.png'),{caption:caption(b),parse_mode:'HTML'}),{reply_markup:keyboard(b)});
 if(r?.message_id!==1701)throw Error('media result unverified');store.state.maint[key].state='done';store.persist();return{state:await store.flushBackup(true)?'done':'final-backup-unverified',post:1701};
 }catch{store.state.maint[key].state='media-unverified';store.persist();await store.flushBackup(true);return{state:'media-unverified',post:1701};}
}
