module.exports=(p,a)=>{
 const clamp=(v,min,max)=>Math.max(min,Math.min(v,max))
 const right=a.x+a.width,bottom=a.y+a.height
 const x=clamp(p?.x??right-158,a.x,right-136)
 const y=clamp(p?.y??bottom-145,a.y,bottom-132)
 // Trim transparent padding beside the seated cub. Keep the lower-right badge clear when the list flips.
 const leftPanel=x-736+22,rightPanel=x+136-7
 const onLeft=leftPanel>=a.x||(rightPanel+736>right&&x-a.x>=right-x-136)
 return {pos:{x,y},faceLeft:onLeft,panel:[clamp(onLeft?leftPanel:rightPanel,a.x,right-736),clamp(y-414,a.y,bottom-546)]}
}
