import * as T from 'three'
import { V, C, sin, cos, abs, PI, hypot, min, max, tau, clamp, smooth, rng, Batch } from '../core/geometry'

import {start,tower,stars,edge,oldEdge,ground,landmarks,radius,trails,trailDistance,zoneAt} from './terrain'
import {resources} from './resources'
import {bay,travelRadius} from './terrain'
import {animateLandmark,makeLandmark} from '../visuals/landmarks'
export {start,tower,stars,edge,ground}
const rand=rng(172)
const range=(a:number,b:number)=>a+(b-a)*rand()
const pick=(palette:number[])=>palette[Math.floor(rand()*palette.length)]
const path=(z:number)=>.34+4.65*smooth(15-z,1,24) -1.6*sin((16-z)*.353)*smooth(15-z,0,5)*(1-smooth(15-z,20,28))
const wide=(z:number)=>1.66+.15*cos(.9*z)+.8*smooth(z,11,17)+1.1*smooth(-z,9,13)
// The two stone doorsteps belong to the GLB. Match their tread heights separately
// so that changing the collision surface doesn't lift the meadow through the steps.
export function floorAt(x:number,z:number){
  const y=ground(x,z)
  const dz=z-tower[1],dx=x-tower[0]
  if(dz<1.2||dz>3)return y
  const home=dx>2
  const across=abs(dx-(home?3.7:0)),depth=dz-(home?2:1.622)
  if(across>.91||depth>.89)return y
  const top=home?.285:.297
  const inner=smooth(.885-across,0,.14)*smooth(.666-depth,0,.14)
  return y+(top-.132+.132*inner)*smooth(.91-across,0,.09)*smooth(.89-depth,0,.09)
}
export const obstacles: {x:number,z:number,r:number,h:number}[]=[]
function solid(x:number,z:number,r:number,h=4){obstacles.push({x,z,r,h})}

function offRoad(x:number,z:number){
  if(z> -14.5&&z<19.7&&abs(x-path(z))<wide(z)+.23)return false
  return trailDistance(x,z)>1.15
}

