import * as T from 'three'
import {V,clamp,tau,cos,sin,smooth} from '../core/geometry'
import {ground} from '../world/terrain'
import {berryReady,MINUTES_PER_SECOND} from '../world/climate'
import {resources,type Resource} from '../world/resources'
import {beachArt} from '../visuals/beachArt'
import {dropArt,forageArt,stumpArt} from '../visuals/forageArt'
import {animateCamp,campArt} from '../visuals/campArt'
import {plans,type Building,type Data,type Kind} from './store'
import {covers,type Physics,type Chunk,type Solid} from '../core/physics'
import {treeModel} from '../visuals/nursery'

export type Node=Resource & {alive:T.Group,stump:T.Group,collider?:Solid,flash:number,fall:number,bloom:number,axis:T.Vector3}
type Home={object:T.Group,collider:Solid,b:Building}
type Fragment={body:Chunk,model:T.Group,life:number}
type Preview={kind:Kind,source?:Home,object:T.Group,turn:number,material:T.MeshLambertMaterial,reason:string,
  outline:T.Mesh<T.BufferGeometry,T.MeshBasicMaterial>}

// Two rectangle loops mark the footprint. The chevron points out of the entrance.
function footprint(kind:Kind){
  const [width,,depth]=plans[kind].size
  const positions:number[]=[],indices:number[]=[]
  for(const extra of [.065,.135]){
    const w=width/2+extra,d=depth/2+extra
    positions.push(-w,0,-d,w,0,-d,w,0,d,-w,0,d)
  }
  for(let i=0;i<4;i++){
    const next=(i+1)%4
    indices.push(i,next,i+4,i+4,next,next+4)
  }
  const z=depth/2+.22
  positions.push(-.35,0,z,0,0,z+.13,.35,0,z,0,0,z+.45)
  indices.push(8,9,11,9,10,11)
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  geo.setIndex(indices)
  return new T.Mesh(geo,new T.MeshBasicMaterial({side:T.DoubleSide,depthWrite:false}))
}
function dispose(root:T.Object3D){
  root.removeFromParent()
  root.traverse(o=>{
    if(o instanceof T.Mesh){o.geometry.dispose();o.material.dispose()}
    if(o instanceof T.Sprite)o.material.dispose()
  })
}
export const nodeLabel=(n:Node)=>n.label

