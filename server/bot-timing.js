import {operationTiming} from './operation-timing.js';
// Timing only. Never records chat IDs, user IDs, query IDs, tokens, or message text.
export function callbackTiming({role='bot',now=Date.now,report=(s)=>console.log('[bot-timing]',JSON.stringify(s))}={}) {
 return async(ctx,next)=>{
  if(!ctx.callbackQuery)return next();
  const start=now();let answerMs=null,answerFailed=false,firstAnswerAt=null;const timings={stages:{},counts:{},apiMs:{},apiCalls:{}};
  const original=ctx.answerCallbackQuery.bind(ctx);
  ctx.answerCallbackQuery=async(...args)=>{const t=now();firstAnswerAt??=t;try{return await original(...args);}catch(e){answerFailed=true;throw e;}finally{answerMs=now()-t;}};
  try{return await operationTiming.run(timings,()=>next());}finally{
   const totalMs=now()-start;
   if(totalMs>=1000||answerFailed||answerMs>=1000)report({role,totalMs,answerMs,answerFailed,preAnswerMs:firstAnswerAt===null?null:firstAnswerAt-start,...timings,updateType:'callback_query'});
  }
 };
}
