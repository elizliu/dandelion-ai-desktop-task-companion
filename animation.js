// Original resting drawings, compact turn, and six longer reach poses.
const motion=(()=>{
 const canvas=document.querySelector('#cub'),ctx=canvas.getContext('2d',{willReadFrequently:true})
 ctx.scale(2,2);ctx.imageSmoothingQuality='high'
 const sheets=['wake.png','chase.png','reach.png','blink.png','hop.png','tuft.png','flow.png'].map(src=>{const img=new Image();img.src=src;return img})
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 let latest,action='',start=0,ready=false
 Promise.all(sheets.map(img=>img.decode())).then(()=>{paleInk();ready=true;if(latest)show(latest)})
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
 // Nose anchors are in drawing coordinates. Only supply the missing fan on
 // painted three-quarter heads. Shorten it against a paw or a carried tuft.
 const quietMuzzle=[154,181,-10,.94,.44]
 const restMuzzle=[
  quietMuzzle,quietMuzzle,quietMuzzle,quietMuzzle,
  [176,482,-18,.94,.88],[485,444,-20],[842,421,-19],[1135,383,-22],
  [214,779,18,.9,.76],[520,780,18,.9,.76],[835,764,16,.91,.77],[1136,765,17,.92,.76],
  [204,1082,17,.92,.76],[520,1084,18,.84],[820,1081,17,.92,.76],[1139,1006,-22]
 ]
 const playMuzzle=[
  [286,164,0,.88,.74],[557,167,-15],[786,177,33,-.84],[1065,169,34,-.75],
  [250,449,-10,.87],[552,449,-13,.88],[856,453,-13,.88],[1166,450,-13,.88],
  [232,756,-13,.88],[526,752,-13,.88],[816,743,-14,.88],[1120,739,-15,.88],
  [200,1052,-14,.88],[508,1061,-12,.88],[804,1081,-9,.94],[1147,1014,-18]
 ]
 const stretchMuzzle=[
  [168,152,-16],[435,145,-16],[686,137,-16],[934,127,-17],[1184,111,-16],
  [195,370,-12],[450,408,-11],[687,423,-15,.94,.76],[924,441,-6,.86,.56],[1166,447,-6,.84,.41],
  [205,678,-8,.82,.59],[447,669,-13,.91,.78],[679,656,-16,.98,.84],[919,656,-16,.98,.84],[1165,668,-15,.91],
  [200,901,-13,.95,.84],[449,886,-13],[691,867,-13],[944,852,-14],[1191,835,-15],
  [220,1085,-14],[459,1082,-15],[690,1079,-16],[925,1072,-16],[1161,1059,-17]
 ]
 // Re-tint only painted whisker ink once, before scaling the poses. Boxes
 // follow each muzzle in atlas pixels, excluding eyes and the nose. The
 // last parameter gives the approximate cheek edge at the strand roots.
 function softenPaint(index,anchors,boxes){
  const art=sheets[index],copy=document.createElement('canvas')
  copy.width=art.width;copy.height=art.height
  const ink=copy.getContext('2d',{willReadFrequently:true})
  ink.drawImage(art,0,0)
  boxes.forEach((box,i)=>{
   if(!box)return
   const [x,y]=anchors[i],[left,top,right,bottom,edge]=box
   const w=right-left,h=bottom-top,ox=x+left,oy=y+top
   const patch=ink.getImageData(ox,oy-3,w,h+6),raw=patch.data.slice()
   const stride=4*w
   for(let v=3;v<h+3;v++)for(let u=0;u<w;u++){
    const k=v*stride+4*u,alpha=raw[k+3]
    if(!alpha)continue
    // The blue bow sits directly behind the sleeping whiskers.
    if(index===3&&i<=4&&(raw[k]-raw[k+2]<35||raw[k+1]-raw[k+2]<8))continue
    const a=k-3*stride,b=k+3*stride
    // Transparent strands outside the cheek are isolated against air.
    // Inside, require a narrow ink valley across the fur, leaving the
    // broad outline, bow and watercolor wash undisturbed.
    const outside=raw[a+3]<60&&raw[b+3]<60
    const valley=Math.min(raw[a+1],raw[b+1])-raw[k+1]
    const fraction=u/(w-1)
    const shaft=left+u>=edge-2
    if(shaft&&(outside||alpha<190&&left+u>edge+3)){
     const opacity=.82-.26*fraction
     patch.data[k]=207+22*fraction
     patch.data[k+1]=174+32*fraction
     patch.data[k+2]=135+39*fraction
     patch.data[k+3]=alpha*opacity
    }else if(alpha>225&&raw[a+3]>215&&raw[b+3]>215&&valley>6){
     const light=Math.min(.91,(valley-6)/34)
     const color=[227,193,151]
     for(let j=0;j<3;j++)patch.data[k+j]+=Math.max(0,color[j]-raw[k+j])*light
    }
   }
   ink.putImageData(patch,ox,oy-3)
  })
  sheets[index]=copy
 }
 function paleInk(){
  softenPaint(3,restMuzzle,[
   [20,-24,38,1,34],null,null,null,[17,-30,49,-2,28],[20,-27,55,1,31],[15,-15,47,11,23],[18,-12,52,16,29],
   [10,-7,42,18,17],[10,-2,41,22,17],[10,-4,40,22,17],[11,-10,43,16,18],
   [9,-3,41,22,17],[9,-3,40,22,17],[8,-3,39,22,16],[19,-12,54,16,29]
  ])
  softenPaint(5,playMuzzle,[
   null,[27,-27,53,1,38],[-22,-32,-13,-12,-20],[-20,-33,-11,-17,-18],
   [21,-20,48,8,29],[27,-24,54,3,37],[26,-24,54,3,37],[23,-25,52,1,32],
   [28,-36,57,-5,38],[27,-35,57,-5,37],[23,-40,53,-10,32],[22,-40,52,-10,31],
   [25,-38,56,-8,34],[25,-38,54,-8,33],[23,-36,53,-6,32],[15,-18,43,10,23]
  ])
  softenPaint(6,stretchMuzzle,[
   [13,-27,44,1,21],[12,-27,43,0,20],[12,-24,40,4,20],[11,-25,39,3,19],[10,-23,38,2,18],
   [11,-24,39,2,19],[12,-23,39,3,19],[12,-25,39,-2,19],[12,-29,39,-5,19],[14,-24,40,0,20],
   [12,-26,38,0,20],[12,-22,40,2,20],[20,-23,46,7,27],[19,-25,46,1,27],[13,-27,41,0,21],
   [12,-26,40,-1,20],[13,-22,37,2,19],[12,-19,37,4,19],[12,-20,37,4,19],[12,-20,37,4,19],
   [12,-17,37,6,19],[12,-16,36,8,19],[12,-17,36,6,19],[12,-21,37,3,19],[13,-18,40,7,21]
  ])
 }
 function whiskers([x,y,tilt,length=1,spread=1],both=false){
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt*Math.PI/180)
  const fan=(amount,weight)=>{
   ctx.save();ctx.scale(Math.sign(amount),1)
   const length=Math.abs(amount)
   const tone=ctx.createLinearGradient(-17,0,-55*length,0)
   tone.addColorStop(0,'rgba(181,142,99,.58)')
   tone.addColorStop(.53,'rgba(255,243,213,.83)')
   tone.addColorStop(1,'rgba(250,235,207,.10)')
   ctx.strokeStyle=tone;ctx.globalAlpha=weight;ctx.lineCap='round'
   const strand=(x,y,bend,tip,width)=>{
    ctx.lineWidth=width*.76;ctx.beginPath();ctx.moveTo(-17,y)
    ctx.quadraticCurveTo(-34*length,bend,-x*length,tip);ctx.stroke()
   }
   strand(52,7,2,5,1.55)
   strand(56,7+6*spread,4+5*spread,6+11*spread,1.6)
   if(spread>.45)strand(49,8+12*spread,8+12*spread,7+22*spread,1.4)
   ctx.restore()
  }
  fan(length,.94)
  if(both)fan(-both,.91)
  ctx.restore()
 }
 const cheek=new Path2D('M1005 403Q1003 384 1014 375L1014 349L1055 312L1110 302L1156 315L1172 349L1161 377L1165 376L1165 402Q1168 416 1146 433Q1122 456 1080 440L1065 433Q1036 444 1014 424Z')
 function restingFace(x,y,tilt,left=false,mask=true){
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt*Math.PI/180)
  ctx.scale(left?-.39:.39,.39);ctx.translate(-1085,-380)
  ctx.save()
  // Mask any remaining muzzle from the body drawing before the new profile.
  ctx.beginPath();ctx.ellipse(1145,390,39,43,0,0,2*Math.PI);ctx.clip()
  if(mask)ctx.clearRect(1105,343,86,91);ctx.restore()
  ctx.save();ctx.clip(cheek);ctx.drawImage(sheets[3],0,0);ctx.restore()
  // The head mask ends at the cheek. Reveal its three painted tips
  // separately, foreshortening them as the head approaches either edge.
  const matrix=ctx.getTransform()
  const room=Math.min(...[370,408].map(y=>{
   const at=matrix.a*1165+matrix.c*y+matrix.e
   return (matrix.a<0?at-3:canvas.width-3-at)/Math.abs(matrix.a)
  }))
  if(room>0){
   ctx.save();ctx.translate(1165,0);ctx.scale(Math.min(1,room/29),1)
   ctx.drawImage(sheets[3],1165,370,29,38,0,370,29,38)
   ctx.restore()
  }
  whiskers(restMuzzle[7])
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
 // Lift a small, feathered lock directly from the approved sleeping curl.
 // Its transparent root overlaps the final few points of the moving shaft.
 let lock
 const exposed=1.16
 const ease=t=>t*t*(3-2*t)
 const emerge=t=>1+(exposed-1)*ease(t)
 function brush(x,y,angle,size=exposed){
  if(!lock){
   const sample=document.createElement('canvas')
   sample.width=272;sample.height=264
   const ink=sample.getContext('2d')
   ink.scale(2,2);ink.imageSmoothingQuality='high'
   ink.save();ink.translate(68,120);ink.scale(.39,.39);ink.translate(-156.75,-237)
   ink.drawImage(sheets[3],0,0,313.5,280,0,0,313.5,280);ink.restore()
   grounded(79,ink,sample)
   lock=document.createElement('canvas')
   lock.width=36;lock.height=22
   const p=lock.getContext('2d')
   p.drawImage(sample,141,217,36,22,0,0,36,22)
   p.globalCompositeOperation='destination-in'
   const fade=p.createLinearGradient(0,0,36,0)
   fade.addColorStop(0,'#0000');fade.addColorStop(.12,'#000');fade.addColorStop(.57,'#000');fade.addColorStop(1,'#0000')
   p.fillStyle=fade;p.filter='blur(0.85px)'
   p.fill(new Path2D('M1 14 Q6 3 16 3 Q24 3 35 9 L35 16 Q14 23 1 14Z'))
  }
  ctx.save();ctx.translate(x,y);ctx.rotate(angle+Math.PI)
  ctx.scale(size,size)
  ctx.drawImage(lock,-6.8,-5.8,16.2,10)
  ctx.restore()
 }
 // Taper from the rump to the brush. Follow the cubic tangent with pencil
 // marks, seeded by curve position so they stay put as the tail moves.
 function lionTail(x,y,a,b,c,d,tx,ty,size=exposed){
  ctx.save();ctx.lineCap='round'
  const path=new Path2D()
  const points=[]
  for(let j=0;j<=48;j++){
   const s=j/48,h=1-s
   const pos=(a,b,c,d)=>h*h*h*a+3*h*h*s*b+3*h*s*s*c+s*s*s*d
   const slope=(a,b,c,d)=>h*h*(b-a)+2*s*h*(c-b)+s*s*(d-c)
   const angle=Math.atan2(slope(y,b,d,ty),slope(x,a,c,tx))
   points.push([pos(x,a,c,tx),pos(y,b,d,ty),angle,3.62-1.11*s])
  }
  for(const sign of [1,-1])for(let j=0;j<=48;j++){
   const [px,py,r,w]=points[sign===1?j:48-j]
   path.lineTo(px-sign*w*Math.sin(r),py+sign*w*Math.cos(r))
  }
  path.closePath();ctx.fillStyle='#edbb81';ctx.fill(path)
  ctx.lineWidth=.85;ctx.strokeStyle='#94603485';ctx.stroke(path)
  const spine=new Path2D()
  spine.moveTo(x,y);spine.bezierCurveTo(a,b,c,d,tx,ty)
  ctx.strokeStyle='#f7ce99';ctx.lineWidth=3.6;ctx.stroke(spine)
  points.forEach(([px,py,r,w],j)=>{
   const k=((j*37%49)/49-.5)*w
   ctx.save();ctx.translate(px,py);ctx.rotate(r)
   ctx.strokeStyle=['#89572a72','#fff1bf99','#b7774377'][j%3]
   ctx.lineWidth=.55
   ctx.beginPath();ctx.moveTo(0,k*1.5);ctx.quadraticCurveTo(1.3,k*1.9,2.4,k*2.1);ctx.stroke()
   // Fine irregular guard hairs break up the rim without flicker.
   const side=(j%2?1:-1)*w
   ctx.strokeStyle=j%3?'#9861387a':'#f9d49abc'
   ctx.beginPath();ctx.moveTo(-.7,side*.66);ctx.lineTo(1.5+k,side*(.96+.17*Math.sin(j*41)));ctx.stroke()
   ctx.restore()
  })
  brush(tx,ty,points[48][2],size);ctx.restore()
 }
 // Hand-registered silhouette cutouts remove only the original broad curls.
 // Draw behind each body in its own moving coordinate system.
 function behind([mask,...curve],offset=0,height=0){
  ctx.save();ctx.translate(offset,-height)
  lionTail(...curve)
  const cut=new Path2D(mask);cut.rect(-150,-150,450,450)
  ctx.clip(cut,'evenodd');ctx.translate(-offset,height)
 }
 const leap=[
  ['M0 0H67V60L42 65Q32 70 26 84H0Z',34,76,6,70,10,38,44,44],
  ['M0 0H67V60L44 64Q34 69 28 83H0Z',36,76,9,67,14,35,48,39],
  ['M0 0H65V56L49 69Q35 72 28 86H0Z',39,75,12,72,7,35,38,31],
  ['M0 0H65V54L51 64Q41 64 33 75H0Z',44,71,15,64,8,31,37,23],
  ['M0 0H68V63L52 77Q42 77 31 86H0Z',46,82,12,81,8,55,25,42],
  ['M0 0H68V73L52 84Q41 82 32 92H0Z',46,89,18,92,4,73,17,54],
  ['M0 0H84L78 50L71 48L66 51L60 49L61 52L54 51L53 56L43 60H0Z',73,61,60,33,33,22,17,44],
  ['M0 0H83L75 32L69 31L65 33L59 30L60 33L54 32L52 35L43 40H0Z',72,47,50,17,27,9,14,32],
  ['M58 0H136V59H111Q100 36 74 43L61 38Z',106,51,132,45,125,12,94,19],
  ['M60 0H136V80H114Q103 58 82 57L61 53Z',104,69,132,59,125,27,90,33],
  ['M60 0H136V84L100 79Q89 56 73 59L58 40Z',97,72,125,67,129,35,103,28],
  ['M68 0H136V93L104 82Q95 70 80 65L70 48Z',94,74,128,79,134,47,114,35],
  ['M69 0H136V86L102 84Q90 70 75 72Z',91,78,123,82,136,59,118,44],
  ['M53 0H136V84L83 83Q77 73 65 69L77 63Q93 49 77 42L71 40L66 38L62 39L56 36Z',72,76,108,73,116,43,92,29],
  ['M0 0H69V57L50 68Q35 69 26 82H0Z',36,76,9,66,14,31,46,36],
  ['M0 0H68V58L46 61Q31 64 22 82H0Z',30,74,6,62,11,34,42,37]
 ]
 const stride=[
  ['M0 0H62V60L47 65Q33 66 24 85H0Z',33,74,9,69,8,35,40,38],
  ['M0 0H63V61L48 65Q34 64 25 80H0Z',36,73,10,69,13,35,43,37],
  ['M0 0H73L62 42L58 48L54 51L55 60Q56 66 62 73L43 69Q31 69 28 80H0Z',37,74,11,69,12,35,39,33],
  ['M0 0H86L80 24L75 32L68 37L63 46L61 55Q61 67 72 74L53 60Q46 60 40 73H0Z',51,67,20,61,22,29,46,25],
  ['M0 0H97L88 20L79 23L74 30L70 42L69 50L73 54L63 58H0Z',78,55,47,51,37,28,58,13],
  ['M0 0H89L78 19L70 24L64 28L56 32L54 42L56 51L60 57L53 60H0Z',69,55,45,50,29,28,48,12],
  ['M76 0H136V88L108 78Q97 55 77 55Z',98,65,123,62,130,36,111,23],
  ['M69 0H136V62H110Q101 44 82 46L73 49Z',100,53,122,42,118,18,96,15],
  ['M71 0H136V73L110 70Q98 51 77 53Z',103,62,128,50,119,17,91,24],
  ['M49 0H136V61L94 58Q84 40 65 42L57 33L52 28Z',87,50,111,44,105,12,77,17],
  ['M47 0H136V61L87 56Q78 41 61 42L57 34L49 28Z',81,50,106,38,97,11,73,15],
  ['M46 0H136V55L85 50Q74 35 59 37L53 30L48 25Z',77,46,103,31,92,9,67,14],
  ['M0 0H136V43L81 39L74 39L67 34L62 35L54 31L46 32L41 36H0Z',74,47,83,24,68,9,46,19],
  ['M0 0H80L63 33L57 31L51 28L49 30L42 28L36 32L29 37H0Z',36,46,30,24,50,10,67,20],
  ['M0 0H68L66 46L52 53Q31 48 22 67H0Z',33,59,9,45,20,13,49,20],
  ['M0 0H65V52L47 61Q31 59 20 76H0Z',28,69,7,54,16,25,42,29]
 ]
 // The caught shaft crosses the body and the paws. Keep those painted
 // overlaps and shade the tip in place, following the lion’s mouth as it turns.
 const caught=[
  [32,53,-1.1],[30,55,-1.1],[48,62,.3],[49,67,.2],
  [101,72,.25],[97,73,.23],[96,73,.3],[97,73,.28],
  [101,75,.28],[97,75,.3],[90,73,.6],[86,70,.7],
  [92,73,.6],[90,78,1.3],[75,117,.1],[65,117,.1]
 ]
 const swatch=document.createElement('canvas')
 swatch.width=136;swatch.height=52
 const src=swatch.getContext('2d')
 function grounded(x,ink=ctx,source=canvas){
  const left=x-8
  ink.save();ink.translate(left,114)
  {
   // Reproject the painted fur along a shallow curl. Preserve the top
   // outline where the haunch meets it, and the paw in front.
   src.clearRect(0,0,136,52)
   src.drawImage(source,2*(left-7),198,136,52,0,0,136,52)
   const mask=new Path2D('M0 2.1 Q3 -3 8 -5 Q20 -2.4 31 -2.3 Q44 -4 54 -14 L64 18 H-10 V4 Q-4 4 0 2.1Z')
   ink.clip(mask)
   ink.clearRect(-2,-14,66,32)
   for(let j=-4;j<126;j++){
    const p=j/2
    const u=Math.min(1,Math.max(0,p/47)),h=u*u*(3-2*u)
    const top=-6+3*Math.sin(Math.PI*u)
    const scale=.52+.48*h
    const shift=(1.2+1.4*Math.sin(Math.PI*2*u))*(1-h)
    const v=top*(1-scale)+shift
    ink.drawImage(swatch,j+14,0,1,52,p,v-15*scale,.5,26*scale)
   }
  }
  {
   ink.globalCompositeOperation='source-atop'
   ink.lineCap='round'
   for(let i=0;i<19;i++){
    const f=(i*13%27)/27,g=(i*7%17)/17
    const y=.1
    ink.strokeStyle=['#8e4d1f74','#af75426e','#80502663','#7c482467','#e9ac6659'][i%5]
    ink.lineWidth=.42+g*.34
    ink.beginPath();ink.moveTo(7+4*g,y+(f-.5)*4)
    ink.quadraticCurveTo(6,y-1+(f-.5)*6,1+3*g,y+1.3+(f-.5)*2.4)
    ink.stroke()
   }
   // A transparent warm glaze, strongest near the tip and fading at
   // the root. The moving brush samples this very same strip of fur.
   const tint=ink.createLinearGradient(1,0,13,0)
   tint.addColorStop(0,'#78411f35')
   tint.addColorStop(.36,'#87482056')
   tint.addColorStop(.7,'#965a302c')
   tint.addColorStop(1,'#965a3000')
   ink.fillStyle=tint
   ink.fill(new Path2D('M0 2 Q4 -4 10 -3 L14 1 Q10 5 2 3Z'))
   // Broken pencil strokes along the grain, kept inside the silhouette.
   ink.strokeStyle='#713c1c86'
   ink.lineWidth=.52
   ink.stroke(new Path2D('M1.2 1.6 Q3 -.9 6.7 -1.7 M4 -.1 Q6.5 -2.1 10 -2.2 M2.8 2.1 Q5 2.9 7.7 2 M6 3 Q8 3.2 10 2.3'))
  }
  ink.restore()
 }
 function seated(i,size){
  const hip=[31,35,34,30,27,26,30,28,27,35][i-6]
  ctx.save();ctx.translate(hip,0)
  ctx.clip(new Path2D('M-32 83H-3Q4 89 1 96Q-1 104 2 109Q3 118 13 119L13 122H-32Z'))
  ctx.clearRect(-32,86,40,38)
  ctx.restore()
  lionTail(hip+6,111,hip-10,116,hip-25,108,hip-17,91,size)
 }
 // A stretch has no baked-in tail. Each key describes the root under the
 // haunch, two handles for the spine, the tuft center.
 const stretchTail=[
  null,null,
  [35,97,19,118,10,113,14,99],
  [33,89,13,107,6,97,15,82],
  [30,81,11,94,5,72,22,61],
  [29,73,6,81,6,45,33,47],
  [29,62,6,65,5,26,33,30],
  [28,52,6,51,7,13,35,18],
  [29,47,7,44,7,8,35,14],
  [30,45,8,39,7,8,35,13],
  [30,45,8,39,7,8,36,13],
  [30,45,8,39,7,8,37,14],
  [30,45,8,39,8,8,38,14],
  [30,45,8,39,8,9,38,15],
  [30,45,8,39,7,9,37,15],
  [30,46,8,40,7,10,36,15],
  [30,50,8,48,6,13,35,18],
  [30,57,7,57,6,22,35,26],
  [30,65,6,69,6,33,33,36],
  [30,74,5,79,6,45,24,47],
  [31,81,10,99,6,72,14,60],
  [32,90,17,112,9,96,14,78],
  [36,102,20,119,6,105,12,89],
  [36,105,20,120,7,106,15,90],
  [39,111,24,116,9,108,18,91]
 ]
 const rising=[
  [30,55,8,47,9,10,45,24],
  [29,67,5,67,7,24,44,35]
 ]
 function stretchBrush(i,t,active){
  const spring=canvas.dataset.variant==='hop'
  function key(n){
   if(spring&&n===6)return [29,62,6,65,12,31,48,42]
   if(spring&&n===17)return [30,55,8,41,17,17,49,35]
   return active&&n>=17&&n<=18?rising[n-17]:stretchTail[n]
  }
  const current=key(i),next=key(i+1)||current
  // Trail the leg. Keep the root planted as the tip sweeps into the next pose.
  const u=t*t*(3-2*t)
  const [x,y,a,b,c,d,tx,ty]=current.map((v,j)=>j<2?v:v+u*(next[j]-v))
  lionTail(x,y,a,b,c,d,tx,ty,i===2?emerge(t):exposed)
 }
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
 if(sheet===1)behind(stride[i]);else ctx.save()
 if(sheet===1&&(i===6||i===7)){
  // Keep the single tail rising from the rump behind the ears.
  // These two atlas cells have a second arc over the head. Follow the
  // hairline through the gap, leaving the entire rump-side curl intact.
  ctx.clip(new Path2D(i===6?
   'M0 0H42L43 27L47 23L50 25L56 22L55 25L60 23L59 27L66 25L64 28L72 28L77 35L92 34L111 27H136V132H0Z':
   'M0 0H29L30 34L39 29L47 28L53 30L61 35L70 32L77 26L88 20H136V132H0Z'))
 }
 ctx.drawImage(image,col*cell+1,row*cell+1,cell-2,cell-2,dx+scale,dy+scale,size-2*scale,size-2*scale)

 ctx.restore()

 const face=[[232,155,19],null,[837,141,-12],[1140,138,5],null,null,null,[1041,444,-23],[102,735,-22],[430,733,-6],[746,730,-7],[1064,725,-6],null,[463,1046,20],[822,1055,21],[1158,1052,18]][i]
 if(face){
  const [lean,nod,roll]=[[0,-1,-5],[0,0,0],[1,-1,4],[0,-1,4],[0,0,0],[0,0,0],[0,0,0],[-1,1,0],[1,-1,4],[2,0,1],[1,-1,0],[1,1,0],[0,0,0],[2,1,1],[2,0,-1],[0,-2,-1]][i]
  restingFace(dx+(face[0]-col*cell)*scale+t*lean,dy+(face[1]-row*cell)*scale+t*nod,face[2]+roll*t,i>=2&&i<=11)
 }
 else if(sheet===1)coat(walkHead[i],dx-col*cell*scale,dy-row*cell*scale,scale)
 if(sheet===1&&(i===1||i===12)){
  ctx.save();ctx.translate(dx-col*cell*scale,dy-row*cell*scale);ctx.scale(scale,scale)
  whiskers(i===1?[522,171,-19,.84]:[155,1080,0,.9],i===1?.96:.9)
  ctx.restore()
 }
 canvas.dataset.frame=(sheet===1?'turn':'pose')+(sheet===2?i+4:i)
 }
 const feet=[237,237,237,237,560,563,572,575,881,883,884,884,1206,1204,1205,1209]
 const bounds=[0,280,600,916,1254]
 let restingBase
 function cub(i,lift=0,flick=0,shake=0,size=exposed){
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
  ctx.save()
  if(shake){ctx.translate(124,185);ctx.rotate(shake);ctx.translate(-124,-185-Math.abs(shake)*32)}
  if(i>=4)ctx.translate(-(i%4)*w,i>=8&&i<=14?-5:0)
  whiskers(restMuzzle[i]);ctx.restore()
  if(flick){
   ctx.save();ctx.beginPath();ctx.ellipse(166,84,38,35,0,0,Math.PI*2);ctx.clip()
   ctx.clearRect(126,45,85,80);ctx.translate(158,112);ctx.rotate(flick);ctx.translate(-158,-112);draw();ctx.restore()
  }
  ctx.restore()
  if(i<=5)grounded(i===5?78:79)
  else seated(i,size)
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
  behind(leap[i],offset,height)
  ctx.drawImage(sheets[4],x,y,313.5,h,68-156.75*scale+offset,120-height-(bottoms[i]-y)*scale,313.5*scale,h*scale)
  ctx.restore()
  const base=68-(156.75+x)*scale+offset
  const head=[[214,180,6],[522,141,0],[826,110,-4],[1140,87,-5],[219,412,1],[525,412,7],null,null,[116,763,-34],[411,781,-28],[732,743,-6],[1022,699,-2],[96,1014,0],null,[818,1042,13],[1147,1086,9]][i]
  if(head)restingFace(base+head[0]*scale,120-height+(head[1]-bottoms[i])*scale,head[2],i>=8&&i<=12)
  else coat(leapHead[i],base,120-height-bottoms[i]*scale,scale)
  if(i===6||i===7){
   ctx.save();ctx.translate(base,120-height-bottoms[i]*scale);ctx.scale(scale,scale)
   whiskers(i===6?[821,434,-19,.92]:[1125,462,-9,.88],i===6?.76:.91)
   ctx.restore()
  }
  canvas.dataset.frame='hop'+i
 }
 // Toe lines and lateral adjustments keep the supporting foot still across each step.
 const tuftFloor=[310,310,309,309,600,599,599,599,895,894,894,895,1203,1203,1201,1201]
 const tuftShift=[-5,-4,-1,3,-5,-4,-2,1,0,5,6,6,3,3,4,2]
 function tail(i,t=0){
  const row=i>>2,edges=[0,330,620,922,1254],y=edges[row],h=edges[row+1]-y
  const scale=.39,w=313.5
  ctx.clearRect(0,0,136,132)
  ctx.drawImage(sheets[5],i%4*w,y,w,h,68-w*scale/2+tuftShift[i],120-(tuftFloor[i]-y)*scale,w*scale,h*scale)
  ctx.save();ctx.translate(68-(i%4+.5)*w*scale+tuftShift[i],120-tuftFloor[i]*scale)
  ctx.scale(scale,scale)
  if(i>=4&&i<=14)ctx.translate(-3,-4)
  if(i===2||i===3)ctx.translate(1,-6)
  whiskers(playMuzzle[i]);ctx.restore()
  const [tx,ty,angle]=caught[i]
  if(i<2){
   ctx.save();ctx.translate(tx,ty);ctx.rotate(angle)
   ctx.clearRect(-9,-11,22,22);ctx.fillStyle="#edbb81";ctx.fillRect(-10,-2.4,9,4.8);ctx.restore()
  }
  // Foreshorten toward the mouth, leave all held drawings untouched,
  // then unfurl the exposed fur over the two release drawings.
  const size=i<2?exposed:i<4 ? .88*emerge((4-i-t)/2) : i<14 ? .88 :
   .88+(exposed-.88)*ease((i-14+t)/2)
  brush(tx,ty,angle,size)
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
  if(i>=2){
   ctx.save();ctx.scale(1/z,1/z);ctx.translate(-68,-120)
   stretchBrush(i,t,active)
   ctx.restore()
  }
  const trim=active&&[1,2,6,17,18,19,20,21,22,23].includes(i)?[0,28,12,0,0,0,19,0,0,0,0,0,0,0,0,0,0,14,20,16,12,24,18,14][i]:0
  if(trim){
   ctx.beginPath();ctx.rect(x-anchors[i],y-ground[i],w-trim,h)
   ctx.rect(x-anchors[i],-81,w,85);ctx.clip()
  }
  // The replacement cheek brings its original whiskers. Suppress only
  // the old drawing's protruding tips so none remain beyond the new fan.
  if(active&&[1,2,3,4,5,6,17,18,19,20,21,22,23].includes(i)){
   const [noseX,noseY]=stretchMuzzle[i]
   const mask=new Path2D()
   mask.rect(x-anchors[i],y-ground[i],w,h)
   mask.rect(noseX+26-anchors[i],noseY-21-ground[i],42,39)
   ctx.clip(mask,'evenodd')
  }
  ctx.drawImage(sheets[6],x,y,w,h,x-anchors[i],y-ground[i],w,h)
  ctx.restore()
  if(i<2)grounded(i?79:75)
  const face=[[111,127,5],[385,126,6],[632,117,5],[888,110,4],[1136,93,3],[150,351,9],[397,380,17],null,null,null,null,null,null,null,null,null,null,[646,849,20],[900,830,12],[1141,818,9],[173,1065,10],[412,1063,9],[647,1062,8],[881,1058,5],[1115,1054,0]][i]
  if(face&&active){
   const travel=[[0,0],[2,-1],[2,-1],[1,-1],[0,0],[0,2],[0,2],null,null,null,null,null,null,null,null,null,null,[0,-2],[-1,-2],[-1,0],[-1,0],[-2,0],[-1,0],[-1,-1],[0,0]][i]
   restingFace(68+dx+(face[0]-anchors[i])*z+travel[0]*t,120+(face[1]-ground[i])*z+travel[1]*t,face[2]-2*t,false,i>1)
  }
  else{
   coat(stretchHead[i],68+dx-anchors[i]*z,120-ground[i]*z,z)
   ctx.save();ctx.translate(68+dx-anchors[i]*z,120-ground[i]*z)
   ctx.scale(z,z);whiskers(stretchMuzzle[i]);ctx.restore()
  }
  canvas.dataset.frame='flow'+i
 }
 function plan(variant){
  canvas.dataset.variant=variant
  sequence=[]
  let elapsed=0
  function add(ms,draw,continuous=false){sequence.push({at:elapsed,draw,continuous,ms});elapsed+=ms}
  function eyes(...pairs){
   for(const [i,ms] of pairs){
    if(i===6)add(ms,t=>cub(i,0,0,0,emerge(variant==='curl'?1-t:t)),true)
    else add(ms,()=>cub(i))
   }
  }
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
    ;[142,164,182,155,154,112,110,126,138,122,106,165,270,136,205,146].forEach((ms,i)=>add(ms,t=>tail(i,t),i===2||i===3||i>=14))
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
