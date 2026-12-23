const test=require('node:test'),assert=require('node:assert/strict'),{sync}=require('./sync'),m=require('./model')
test('two simulated clients, offline, disjoint edit, completion and conflict',async()=>{
 const original=require('./fixtures')()[0]
 let remote=[original],online=false,saved
 const provider={
 read:async()=>{if(!online)throw Error('offline');return {tasks:remote}},
 compareAndSet:async t=>{remote=m.apply(remote,t);return remote[0]}
 }
 const persist=async c=>saved=structuredClone(c)
 const cache={pending:[{base:original,local:{...original,title:'Desktop'},operationId:'1'}]}
 await assert.rejects(sync(cache,provider,persist),/offline/)
 assert.equal(cache.pending.length,1)
 online=true;remote=m.apply(remote,{...original,note:'Web'})
 await sync(cache,provider,persist)
 assert(saved.lastSync);assert.equal(saved.pending.length,0)
 assert.equal(remote[0].title,'Desktop');assert.equal(remote[0].note,'Web')
 const base=remote[0]
 remote=m.apply(remote,{...base,status:'done'})
 await sync({pending:[{base,local:{...base,note:'Pending'},operationId:'2'}]},provider,persist)
 assert.deepEqual(saved.conflicts[0].fields,['status']);assert.equal(saved.pending.length,1)
 assert.equal(remote[0].status,'done')
})
