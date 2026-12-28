const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),h=require('./panel-health')
test('panel health is bounded and strictly sanitizes private fields',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'dande-health-test-'));let now=Date.now()
 try{
  const log=h.create(dir,()=>now)
  for(let i=0;i<110;i++)log.record('pong',{rows:70,click:i,visible:true,title:'SECRET',url:'SECRET',keys:'SECRET',coords:[1,2],pressing:false})
  let rows=JSON.parse(fs.readFileSync(path.join(dir,'panel-health.json'),'utf8'))
  assert.equal(rows.length,80);assert(!JSON.stringify(rows).includes('SECRET'));assert.equal(rows.at(-1).click,109)
  assert.equal(fs.statSync(path.join(dir,'panel-health.json')).mode&0o777,0o600)
  now+=h.ttl+1000;log.record('restore-before',{visible:true});assert.equal(log.read().length,1)
  assert.deepEqual(h.create(dir,()=>now).read(),log.read())
 }finally{fs.rmSync(dir,{recursive:true,force:true})}
})
test('health logger rejects unknown event names and extraneous values',()=>{
 assert.equal(h.clean({at:Date.now(),kind:'raw key'},Date.now()),null)
 const q=h.clean({at:Date.now(),kind:'pong',lagMs:Infinity,nav:-1,visible:'secret',rows:1000000})
 assert.equal(q.nav,0);assert.equal(q.rows,100000);assert(!('visible' in q));assert(!('lagMs' in q))
})
