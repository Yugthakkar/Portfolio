import {setupLab} from './lab/start.js'
import {lettering} from './physical.js'
import {profile,projects} from './portfolio.js'
const $=s=>document.querySelector(s),all=s=>[...document.querySelectorAll(s)]
const root=document.documentElement
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>'
const cross='<button class="icon close" aria-label="Close">'+icon('cross')+'</button>'
const still=()=>root.classList.contains('quiet')
const detail=$('#detail'),palette=$('#palette')
const letters=lettering(still)
const nav=$('#nav'),menu=$('.menu')
let notice

function reduce(on){
 root.classList.toggle('quiet',on)
 $('#motion').textContent=on?'Resume motion':'Pause motion'
}
reduce(matchMedia('(prefers-reduced-motion: reduce)').matches)
$('#motion').onclick=()=>reduce(!still())
function notify(text){
 $('#toast').textContent=text;$('#toast').classList.add('show')
 clearTimeout(notice);notice=setTimeout(()=>$('#toast').classList.remove('show'),2300)
}
function openMenu(open){
 nav.classList.toggle('open',open)
 menu.setAttribute('aria-expanded',String(open));menu.innerHTML=icon(open?'cross':'bars')
}
menu.onclick=()=>openMenu(!nav.classList.contains('open'))
document.addEventListener('click',e=>{if(!e.target.closest('.menu'))openMenu(false)})
const anchors=all('nav a')
function scroll(){
 $('#header').classList.toggle('stuck',scrollY>18)
 const curr=$('#contact').getBoundingClientRect().top<innerHeight*.42?null:anchors.filter(a=>$(a.hash).getBoundingClientRect().top<innerHeight*.42).at(-1)
 anchors.forEach(a=>a.classList.toggle('current',a===curr))
}
addEventListener('scroll',scroll,{passive:true})
for(const a of all('[data-social]')){
 a.href=profile[a.dataset.social];a.target='_blank';a.rel='noopener noreferrer'
}
$('#address').textContent=profile.email;$('#address').href='mailto:'+profile.email
let copyTimer
$('#copy-email').onclick=async()=>{
 const done=()=>{
  clearTimeout(copyTimer)
  $('#copy-email').textContent='Copied'
  $('#copy-email').setAttribute('aria-live','polite')
  copyTimer=setTimeout(()=>$('#copy-email').textContent='Copy email',1600)
 }
 try{await navigator.clipboard.writeText(profile.email);done()}
 catch{
  const r=document.createRange();r.selectNodeContents($('#address'));const s=getSelection();s.removeAllRanges();s.addRange(r)
  document.execCommand('copy')?done():notify('Email selected — copy to clipboard')
 }
}
const visual=i=>'<span class="art art-'+i+'"><img src="assets/'+['thor','devices','agent','documents'][i]+'.svg" alt=""></span>'
$('#pieces').innerHTML=projects.map((p,i)=>`
 <article class="project">
  ${visual(i)}
  <div class="meta">${p.topic}</div>
  <h3>${p.title}</h3>
  <p>${p.lead}</p>
  <div class="row">
    <button class="pill primary" data-piece="${i}" aria-label="View project — ${p.title}">View project</button>
    ${p.repo ? `<a class="source" href="${profile.github}/${p.repo}" target="_blank" rel="noopener noreferrer" aria-label="${p.title} on GitHub">GitHub</a>` : ''}
  </div>
 </article>`).join('')
