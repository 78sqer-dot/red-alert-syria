import {armySectionKind,inferArmyCategory,isArmyPersonnelIncident,createPendingArmyItem,armyState,notifyArmyPending}from'./army.js';
import {isJobPost,createPendingJob,jobsState,notifyPending}from'./jobs.js';
import {store}from'./store.js';
const linksOf=text=>String(text||'').match(/https:\/\/[^\s<>]+/g)||[];
export function monitoredSection(text,source='',links=[]){
 if(armySectionKind(text,source,links))return {section:'army',category:inferArmyCategory(text,source,links),continueNews:isArmyPersonnelIncident(text)};
 // A general report mentioning a wanted person is not a vacancy.
 if(isJobPost(text)&&/(?:فرص[هة]\s*عمل|شواغر|وظائف|توظيف|للتقديم|السير[هة]\s*الذاتي[هة]|vacanc(?:y|ies)|hiring|apply|cv\b)/iu.test(text))return {section:'jobs',continueNews:false};
 return null;
}
export async function routeMonitoredSection(it,{now=Date.now(),army=armyState(),jobs=jobsState(),persist=()=>store.persist(),notifyArmy=notifyArmyPending,notifyJobs=notifyPending}={}){
 const source=String(it?.src?.u||''),url=String(it?.url||''),text=String(it?.text||'').trim(),links=linksOf(text);
 // Strict source binding and source freshness, no arbitrary origin upgraded to a feed.
 if(!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(source)||!url.startsWith(`https://t.me/${source}/`)||!/^\d+$/.test(url.split('/').at(-1))||!Number.isFinite(it.ts)||it.ts>now+60000||now-it.ts>45*60000)return null;
 const route=monitoredSection(text,source,links);if(!route)return null;
 const input={sourceKey:`telegram:${source}:${url.split('/').at(-1)}`,sourceUsername:source,sourceName:String(it.src?.name||source),sourceUrl:url,text,links,sourceAt:it.ts};
 if(route.section==='army'){
  // All general-feed sources are media input, never promoted to official status.
  const made=createPendingArmyItem({...input,kind:'media_source',category:route.category},army,now);
  if(!made.item&&!made.duplicate)return null;
  if(made.item)made.item.generalMonitorReview=true;
  persist();if(made.item)try{await notifyArmy(made.item);}catch(e){console.warn('[section routing] army review notification failed',e.message);}
  return {...route,id:made.item?.id||made.duplicateOf,duplicate:made.duplicate};
 }
 const made=createPendingJob({...input,kind:'source'},jobs,now);if(!made.job&&!made.duplicate)return null;
 if(made.job){made.job.generalMonitorReview=true;made.job.sourceReviewHold='general-feed-owner-review';}
 persist();if(made.job)try{await notifyJobs(jobs,{forceId:made.job.id});}catch(e){console.warn('[section routing] job review notification failed',e.message);}
 return {...route,id:made.job?.id||made.duplicateOf,duplicate:made.duplicate};
}
