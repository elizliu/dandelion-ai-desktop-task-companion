'use strict'
// Raw content is confined to this read-only worker. Its output vocabulary is fixed.
const {DatabaseSync}=require('node:sqlite')
const {createHash}=require('node:crypto')
const {parentPort,workerData}=require('node:worker_threads')
const digest=s=>createHash('sha256').update(s).digest('hex')
const key=guid=>'message-'+digest(String(guid))
const epoch=978307200000,windowMs=48*3600000
const limit=64
function attributed(blob){
 // Accept only a single length-delimited NSString in the typedstream envelope.
 // No unarchiving, class instantiation, plist parsing or speculative text scraping.
 if(!(blob instanceof Uint8Array)||blob.length>16384)return ''
 const b=Buffer.from(blob)
 if(!b.subarray(0,13).equals(Buffer.from('\x04\x0bstreamtyped','latin1')))return ''
 const cls=b.indexOf('NSString',13),tag=b.indexOf(Buffer.from([1,43]),cls+8)
 if(cls<13||tag<0||tag-cls>128||b.indexOf(Buffer.from([1,43]),tag+2)!==-1)return ''
 let p=tag+2,n=b[p++]
 if(n===129){if(p+2>b.length)return '';n=b.readUInt16LE(p);p+=2}
 else if(n>=128)return ''
 if(!n||n>2048||b[p+n]!==134)return ''
 try{
  const text=new TextDecoder('utf8',{fatal:true}).decode(b.subarray(p,p+n))
  return /[\x00-\x08\x0b-\x1f\ufffc\ufffd]/u.test(text)?'':text
 }catch{return ''}
}
const blocked=/https?:|www\.|\d{4,}|\b(?:otp|code|verification|verify|password|passcode|security|pin|login|two.factor|authentication|bank|payment|credit|debit|account|wire|venmo|cashapp|medical|doctor|prescription|medication|diagnosis|health|therapy|hospital|insurance|sexual|intimate|ssn|confidential|private|secret|automated|notification|alert|unsubscribe|promo|coupon|offer|discount|sale|delivery|shipped|tracking|appointment|reminder|do not reply|no.reply|reply stop|reply yes|text stop|opt.out|vocab\w*|word of the day|flashcards?|translation|translate|definition|means|example sentence|synonym|cancelled|canceled|never mind|nevermind|no need|do not|don't|don’t)\b|[$€£]/iu
const promise=/^(?:(?:yes|sure|ok(?:ay)?|thanks|yep)[,!. ]+)?(?:i['’]ll|i will|let me) (?:also )?(send|share|email|bring|book|check|submit|finish|call|confirm)\b/i
const request=/^(?:please (?:send|share|email|confirm|call|check|bring|submit|review|reply|let me know)|let me know (?:if|when|whether)|are you (?:free|available)|(?:can|could|would|will) you (?:please )?(?:send|share|email|confirm|call|check|bring|submit|review|reply|meet|help|join|attend|finish|book|let me know))\b/i
function answer(text){
 if(/^(?:i (?:have |just )?)?(?:sent|shared|emailed|submitted|confirmed|finished|done|booked|called|attached|here you go|here it is)\b/i.test(text))return 'done'
 if(/^(?:yes|no|yep|nope|i(?:['’]m| am) (?:free|available|busy)|i can(?:not|['’]t)? (?:come|attend|make it))\b/i.test(text))return 'availability'
 return ''
}
function nonObligation(text){
 return /\b(?:test only|only a test|just a test|no (?:real |actual )?(?:task|obligation|action|response|reply)(?: required| needed)?|(?:you (?:can|may)|please) ignore (?:this|that|it)|ignore this (?:message|test)|no need to (?:reply|respond|act)|do not (?:reply|respond))\b/i.test(text.replace(/\s+/g,' '))
}
function classify(text,{mine,group,names=[],directed=false}){
 text=text.trim().replace(/\s+/gu,' ')
 if(!text||text.length>400||nonObligation(text)||blocked.test(text)||/\b(?:coupon|deal|gift card|passkey|unsubscribe|verification|2fa|crypto|invoice|debt|loan|routing number|card number|meds|nude|diagnos\w*|prescription|test result|automatically|access key|wire transfer|birth date)\b|@\w+\.[a-z]{2,}/i.test(text))return {}
 if(mine){
  const verb=promise.exec(text)?.[1]?.toLowerCase()
  if(verb&&!/\b(?:if|maybe|might|probably|perhaps|try|unless)\b|\?/i.test(text))return {summary:'Follow through · '+verb,answer:'promise'}
  return {answer:answer(text)}
 }
 text=text.replace(/^(?:hey|hi|hello)[ ,!]+/i,'')
 for(const name of names){
  const target=text.startsWith('@')?text.slice(1):text
  const rest=target.slice(name.length)
  if(name&&target.slice(0,name.length).toLowerCase()===name.toLowerCase()&&/^[,:!\s-]/.test(rest)){
   directed=true;text=rest.replace(/^[,:!\s-]+/,'');break
  }
 }
 if(group&&!directed)return {}
 if(/^(?:can|could|will|would) you (?:please )?(?:send|share|email) (?:me )?(?:an? )?(?:ad|promo|payment|donation|tip)\b/i.test(text))return {}
 if(!request.test(text)||/\b(?:you all|anyone|everybody|everyone|you guys|somebody)\b/i.test(text))return {}
 return {summary:/\b(send|share|email)\b/i.test(text)?'Send requested item':/\b(free|available|attend|meet|join|confirm)\b/i.test(text)?'Confirm availability':'Reply in Messages'}
}
function open(file,now,names,excluded,checkpoint){
 const db=new DatabaseSync(file,{readOnly:true})
 try{
  db.exec('PRAGMA query_only=ON; PRAGMA trusted_schema=OFF; PRAGMA busy_timeout=250')
  const cols=new Set(db.prepare('PRAGMA table_info(message)').all().map(c=>c.name))
  const chatCols=new Set(db.prepare('PRAGMA table_info(chat)').all().map(c=>c.name))
  const optional=(c,other='NULL')=>cols.has(c)?'m.'+c:other
  const cutoff=BigInt(now-epoch-windowMs)*1000000n
  const high=db.prepare('SELECT coalesce(max(rowid),0) AS n FROM message').get().n
  const full=!checkpoint?.last||checkpoint.cursor>high||now-(checkpoint.swept||0)>=1800000||now<checkpoint.last
  const low=full?(db.prepare('SELECT min(rowid+0) AS n FROM message WHERE date>=?').get(cutoff).n??(high+1))-1:checkpoint.cursor
  let cursor=low
  const chat=chatCols.size?'LEFT JOIN chat c ON c.rowid=j.chat_id':''
  const groupHint=[chatCols.has('style')?'c.style=43':'0',chatCols.has('room_name')?"length(coalesce(c.room_name,''))>0":'0'].join(' OR ')
  const ref=cols.has('reply_to_guid')?"nullif(m.reply_to_guid,'')":'NULL'
  const rich=cols.has('attributedBody')?'CASE WHEN length(m.attributedBody)<=16384 THEN m.attributedBody END':'NULL'
  const rows=db.prepare(`SELECT m.rowid AS rowId,m.guid,m.is_from_me AS mine,CAST(m.date/1000000 AS INTEGER) AS ms,
   j.chat_id AS chatId, (SELECT count(*) FROM chat_message_join j2 WHERE j2.message_id=m.rowid)>1 AS ambiguous,
   CASE WHEN m.is_from_me=1 THEN (SELECT cm.message_id FROM chat_message_join cm
    WHERE cm.chat_id=j.chat_id AND cm.message_id<m.rowid ORDER BY cm.message_id DESC LIMIT 1) END AS previous,(${groupHint}) AS grouped,
   (SELECT count(*) FROM chat_handle_join WHERE chat_id=j.chat_id) AS members,
   coalesce(${ref},${optional('thread_originator_guid')}) AS parent,
   coalesce(${optional('date_retracted','0')},0)>0 AS withdrawn,
   substr(m.text,1,401) AS body, ${rich} AS rich
   FROM message m NOT INDEXED
   LEFT JOIN chat_message_join j ON j.message_id=m.rowid AND j.chat_id=(SELECT min(x.chat_id) FROM chat_message_join x WHERE x.message_id=m.rowid)
   ${chat}
   WHERE m.rowid>? AND m.rowid<=? AND m.date>=? AND m.item_type=0 AND m.error=0
   AND coalesce(m.associated_message_type,0)=0 ORDER BY m.rowid LIMIT ?`)
  const own=db.prepare(`SELECT 1 FROM message p JOIN chat_message_join j ON j.message_id=p.rowid
   WHERE p.guid=? AND p.is_from_me=1 AND j.chat_id=? AND p.date>=? AND p.item_type=0 LIMIT 1`)
  const ignored=new Set(excluded)
  return {close:()=>db.close(),page(){
   const batch=rows.all(cursor,high,cutoff,limit)
   const events=[]
   let unreadable=0
   for(const r of batch){
    cursor=r.rowId
    if(!r.guid||!r.chatId||r.mine==null||r.ms+epoch>now+60000){unreadable++;continue}
    const chatKey=digest('chat:'+r.chatId)
    if(ignored.has(chatKey))continue
    const group=!!r.grouped||r.members!==1||r.ambiguous===1
    const id=key(r.guid),time=epoch+r.ms
    const parent=typeof r.parent==='string'&&r.parent.length<=256?r.parent:''
    const meta={id,chatKey,time,group,mine:!!r.mine,row:r.rowId,previous:r.previous}
    if(r.ambiguous){unreadable++;continue}
    if(r.withdrawn){events.push({...meta,withdrawn:true});continue}
    const plain=r.body?.trim()
    const body=plain&&!/[\ufffc\ufffd]/.test(plain)?plain:attributed(r.rich)
    if(!body){unreadable++;continue}
    const directed=!!(group&&!r.mine&&parent&&own.get(parent,r.chatId,cutoff))
    const decision=classify(body,{mine:r.mine,group,names,directed})
    events.push({...meta,...decision,parent:parent?key(parent):null})
   }
   const done=batch.length<limit||cursor>=high
   return {events,unreadable,count:batch.length,done,full,checkpoint:done?{cursor:high,last:now,swept:full?now:checkpoint.swept}:null}
  }}
 }catch(e){db.close();throw e}
}
module.exports={open,nonObligation,classify,attributed,key,limit,windowMs,answer}
if(parentPort){
 let reader
 try{
  reader=open(workerData.file,workerData.now,workerData.names,workerData.excluded,workerData.checkpoint)
  const step=()=>{
   try{
    const result=reader.page()
    if(result.done)reader.close()
    parentPort.postMessage(result)
    if(!result.done)parentPort.once('message',step)
    else parentPort.close()
   }catch{try{reader.close()}catch{}parentPort.postMessage({failed:true});parentPort.close()}
  }
  step()
 }catch{parentPort.postMessage({failed:true});parentPort.close()}
}
