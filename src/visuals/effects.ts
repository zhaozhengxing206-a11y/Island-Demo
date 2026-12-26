import * as T from 'three'
import { V,cos,sin,tau,C,rng } from '../core/geometry'
import { ground,floorAt,stars,tower } from '../world/island'

function glowMap(){
  const c=document.createElement('canvas')
  c.width=128;c.height=128
  const ctx=c.getContext('2d')!
  const g=ctx.createRadialGradient(64,64,0,64,64,64)
  g.addColorStop(0,'white')
  g.addColorStop(.32,'#ffffff80')
  g.addColorStop(.72,'#ffffff1c')
  g.addColorStop(1,'#ffffff00')
  ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
  return new T.CanvasTexture(c)
}
export function makeStar(){
  const geo=new T.BufferGeometry(),p:number[]=[],col:number[]=[]
  const ring=Array.from({length:8},(_,i)=>{
    const s=i%2?.14:.395
    return new V(sin(tau*i/8)*s,cos(tau*i/8)*s*1.12,0)
  })
  for(const side of [-1,1])for(let i=0;i<8;i++){
    const a=ring[i],b=ring[(i+1)%8]
    p.push(a.x,a.y,0,b.x,b.y,0,0,0,.148*side)
    const c=C([0xffea62,0xffce24,0xffa507,0xffeb46,0xffc221,0xffe13e,0xfff3a2,0xffcc26][i])
    col.push(c.r,c.g,c.b,c.r,c.g,c.b,1,.92,.32)
  }
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
  return geo
}
export function effects(scene:T.Scene,found:number[],onPickup:(count:number)=>void){
  const map=glowMap(),piece=makeStar(),random=rng(632)
  const halo=(color:number,opacity:number)=>new T.Sprite(new T.SpriteMaterial({
    map,color,transparent:true,opacity,depthWrite:false,blending:T.AdditiveBlending
  }))
  const lamp=halo(0xffb538,.55)
  lamp.position.set(tower[0],ground(...tower)+10.34,tower[1]+1.16)
  scene.add(lamp)
  const starMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  const fleck=new T.OctahedronGeometry(.045),gold=new T.MeshBasicMaterial({color:0xfff1a4})
  const tokens=stars.map(([x,z],i)=>{
    const gem=new T.Mesh(piece,starMat)
    const glow=halo(0xffb416,.55)
    glow.scale.set(1.95,1.95,1.95)
    gem.add(glow)
    const y=ground(x,z)+1.14
    gem.position.set(x,y,z)
    for(let i=0;i<5;i++){
      const star=new T.Mesh(fleck,gold)
      gem.add(star)
      star.position.set(.54*sin(i*2.4),.48*cos(i*2.4),.19)
    }
    gem.visible=!found.includes(i)
    scene.add(gem)
    return {gem,y}
  })
  const burst=Array.from({length:38},()=>{
    const mesh=new T.Mesh(piece,starMat)
    scene.add(mesh)
    mesh.visible=false
    return {mesh,speed:new V()}
  })
  let life=0
  const shadow=new T.Mesh(new T.PlaneGeometry(1.47,1.02),new T.MeshBasicMaterial({
    map,transparent:true,opacity:.56,color:0x342713,depthWrite:false,
    polygonOffset:true,polygonOffsetFactor:-3,polygonOffsetUnits:-3
  }))
  scene.add(shadow)
  return (time:number,dt:number,player:T.Vector3,dusk:number,flying:boolean)=>{
    lamp.scale.setScalar(4.6+3*dusk+sin(time*2)*.16)
    const {x,z}=player
    shadow.position.set(x,floorAt(x,z)+.041,z)
    shadow.rotation.set(-Math.PI/2+Math.atan((ground(x,z+.16)-ground(x,z-.16))/.32),0,
      Math.atan((ground(x+.16,z)-ground(x-.16,z))/.32),'ZXY')
    shadow.material.opacity=.54/(1+Math.abs(player.y-ground(x,z)))
    for(const [i,{gem,y}] of tokens.entries()){
      if(!gem.visible) continue
      gem.position.y=y+.12*sin(time*2+i)
      gem.rotation.y=.75*sin(time*1.8+i*3.4)
      for(let n=1;n<gem.children.length;n++)gem.children[n].scale.setScalar(.79+.68*sin(time*4+n*1.6))
      if(!flying&&gem.position.distanceToSquared(new V(x,player.y+.89,z))<1.52){
        gem.visible=false
        found.push(i)
        onPickup(found.length)
        life=1
        for(const b of burst){
          b.mesh.position.copy(gem.position)
          b.speed.set(random()-.5,random()*.92+.07,random()-.5).multiplyScalar(4.5)
          b.mesh.visible=true
        }
      }
    }
    if(life>0){
      life-=dt*1.22
      for(const {mesh,speed} of burst){
        mesh.position.addScaledVector(speed,dt)
        speed.y-=dt*7
        mesh.rotation.set(time*4,speed.x,time*6)
        mesh.scale.setScalar(.236*life)
        if(life<=0)mesh.visible=false
      }
    }
  }
}
