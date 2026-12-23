const m=require('./model')
function candidate(s,tasks,now=new Date()){
 const h=now.getHours()
 if(!s.hours||s.quiet||h<s.start||h>=s.end||now-(s.lastAlert||0)<900000)return
 const order=['Urgent','Overdue','Reply needed','Today','Check in','Tomorrow','Start preparing','Opportunity closing']
 return tasks.filter(t=>m.reminder(t)&&now-(s.sent[t.id]||0)>=s.hours*3600000)
 .sort((a,b)=>order.indexOf(m.reminder(a))-order.indexOf(m.reminder(b))||(s.sent[a.id]||0)-(s.sent[b.id]||0))[0]
}
module.exports={candidate}
