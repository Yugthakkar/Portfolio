export function setupLab(){
 const root=document.documentElement
 const box=document.querySelector('#box'), contact=document.querySelector('#contact')
 const contactArt=document.querySelector('#contact-art')
 const compact=()=>matchMedia('(max-width:820px) and (orientation:portrait)').matches
 const words=document.querySelector('#list').textContent.split(', ')
 const buttons=[...document.querySelectorAll('[data-g]')]
 const colors=()=>Object.fromEntries(['bg','ink','accent'].map(key=>[key,getComputedStyle(contact).getPropertyValue('--'+key).trim()]))
 let physics,particles,mountBox,mountText
 let paused=root.classList.contains('quiet')
 let mode='earth'
 function select(name){
  mode=name
  physics?.setGravity(name)
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.g===name)))
 }
 buttons.forEach(b=>b.onclick=()=>select(b.dataset.g))
 document.querySelector('#shake').onclick=()=>physics?.shake()
 document.querySelector('#reset').onclick=()=>{select('earth');physics?.reset()}
 const sizes=[.72,.92,.56,.7,.66,.78,1.1,1,.9,.68]
 // Smaller boxes need shorter rows so all ten bodies can spawn inside the walls.
 const scale=()=>{
  const a=box.clientWidth/box.clientHeight
  return a<.95?Math.min(1,a/.55):Math.min(1,a/1.42)
 }
 let lastScale
 const showBox=()=>{
  physics?.destroy()
  lastScale=scale()
  physics=mountBox(box,{words,gravity:mode,sizes:sizes.map(s=>s*lastScale),colors:colors(),reducedMotion:paused})
 }
 const showText=()=>{
  particles?.destroy()
  particles=mountText(contactArt,{compact,lines:["LET'S BUILD","INTELLIGENCE."],fontFamily:"LabGeist, Arial, sans-serif",colors:colors(),reducedMotion:paused})
  contact.classList.add('active')
 }
 const nearby=new IntersectionObserver(entries=>{
  for(const e of entries)if(e.isIntersecting){
   nearby.unobserve(e.target)
   if(e.target===box){
    Promise.all([import('./physics-box.js'),import('@dimforge/rapier3d-compat')])
     .then(([m])=>{mountBox=m.createPhysicsBox;showBox()})
     .catch(err=>{console.error(err);document.querySelector('.play').classList.add('list-only')})
   }else import('./particle-text.js').then(m=>{mountText=m.createParticleText;showText()}).catch(console.error)
  }
 },{rootMargin:'100% 0px'})
 nearby.observe(box);nearby.observe(contact)
 let timer
 new ResizeObserver(()=>{
  clearTimeout(timer)
  if(physics&&Math.abs(scale()-lastScale)>.01)timer=setTimeout(showBox,100)
 }).observe(box)
 new MutationObserver(()=>{
  if(paused!==root.classList.contains('quiet')){
   paused=!paused
   if(physics)showBox()
   if(particles)showText()
  }else{
   physics?.setColors(colors())
   particles?.setColors(colors())
  }
 }).observe(root,{attributes:true,attributeFilter:['data-theme','class']})
}
