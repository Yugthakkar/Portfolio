import {Matrix4} from './vendor/three.core.min.js'
const smooth=x=>x<0?0:x>1?1:x*x*(3-2*x)
const rgb=(a,b=a,t=0)=>'rgb('+[0,1,2].map(i=>Math.round(255*(a.getComponent(i)*(1-t)+b.getComponent(i)*t))).join(',')+')'
const cache=new WeakMap()
const hills=[[-1.25,-.6,.62,1.75,0],[1.25,.85,.7,1.25,1.7],[.45,-1.75,.5,1.05,3.1],[-.5,1.35,.72,-1.05,4.4],[1.75,-.95,.62,-.85,5.2],[-2.1,1,.55,.75,2.4],[.25,.05,.5,-.95,.9]]
// Precompute the Gaussian terms of the demo's wave on its grid.
function surface(ids){
 const rows=[]
 for(let n=0;n<ids.length;n+=2){
  const z=ids[n]*3.2, width=Math.sqrt(Math.max(0,10.24-z*z))
  const samples=[]
  for(let i=0;i<=128;i+=2){
   const u=i/64-1,x=u*width
   samples.push({u,x,sin:Math.sin(2.1*x),cos:Math.cos(2.1*x),
    weights:hills.map(([cx,cz,s,a])=>a*Math.exp(-((x-cx)**2+(z-cz)**2)/(2*s*s)))})
  }
  rows.push({z,id:ids[n],seed:ids[n+1],samples})
 }
 return rows
}
function wave(ctx,obj,w,h,f){
 const g=obj.geometry,U=obj.material.uniforms,t=U.uTime.value,p=U.uProgress.value
 if(!p)return
 if(!cache.has(g))cache.set(g,surface(g.attributes.aId.array))
 const amps=hills.map(v=>1+.14*Math.sin(.4*t+v[4]))
 ctx.strokeStyle=rgb(U.uInk.value)
 const st=Math.sin(.3*t),ct=Math.cos(.3*t)
 for(const {z,id,seed,samples} of cache.get(g)){
  const e=smooth(p*1.7-(id*.5+.5)*.45-seed*.25)
  if(!e)continue
  const mid=e<1?Math.sin(e*Math.PI):0,cos=.06*Math.cos(1.7*z)
  const depth=15-e*(1+z*1.5)
  ctx.globalAlpha=.2*e*(1-.72*smooth((depth-11.5)/7))
  ctx.beginPath()
  for(const a of samples){
   let v=cos*(ct*a.sin+st*a.cos)
   for(let j=0;j<7;j++)v+=a.weights[j]*amps[j]
   const x=a.u*9*(1-e)+e*a.x*2.4
   const y=id*4.6*(1-e)+e*(v*.14-1.35)+(mid?mid*Math.sin((a.u+1)*3+seed*40)*.35:0)
   const k=f/(depth-(mid?mid*Math.cos((a.u+1)*2.5+seed*23)*.5:0))
   ctx.lineTo(w+x*k,h-y*k)
  }
  ctx.stroke()
 }
 ctx.globalAlpha=1
}
function particles(ctx,obj,w,h,f){
 const U=obj.material.uniforms,attr=obj.geometry.attributes,seeds=attr.aSeed.array,xyz=attr.position.array
 const size=U.uSize.value*7,cutoff=1-U.uHot.value
 ctx.globalAlpha=U.uOpacity.value
 for(const accent of [false,true]){
  ctx.fillStyle=rgb((accent?U.uAcc:U.uInk).value)
  ctx.beginPath()
  for(let i=0,j=0;i<seeds.length;i++,j+=3){
   if((seeds[i]>=cutoff)!==accent)continue
   const d=14-xyz[j+2],x=w+xyz[j]*f/d,y=h-xyz[j+1]*f/d,r=size*(.7+.6*seeds[i])/d
   ctx.moveTo(x+r,y);ctx.arc(x,y,r,0,Math.PI*2)
   if(i%400===399){ctx.fill();ctx.beginPath()}
  }
  ctx.fill()
 }
 ctx.globalAlpha=1
}
// Project the actual extruded geometry, including the letter counters and bevel edges.
function project(obj,m,w,h){
 const g=obj.geometry,src=g.attributes.position.array
 if(!cache.has(g))cache.set(g,new Float32Array(src.length))
 const xy=cache.get(g)
 for(let i=0;i<src.length;i+=3){
  const x=src[i],y=src[i+1],z=src[i+2],d=m[3]*x+m[7]*y+m[11]*z+m[15]
  xy[i]=w*(1+(m[0]*x+m[4]*y+m[8]*z+m[12])/d)
  xy[i+1]=h*(1-(m[1]*x+m[5]*y+m[9]*z+m[13])/d)
  xy[i+2]=d
 }
 return xy
}
function triangles(ctx,obj,xy){
 const U=obj.material.uniforms,hot=U.uHover.value,ink=U.uInk.value,bg=U.uBg.value,accent=U.uAcc.value
 const face=ink.clone().lerp(bg,.09).lerp(accent,hot*.9)
 const side=bg.clone().lerp(ink,.115).lerp(accent,hot*.12)
 for(const part of obj.geometry.groups){
  ctx.fillStyle=rgb(part.materialIndex?side:face)
  ctx.beginPath()
  for(let i=3*part.start;i<3*(part.start+part.count);i+=9){
   const x=xy[i],y=xy[i+1],bx=xy[i+3],by=xy[i+4],cx=xy[i+6],cy=xy[i+7]
   if((bx-x)*(cy-y)>(by-y)*(cx-x))continue
   ctx.moveTo(x,y);ctx.lineTo(bx,by);ctx.lineTo(cx,cy);ctx.closePath()
  }
  ctx.fill()
 }
}
function lines(ctx,obj,xy){
 const U=obj.material.uniforms
 ctx.strokeStyle=rgb(U.uInk.value)
 ctx.globalAlpha=U.uOpacity?.value??.125
 ctx.beginPath()
 for(let i=0;i<xy.length;i+=6){
  ctx.moveTo(xy[i],xy[i+1]);ctx.lineTo(xy[i+3],xy[i+4])
 }
 ctx.stroke();ctx.globalAlpha=1
}
export class CanvasRenderer{
 constructor(){
  this.domElement=document.createElement('canvas')
  this.ctx=this.domElement.getContext('2d')
  this.vp=new Matrix4();this.mvp=new Matrix4()
 }
 setPixelRatio(r){this.r=r}
 setClearColor(){}
 setSize(w,h){
  this.w=w/2;this.h=h/2
  this.domElement.width=w*this.r;this.domElement.height=h*this.r
  this.ctx.setTransform(this.r,0,0,this.r,0,0);this.ctx.lineWidth=1/this.r
 }
 render(scene,camera){
  const {ctx,w,h}=this
  scene.updateMatrixWorld();camera.updateMatrixWorld()
  this.vp.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  const f=h*camera.projectionMatrix.elements[5]
  ctx.clearRect(0,0,w*2,h*2)
  let points
  scene.traverseVisible(obj=>{
   if(!obj.geometry)return
   if(obj.isPoints){points=obj;return}
   if(obj.geometry.isInstancedBufferGeometry){wave(ctx,obj,w,h,f);return}
   const m=this.mvp.multiplyMatrices(this.vp,obj.matrixWorld).elements
   const xy=project(obj,m,w,h)
   if(obj.isMesh)triangles(ctx,obj,xy)
   else if(obj.isLineSegments)lines(ctx,obj,xy)
  })
  if(points)particles(ctx,points,w,h,f)
 }
 dispose(){this.domElement.width=0}
}
