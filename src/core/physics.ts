import * as T from 'three'
import RAPIER from '@dimforge/rapier3d-compat'
import {edge,ground,obstacles,stars,start} from '../world/island'
import {plans,type Kind} from '../game/store'
import {V} from './geometry'
import type {Block,Room} from '../rooms/room'
import {allRooms,places} from '../world/discovery'
import {ridgeBlocks} from '../visuals/ridge'
import {boundary} from '../world/terrain'

const step=1/60
const half=.705
const skin=.013
const yawQ=(a:number)=>new T.Quaternion().setFromAxisAngle(new V(0,1,0),a)
export function covers(kind:Kind,x:number,z:number,yaw:number,u:number,t:number,r:number){
  const [w,,d]=plans[kind].size
  const dx=u-x,dz=t-z, c=Math.cos(yaw),s=Math.sin(yaw)
  return Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-w/2),Math.max(0,Math.abs(dx*s+dz*c)-d/2))<r
}
export const loadPhysics=()=>RAPIER.init()
export type Solid=RAPIER.Collider
export type Chunk=RAPIER.RigidBody

export class Physics{
  private readonly world=new RAPIER.World({x:0,y:-21.5,z:0})
  private readonly body=this.world.createRigidBody(RAPIER.RigidBodyDesc.kinematicPositionBased())
  private readonly capsule=this.world.createCollider(RAPIER.ColliderDesc.capsule(half-.305,.305),this.body)
  private readonly motor=this.world.createCharacterController(skin)
  private readonly terrain:Solid
  private readonly ridge:Solid[]=[]
  private room?:Room
  private readonly roomBlocks:Solid[]=[]
  private readonly gates:Solid[]=[]
  private readonly lens=new RAPIER.Ball(.22)
  private level=0
  private remainder=0
  private vy=0
  private jumpQueued=false
  private coyote=0
  grounded=true

