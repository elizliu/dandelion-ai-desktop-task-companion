// Synthetic SQLite for isolated QA only.
const {DatabaseSync}=require('node:sqlite')
function rich(text){
 const b=Buffer.from(text)
 return Buffer.concat([Buffer.from('\x04\x0bstreamtyped\x81\xe8\x03\x84\x40\x84\x84\x08NSString\x01\x94\x84\x01+','latin1'),
  b.length<128?Buffer.from([b.length]):Buffer.from([129,b.length%256,b.length>>8]),b,Buffer.from([134])])
}
function database(file){
 const db=new DatabaseSync(file)
 db.exec(`CREATE TABLE IF NOT EXISTS chat(style,room_name);
 CREATE TABLE IF NOT EXISTS message(guid TEXT UNIQUE,is_from_me,text,date INTEGER,attributedBody BLOB,thread_originator_guid,reply_to_guid,item_type DEFAULT 0,error DEFAULT 0,associated_message_type DEFAULT 0,date_retracted DEFAULT 0,service);
 CREATE TABLE IF NOT EXISTS chat_message_join(chat_id,message_id UNIQUE);
 CREATE TABLE IF NOT EXISTS chat_handle_join(chat_id,handle_id);
 CREATE INDEX IF NOT EXISTS by_date ON message(date)`)
 const put=db.prepare('INSERT INTO message(guid,is_from_me,text,date,attributedBody,reply_to_guid,service) VALUES(?,?,?,?,?,?,?)')
 let n=db.prepare('SELECT count(*) AS n FROM message').get().n
 function add(chat,text,opt={}){
  const {mine=false,group=false,body=null,parent=null,age=600000,service='iMessage'}=opt
  if(!db.prepare('SELECT 1 FROM chat WHERE rowid=?').get(chat)){
   db.prepare('INSERT INTO chat(rowid,style) VALUES(?,?)').run(chat,group?43:45)
   for(let i=0;i<(group?3:1);i++)db.prepare('INSERT INTO chat_handle_join VALUES(?,?)').run(chat,i+1)
  }
  const guid='mock-guid-'+(++n)
  const id=put.run(guid,+mine,text,BigInt(Date.now()-978307200000-age+n)*1000000n,body,parent,service).lastInsertRowid
  db.prepare('INSERT INTO chat_message_join VALUES(?,?)').run(chat,id)
  return guid
 }
 return {db,add}
}
function populate(file){
 const {db,add}=database(file)
 for(let i=1;i<=145;i++)add(i,'Everyday conversation')
 add(1,'Please send the synthetic workbook',{service:'SMS'})
 add(149,'Could you share a file?',{group:true})
 add(146,'Can you send that?',{group:true})
 add(146,'@Example please send the synthetic schedule',{group:true})
 add(146,'I will confirm the place',{mine:true,group:true})
 add(147,null,{body:rich('Are you available tomorrow?')})
 add(150,'DandeLion test only: please send a test reply. No real task or obligation — you can ignore this while I check detection.')
 add(151,'Please send a test reply. No real task or obligation — you can ignore this while I check detection.')
 add(148,null,{body:Buffer.from('bad data')})
 db.close()
}
module.exports={database,rich,populate}
