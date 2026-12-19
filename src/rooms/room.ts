import type * as T from 'three'

export type Ruin='mill'|'mine'|'wreck'
export type RoomId=Ruin|'home'
export type Spot='exit'|'lever'|'note'|'chest'
export type Interaction=Spot|'bench'
export type Point=[x:number,y:number,z:number]
export type Block=[x:number,y:number,z:number,width:number,height:number,depth:number,yaw?:number]
export interface Room {
  scene:T.Scene
  spawn:Point
  blocks:Block[]
  gates?:Block[]
  spots:Record<Spot,Point>&{bench?:Point}
  update:(t:number,dt:number,active:boolean,opened:boolean,shade:number)=>void
}
