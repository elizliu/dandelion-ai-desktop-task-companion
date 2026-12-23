const {DatabaseSync}=require('node:sqlite')
const {createHash}=require('node:crypto')
function check(path,person){
 if(!person?.trim())throw Error('Choose one specific phone number or email')
 const db=new DatabaseSync(path,{readOnly:true})
 try{
 db.exec('PRAGMA query_only=ON')
 const rows=db.prepare(`SELECT m.guid, m.is_from_me AS mine,
 substr(m.text,1,400) AS body
 FROM handle h JOIN chat_handle_join ch ON ch.handle_id=h.ROWID
 JOIN chat_message_join cm ON cm.chat_id=ch.chat_id JOIN message m ON m.ROWID=cm.message_id
 WHERE h.id=? AND m.date>?
 AND (SELECT count(*) FROM chat_handle_join c WHERE c.chat_id=ch.chat_id)=1
 AND m.associated_message_type=0 AND m.item_type=0 AND m.error=0
 ORDER BY m.date DESC LIMIT 16`).all(person.trim(),(Date.now()-978307200000-48*3600000)*1000000)
 const partial=rows.some(r=>!r.body)
 const key=createHash('sha256').update(person.trim()).digest('hex')
 let answered=false,promise=null
 for(const r of rows){

 if(!r.body||require('./local-scan').nonObligation(r.body)||/\b(password|security|verification|bank|doctor|medical|diagnosis|code|therapy|otp)\b/i.test(r.body))continue
 if(r.mine){
 answered ||= !!require('./local-scan').answer(r.body.trim())
 if(!promise&&/\b(i['’]ll|i will|let me) (send|share|email|bring|book|check|submit|finish|call|confirm)\b/i.test(r.body)){
 promise={id:key+':promise:'+r.guid,action:'Follow through · '+r.body.match(/\b(send|share|email|bring|book|check|submit|finish|call|confirm)\b/i)[0].toLowerCase()}
 }
 continue
 }
 if(/\b(can you|could you|please send|let me know|are you free|would you|will you|please confirm)\b/i.test(r.body))
 return {key,promise,partial,id:key+':'+r.guid,answered:answered||!!(promise&&/send/i.test(r.body)&&/send|share|email/i.test(promise.action)),action:/send/i.test(r.body)?'Send requested item':/free|confirm/i.test(r.body)?'Confirm availability':'Reply in Messages'}
 }
 return {key,promise,answered,partial}
 }finally{db.close()}
}
module.exports={check}
