import * as T from 'three'
import {ground} from '../world/terrain'
import {millRoom} from '../rooms/millRoom'
import {mineRoom} from '../rooms/mineRoom'
import {wreckRoom} from '../rooms/wreckRoom'
import {homeRoom} from '../rooms/homeRoom'
import type {Room,RoomId,Interaction} from '../rooms/room'
import {finished,places,allRooms} from '../world/discovery'
import {furniture,type Data} from './store'
import type {Physics} from '../core/physics'

const rooms={mill:millRoom,mine:mineRoom,wreck:wreckRoom,home:homeRoom}
const spots:Interaction[]=['exit','note','lever','chest','bench']
const symbols={
  enter:'M-13 10V-4A13 13 0 0 1 13-4V10M0 16V-6M-6 0L0-6L6 0',
  descend:'M-13 10V-11H13V10M0-5V15M-6 9L0 15L6 9',
  home:'M-16-1L0-15L16-1M-12-3V13H-4V3H4V13H12V-3',
  fire:'M-15 11H15M-13-1H13Q11 10 0 10T-13-1M-6-7Q-10-9-6-14M3-7Q-1-9 3-14',
  tent:'M-15 12V-11M-15 7H15V12M15 7V-2H-3V7M-9-6A3 3 0 1 0-8.99-6',
  bench:'M-15-5H15M-12-5V12M12-5V12M-10 4H10M-9-11H0M6-11H10',
  exit:'M-4-13H13V13H-4M1 0H-16M-9-7L-16 0L-9 7',
  note:'M0-9Q-8-15-15-11V11Q-7 7 0 13Q7 7 15 11V-11Q8-15 0-9V13',
  lever:'M-13 13H13M-6 13L6-5M6-5A5 5 0 1 1 12-13A5 5 0 1 1 6-5',
  chest:'M-14 12V-5Q-14-12-7-12H7Q14-12 14-5V12ZM-14-2H14M0-2V4',
  done:'M-14 0L-4 10L13-10'
}

const materials=new Map<string,T.SpriteMaterial>()
function badge(key:keyof typeof symbols){
  if(!materials.has(key)){
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=128
    const c=canvas.getContext('2d')!
    c.scale(1.6,1.6);c.translate(40,34)
    const tint=key==='exit'||key==='done'||key==='home'?'#96ffea':'#ffe69b'
    c.fillStyle='#11333bd9'
    c.strokeStyle=tint;c.lineWidth=2.5
    c.beginPath();c.arc(0,0,28,0,Math.PI*2);c.fill();c.stroke()
    c.fillStyle=tint;c.beginPath();c.moveTo(-6,33);c.lineTo(6,33);c.lineTo(0,40);c.fill()
    c.lineJoin=c.lineCap='round';c.lineWidth=4
    c.stroke(new Path2D(symbols[key]))
    const map=new T.CanvasTexture(canvas)
    map.colorSpace=T.SRGBColorSpace
    materials.set(key,new T.SpriteMaterial({map,depthWrite:false}))
  }
  return materials.get(key)!
}
function marker(){
  const icon=new T.Sprite(badge('enter'))
  icon.frustumCulled=false
  return icon
}

function contactShadow(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=64
  const c=canvas.getContext('2d')!,g=c.createRadialGradient(32,32,2,32,32,32)
  g.addColorStop(0,'#110b21a3');g.addColorStop(.48,'#150e2247');g.addColorStop(1,'#100a1900')
  c.fillStyle=g;c.fillRect(0,0,64,64)
  const m=new T.Mesh(new T.PlaneGeometry(1.55,1.14),new T.MeshBasicMaterial({
    map:new T.CanvasTexture(canvas),transparent:true,depthWrite:false
  }))
  m.rotation.x=-Math.PI/2
  return m
}