  constructor(surface:T.BufferGeometry){
    this.world.timestep=step
    this.motor.enableSnapToGround(.21)
    this.motor.enableAutostep(.32,.13,false)
    this.motor.setMaxSlopeClimbAngle(.88)
    this.motor.setMinSlopeSlideAngle(.92)
    // Use the exact triangles drawn by the game, skipping the zero-area center fan.
    const idx=surface.index!.array
    const faces:number[]=[]
    const p=surface.getAttribute('position')
    const a=new V(),b=new V(),c=new V()
    for(let i=0;i<idx.length;i+=3){
      a.fromBufferAttribute(p,idx[i])
      b.fromBufferAttribute(p,idx[i+1]);c.fromBufferAttribute(p,idx[i+2])
      if(b.sub(a).cross(c.sub(a)).lengthSq()>1e-12)faces.push(idx[i],idx[i+1],idx[i+2])
    }
    this.terrain=this.world.createCollider(RAPIER.ColliderDesc.trimesh(new Float32Array(p.array),new Uint32Array(faces)).setFriction(.87))
    for(const s of obstacles)this.cylinder(s.x,s.z,s.r,s.h)
    for(const [x,y,z,w,h,d,yaw=0] of ridgeBlocks){
      this.ridge.push(this.world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2)
        .setTranslation(9+x,ground(9,-46)+y,-46+z).setRotation(yawQ(yaw))))
    }
    this.box(8.7,-15,4.59,4.2,4.08,0)
    this.box(43,6.1,1.64,.286,.535,0)
    for(const [x,z] of [[5,-13.378],[8.7,-13]]){
      this.box(x,z+.31,1.65,.154,1,0)
      this.box(x,z+.165,1.46,.283,.72,0)
    }
  }
  cylinder(x:number,z:number,r:number,h:number){
    return this.world.createCollider(RAPIER.ColliderDesc.cylinder((h+.4)/2,r)
      .setTranslation(x,ground(x,z)+(h-.4)/2,z))
  }
  box(x:number,z:number,w:number,h:number,d:number,yaw:number){
    return this.world.createCollider(RAPIER.ColliderDesc.cuboid(w/2,(h+.42)/2,d/2)
      .setTranslation(x,ground(x,z)+(h-.42)/2,z).setRotation(yawQ(yaw)))
  }
  remove(s:Solid){this.world.removeCollider(s,true)}
  // Keep the island alive while sharing the same capsule and step solver.
  // Interior solids occupy a separate band well above the lighthouse.
  setRoom(room?:Room,active=false){
    this.openGates()
    for(const c of this.roomBlocks)this.remove(c)
    this.roomBlocks.length=0
    this.room=room
    this.level=room?48:0
    if(!room)return
    const create=([x,y,z,w,h,d,yaw=0]:Block)=>this.world.createCollider(
      RAPIER.ColliderDesc.cuboid(w/2,h/2,d/2).setTranslation(x,y+this.level,z).setRotation(yawQ(yaw)))
    this.roomBlocks.push(...room.blocks.map(create))
    if(!active&&room.gates)this.gates.push(...room.gates.map(create))
  }
  openGates(){
    for(const c of this.gates)this.remove(c)
    this.gates.length=0
  }
  cameraClearance(p:T.Vector3,dir:T.Vector3,dist:number){
    const start={x:p.x,y:p.y+this.level,z:p.z}
    const hit=this.world.castShape(start,yawQ(0),dir,this.lens,dist,true,undefined,undefined,this.capsule)
    return hit?Math.max(.05,hit.toi-.04):dist
  }
  debris(pos:T.Vector3,velocity:T.Vector3){
    const rb=this.world.createRigidBody(RAPIER.RigidBodyDesc.dynamic().setTranslation(pos.x,pos.y,pos.z)
      .setLinvel(velocity.x,velocity.y,velocity.z).setAngvel({x:3,y:velocity.x*3,z:4}).setAngularDamping(.7))
    this.world.createCollider(RAPIER.ColliderDesc.ball(.14).setFriction(.65).setRestitution(.38),rb)
    return rb
  }
  release(b:Chunk){this.world.removeRigidBody(b)}
  // Depleted sites can be built over. The resource manager delays their regrowth.
  onRidge(x:number,z:number,yaw=0,size?:number[]){
    if(Math.abs(x-9)>6||Math.abs(z+46)>6)return false
    const [w,h,d]=size??[.62,.22,.62]
    const shape=new RAPIER.Cuboid(w/2+.03,h/2+.04,d/2+.03)
    // A saved walker can stand on low steps. Only reject a blocked head space.
    return this.ridge.some(c=>c.intersectsShape(shape,{x,y:ground(x,z)+(size?h/2:1.54),z},yawQ(yaw)))
  }
  blocked(kind:Kind,x:number,z:number,yaw:number,sites:{x:number,z:number,r:number}[],found:number[],ignore?:Solid){
    const [w,h,d]=plans[kind].size
    const rot=yawQ(yaw),y=ground(x,z)
    for(const sx of [-.5,0,.5])for(const sz of [-.5,0,.5]){
      const v=new V(w*sx,0,d*sz).applyQuaternion(rot)
      const u=x+v.x,t=z+v.z
      if(edge(u,t)>.947)return '太靠近海岸'
      if(Math.abs(ground(u,t)-y)>.35)return '地面过陡'
    }
    const near=(u:number,t:number,r:number)=>covers(kind,x,z,yaw,u,t,r)
    if(near(...start,1))return '请留出出生点'
    if(allRooms.some(id=>near(places[id].x,places[id].z,1.55)))return '请留出入口通道'
    const player=this.body.translation()
    if(near(player.x,player.z,.36))return '请避开角色'
    if(sites.some(n=>near(n.x,n.z,n.r+.09)))return '这里有资源生长'
    if(stars.some(([a,b],i)=>!found.includes(i)&&near(a,b,.5)))return '请避开星芒'
    this.world.updateSceneQueries()
    const other=this.world.intersectionWithShape({x,y:y+h/2,z},rot,new RAPIER.Cuboid(w/2+.025,h/2+.15,d/2+.025),
      undefined,undefined,undefined,undefined,col=>col.handle!==this.terrain.handle&&col.handle!==ignore?.handle&&!col.parent())
    return other?'与已有物体重叠':''
  }
  spawn(pos:T.Vector3){
    this.world.updateSceneQueries()
    const ray=new RAPIER.Ray({x:pos.x,y:pos.y+this.level+1.7,z:pos.z},{x:0,y:-1,z:0})
    const hit=this.world.castRay(ray,2.5,true,undefined,undefined,this.capsule,undefined,col=>!col.parent())
    if(hit&&hit.toi>0)pos.y+=1.7-hit.toi
    this.body.setTranslation({x:pos.x,y:pos.y+this.level+half+.046,z:pos.z},true)
    this.vy=0;this.grounded=true;this.coyote=.09;this.jumpQueued=false;this.remainder=0
    this.world.step()
  }
  move(pos:T.Vector3,velocity:T.Vector3,dt:number,jump:boolean){
    this.remainder+=dt
    this.jumpQueued ||= jump
    let jumped=false,landed=false
    while(this.remainder>=step){
      this.remainder-=step
      if(this.jumpQueued&&this.coyote>0){
        this.vy=7.65;this.coyote=0;this.grounded=false;jumped=true
      }
      this.jumpQueued=false
      this.vy=Math.max(-30,this.vy-21.5*step)
      const p=this.body.translation()
      const delta={x:velocity.x*step,y:this.vy*step,z:velocity.z*step}
      const tx=p.x+delta.x,tz=p.z+delta.z,bound=this.room?0:boundary(tx,tz)
      if(bound>1){delta.x=5+(tx-5)/bound-p.x;delta.z=tz/bound-p.z}
      this.motor.computeColliderMovement(this.capsule,delta,undefined,undefined,col=>!col.parent())
      const m=this.motor.computedMovement()
      let down=this.vy<=0&&this.motor.computedGrounded()
      // On a tread seam Rapier can stop the fall but report no supporting
      // normal. Check just below the feet before accumulating any more speed.
      if(!down&&this.vy<0&&m.y>=-.0001){
        const feet=new RAPIER.Ray({x:p.x+m.x,y:p.y+m.y-half+.04,z:p.z+m.z},{x:0,y:-1,z:0})
        down=!!this.world.castRay(feet,.087,true,undefined,undefined,this.capsule,undefined,col=>!col.parent())
      }
      if(!this.grounded&&down&&this.vy<-3)landed=true
      if(down)this.vy=0
      this.grounded=down
      this.coyote=down?.09:this.coyote-step
      let x=p.x+m.x,z=p.z+m.z
      const ratio=this.room?0:boundary(x,z)
      if(ratio>1){x=5+(x-5)/ratio;z/=ratio}
      this.body.setNextKinematicTranslation({x,y:p.y+m.y,z})
      this.world.step()
      const v=this.body.translation()
      pos.set(v.x,v.y-this.level-half-skin,v.z)
      if(this.room&&pos.y< -3){
        pos.set(...this.room.spawn);this.spawn(pos)
      }else if(!this.room&&pos.y< -1.25){
        pos.set(start[0],ground(...start),start[1]);this.spawn(pos)
      }
    }
    return {jumped,landed}
  }
}