function grassMap(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=3072
  const ctx=canvas.getContext('2d')!
  ctx.scale(24,24)
  ctx.translate(44,65)
  ctx.fillStyle='#91ca54'
  ctx.fillRect(-44,-65,128,128)
  const brush=(x:number,z:number,size:number,color:string)=>{
    const wash=ctx.createRadialGradient(x,z,0,x,z,size)
    wash.addColorStop(.42,color);wash.addColorStop(1,color+'00')
    ctx.fillStyle=wash;ctx.fillRect(x-size,z-size,2*size,2*size)
  }
  brush(35,-25,32,'#3b9357');brush(43,9,31,'#cbd44e')
  brush(-3,-49,29,'#909589');brush(13,-44,24,'#aaa085')
  brush(38,51,32,'#ffe1a3');brush(8,52,29,'#ffe1a3')
  function dot(x:number,z:number,w:number,h:number,col:string){
    ctx.beginPath();ctx.ellipse(x,z,w,h,range(-.4,.4),0,tau)
    ctx.fillStyle=col;ctx.fill()
  }
  for(let k=0;k<15700;k++){
    const x=range(-22,64),z=range(-62,56)
    const color=z>36?(k%2?'#d5904640':'#ffefbb80'):z< -31&&x<25?(k%2?'#524d5d38':'#e2ca9567'):
      ['#3a98452e','#f3e54240','#31965830','#6bb74138'][k%4]
    dot(x,z,range(.18,2),range(.16,1.6),color)
  }
  ctx.lineJoin='round';ctx.lineCap='round'
  for(const route of trails){
    ctx.beginPath()
    for(const [x,z] of route)ctx.lineTo(x,z)
    for(const [i,color] of ['#bcad6077','#daac60','#efcb86'].entries()){
      ctx.strokeStyle=color;ctx.lineWidth=2.3-i*.26;ctx.stroke()
    }
    for(let j=1;j<route.length;j++){
      const [x,z]=route[j-1],[a,b]=route[j]
      for(let k=0;k<130;k++){
        const p=rand()
        dot(x+(a-x)*p+range(-1,1),z+(b-z)*p+range(-1,1),range(.02,.14),.06,k%2?'#fff4c977':'#b8774233')
      }
    }
  }
  for(let l=0;l<3;l++){
    ctx.beginPath()
    for(const s of [-1,1]) for(let k=0;k<=300;k++){
      const z=-s*(-16.75+33.5*k/300)+2.9
      ctx.lineTo(path(z)+s*(wide(z)+.105*sin(z*3+s)+rand()*.09-l*.15),z)
    }
    ctx.closePath()
    ctx.fillStyle=['#b7ca59','#e2bb6e','#eed087'][l];ctx.fill()
  }
  dot(7,-14,5.4,3.15,'#eaca83')
  dot(1,19.3,3.5,2.3,'#ecd087')
  for(let j=0;j<18000;j++){
    const z=range(-15,20),x=path(z)+range(-3.5,3.5)
    const trail=abs(x-path(z))<wide(z)-.14
    const col=trail?(j%2?'#b8874630':'#ffeaba69'):(j%2?'#f3ed5e77':'#5f9d3494')
    dot(x,z,range(.017,.125),range(.012,.055),col)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  return map
}

export function createIsland(scene:T.Scene){
  obstacles.length=0
  const stone=new Batch(),wood=new Batch(),leaves=new Batch(),petals=new Batch(),grass=new Batch()
  solid(...tower,1.81,13)
  solid(7.72,-12.52,.24,.84);solid(9.68,-12.52,.24,.84)
  // The cottage has one rectangular collider, built in physics.ts.
  const pts=[],uv=[],index=[],colors=[]
  const nr=118,nt=344
  const rim=Array.from({length:nt},(_,i)=>radius(tau*i/nt))
  for(let r=0;r<=nr;r++)for(let i=0;i<nt;i++){
    const t=tau*i/nt,f=rim[i]*r/nr,x=5+cos(t)*f,z=sin(t)*f
    pts.push(x,ground(x,z),z)
    uv.push((x+44)/128,1-(z+65)/128)
    const tone=.985+range(-.035,.035)-.2*smooth(r/nr,.965,1)
    colors.push(tone,tone,tone)
    if(r){
      const a=(r-1)*nt+i,b=(r-1)*nt+(i+1)%nt
      index.push(a,b,a+nt,b,b+nt,a+nt)
    }
    if(r===nr){
      const y=ground(x,z)
      const next=(i+1)%nt,a=tau*next/nt,u=5+cos(a)*rim[next],v=sin(a)*rim[next]
      const sand=z>34
      const tint=sand?0xebc482:pick([0x736a68,0x887969,0x928879,0x796e68])
      const p=new V(x,y,z),q=new V(u,ground(u,v),v),low=new V(x,-1,z),end=new V(u,-1,v)
      stone.tri(p,q,low,tint,0x544f4c);stone.tri(q,end,low,tint,0x544f4c)
      if(!sand){
        stone.rock(x,.44*y,z,range(.86,1.78),y*.57,range(1.1,1.86),tint,0,t,.05*rand())
        stone.rock(x,y-.56,z,1,.54,1.15,z< -33?0x9a927f:0x76ad44,0,t)
      }
      if(!sand&&i%3===0)stone.rock(x+cos(t)*1.68,0,z+sin(t)*1.68,range(1,2.6),range(.24,2.3),1.8,0x706b65,0,t,rand())
      if(sand&&rand()<.15&&bay(t)<.06){
        const shoal=range(.6,4.7)
        for(let j=0;j<3;j++){
          const size=range(.3,1.1)
          stone.rock(x+cos(t)*shoal+range(-1,1),0,z+sin(t)*shoal+range(-1,1),
            size,size*.57,size*.84,0xcdaf88,0,t,rand())
        }
      }
    }
  }
  // Add submerged triangles to the same surface used by both physics engines.
  for(let i=0;i<nt;i++){
    const t=tau*i/nt,dist=Math.max(rim[i]+.1,travelRadius(t)+1.25)
    const x=5+cos(t)*dist,z=sin(t)*dist
    pts.push(x,ground(x,z),z);uv.push((x+44)/128,1-(z+65)/128)
    colors.push(.7,.85,.9)
    const a=nr*nt+i,b=nr*nt+(i+1)%nt
    if(bay(t)>0||bay(t+tau/nt)>0)index.push(a,b,a+nt,b,b+nt,a+nt)
    if(i%3===0&&bay(t)>.32){
      const u=5+cos(t)*(dist-1.1),v=sin(t)*(dist-1.1)
      wood.rock(u,.05,v,.195,.18,.195,0xff6534)
      wood.rock(u,.13,v,.16,.08,.16,0xfff6cf)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  geo.setIndex(index);geo.computeVertexNormals()
  const meadow=new T.Mesh(geo,new T.MeshLambertMaterial({map:grassMap(),vertexColors:true}))
  meadow.receiveShadow=true
  scene.add(meadow)

  function fence(nodes:number[][]){
    let prev:T.Vector3|undefined
    for(const [x,z] of nodes){
      const p=new V(x,ground(x,z)-.11,z)
      solid(x,z,.11,1.08)
      wood.box(x,p.y+.59,z,.22,1.32,.22,0x995c33,rand()*.27,rand()*.08)
      wood.box(x,p.y+1.245,z,.236,.062,.235,0xe4a560,.1)
      if(prev){
        for(const h of [.49,.96]){
          const d=new V(0,h,0)
          wood.pole(prev.clone().add(d),p.clone().add(d),.108,1,0xc68649,5)
        }
        for(let j=1;j<6;j++){
          const q=prev.clone().lerp(p,j/6);solid(q.x,q.z,.07,1)
        }
      }
      prev=p
    }
  }
  fence([[-3,14.3],[-3.55,12.7],[-4.15,10.9],[-4.25,9],[-3.98,7],[-3.66,5]])
  fence([[6,3],[7.55,1.6],[8.1,-.34],[8.33,-2.4],[8.6,-4.5]])
  fence([[.6,-7],[.65,-8.8],[.8,-10.6],[.94,-12.5]])
  fence([[11,-11.1],[12.5,-10.3],[14,-9.3]])
  fence([[7,21.85],[8.8,21],[10.7,19.8]])
  // Trail sign and brass fasteners
  const sx=3.35,sz=10.5,sy=ground(sx,sz)
  solid(sx,sz,.2,2)
  wood.box(sx,sy+.91,sz,.17,1.92,.18,0x99552c,.1,.036)
  for(const [height,angle,c] of [[1.57,.12,0xc67a37],[1.09,-.085,0xb9612e]]){
    wood.box(sx,sy+height,sz+.085,1.72,.385,.15,c,0,angle)
    for(const sign of [-1,1]) wood.rock(sx+sign*.67,sy+height+sign*.67*angle,sz+.166,.037,.037,.03,0xffcb6e)
    const s=angle>0?-1:1
    wood.box(sx,sy+height,sz+.167,.73,.065,.035,0xfff2bb,0,angle)
    for(const j of [-1,1]) wood.box(sx+s*.31,sy+height+s*.31*angle+.055*j,sz+.17,.215,.068,.035,0xfff2bb,0,angle-j*s*.7)
  }
  const markers=Object.entries(landmarks).map(([kind,[x,z]])=>{
    const model=makeLandmark(kind as keyof typeof landmarks)
    model.position.set(x,ground(x,z),z)
    scene.add(model)
    if(kind==='wreck'){
      for(let i=-3;i<=3;i++)solid(x+i*.84,z,1.13,2.45)
    }else if(kind==='mill')solid(x,z,2.05,9)
    return model
  })
  // Rock gardens and bushes away from the trail and stars
  const protectedSpot=(x:number,z:number)=>edge(x,z)>.977||!offRoad(x,z)||
    Object.values(landmarks).some(([a,b])=>hypot(x-a,z-b)<4.3)||
    (z < -11.5 && z > -18 && x>2.9 && x<11.6)||stars.some(([u,v])=>hypot(x-u,z-v)<1.45)
  for(let k=0;k<530;k++){
    const x=range(-19,62),z=range(-59,52)
    // Keep the long views open. Clumps follow the local seams and tree line.
    const nearStand=resources.some(n=>(n.x-x)**2+(n.z-z)**2<5*5)
    if(!nearStand&&rand()>.12)continue
    if(protectedSpot(x,z)||resources.some(n=>(n.x-x)**2+(n.z-z)**2<2.2))continue
    const y=ground(x,z),s=range(.37,1.19)
    if(z>36||zoneAt(x,z)==='ridge'){
      const beach=z>36
      for(let j=0;j<4;j++)stone.rock(x+cos(j)*s*.45,y-.08,z+sin(j)*s*.39,s*.51,
        s*range(.25,beach?.37:.59),s*.65,pick(beach?[0xf5ecd3,0xc98b65]:[0x64626b,0x86786b]),0,j,.29)
    }else if(k%4!==0){
      for(let j=0;j<5;j++) leaves.rock(x+cos(j)*s*.59,y+.19,z+sin(j)*s*.39,s*.69,range(.36,.83)*s,s*.59,
        pick([0x458f38,0x72b633,0x3a993e,0x89bd3b,0x599e26]),0,j,.33)
    }
  }
  for(let k=0;k<315;k++){
    const z=range(-12.8,18.5),x=path(z)+range(-1,1)*(wide(z)-.14),s=range(.038,.175)
    stone.rock(x,ground(x,z)+.006,z,s,.027,s*.58,k%3?0xf7e0a0:0xd5a460,0,k)
  }
  // Grass blades and daisy drifts
  for(let k=0;k<27000;k++){
    const x=k<7000?range(-10,20):range(-18,62),z=k<7000?range(-24,24):range(-58,37)
    if(edge(x,z)>.993||!offRoad(x,z)||z>range(32,37)||(z< -32&&x<24&&rand()<.78)||(z < -11.5 && z > -18 && x>2.9 && x<11.6))continue
    const y=ground(x,z)-.035
    const size=range(.095,.36)*(1+.26*sin(x*1.2+z*.63))
    const tint=pick(zoneAt(x,z)==='pines'?[0x599953,0x82c84a]:zoneAt(x,z)==='meadow'?
      [0xffc446,0xf9d967,0xeade64]:[0xcae956,0xa4d734,0xd9ed6a,0x88cf3e,0x91d546])
    for(let j=0;j<4;j++){
      const a=k+j*1.6,u=x+sin(a)*.071,v=z+cos(a)*.071
      grass.tri(new V(u-.042,y,v-.03*cos(a)),new V(u+.042,y,v+.03*cos(a)),
        new V(u+sin(a)*size*.57+.038,y+size*range(.69,1.22),v+cos(a)*.18),0x52962f,tint)
    }
  }
  for(let k=0;k<470;k++){
    const x=k<165?range(-9,20):range(-14,58),z=k<165?range(-22,22):range(-30,32),tint=pick([0xfffbee,0xfffdf0,0xffb61b,0xff7352,0xffdf1a])
    if(sin(x*.41-z*.25)+sin(z*.57)<-.25)continue
    if(protectedSpot(x,z))continue
    for(let l=0;l<8;l++){
      const a=x+range(-.95,.95),b=z+range(-.85,.85),y=ground(a,b)
      const top=y+range(.21,.48),s=range(.07,.12)
      if(edge(a,b)>1||!offRoad(a,b))continue
      grass.tri(new V(a-.03,y-.04,b),new V(a+.02,y-.04,b),new V(a+.03,top,b),0x458632)
      for(let j=0;j<5;j++){
        const t=j*tau/5
        const outside=(q:number)=>new V(a+.03+cos(q)*s,top+sin(q)*s*.73+.034,b-sin(q)*s*.72)
        petals.tri(outside(t-.53),outside(t+.53),new V(a+.03,top,b),tint,0xffbd18)
      }
    }
  }
  const scenery=[stone.mesh(scene),wood.mesh(scene),leaves.mesh(scene),...markers]
  const green=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  const wind={value:0},gust={value:.05}
  green.onBeforeCompile=s=>{
    s.uniforms.uWind=wind;s.uniforms.gust=gust
    s.vertexShader='uniform float uWind, gust;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n transformed.x+=(0.035+gust*.13)*sin(uWind*2.6+position.z*0.82+position.x*1.5)*smoothstep(.3,.7,color.g);')
    s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\n normal *= faceDirection;')
  }
  grass.mesh(scene,false,green);petals.mesh(scene,false,green)
  return {scenery,geo,meadow,update(t:number,strength:number){
    wind.value=t;gust.value=strength
    for(const model of markers)animateLandmark(model,t,strength)
  }}
}
