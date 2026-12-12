import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import os from 'node:os';
process.env.DATA_DIR=fs.mkdtempSync(os.tmpdir()+'/ras-backup-burst-');process.env.TELEGRAM_BACKUP='false';process.env.BOT_TOKEN='123:SYNTHETIC';
const{store}=await import('../server/store.js');const{config}=await import('../server/config.js');

test('a burst of forced saves during one slow upload shares the next pass instead of one upload each',async()=>{
  config.telegramBackup=true;
  store._apply({alerts:[],stats:{revision:1}});
  store._backupPending=true;store._backupLazy=false;store._backupWritesPaused=false;
  let release;const gate=new Promise((r)=>{release=r});const saved=[];
  store.backup={save:async(json)=>{saved.push(JSON.parse(json).stats.revision);if(saved.length===1)await gate;}};
  const first=store.flushBackup(true);
  const burst=[];
  for(let i=2;i<=6;i++){store.state.stats.revision=i;store._backupLazy=true;burst.push(store.flushBackup(true));}
  release();
  assert.deepEqual(await Promise.all([first,...burst]),[true,true,true,true,true,true]);
  assert.equal(saved.length,2,'one upload for the pass already in flight plus one for the whole burst');
  assert.equal(saved.at(-1),6,'the pinned snapshot carries the newest state');
  config.telegramBackup=false;store.backup=null;
});

test('a save that lands after the burst pass still gets its own upload',async()=>{
  config.telegramBackup=true;
  store._apply({alerts:[],stats:{revision:1}});
  store._backupPending=true;store._backupLazy=false;store._backupWritesPaused=false;
  let release;const gate=new Promise((r)=>{release=r});const saved=[];
  store.backup={save:async(json)=>{saved.push(JSON.parse(json).stats.revision);if(saved.length===1)await gate;}};
  const first=store.flushBackup(true);
  store.state.stats.revision=2;store._backupLazy=true;
  const second=store.flushBackup(true);
  release();
  await first;await second;
  store.state.stats.revision=3;store._backupLazy=true;
  const third=store.flushBackup(true);
  assert.equal(await third,true);
  assert.equal(saved.at(-1),3,'the later change is pinned, not swallowed by the earlier pass');
  config.telegramBackup=false;store.backup=null;
});

test('routine saves coalesce at 30 minutes by default',()=>{
  const s=fs.readFileSync(new URL('../server/store.js',import.meta.url),'utf8');
  assert.match(s,/process\.env\.BACKUP_COALESCE_MS\) \|\| 1_800_000/);
});