const skillRows=profile.skills.map(([name,list])=>'<div><dt>'+name+'</dt><dd>'+list+'</dd></div>').join('')
$('#all-skills').onclick=()=>show('Skills & tools','<dl id="skill-list">'+skillRows+'</dl>')
setupLab()
function resize(){letters.reset();scroll()}
document.fonts.ready.then(resize)
addEventListener('resize',resize)
resize()
const reveals=new IntersectionObserver(entries=>{
 for(const entry of entries)if(entry.isIntersecting){entry.target.classList.add('visible');reveals.unobserve(entry.target)}
},{threshold:.06})
for(const el of all('.chapter-head,.project,.bio,.job')){
 el.classList.add('reveal');reveals.observe(el)
}
function theme(isDark){
 const update=()=>{
  root.dataset.theme=isDark?'dark':'light'
  try{localStorage.theme=root.dataset.theme}catch{}
  resize()
 }
 if(document.startViewTransition&&!still())document.startViewTransition(update)
 else update()
}
$('.theme').onclick=()=>theme(root.dataset.theme!=='dark')
function show(title,content){
 $('#modal-body').innerHTML='<div class="modal-head"><h2 id="title">'+title+'</h2>'+cross+'</div>'+content
 detail.setAttribute('aria-labelledby','title')
 detail.showModal();detail.scrollTop=0
}
for(const b of all('[data-piece]'))b.onclick=()=>{
 const i=Number(b.dataset.piece),p=projects[i],href=profile.github+'/'+p.repo
 const link=(name,path='',style='')=>'<a class="pill '+style+'" href="'+href+path+'" target="_blank" rel="noopener noreferrer">'+name+'</a>'
 show(p.title,'<div class="case">'+visual(i)+'<div><span class="meta">'+p.stack+'</span><h3>'+p.lead+'</h3><p>'+p.body+'</p><p>'+p.focus+'</p><div class="row">'+(p.repo?link('View on GitHub','','primary'):'')+(p.resource?link(...p.resource):'')+'</div></div></div>')
}
for(const dialog of [detail,palette]){
 dialog.onclick=e=>{if(e.target.closest('.close')||e.target===dialog)dialog.close()}
}
detail.onclose=()=>{$('#modal-body').innerHTML=''}
const go=id=>{location.hash=id}
const commands=[
 ['Show projects',()=>go('work')],['Experience',()=>go('experience')],['Show skills',()=>go('tools')],
 ...projects.map((p,i)=>[p.title,()=>all('[data-piece]')[i].click()]),
 ['Animate name',()=>{go('index');letters.scatter()}],
 ['Dark mode',()=>theme(true)],['Light mode',()=>theme(false)],
 ['Toggle motion',()=>reduce(!still())],['Contact Yug',()=>go('contact')],
]
let selected=0,filtered=[]
function match(){
 const q=$('#query').value.toLowerCase().trim()
 filtered=commands.filter(([label])=>label.toLowerCase().includes(q));selected=0
 $('#matches').innerHTML=filtered.map(([label],i)=>'<button class="'+(i?'':'active')+'">'+label+'</button>').join('')||'<p>No matching commands</p>'
 all('#matches button').forEach((b,i)=>b.onclick=()=>{palette.close();filtered[i][1]()})
}
$('#query').oninput=match
function openPalette(){
 if(detail.open)detail.close()
 if(palette.open){palette.close();return}
 $('#query').value='';match();palette.showModal();$('#query').focus()
}
$('.commands').onclick=openPalette
addEventListener('keydown',e=>{
 if(e.key==='Escape')openMenu(false)
 if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openPalette();return}
 if(!palette.open||!filtered.length||e.target!==$('#query'))return
 const buttons=all('#matches button')
 if(e.key==='Enter'){e.preventDefault();buttons[selected]?.click()}
 if(['ArrowDown','ArrowUp'].includes(e.key)){
  e.preventDefault();buttons[selected].classList.remove('active')
  selected=(selected+filtered.length+(e.key==='ArrowUp'?-1:1))%filtered.length
  buttons[selected].classList.add('active');buttons[selected].scrollIntoView({block:'nearest'})
 }
})
let prev=0
function draw(t){
 if(!detail.open&&!palette.open&&scrollY<innerHeight)letters.update(Math.min(.05,(t-prev)/1000))
 prev=t;requestAnimationFrame(draw)
}
requestAnimationFrame(draw)
import('./monogram.js').catch(()=>{})
