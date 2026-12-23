// Original resting drawings, compact turn, and six longer reach poses.
const motion=(()=>{
 const canvas=document.querySelector('#cub'),ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.scale(2,2);ctx.imageSmoothingQuality='high'
 const sheets=['wake.png','chase.png','reach.png','blink.png','hop.png','tuft.png','flow.png'].map(src=>{const img=new Image();img.src=src;return img})
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let latest,action='',start=0,ready=false
 Promise.all(sheets.map(img=>img.decode())).then(()=>{ready=true;if(latest)show(latest)})
 // Each frame is registered to the contact line under the weight-bearing paws.
 // These are drawing coordinates within each cell, independent of window size.
 const floor=[[275,274,277,297],null,[431,433]]
 // Each beat stores elapsed ms, supporting toe in the drawing, and its
 // planted position in the window. Adjacent poses reuse a contact point.
 const steps=[
 [0,55,290,31,120],[106,60,293,31,120],
 [258,110,271,53,113],[364,77,275,53,113],
 [456,146,268,78,109],[536,161,274,78,109],
 [616,145,269,68,108],[695,144,268,64,109],
 [786,68,250,35,110],[886,106,262,35,110],
 [962,121,262,39,112],[1036,123,263,39,112],
 [1126,140,256,50,117],[1218,143,256,55,117],
 [1318,118,238,51,114],[1422,145,251,63,118]
 ]
 // One forelock taken directly from the sleeping cub, in ear-relative
 // coordinates. Keep its pencil strokes and silhouette stable at desktop size.
 let hair,sleepHair
 function coat([x,y,angle],left,top,scale,asleep=false,fixed=false){
  if(!hair){
   hair=document.createElement('canvas');hair.width=124;hair.height=106
   const p=hair.getContext('2d')
   p.save();p.translate(62,56);p.rotate(.56);p.drawImage(sheets[3],-96,-104);p.restore()
   p.globalCompositeOperation='destination-in'
   p.translate(62,56);p.scale(1,.83)
   const edge=p.createRadialGradient(0,-12,28,0,-12,61)
   edge.addColorStop(0,'black');edge.addColorStop(.56,'#000e');edge.addColorStop(1,'transparent')
   p.fillStyle=edge;p.fillRect(-62,-70,124,140)
  }
  ctx.save();ctx.translate(left+x*scale,top+y*scale);ctx.rotate(angle*Math.PI/180)
  if(asleep){
   // Lift the tips above the outline while leaving the roots at the brow.
   ctx.scale(1.11,1.18)
   if(!sleepHair){
    sleepHair=document.createElement('canvas');sleepHair.width=124;sleepHair.height=106
    const ink=sleepHair.getContext('2d');ink.filter='contrast(117%) brightness(94%) saturate(91%)'
    ink.drawImage(hair,0,0)
   }
   ctx.drawImage(sleepHair,-62,-61)
   // Taper a few ink lines along the wave of the locks at icon scale.
   ctx.fillStyle='rgba(104,62,32,.38)'
   ctx.fill(new Path2D('M-38 3 Q-36 -9 -45 -18 Q-32 -12 -38 3 M-23 -6 Q-23 -22 -35 -27 Q-19 -23 -23 -6 M-9 -17 Q-12 -31 -19 -35 Q-8 -32 -9 -17 M2 -8 Q3 -26 13 -36 Q6 -25 2 -8 M15 -11 Q22 -25 32 -25 Q21 -22 15 -11 M-6 26 Q-16 20 -17 8 Q-13 20 -6 26 M3 23 Q-3 18 -1 6 Q1 17 3 23 M20 13 Q18 2 25 -5 Q21 3 20 13'))
  }else{
   const active=!fixed&&['hop','circle'].includes(canvas.dataset.variant)
   ctx.scale(active?.375:.335,active?.367:.318);ctx.drawImage(active&&sleepHair?sleepHair:hair,-62,active?-63:-67)
  }
  ctx.restore()
 }
 // Crown positions in the source art. Tilt follows the ears, independent
 // of stride, ground alignment, takeoff and landing height.
 // Reuse the actual seated head as the three-quarter view in both directions.
 const cheek=new Path2D('M1005 403Q1003 384 1014 375L1014 349L1055 312L1110 302L1156 315L1172 349L1161 377Q1170 412 1146 433Q1122 456 1080 440L1065 433Q1036 444 1014 424Z')
 function restingFace(x,y,tilt,left=false,mask=true){
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt*Math.PI/180)
  ctx.scale(left?-.39:.39,.39);ctx.translate(-1085,-380)
  ctx.save()
  // Mask any remaining muzzle from the body drawing before the new profile.
  ctx.beginPath();ctx.ellipse(1145,390,39,43,0,0,2*Math.PI);ctx.clip()
  if(mask)ctx.clearRect(1105,343,86,91);ctx.restore()
  ctx.save();ctx.clip(cheek);ctx.drawImage(sheets[3],0,0);ctx.restore()
  ctx.scale(1/.39,1/.39);coat(restHead[7],0,0,.39,false,true)
  ctx.restore()
 }
 const walkHead=[
  [217,125,-8],[520,109,-15],[846,114,13],[1158,110,28],
  [196,397,9],[493,404,-12],[749,411,2],[1051,425,3],
  [121,706,8],[443,705,23],[757,701,24],[1078,699,20],
  [161,1023,0],[464,1017,2],[819,1024,5],[1144,1025,-3]
 ]
 const leapHead=[
  [204,151,-18],[513,114,-30],[815,84,-32],[1133,62,-30],
  [206,385,-20],[518,389,-21],[801,395,-17],[1110,406,-8],
  [117,729,-13],[402,755,-8],[741,716,20],[1034,670,22],
  [112,993,22],[445,1007,4],[811,1016,-10],[1142,1059,-10]
 ]
 const restHead=[
  null,null,null,null,[111,416,-27],[426,394,-23],[783,377,-22],[1083,348,-22],
  [206,679,21],[518,680,22],[826,678,16],[1134,669,17],
  [199,988,18],[511,993,20],[818,989,20],[1083,975,-18]
 ]
 const playHead=[
  [218,111,-4],[525,110,3],[839,108,17],[1129,108,31],
  [216,390,-12],[520,391,-11],[829,395,-11],[1141,394,-10],
  [200,691,-13],[493,686,-13],[784,680,-15],[1087,681,-15],
  [163,983,-13],[474,986,7],[776,996,7],[1082,985,-18]
 ]
 const stretchHead=[
  [107,95,-18],[378,96,-19],[627,87,-19],[879,82,-18],[1128,69,-18],
  [143,326,-12],[389,355,-6],[627,366,-3],[868,386,3],[1111,396,6],
  [151,636,5],[392,629,2],[630,624,0],[872,623,0],[1113,627,2],
  [153,858,5],[395,840,3],[633,824,-4],[887,805,-10],[1129,791,-13],
  [168,1036,-10],[407,1035,-12],[641,1033,-14],[875,1033,-17],[1114,1030,-19]
 ]
 function pose(sheet,i,x=0,y=0,size=121,t=0){
 const image=sheets[sheet],cols=sheet===2?3:4,cell=image.width/cols,col=i%cols,row=Math.floor(i/cols)
 const baseline=sheet===1?steps[i][2]:floor[sheet][row]
 const anchor=sheet===1?steps[i][1]:cell/2
 const scale=size/cell
 // Grow about the old center line. Avoid scaling the distance between
 // the feet and the window edge when switching between atlas sizes.
 const dx=68+x-anchor*scale+(anchor-cell/2)*(scale-111/cell)
 const dy=120+y-baseline*scale
 ctx.clearRect(0,0,136,132)
 ctx.save()
 if(sheet===1&&(i===6||i===7)){
  // Keep the single tail rising from the rump behind the ears.
  ctx.translate(dx,dy);ctx.scale(scale,scale)
  ctx.clip(new Path2D(i===6?
   'M0 0H83L94 70Q138 67 161 112L184 124Q212 87 252 97L278 74H314V314H0Z':
   'M0 0H57L66 92Q91 79 122 96L159 74L194 56H314V314H0Z'))
  ctx.scale(1/scale,1/scale);ctx.translate(-dx,-dy)
 }
 ctx.drawImage(image,col*cell+1,row*cell+1,cell-2,cell-2,dx+scale,dy+scale,size-2*scale,size-2*scale)

 ctx.restore()
 const face=[[232,155,19],null,[837,141,-12],[1140,138,5],null,null,null,[1041,444,-23],[102,735,-22],[430,733,-6],[746,730,-7],[1064,725,-6],null,[463,1046,20],[822,1055,21],[1158,1052,18]][i]
 if(face){
  const [lean,nod,roll]=[[0,-1,-5],[0,0,0],[1,-1,4],[0,-1,4],[0,0,0],[0,0,0],[0,0,0],[-1,1,0],[1,-1,4],[2,0,1],[1,-1,0],[1,1,0],[0,0,0],[2,1,1],[2,0,-1],[0,-2,-1]][i]
  restingFace(dx+(face[0]-col*cell)*scale+t*lean,dy+(face[1]-row*cell)*scale+t*nod,face[2]+roll*t,i>=2&&i<=11)
 }
 else if(sheet===1)coat(walkHead[i],dx-col*cell*scale,dy-row*cell*scale,scale)
 canvas.dataset.frame=(sheet===1?'turn':'pose')+(sheet===2?i+4:i)
 }
 const feet=[237,237,237,237,560,563,572,575,881,883,884,884,1206,1204,1205,1209]
 const bounds=[0,280,600,916,1254]
 let restingBase
 function cub(i,lift=0,flick=0,shake=0){
  const row=i>>2,w=313.5,top=bounds[row],h=bounds[row+1]-top
  ctx.clearRect(0,0,136,132)
  ctx.save();ctx.translate(68,120);ctx.scale(.39,.39);ctx.translate(-w/2,-feet[i])
  const draw=()=>{
   ctx.drawImage(sheets[3],i<4?0:i%4*w,top,w,h,0,top,w,h)
   if(i<4)coat([96,104,-32],0,0,1,true)
   if(i===4)coat(restHead[4],0,0,1,true)
  }
  if(i<4&&restingBase){
   ctx.save();ctx.resetTransform();ctx.drawImage(restingBase,0,0);ctx.restore()
  }else{
   draw()
   if(i<4){
    restingBase=document.createElement("canvas");restingBase.width=canvas.width;restingBase.height=canvas.height
    restingBase.getContext("2d").drawImage(canvas,0,0)
   }
  }
  if(lift){
   // The haunch rises behind the bow. Keep the cheek, paws and curled tail grounded.
   ctx.save();ctx.beginPath();ctx.moveTo(194,83);ctx.lineTo(311,83);ctx.lineTo(311,193)
   ctx.quadraticCurveTo(264,214,214,195);ctx.lineTo(193,128);ctx.clip()
   ctx.clearRect(190,80,124,140);ctx.translate(0,-lift);draw();ctx.restore()
  }

  if(i>0&&i<4){
   // Expose only the eyelids. The bow, ears and forelock stay in register.
   ctx.save();ctx.beginPath()
   ctx.ellipse(116,179,15,11,-.52,0,Math.PI*2)
   ctx.moveTo(175,151);ctx.ellipse(162,151,10,12,-.52,0,Math.PI*2)
   ctx.clip();ctx.drawImage(sheets[3],i*w,0,w,h,0,0,w,h);ctx.restore()
  }
  if(shake){
   ctx.save()
   ctx.clip(new Path2D('M0 16H198V113L189 126Q207 175 165 198L87 201L54 193L0 202Z'))
   ctx.clearRect(0,0,202,204)
   ctx.translate(124,185);ctx.rotate(shake);ctx.translate(-124,-185-Math.abs(shake)*32)
   draw();ctx.restore()
  }
  if(flick){
   ctx.save();ctx.beginPath();ctx.ellipse(166,84,38,35,0,0,Math.PI*2);ctx.clip()
   ctx.clearRect(126,45,85,80);ctx.translate(158,112);ctx.rotate(flick);ctx.translate(-158,-112);draw();ctx.restore()
  }
  ctx.restore()
  if(i>4)coat(restHead[i],68-(i%4+.5)*w*.39,120-feet[i]*.39,.39,false,true)
  if(canvas.dataset.frame!=='eye'+i)canvas.dataset.frame='eye'+i
 }
 let timer,earAt=0,bag=[],previous,sequence=[]
 let hoverTimer,disturbed=-Infinity
 const target=document.querySelector('#lion')
 const sleeping=()=>ready&&latest?.bow&&!latest.open&&!latest.quiet&&!reduce.matches&&!action
 function cancelHover(){clearTimeout(hoverTimer);disturbed=-Infinity}
 target.addEventListener('pointerenter',e=>{
  if(e.buttons||!sleeping())return
  clearTimeout(hoverTimer)
  hoverTimer=setTimeout(()=>{
   if(sleeping()&&target.matches(':hover')){
    disturbed=performance.now();clearTimeout(timer);idle()
   }
  },430)
 })
 target.addEventListener('pointerleave',()=>clearTimeout(hoverTimer))
 target.addEventListener('pointerdown',cancelHover)
 function idle(){
  const now=performance.now(),t=(now-start)%4100
  const phase=t<1600?t/1600:Math.max(0,1-(t-1600)/2260)
  const dt=now-earAt
  if(dt>340)earAt=now+4700+Math.random()*7800
  const flick=dt>=0&&dt<340?.34*Math.sin(dt*Math.PI/170)*Math.exp(-dt/167):0
  const u=(now-disturbed)/810
  const shake=u<1?.103*Math.sin(u*4*Math.PI)*Math.sin(Math.PI*u)*(1.3-u):0
  const lift=6*(1-Math.cos(Math.PI*phase))
  cub(0,lift,shake?0:flick,shake)
  if(u<1)canvas.dataset.frame='stir'
  timer=setTimeout(idle,u<1||dt>=-50&&dt<340?17:40)
 }
 let previousPairDone=false
 function pick(){
  if(!bag.length)bag=['alert','blink','yawn','circle','paw','tail','hop']
  if(location.search==='?pair=1'&&bag.length>=6&&!previousPairDone){
   const first=bag.length===7
   previousPairDone=!first
   return previous=bag.splice(bag.indexOf(first?'hop':'circle'),1)[0]
  }
  if(!previous&&location.search==='?bound=1')return previous=bag.pop()
  if(!previous&&location.search==='?tail=1')return previous=bag.splice(bag.indexOf('tail'),1)[0]
  if(!previous&&location.search==='?yawn=1')return previous=bag.splice(bag.indexOf('yawn'),1)[0]
  let n
  do{n=Math.floor(Math.random()*bag.length)}while(bag[n]===previous&&bag.length>1)
  return previous=bag.splice(n,1)[0]
 }

 // Anchor the hind feet through takeoff and the forefeet on impact.
 const bottoms=[285,281,285,282,551,530,548,590,902,895,888,886,1174,1185,1171,1205]
 function jump(i,height,offset){
  const top=[0,301,616,922,1254],row=i>>2
  const x=(i%4)*313.5,y=top[row],h=top[row+1]-y
  const scale=.396
  ctx.clearRect(0,0,136,132)
  ctx.drawImage(sheets[4],x,y,313.5,h,68-156.75*scale+offset,120-height-(bottoms[i]-y)*scale,313.5*scale,h*scale)
  const base=68-(156.75+x)*scale+offset
  const head=[[214,180,6],[522,141,0],[826,110,-4],[1140,87,-5],[219,412,1],[525,412,7],null,null,[116,763,-34],[411,781,-28],[732,743,-6],[1022,699,-2],[96,1014,0],null,[818,1042,13],[1147,1086,9]][i]
  if(head)restingFace(base+head[0]*scale,120-height+(head[1]-bottoms[i])*scale,head[2],i>=8&&i<=12)
  else coat(leapHead[i],base,120-height-bottoms[i]*scale,scale)
  canvas.dataset.frame='hop'+i
 }
 // Toe lines and lateral adjustments keep the supporting foot still across each step.
 const tuftFloor=[310,310,309,309,600,599,599,599,895,894,894,895,1203,1203,1201,1201]
 const tuftShift=[-5,-4,-1,3,-5,-4,-2,1,0,5,6,6,3,3,4,2]
 function tail(i){
  const row=i>>2,edges=[0,330,620,922,1254],y=edges[row],h=edges[row+1]-y
  const scale=.39,w=313.5
  ctx.clearRect(0,0,136,132)
  ctx.drawImage(sheets[5],i%4*w,y,w,h,68-w*scale/2+tuftShift[i],120-(tuftFloor[i]-y)*scale,w*scale,h*scale)
  coat(playHead[i],68-(i%4+.5)*w*scale+tuftShift[i],120-tuftFloor[i]*scale,scale)
  canvas.dataset.frame='tail'+i
 }

 // Register each drawing to its own paw line, excluding neighboring cells.
 const cuts=[[0,277,518,750,994,1254],[0,264,504,746,990,1254],[0,269,512,754,993,1254],[0,269,511,741,990,1254],[0,269,522,751,980,1254]]
 const lines=[0,260,505,743,982,1254]
 const ground=[238,238,236,236,236,481,481,481,481,481,729,729,729,729,728,968,967,967,967,966,1219,1218,1217,1217,1217]
 const anchors=[153,395,635,877,1117,142,388,630,871,1113,147,391,636,878,1119,145,390,627,870,1114,142,390,630,870,1113]
 function flow(i,dx=0,t=0){
  const active=canvas.dataset.variant==='circle'||canvas.dataset.variant==='hop'
  if(active&&i===24){
   // Finish on the exact idle pixels. The head eases onto its resting mark.
   cub(7)
   const remaining=(1-t)**2
   if(remaining>.02)restingFace(63.03+2*remaining,43.95+1.2*remaining,3*remaining)
   canvas.dataset.frame='flow24'
   return
  }
  const r=Math.floor(i/5),col=i%5,x=cuts[r][col],y=lines[r]
  const w=cuts[r][col+1]-x,h=lines[r+1]-y,z=i===1?.455:i===0?.446:.465
  ctx.clearRect(0,0,136,132)
  ctx.save();ctx.translate(68+dx,120);ctx.scale(z,z)
  // The tail follows the hips a beat later than the head.
  if(i>=2&&(!active||i<22)){
   const arc=[0,0,0,.06,.18,.36,.62,.84,.97,1,1,1,1,.98,.96,.92,.85,.69,.48,.32,.22,.12,.06,0,0][i]
   const curl=active&&i>=17?[.64,.68,.63,.47,.25,.1,0,0][i-17]:0
   const sx=-67,sy=-54-93*arc,tx=-119+59*arc+98*curl,ty=Math.max(curl?-202:-230,-19-211*arc-46*Math.sin(Math.PI*arc)-40*curl)
   ctx.beginPath();ctx.moveTo(sx,sy);ctx.bezierCurveTo(-147,sy+25-41*arc,-134+40*curl,ty+10-45*arc-30*curl,tx,ty)
   ctx.lineCap='round'
   for(const [color,width] of [['#906940',14],['#dca669',12],['#efc58a',8]]){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()
   }
   ctx.drawImage(sheets[5],51,105,51,58,tx-20,ty-29,34,39)
  }
  if(active&&i>=22){
   // Use the same tucked tail as the final seat, with the haunch in front.
   ctx.save();ctx.translate(-126+4*(i-22),-71)
   ctx.clip(new Path2D('M0 0H47L75 80H0Z'))
   ctx.drawImage(sheets[3],966,497,88,76,0,0,74,66)
   ctx.restore()
  }
  const trim=active&&[1,2,6,17,18,19,20,21,22,23].includes(i)?[0,28,12,0,0,0,19,0,0,0,0,0,0,0,0,0,0,14,20,16,12,24,18,14][i]:0
  if(trim){
   ctx.beginPath();ctx.rect(x-anchors[i],y-ground[i],w-trim,h)
   ctx.rect(x-anchors[i],-81,w,85);ctx.clip()
  }
  ctx.drawImage(sheets[6],x,y,w,h,x-anchors[i],y-ground[i],w,h)
  ctx.restore()
  const face=[[111,127,5],[385,126,6],[632,117,5],[888,110,4],[1136,93,3],[150,351,9],[397,380,17],null,null,null,null,null,null,null,null,null,null,[646,849,20],[900,830,12],[1141,818,9],[173,1065,10],[412,1063,9],[647,1062,8],[881,1058,5],[1115,1054,0]][i]
  if(face&&active){
   const travel=[[0,0],[2,-1],[2,-1],[1,-1],[0,0],[0,2],[0,2],null,null,null,null,null,null,null,null,null,null,[0,-2],[-1,-2],[-1,0],[-1,0],[-2,0],[-1,0],[-1,-1],[0,0]][i]
   restingFace(68+dx+(face[0]-anchors[i])*z+travel[0]*t,120+(face[1]-ground[i])*z+travel[1]*t,face[2]-2*t,false,i>1)
  }
  else coat(stretchHead[i],68+dx-anchors[i]*z,120-ground[i]*z,z)
  canvas.dataset.frame='flow'+i
 }
 function plan(variant){
  canvas.dataset.variant=variant
  sequence=[]
  let elapsed=0
  function add(ms,draw,continuous=false){sequence.push({at:elapsed,draw,continuous,ms});elapsed+=ms}
  function eyes(...pairs){for(const [i,ms] of pairs)add(ms,()=>cub(i))}
  if(variant==='curl')eyes([7,80],[6,135],[5,145],[4,130],[2,105],[3,150],[1,130],[0,100])
  else{
   if(['blink','yawn','circle'].includes(variant))eyes([1,82],[3,76],[1,48],[0,100],[1,52],[3,61],[2,130],[3,45],[1,40],[0,65],[1,38],[3,42])
   eyes([2,120],[4,93],[5,100])
   function rise(ids){for(const i of ids)add(72,t=>flow(i,0,t),true)}
   function settle(){
    const lateral=variant==='circle'?[10,7,4,1,-1,-3,-4,-5]:[1,1,0,-1,-2,-3,-4,-5]
    lateral.forEach((dx,j)=>add([63,68,75,74,75,80,88,99][j],t=>flow(j+17,dx,t),true))
    eyes([7,120])
   }
   if(variant==='tail'){
    eyes([6,126])
    // Notice, catch, shuffle, then a small pause before letting go.
    ;[142,164,182,155,154,112,110,126,138,122,106,165,270,136,205,146].forEach((ms,i)=>add(ms,()=>tail(i)))
   }else if(variant==='hop'){
    function hold(i,ms,x){add(ms,()=>jump(i,0,x))}
    // Ground line stays fixed during anticipation. In flight track the
    // chest rather than the toes, which tuck and extend independently.
    function flight(keys){
     for(let j=0;j<keys.length-1;j++){
      const [i,ms,x,y,sternum]=keys[j],next=keys[j+1]
      add(ms,t=>jump(i,120-sternum-(y+(next[3]-y)*t),x+(next[2]-x)*t),true)
     }
    }
    rise([1,2,3,4,5])
    hold(1,82,-5);hold(0,122,-6);hold(2,65,-4)
    flight([[3,66,-4,79,40],[4,82,1,71,29],[5,84,7,65,21],[6,88,10,66,33],[7,78,11,75,40],[8,0,9,80,40]])
    hold(8,69,9);hold(9,124,7);hold(10,74,5)
    flight([[11,68,6,78,39],[12,86,1,72,27],[13,94,-3,69,38],[14,92,-9,74,29],[15,0,-8,88,29]])
    hold(15,106,-8);hold(0,78,-5);hold(1,74,-3)
    settle()
   }else if(variant==='paw'){
    eyes([6,125],[8,210],[9,115],[10,110],[11,98],[12,135],[13,95],[14,105],[10,80],[11,95],[12,110],[13,90],[14,135],[9,155],[8,115],[15,130])
   }else if(variant==='circle'||variant==='yawn'){
    const durations=[78,66,65,60,55,66,73,74,82,100,88,90,145,103,85,74,67,63,63,68,65,66,75,92,94]
    durations.forEach((ms,i)=>{if(variant==='yawn'||(i>0&&i<18))add(ms,t=>flow(i,0,t),true)})
    if(variant==='circle')steps.forEach(([ms,,,x,y],i)=>add((steps[i+1]?.[0]??1540)-ms,t=>pose(1,i,x-68,y-120,130,t),true))
    if(variant==="circle")settle()
   }else eyes([6,124])
  }
  add(0,null)
 }
 function frame(now){
  const beat=sequence.findLast(b=>b.at<=now-start)
  if(beat.draw){
   const age=now-start-beat.at
   beat.draw(age/beat.ms)
   timer=setTimeout(()=>frame(performance.now()),Math.max(3,Math.min(beat.ms-age,beat.continuous?15:Infinity)))
   return
  }
  action='';canvas.dataset.playing='false'
  if(latest.open)cub(7)
  else{start=now;earAt=start+2000+Math.random()*3500;idle()}
 }
 function show(s){
  latest=s
  if(s.open||s.quiet||reduce.matches||!s.bow)cancelHover()
  const still=reduce.matches||s.quiet
  canvas.hidden=!ready||!s.bow
  if(!canvas.hidden&&!still&&action&&!['wake','sleep'].includes(s.effect))return
  clearTimeout(timer);action='';canvas.dataset.playing='false'
  if(canvas.hidden)return
  if(still){cub(s.open?7:0);return}
  if(s.effect==='wake'||s.effect==='sleep'){
   action=s.effect;canvas.dataset.playing='true'
   canvas.dataset.variant=s.open?pick():'curl'
   plan(canvas.dataset.variant);start=performance.now();frame(start)
  }else if(s.open)cub(7)
  else{if(!earAt){start=performance.now();earAt=start+2600}idle()}
 }
 reduce.addEventListener('change',()=>{if(latest)show({...latest,effect:null})})
 return show
})()
