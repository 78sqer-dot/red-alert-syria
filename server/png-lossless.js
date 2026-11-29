import {Worker} from 'node:worker_threads';
// Repack only the zlib stream. PNG scanlines, metadata, dimensions and pixels stay unchanged.
const SIGNATURE=Buffer.from([137,80,78,71,13,10,26,10]);
const MAX_INPUT=8*1024*1024;
// Standard PNG CRC with a fixed lookup table: same bits, eight fewer steps per byte.
const CRC_TABLE=Uint32Array.from({length:256},(_,n)=>{let c=n;for(let k=0;k<8;k++)c=(c>>>1)^((c&1)?0xedb88320:0);return c>>>0;});
export function pngCrc32(buffer){let c=0xffffffff;for(let i=0;i<buffer.length;i++)c=CRC_TABLE[(c^buffer[i])&255]^(c>>>8);return(c^0xffffffff)>>>0;}
export async function optimizePngLossless(original,workerOptions){
 try{
  if(!Buffer.isBuffer(original)||original.length>MAX_INPUT||!original.subarray(0,8).equals(SIGNATURE))return original;
  const chunks=[],ids=[];let at=8,ended=false,idEnded=false,sawId=false;
  while(at<original.length){
   if(at+12>original.length)return original;
   const length=original.readUInt32BE(at),end=at+length+12;
   if(end>original.length)return original;
   const type=original.toString('ascii',at+4,at+8),chunk=original.subarray(at,end);
   if(!/^[A-Za-z]{4}$/.test(type)||pngCrc32(chunk.subarray(4,-4))!==chunk.readUInt32BE(chunk.length-4))return original;
   if(!chunks.length&&(type!=='IHDR'||length!==13))return original;
   if(['acTL','fcTL','fdAT'].includes(type))return original; // do not rewrite animated PNGs
   if(type==='IDAT'){if(idEnded)return original;ids.push(chunk.subarray(8,-4));sawId=true;}
   else if(sawId)idEnded=true;
   chunks.push({type,chunk});at=end;
   if(type==='IEND'){if(length||at!==original.length)return original;ended=true;break;}
  }
  if(!ended||!ids.length)return original;
  const compressed=await runPngWorker(Buffer.concat(ids),workerOptions);
  if(!compressed||compressed.length>=ids.reduce((n,b)=>n+b.length,0))return original;
  const packed=Buffer.alloc(compressed.length+12);packed.writeUInt32BE(compressed.length);packed.write('IDAT',4);compressed.copy(packed,8);packed.writeUInt32BE(pngCrc32(packed.subarray(4,-4)),packed.length-4);
  const output=[SIGNATURE];let inserted=false;
  for(const {type,chunk}of chunks){if(type==='IDAT'){if(!inserted)output.push(packed);inserted=true;}else output.push(chunk);}
  const result=Buffer.concat(output);return result.length<original.length?result:original;
 }catch{return original;}
}

export function runPngWorker(input,{WorkerClass=Worker,timeoutMs=8000}={}){
 return new Promise(resolve=>{
  let settled=false;
  // The worker needs no parent flags (plain ESM, node: builtins only), and
  // inheriting them is fragile: hardened launchers and the test runner add
  // execArgv entries that are invalid for workers (--secure-heap,
  // --tls-cipher-list, --node-snapshot, ...), which made the constructor
  // throw and silently disabled the optimizer (suite failure, item 14).
  const worker=new WorkerClass(new URL('./png-optimize-worker.js',import.meta.url),{workerData:input,execArgv:[]});
  const done=value=>{if(settled)return;settled=true;clearTimeout(timer);worker.terminate();resolve(value?Buffer.from(value):null);};
  const timer=setTimeout(()=>done(null),Math.min(8000,Math.max(1,timeoutMs)));
  worker.once('message',done);worker.once('error',()=>done(null));worker.once('exit',()=>done(null));
 });
}
