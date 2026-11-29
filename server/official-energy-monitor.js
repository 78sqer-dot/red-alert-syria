import {parseEnergyArticle} from './official-service-intake.js';
import {stageOfficialEnergyReview} from './official-service-review-queue.js';
export function energyFailureDetail(error){const code=String(error?.cause?.code||error?.code||'');const syscall=String(error?.cause?.syscall||'');return {...(/^[A-Z_]{2,40}$/.test(code)?{code}:{}),...(/^[a-z]{2,20}$/.test(syscall)?{syscall}:{})};}
const INDEX='https://moenergy.gov.sy/ar/news',HOUR=3600000;
export function energyIndexUrls(html){
 const urls=[];for(const m of String(html).matchAll(/href=["']([^"']+)["']/gi)){
  try{const u=new URL(m[1],INDEX);if(u.protocol==='https:'&&u.hostname==='moenergy.gov.sy'&&u.pathname.startsWith('/ar/news/')&&!u.search&&!u.hash&&!urls.includes(u.href))urls.push(u.href);}catch{}
 }
 return urls.slice(0,40);
}
export async function readEnergyDocument(url,{fetcher=fetch}={}){
 const u=new URL(url);if(u.protocol!=='https:'||u.hostname!=='moenergy.gov.sy'||!(u.href===INDEX||u.pathname.startsWith('/ar/news/')))throw Error('unqualified-url');
 const r=await fetcher(url,{signal:AbortSignal.timeout(15000),redirect:'error',headers:{accept:'text/html'}});
 if(!r.ok||!String(r.headers.get('content-type')||'').includes('text/html'))throw Error('source-document-unavailable');
 const reader=r.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>2000000)throw Error('source-document-too-large');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
 return Buffer.concat(chunks).toString('utf8');
}
export function createEnergyMonitor({store,read=readEnergyDocument,now=Date.now}){
 let busy=false,timer,started=false;
 async function check(){
  if(busy)return{state:'busy'};
  if(!store.backup||store._backupWritesPaused)return{state:'waiting-backup'};
  const svc=(store.state.svc||={}),at=now(),m=(svc.officialEnergyMonitor||={version:1,knownUrls:[]});
  if(m.lastAttemptAt&&at-m.lastAttemptAt<HOUR)return{state:'hourly-limit'};
  busy=true;
  try{
   m.lastAttemptAt=at;m.health='checking';store.persist();if(!await store.flushBackup(true))return{state:'backup-unverified'};
   const urls=energyIndexUrls(await read(INDEX));if(!urls.length)throw Error('empty-or-changed-index');
   if(!m.baselinedAt){
    const r=await stageOfficialEnergyReview({store,articles:[],checkedAt:at});if(r.state!=='baseline-saved')return r;
    m.knownUrls=urls;m.baselinedAt=at;m.lastSuccessAt=at;m.health='baseline';store.persist();return{state:await store.flushBackup(true)?'baseline-saved':'backup-unverified',fetchedArticles:0};
   }
   const unseen=urls.filter(u=>!m.knownUrls.includes(u)).slice(0,2),articles=[];
   for(const url of unseen){const a=parseEnergyArticle({url,html:await read(url)});if(!a.ok)throw Error('article-validation-failed');articles.push(a);}
   const r=await stageOfficialEnergyReview({store,articles,checkedAt:at});if(r.state!=='staged-review-only')return r;
   m.knownUrls=[...new Set([...m.knownUrls,...unseen])].slice(-2000);m.lastSuccessAt=at;m.health='ok';m.lastError=null;store.persist();
   return{state:await store.flushBackup(true)?'review-only-ok':'backup-unverified',fetchedArticles:articles.length,queued:r.queued};
  }catch(error){const allowed=new Set(['unqualified-url','source-document-unavailable','source-document-too-large','empty-or-changed-index','article-validation-failed']);m.health='failed';m.lastFailureDetail=energyFailureDetail(error);m.lastError=allowed.has(error?.message)?error.message:(error?.name==='TimeoutError'?'source-timeout':error?.message==='fetch failed'?'source-network-failed':'source-check-failed');store.persist();await store.flushBackup(true);return{state:'source-check-failed'};}finally{busy=false;}
 }
 async function tick(){await check();if(started){timer=setTimeout(tick,energyNextDelay(store.state.svc?.officialEnergyMonitor?.lastAttemptAt,now()));timer.unref?.();}}
 return{check,start(){if(started)return;started=true;timer=setTimeout(tick,energyNextDelay(store.state.svc?.officialEnergyMonitor?.lastAttemptAt,now(),true));timer.unref?.();},stop(){started=false;clearTimeout(timer);timer=null;}};
}

export function energyNextDelay(lastAttemptAt,at,startup=false){const remaining=Number.isFinite(lastAttemptAt)?Math.max(0,HOUR-(at-lastAttemptAt)):0;return Math.max(startup?90000:60000,remaining);}
