const frame=document.querySelector('.portrait')
const canvas=frame.querySelector('canvas')
function create(){
 const c=canvas.getContext('2d')
 let scale=1
 const shapes=[
  [[0,2],[10.6,2],[16,14.6],[24,2],[34.6,2],[19.7,24.3],[17.1,38],[7.1,38],[10.2,23.2]],
  [[38.1,2],[61,2],[59,10.2],[50,10.2],[44.2,38],[34.5,38],[40.3,10.2],[32.6,10.2]]
 ]
 let x=0,y=0,px=0,py=0,live=false,raf,clock=0,prev=0
 const quiet=()=>document.documentElement.classList.contains('quiet')
 const shadow=frame.querySelector('.shadow')
 function render(){
  const dx=quiet()?0:px,dy=quiet()?0:py
  const yaw=.39+dx*.24+.075*Math.sin(clock*.72),tilt=.24+dy*.18+.036*Math.sin(clock*.58)
  const roll=-.12+.042*Math.sin(clock*.82)
  const {cos,sin}=Math
  function project([x,y],depth){
   const u=(x-30)*cos(yaw)+depth*sin(yaw)
   const v=(y-20)*cos(tilt)+((x-30)*sin(yaw)-depth*cos(yaw))*sin(tilt)
   return [u*cos(roll)-v*sin(roll),u*sin(roll)+v*cos(roll)]
  }
  function polygon(pts,fill,stroke,width){
   c.beginPath()
   for(const [a,b] of pts)c.lineTo(a,b)
   c.closePath()
   c.fillStyle=fill;c.fill()
   c.lineWidth=width;c.lineJoin='round';c.strokeStyle=stroke;c.stroke()
  }
  c.resetTransform();c.clearRect(0,0,canvas.width,canvas.height)
  c.translate(canvas.width/2,canvas.height/2)
  c.scale(scale,scale);c.translate(0,-1+1.3*sin(clock*1.08))
  for(const pts of shapes){
   const front=pts.map(p=>project(p,5)),back=pts.map(p=>project(p,-5))
   polygon(back,'#aa2a00','#aa2a00',.41)
   for(let i=0;i<pts.length;i++){
    const j=(i+1)%pts.length
    const dx=front[j][0]-front[i][0],dy=front[j][1]-front[i][1]
    if(dx*(back[i][1]-front[i][1])-dy*(back[i][0]-front[i][0])>0)continue
    const light=dx/Math.hypot(dx,dy)
    const grad=c.createLinearGradient(...back[i],...front[i])
    grad.addColorStop(0,light<-.45?'#922508':'#c3360a')
    grad.addColorStop(.9,light<-.45?'#cc3608':'#ef4a0e')
    grad.addColorStop(1,'#ff651a')
    polygon([back[i],back[j],front[j],front[i]],grad,grad,.5)
   }
   const face=c.createLinearGradient(-18,-21,11,16)
   face.addColorStop(0,'#ff8040');face.addColorStop(.42,'#ff591d');face.addColorStop(1,'#ff4b0d')
   polygon(front,face,'#ff8444',.42)
  }
  shadow.style.opacity=String(.75-.18*sin(clock*1.08))
 }
 function size(){
  const {clientWidth:w,clientHeight:h}=canvas
  if(!w||!h)return
  const d=Math.min(2,devicePixelRatio)
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d)
  const unit=Math.max(78/w,65/h)
  scale=d/unit
  shadow.style.top=(.5+23/(unit*h))*100+'%'
  render()
 }
 function draw(now){
  if(!live||quiet())return
  const dt=Math.min(.04,(now-prev)*.001)
  clock+=dt;prev=now;px+=(x-px)*dt*6;py+=(y-py)*dt*6
  render();raf=requestAnimationFrame(draw)
 }
 function sync(){
  cancelAnimationFrame(raf);render()
  if(live&&!quiet())raf=requestAnimationFrame(draw)
 }
 size()
 frame.querySelector('.fallback').hidden=true
 new ResizeObserver(size).observe(canvas)
 new MutationObserver(sync).observe(document.documentElement,{attributes:true,attributeFilter:['class']})
 new IntersectionObserver(([entry])=>{live=entry.isIntersecting;sync()}).observe(frame)
 canvas.onpointermove=e=>{
  const b=canvas.getBoundingClientRect()
  x=(e.clientX-b.left)/b.width*2-1;y=(e.clientY-b.top)/b.height*2-1
 }
 canvas.onpointerleave=()=>{x=y=0}
}
create()
