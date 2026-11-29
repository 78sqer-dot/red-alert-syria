// Offline qualification only. No fetching, timer, store writes, cards or publication.
const plain=s=>String(s||'').replace(/<br\s*\/?\s*>/gi,'\n').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/\s+/g,' ').trim();
export function parseEnergyArticle({url,html}){
 let u;try{u=new URL(url);}catch{return{ok:false,reason:'invalid-url'};}
 if(u.protocol!=='https:'||u.hostname!=='moenergy.gov.sy'||!u.pathname.startsWith('/ar/news/'))return{ok:false,reason:'unqualified-origin'};
 if(typeof html!=='string'||html.length>2000000)return{ok:false,reason:'invalid-document'};
 let meta;try{meta=JSON.parse(html.match(/<script\b[^>]*id=["']ld-page["'][^>]*>([\s\S]*?)<\/script>/i)?.[1]||'null');}catch{return{ok:false,reason:'invalid-metadata'};}
 if(meta?.['@type']!=='NewsArticle'||meta?.url!==u.href)return{ok:false,reason:'article-identity-conflict'};
 const blocks=[...html.matchAll(/<div\b[^>]*class=["']article-content["'][^>]*>([\s\S]*?)<\/div>/gi)].map(m=>m[1]);
 const paragraphs=[...html.matchAll(/<p(?:\s[^>]*)?>([\s\S]*?)<\/p>/gi)].map(m=>plain(m[1]));
 const body=paragraphs.find(p=>meta.description&&p.includes(plain(meta.description)))||plain(blocks.find(s=>/<p(?:\s|>)/i.test(s)));
 const date=html.match(/تاريخ النشر<\/span>\s*(\d{2})-(\d{2})-(\d{4})\s+(\d{2}:\d{2})/);
 if(!meta.headline||body.length<50||!date)return{ok:false,reason:'missing-body-or-source-date'};
 const sourceDate=`${date[3]}-${date[2]}-${date[1]}`;
 if(!Number.isFinite(Date.parse(sourceDate+'T00:00:00Z'))||new Date(sourceDate+'T00:00:00Z').toISOString().slice(0,10)!==sourceDate)return{ok:false,reason:'invalid-source-date'};
 return{ok:true,url:u.href,title:plain(meta.headline),text:body,sourceDate,sourceLocalTime:date[4],sourceTimezone:null,sourceInstant:null,kind:'dated-ministry-report',reviewOnly:true,publicStatus:null,coordinates:null,reason:'service-scope-location-and-current-state-require-review'};
}
