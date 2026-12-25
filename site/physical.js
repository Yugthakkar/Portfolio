// Each glyph is a key. Pointer position supplies the query. Softmax weights
// distribute displacement and rotation across nearby keys.
export function lettering(still){
 const parts=[],name=document.querySelector('h1')
 for(const row of name.children){
  const str=row.firstChild.textContent;row.firstChild.remove()
  const frag=document.createDocumentFragment()
  for(const char of str){
   const letter=document.createElement('b');letter.textContent=char
   frag.append(letter);parts.push({letter})
  }
  row.prepend(frag)
 }
 let query=null,grab,peak=0,show=0,temp=80,dirty=true
 function reset(){
  grab=null;query=null;peak=0
  for(const item of parts){
   const el=item.letter;el.style.transform='';el.style.color=''
   const box=el.getBoundingClientRect()
   item.x=box.x+box.width/2;item.y=box.y+box.height/2+scrollY
   item.dx=0;item.dy=0;item.heat=0
   temp=box.height*.79
  }
 }
 reset()
 document.addEventListener('pointermove',e=>{
  if(grab){grab.x=e.pageX;grab.y=e.pageY;return}
  const r=name.getBoundingClientRect()
  if(e.clientX<r.left-12||e.clientX>r.right+8||e.clientY<r.top-10||e.clientY>r.bottom+10)query=null
  else query={x:e.pageX,y:e.pageY}
 })
 for(const {letter:el} of parts){
  el.onpointerdown=e=>{
   if(still()||e.button!==0)return
   el.setPointerCapture(e.pointerId)
   query={x:e.pageX,y:e.pageY};grab={...query}
  }
  el.onlostpointercapture=()=>{grab=null;query=null}
 }
 function update(dt){
  if(still()){if(peak)reset();return}
  if(show>0){
   show-=dt
   const p=parts[Math.min(parts.length-1,Math.floor((3-show)*parts.length/3))]
   query=show<=0?null:{x:p.x,y:p.y}
  }
  if(!query&&peak<.001&&!dirty)return
  const w=parts.map(p=>query?Math.exp(-((p.x-query.x)**2+(p.y-query.y)**2)/(temp*temp*.78)):0)
  const z=w.reduce((a,b)=>a+b,0)||1,pace=1-Math.exp(-dt*14)
  peak=0
  parts.forEach((p,i)=>{
   const attention=w[i]/z
   p.heat+=(attention-p.heat)*pace
   const dx=grab?(grab.x-query.x)*attention*1.7:0,dy=grab?(grab.y-query.y)*attention*1.7:-temp*.18*attention
   p.dx+=(dx-p.dx)*pace;p.dy+=(dy-p.dy)*pace
   peak=Math.max(peak,p.heat,Math.abs(p.dx),Math.abs(p.dy))
   p.letter.style.color=p.heat<.003?'':'color-mix(in srgb, var(--accent) '+Math.min(100,p.heat*179)+'%, var(--ink))'
   p.letter.style.transform='translate3d('+p.dx+'px,'+p.dy+'px,0) rotate('+p.dx*.1+'deg)'
  })
  dirty=false
 }
 return {reset,update,scatter:()=>{show=3}}
}
