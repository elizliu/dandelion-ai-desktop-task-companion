// Synthetic unit-test records only.
const {day,apply}=require('./model')
function seed(){
 return [['Outline the literature essay',3,5,0],['Confirm the rehearsal time',4,0],['Check on room approval',5,1],['Return library books',0,-1],['Summer research fellowship',6,6],['Pack a notebook',0,0]].map(([title,kind,n,next],i)=>apply([],{title,kind,date:day(n),next:next===0?day():'',status:i===5?'done':'open',note:i===4?'Sample research placement · eligibility unverified':'',url:''})[0])
}
module.exports=seed