export class Wilderness{
  private nodes:Node[]=[]
  private homes:Home[]=[]
  private pieces:Fragment[]=[]
  private glow=new T.PointLight(0xff933e,0,6,1.8)
  private ring=new T.Mesh(new T.RingGeometry(.9,1,56),
    new T.MeshBasicMaterial({color:0xffe581,transparent:true,opacity:.89,depthWrite:false,side:T.DoubleSide}))
  preview?:Preview
  target?:Node|Building
  resettled=0
  warm=false
  sheltered=false
  constructor(private scene:T.Scene,readonly physics:Physics,private s:Data,private fade:(root:T.Object3D)=>void){
    scene.add(this.ring,this.glow);this.ring.visible=false
    // Legacy saves may have a tent on the new ore track or a new tree at a camp.
    if(physics.onRidge(s.x,s.z)){s.x=9;s.z=-42.75}
    for(const resource of resources)this.addSite(resource)
    const displaced:Building[]=[]
    for(const b of s.camp){
      if(physics.onRidge(b.x,b.z,b.yaw,plans[b.kind].size))displaced.push(b)
      else this.build(b)
    }
    for(const b of displaced){
      this.resettle(b)
      this.build(b)
    }
  }
  private resettle(b:Building){
    for(let radius=1;radius<48;radius++){
      for(let j=0;j<8*radius;j++){
        const a=tau*j/(8*radius),x=b.x+radius*sin(a),z=b.z+radius*cos(a)
        if(covers(b.kind,x,z,b.yaw,this.s.x,this.s.z,.55))continue
        if(this.physics.blocked(b.kind,x,z,b.yaw,this.nodes,this.s.stars))continue
        b.x=x;b.z=z;this.resettled++
        return
      }
    }
  }
  private addSite(resource:Resource){
    const {x,z,s,kind,key}=resource
    const seed=1717+this.nodes.length*31
    const pickup=kind==='log'||kind==='pebble'
    const alive=resource.tree?treeModel(resource.tree,s,seed):kind==='stone'||pickup?beachArt(kind,s,seed):forageArt(kind,s,seed)
    const stump=pickup?new T.Group():stumpArt(kind==='stone'?'ore':kind,s)
    alive.position.set(x,ground(x,z)-.028,z)
    stump.position.copy(alive.position)
    this.scene.add(alive,stump)
    this.fade(alive)
    const node:Node={...resource,alive,stump,flash:0,fall:0,bloom:0,axis:new V()}
    this.nodes.push(node)
    const {depleted,minute,camp}=this.s
    if(!depleted[key]&&(Math.hypot(x-this.s.x,z-this.s.z)<node.r+.305||
      camp.some(b=>covers(b.kind,b.x,b.z,b.yaw,x,z,node.r+.1))))depleted[key]=minute+.01
    if(depleted[key]){
      depleted[key]=Math.min(depleted[key],minute+node.regrow)
      alive.visible=false
    }else this.grow(node)
  }
  private grow(n:Node){
    n.alive.visible=true;n.stump.visible=false
    n.alive.position.copy(n.stump.position)
    n.alive.scale.setScalar(n.s);n.alive.rotation.set(0,0,0)
    n.collider=this.physics.cylinder(n.x,n.z,n.r,n.height)
    delete this.s.depleted[n.key]
  }
  private syncStumps(){
    for(const n of this.nodes){
      if(!this.s.depleted[n.key])continue
      n.stump.visible=!this.homes.some(({b})=>covers(b.kind,b.x,b.z,b.yaw,n.x,n.z,n.r+.1))
    }
  }
  build(b:Building){
    const object=campArt(b.kind)
    object.position.set(b.x,ground(b.x,b.z),b.z)
    object.rotation.y=b.yaw
    this.scene.add(object)
    this.fade(object)
    const [w,h,d]=plans[b.kind].size
    const collider=this.physics.box(b.x,b.z,w,h,d,b.yaw)
    this.homes.push({b,object,collider})
    this.syncStumps()
  }
  remove(b:Building){
    const index=this.homes.findIndex(h=>h.b===b)
    if(index===-1)return
    const [home]=this.homes.splice(index,1)
    this.physics.remove(home.collider)
    dispose(home.object)
    this.s.camp=this.s.camp.filter(obj=>obj!==b)
    this.syncStumps()
  }
  begin(kind:Kind,existing?:Building,yaw=0){
    this.cancel()
    const source=existing?this.homes.find(h=>h.b===existing):undefined
    if(existing&&!source)return
    const object=campArt(kind)
    const material=new T.MeshLambertMaterial({vertexColors:true,transparent:true,opacity:.81})
    object.traverse(o=>{
      if(o.userData.campFX){o.visible=false;return}
      if(o instanceof T.Mesh){o.material.dispose();o.material=material;o.castShadow=false}
    })
    const outline=footprint(kind)
    object.add(outline)
    this.scene.add(object)
    this.preview={kind,object,source,turn:source?source.b.yaw-yaw:0,material,outline,reason:'正在选址'}
    this.target=undefined
  }
  cancel(){
    if(this.preview)dispose(this.preview.object)
    this.preview=undefined
  }
  // Only commit on confirmation. The old building, inventory and collider remain
  // valid during preview, even if the game is closed before placement.
  relocate(){
    const g=this.preview
    if(!g?.source||g.reason)return
    const {b,object,collider}=g.source
    const {x,z}=g.object.position
    Object.assign(b,{x,z,yaw:g.object.rotation.y})
    object.position.copy(g.object.position)
    object.rotation.y=b.yaw
    this.physics.remove(collider)
    g.source.collider=this.physics.box(x,z,...plans[b.kind].size,b.yaw)
    this.syncStumps()
  }
  locate(player:T.Vector3,yaw:number){
    const g=this.preview
    if(!g)return
    const dist=g.kind==='tent'?3.6:2.87
    const x=Math.round((player.x-sin(yaw)*dist)*4)/4
    const z=Math.round((player.z-cos(yaw)*dist)*4)/4
    g.object.position.set(x,ground(x,z),z)
    const rotation=yaw+g.turn
    g.object.rotation.y=rotation
    g.reason=this.physics.blocked(g.kind,x,z,rotation,this.nodes.filter(n=>!!n.collider),this.s.stars,g.source?.collider)
    const tint=g.reason?0xff4427:0x4affe0
    g.material.color.set(tint)
    g.material.emissive.set(tint).multiplyScalar(.34)
    g.outline.material.color.set(tint)
    // Drape the outline on the same terrain as the character controller.
    const points=g.outline.geometry.getAttribute('position')
    const c=cos(rotation),s=sin(rotation)
    for(let i=0;i<points.count;i++){
      const a=points.getX(i),b=points.getZ(i)
      points.setY(i,ground(x+a*c+b*s,z-a*s+b*c)-g.object.position.y+.073)
    }
    points.needsUpdate=true
  }
  select(p:T.Vector3,yaw:number):Node|Building|undefined{
    let best=Infinity
    this.target=undefined
    const consider=(t:Node|Building,r:number)=>{
      const dx=t.x-p.x,dz=t.z-p.z,d=Math.hypot(dx,dz)
      const front=-(sin(yaw)*dx+cos(yaw)*dz)/(d||1)
      if(d>r+2.04||Math.abs(ground(t.x,t.z)-p.y)>1.94)return
      const bias='hits' in t && t.tool===this.s.tool?.34:0
      const score=d-r*.65-front*.56-bias
      if(score<best){best=score;this.target=t}
    }
    for(const n of this.nodes)if(!this.s.depleted[n.key])consider(n,n.r)
    for(const {b} of this.homes)consider(b,Math.max(...plans[b.kind].size.filter((_,i)=>i!==1))*.5)
    return this.target
  }
  strike(n:Node,p:T.Vector3){
    const d=this.s.damage[n.key]=(this.s.damage[n.key]??0)+(this.s.upgraded?2:1)
    const finished=d>=n.hits
    const tree=n.kind==='pine'||n.kind==='oak'
    const angle=Math.atan2(n.x-p.x,n.z-p.z)
    n.axis.set(cos(angle),0,-sin(angle))
    n.flash=.26;n.bloom=0;n.alive.scale.setScalar(n.s)
    if(finished){
      this.s.depleted[n.key]=n.kind==='berry'
        ?berryReady(this.s.minute,n.regrow,this.s.climateSeed)
        :this.s.minute+n.regrow
      delete this.s.damage[n.key]
      if(n.collider)this.physics.remove(n.collider)
      n.collider=undefined;n.stump.visible=true
      n.fall=tree?.91:.34
      this.target=undefined
    }
    const count=finished?5:2
    for(let j=0;j<count;j++){
      const angle=(j/count)*tau+Math.random()*.3
      const type=tree||n.kind==='log'?'wood':n.kind==='berry'?'berry':n.kind==='ore'&&j%2?'ore':'stone'
      const model=dropArt(type)
      const x=n.x+sin(angle)*(n.r+.2),z=n.z+cos(angle)*(n.r+.2)
      model.position.set(x,ground(n.x,n.z)+.8,z)
      if(!finished)model.scale.setScalar(.53)
      const body=this.physics.debris(model.position,new V(sin(angle)*1.5,2+Math.random()*1.8,cos(angle)*1.5))
      this.scene.add(model)
      this.pieces.push({body,model,life:finished?1.04:.52})
    }
    return finished
  }
  renewal(p:T.Vector3,pace:number){
    let nearest:Node|undefined,distance=3.1
    for(const n of this.nodes){
      if(!n.stump.visible||!this.s.depleted[n.key])continue
      const d=Math.hypot(p.x-n.x,p.z-n.z)
      if(d<distance){nearest=n;distance=d}
    }
    if(!nearest)return ''
    const sec=Math.ceil((this.s.depleted[nearest.key]-this.s.minute)/(MINUTES_PER_SECOND*pace))
    return nearest.label.replace(/^(砍伐|开采|捡拾|采摘)/,'')+(sec>0?' · '+Math.floor(sec/60)+'分'+String(sec%60).padStart(2,'0')+'秒后刷新':' · 退开后刷新')
  }
  tick(p:T.Vector3,dt:number,time:number,dusk:number){
    for(const n of this.nodes){
      if(n.alive.visible){
        // Keep nearby shadows sharp without drawing the entire forest in every shadow pass.
        const casts=(p.x-n.x)**2+(p.z-n.z)**2<38*38
        n.alive.children[0].castShadow=casts
      }
      if(n.flash>0){
        n.flash=Math.max(0,n.flash-dt)
        n.alive.setRotationFromAxisAngle(n.axis,Math.sin(n.flash*24)*n.flash*.34)
        const m=n.alive.children[0] as T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>
        m.material.emissive.setRGB(.47*n.flash,.25*n.flash,.07*n.flash)
      }
      if(n.fall>0){
        n.fall=Math.max(0,n.fall-dt)
        const tree=n.kind==='oak'||n.kind==='pine'
        const u=1-n.fall/(tree?.91:.34)
        if(tree)n.alive.setRotationFromAxisAngle(n.axis,u*u*1.53)
        n.alive.scale.setScalar(n.s*clamp((1-u)*5,0,1))
        if(n.fall===0)n.alive.visible=false
      }else if(this.s.depleted[n.key]){
        const left=this.s.depleted[n.key]-this.s.minute
        if(n.stump.visible&&left<=0&&Math.hypot(p.x-n.x,p.z-n.z)>n.r+.48){
          this.grow(n)
          n.bloom=.56
        }else if(n.kind==='pine'||n.kind==='oak'){
          // Reuse the fallen tree's geometry for a sapling. It has no solid
          // or harvest target until the site matures and is clear.
          const scale=.3*smooth(1-left/n.regrow,.12,1)
          n.alive.visible=n.stump.visible&&scale>.012
          if(n.alive.visible){
            n.alive.rotation.set(0,0,0)
            n.alive.position.y=n.stump.position.y+.36*n.s*(1-scale)
            n.alive.scale.setScalar(n.s*scale)
          }
        }
      }
      if(n.bloom>0){
        n.bloom=Math.max(0,n.bloom-dt)
        const start=n.kind==='pine'||n.kind==='oak'?.3:.09
        n.alive.scale.setScalar(n.s*(1-(1-start)*(n.bloom/.56)**2))
      }
    }
    for(let i=this.pieces.length-1;i>=0;i--){
      const v=this.pieces[i]
      v.life-=dt
      if(v.life<=0){
        this.physics.release(v.body);dispose(v.model);this.pieces.splice(i,1)
      }else{
        v.model.position.copy(v.body.translation())
        v.model.quaternion.copy(v.body.rotation())
        if(v.life<.25){
          v.model.position.lerp(new V(p.x,p.y+.76,p.z),1-v.life*4)
          v.model.scale.setScalar(v.life*3.8)
        }
      }
    }
    let distance=Infinity
    this.glow.intensity=0;this.warm=false;this.sheltered=false
    for(const {object,b} of this.homes){
      animateCamp(object,time+b.id)
      const fire=b.kind==='fire'
      const d=Math.hypot(b.x-p.x,b.z-p.z)
      if(b.kind==='tent'&&d<3.6)this.sheltered=true
      if(!fire&&b.kind!=='lamp')continue
      if(fire&&d<4.6)this.warm=true
      if(d<distance){
        distance=d
        this.glow.position.copy(object.position)
        this.glow.position.y+=fire?.76:2.07
        this.glow.intensity=fire?3+3*dusk+.4*sin(time*9):11*dusk
      }
    }
    const t=this.target
    this.ring.visible=!!t
    if(t){
      const x=t.x,z=t.z
      this.ring.position.set(x,ground(x,z)+.07,z)
      const r='hits' in t?t.r+.24:Math.max(plans[t.kind].size[0],plans[t.kind].size[2])*.57
      this.ring.scale.setScalar(r*(1+.027*sin(time*4)))
      this.ring.rotation.set(-Math.PI/2+Math.atan((ground(x,z+.3)-ground(x,z-.3))/.6),0,Math.atan((ground(x+.3,z)-ground(x-.3,z))/.6),'ZXY')
    }
  }
}
