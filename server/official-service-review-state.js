// Pure planning only. Caller must durably commit nextState before any private review delivery.
import {createHash} from 'node:crypto';
const qualifiedUrl=value=>{try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='moenergy.gov.sy'&&u.pathname.startsWith('/ar/news/')&&!u.search&&!u.hash;}catch{return false;}};
export function planOfficialEnergyReview({state,articles,checkedAt}){
 if(!Number.isFinite(checkedAt)||!Array.isArray(articles))throw Error('invalid-review-input');
 if(state&&state.version!==1)throw Error('unsupported-review-state');
 if(state&&checkedAt<state.lastCheckedAt)throw Error('nonmonotonic-check');
 const seen={...(state?.seen||{})},candidates=[],rejected=[];
 for(const a of articles){
  if(!a?.ok||!qualifiedUrl(a.url)||a.kind!=='dated-ministry-report'||a.reviewOnly!==true||a.publicStatus!==null||a.coordinates!==null||!/^\d{4}-\d{2}-\d{2}$/.test(a.sourceDate||'')||typeof a.text!=='string'||a.text.length<50){rejected.push({url:qualifiedUrl(a?.url)?a.url:null,reason:'unqualified-review-article'});continue;}
  const fingerprint=createHash('sha256').update(JSON.stringify([a.title,a.text,a.sourceDate,a.sourceLocalTime])).digest('hex');
  if(seen[a.url]?.fingerprint===fingerprint)continue;
  const previous=seen[a.url];seen[a.url]={fingerprint,firstSeenAt:previous?.firstSeenAt??checkedAt,lastChangedAt:checkedAt};
  // The initial snapshot records the baseline. It never queues old articles as new.
  if(state)candidates.push({...a,reviewId:createHash('sha256').update(a.url+'|'+fingerprint).digest('hex').slice(0,24),change:previous?'article-revised':'newly-discovered',currentStateVerified:false,requiresLocationReview:true,requiresSourceTimeReview:true,deliveryState:'not-delivered'});
 }
 return{nextState:{version:1,initializedAt:state?.initializedAt??checkedAt,lastCheckedAt:checkedAt,seen},baseline:!state,candidates,rejected,commitBeforeDelivery:true,publicMutations:[]};
}
