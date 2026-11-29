// Numeric timings only. Never accepts or records payloads, identifiers, or error messages.
import {AsyncLocalStorage} from 'node:async_hooks';
export const operationTiming=new AsyncLocalStorage();
const STAGES=new Set(['backup.queue','backup.serialize','backup.flush','backup.encode','backup.primary','backup.mirror','publish.total','news.claim','news.find','news.finalBackup','news.cleanup']);
export function recordStage(name,ms){if(!STAGES.has(name))return;const s=operationTiming.getStore();if(s){s.stages[name]=(s.stages[name]||0)+Math.max(0,ms);s.counts[name]=(s.counts[name]||0)+1;}}
export async function timedStage(name,run){const t=Date.now();try{return await run();}finally{recordStage(name,Date.now()-t);}}
const METHODS=new Set(['answerCallbackQuery','editMessageText','editMessageCaption','editMessageMedia','editMessageReplyMarkup','sendMessage','sendPhoto','sendDocument','deleteMessage','deleteMessages','pinChatMessage','getChat','getFile']);
export function installApiTiming(api){api.config.use(async(prev,method,payload,signal)=>{const s=operationTiming.getStore();if(!s)return prev(method,payload,signal);const name=METHODS.has(method)?method:'other',t=Date.now();try{return await prev(method,payload,signal);}finally{s.apiMs[name]=(s.apiMs[name]||0)+Date.now()-t;s.apiCalls[name]=(s.apiCalls[name]||0)+1;}});}