export class Expedition{
  private readonly cache=new Map<RoomId,Room>()
  private readonly doors=allRooms.map(()=>marker())
  private readonly signs=spots.map(()=>marker())
  private readonly shadow=contactShadow()
  private gateDelay=0
  current?:Room
  constructor(private island:T.Scene,private player:T.Object3D,private physics:Physics,private s:Data){
    island.add(...this.doors)
  }
  threshold(){
    const p=this.player.position
    return allRooms.find(id=>{
      const {x,z}=places[id]
      if(id==='mine'&&Math.abs(p.x-x)>1.45)return false
      if(id==='home'&&Math.abs(p.x-x)>1.66)return false
      return Math.hypot(p.x-x,p.z-z)<2.65&&Math.abs(p.y-ground(x,z))<1.5
    })
  }
  nearby(){
    const room=this.current,p=this.player.position
    if(!room)return
    let nearest:Interaction|undefined,d=2.2
    for(const k of spots){
      const point=room.spots[k]
      if(!point)continue
      const [x,y,z]=point
      const distance=Math.hypot(p.x-x,p.z-z)
      if(distance<d&&Math.abs(p.y+1.3-y)<1.35){nearest=k;d=distance}
    }
    return nearest
  }
  prompt(){
    const id=this.s.inside
    if(!id){
      const door=this.threshold()
      return door?'进入'+places[door].name:''
    }
    const near=this.nearby()
    if(!near)return ''
    if(id==='home')return near==='exit'?'走出灯塔':'使用'+furniture[near].name
    if(near==='bench')return ''
    const p=this.s.discoveries[id]
    if(near==='lever'&&p.active)return '机关已启动 · 查看探索记录'
    if(near==='chest'&&p.opened)return '已取走补给 · 查看探索记录'
    if(near==='chest'&&!p.active)return '检查上锁的箱子'
    return places[id].actions[near]
  }
  // The stored island position is the actual point of entry, never a room
  // coordinate. Reloading inside always starts at a checked floor checkpoint.
  switchTo(id?:RoomId){
    const s=this.s
    this.gateDelay=0
    if(id){
      const p=id==='home'?undefined:s.discoveries[id]
      const room=this.cache.get(id)??rooms[id]()
      this.cache.set(id,room)
      this.current=room
      room.scene.add(this.player,this.shadow,...this.signs)
      room.update(0,1,p?.active??false,p?.opened??false,0)
      this.physics.setRoom(room,p?.active)
      this.player.position.set(...room.spawn)
    }else{
      this.current=undefined
      this.physics.setRoom()
      this.island.add(this.player)
      this.player.position.set(s.x,ground(s.x,s.z),s.z)
    }
    s.inside=id
    this.player.visible=true
    this.physics.spawn(this.player.position)
  }
  activate(){
    if(this.current?.gates?.length)this.gateDelay=.95
  }
  render(t:number,dt:number,shade:number,camera:T.Camera,hidden:boolean){
    const room=this.current,id=this.s.inside
    if(!room||!id){
      this.doors.forEach((m,i)=>{
        const key=allRooms[i],{x,z}=places[key]
        // The approach point sits in the road. Anchor the lift badge to the
        // passenger gate so it never appears to be over the adjacent ore cart.
        const lift=key==='mine'
        m.position.set(x,ground(x,z)+(lift?1.98:2.38)+.055*Math.sin(t*2),lift?z-1.91:z)
        const d=camera.position.distanceTo(m.position)
        m.visible=!hidden&&d<29
        if(m.visible){
          m.scale.setScalar(T.MathUtils.clamp(d*.079,.38,1.45))
          m.material=badge(key==='home'?'home':finished(this.s.discoveries[key])?'done':lift?'descend':'enter')
        }
      })
      return
    }
    if(this.gateDelay>0){
      this.gateDelay-=dt
      if(this.gateDelay<=0)this.physics.openGates()
    }
    const p=id==='home'?undefined:this.s.discoveries[id]
    room.update(t,dt,p?.active??false,p?.opened??false,shade)
    this.shadow.visible=this.physics.grounded
    this.shadow.position.copy(this.player.position)
    this.shadow.position.y+=.055
    this.signs.forEach((m,i)=>{
      const k=spots[i]
      const point=room.spots[k]
      if(!point){m.visible=false;return}
      m.position.set(...point)
      m.position.y+=.31+.05*Math.sin(t*2+i)
      const d=camera.position.distanceTo(m.position)
      m.visible=!hidden&&d>.8&&!(k==='lever'&&p?.active||k==='chest'&&p?.opened||k==='note'&&p?.read)
      m.material=badge(id==='home'&&k!=='exit'?furniture[k].kind:k)
      m.scale.setScalar(T.MathUtils.clamp(d*.073,.23,.97))
    })
  }
}
