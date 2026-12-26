import config from '../../config/buildings.json'
import {clamp} from '../core/geometry'
import {initialDiscoveries,roomIds,allRooms} from '../world/discovery'
import type {RoomId} from '../rooms/room'
import {boundary,edge,start,stars} from '../world/terrain'
import {clock,DAY,dayOf,MINUTES_PER_SECOND,nightAt,speeds,type Pace} from '../world/climate'

export const items=['wood','stone','ore','berry','meal'] as const
export type Item=typeof items[number]
export type Bag=Record<Item,number>
export type Kind='fire'|'tent'|'fence'|'chest'|'bench'|'lamp'
export type Tool='axe'|'pick'
export type Price=Partial<Bag>
export const names:Record<Item|Tool,string>={
  wood:'木材',stone:'石块',ore:'蓝晶矿',berry:'野莓',meal:'烤莓串',axe:'伐木斧',pick:'矿镐'
}
export const desc:Record<Item,string>={
  wood:'松涛林每棵树产 7 份木材。落帆湾沙滩可徒手拾取浮木。',
  stone:'可从岩石和蓝晶矿脉开采。南岸的卵石可以徒手拾取。',
  ore:'北方晶石岭的富矿产量翻倍。可制作营灯，或在工作台强化工具。',
  berry:'采摘红色果丛获得。食用恢复 18 点饱食和 4 点生命，两颗可以烤成一串。',
  meal:'在营火旁烤制。食用恢复 48 点饱食、25 点生命和全部体力。'
}
export const empty=():Bag=>({wood:0,stone:0,ore:0,berry:0,meal:0})
export const count=(bag:Bag)=>items.reduce((n,k)=>n+bag[k],0)
export const amount=(p:Price)=>items.reduce((n,k)=>n+(p[k]??0),0)
export const canPay=(bag:Bag,p:Price)=>items.every(k=>bag[k]>=(p[k]??0))

// Validate imported data once, before the first save is loaded. A mistyped
// item ID must never turn a required ingredient into a free one.
export function checkFields(path:string,row:object,required:readonly string[],optional:readonly string[]=[]){
  if(!row||typeof row!=='object'||Array.isArray(row))throw Error(path+' 应为对象')
  for(const key of required)if(!Object.hasOwn(row,key))throw Error(path+' 缺少字段 '+key)
  for(const key of Object.keys(row))
    if(!required.includes(key)&&!optional.includes(key))throw Error(path+' 未知字段 '+key)
}
export function checkPrice(path:string,price:Price){
  checkFields(path,price,[],items)
  if(!Object.keys(price).length||Object.values(price).some(n=>!Number.isSafeInteger(n)||n<=0))
    throw Error(path+' 需要至少一种物品，数量须为正整数')
  if(amount(price)>CAP)throw Error(path+' 合计物品数超过背包容量')
}
export function checkText(path:string,value:string){
  if(typeof value!=='string'||!value.trim()||/[<>]/.test(value))throw Error(path+' 需要非空纯文本')
}
const source='config/buildings.json'
checkFields(source,config,['capacity','upgrade','plans','furniture'])
checkFields(source+'.capacity',config.capacity,['bag','chest','pantry','camp'])
for(const [k,n] of Object.entries(config.capacity))
  if(!Number.isSafeInteger(n)||n<1)throw Error(source+'.capacity.'+k+' 必须是正整数')
export const {bag:CAP,chest:CHEST,pantry:PANTRY,camp:CAMP_LIMIT}=config.capacity
export const upgrade=config.upgrade
checkPrice(source+'.upgrade',upgrade)
const upgradeText=Object.entries(upgrade).map(([k,v])=>v+' '+names[k as Item]).join('及 ')

type Plan={name:string,cost:Price,size:[number,number,number],description:string}
checkFields(source+'.plans',config.plans,['fire','tent','chest','bench','fence','lamp'])
export const kinds=Object.keys(config.plans) as Kind[]
export const plans={} as Record<Kind,Plan>
for(const k of kinds){
  const path=source+'.plans.'+k,row=config.plans[k]
  checkFields(path,row,['name','cost','size','description'])
  checkText(path+'.name',row.name)
  checkText(path+'.description',row.description)
  checkPrice(path+'.cost',row.cost)
  const size=row.size
  if(!Array.isArray(size)||size.length!==3||size.some(n=>!Number.isFinite(n)||n<=0))
    throw Error(path+'.size 需要三个正数，分别为宽、高、深')
  const description=row.description.replaceAll('{chest}',String(CHEST)).replaceAll('{upgrade}',upgradeText)
  plans[k]={name:row.name,cost:row.cost,size:[size[0],size[1],size[2]],description}
}

// Fixed lighthouse stations share the corresponding outdoor interactions.
checkFields(source+'.furniture',config.furniture,['note','chest','lever','bench'])
for(const [k,row] of Object.entries(config.furniture)){
  const path=source+'.furniture.'+k
  checkFields(path,row,['name','description'])
  checkText(path+'.name',row.name)
  checkText(path+'.description',row.description)
}
export const furniture={
  note:{kind:'fire',...config.furniture.note},
  chest:{kind:'chest',...config.furniture.chest},
  lever:{kind:'tent',...config.furniture.lever},
  bench:{kind:'bench',...config.furniture.bench}
} as const
export type Station=Building|((typeof furniture)[keyof typeof furniture]&{storage:Bag})

export function transfer(bag:Bag,price:Price,sign:1|-1){
  for(const k of items)bag[k]+=sign*(price[k]??0)
}
export interface Building {
  id:number
  kind:Kind
  x:number
  z:number
  yaw:number
  storage:Bag
}
export interface Data{
  version:1
  pockets?:Record<string,import('./pack').Slots>
  bag:Bag
  homeStorage:Bag
  tool:Tool
  upgraded:boolean
  hp:number
  energy:number
  food:number
  minute:number
  basePace?:.5|1
  climateSeed:number
  x:number
  z:number
  yaw:number
  stars:number[]
  depleted:Record<string,number>
  damage:Record<string,number>
  camp:Building[]
  built:number
  quest:number
  inside?:RoomId
  discoveries:ReturnType<typeof initialDiscoveries>
}
export function fresh():Data{
  return {version:1,discoveries:initialDiscoveries(),bag:empty(),homeStorage:empty(),tool:'axe',upgraded:false,hp:100,food:94,energy:100,
    minute:480,climateSeed:Math.floor(Math.random()*0x40000000),x:start[0],z:start[1],yaw:0,stars:[],depleted:{},damage:{},camp:[],built:0,quest:0}
}
const key='windrest.survival.v1'
function validBag(b:Bag,cap:number){
  return !!b&&items.every(k=>Number.isInteger(b[k])&&b[k]>=0)&&count(b)<=cap
}
function valid(s:Data){
  return s?.version===1 && validBag(s.bag,CAP) && ['axe','pick'].includes(s.tool) &&
    [s.x,s.z,s.yaw,s.hp,s.energy,s.food,s.minute,s.quest,s.built].every(Number.isFinite) &&
    Number.isInteger(s.quest)&&s.quest>=0&&s.quest<=4&&typeof s.upgraded==='boolean'&&
    [s.hp,s.food,s.energy].every(v=>v>=0&&v<=100)&&
    Number.isSafeInteger(s.built)&&s.built>=0&&s.minute>=0&&s.minute<1e9&&(edge(s.x,s.z)<=1.001||boundary(s.x,s.z)<=1.001)&&
    Array.isArray(s.stars)&&new Set(s.stars).size===s.stars.length&&s.stars.every(i=>Number.isInteger(i)&&i>=0&&i<stars.length)&&
    Array.isArray(s.camp)&&s.camp.length<=CAMP_LIMIT&&new Set(s.camp.map(b=>b.id)).size===s.camp.length&&s.camp.every(b=>kinds.includes(b.kind)&&
      validBag(b.storage,CHEST)&&Number.isInteger(b.id)&&b.id>0&&b.id<=s.built&&
      [b.x,b.z,b.yaw].every(Number.isFinite)&&edge(b.x,b.z)<1)&&
    [s.depleted,s.damage].every(d=>d&&typeof d==='object'&&!Array.isArray(d)&&Object.values(d).every(n=>Number.isFinite(n)&&n>=0))
}
export function readJourney(raw:string){
  const data:Data=JSON.parse(raw)
  if(!valid(data))throw Error('Unsupported save')
  if(data.discoveries===undefined)data.discoveries=initialDiscoveries()
  if(data.homeStorage===undefined)data.homeStorage=empty()
  if(!validBag(data.homeStorage,PANTRY))throw Error('Invalid pantry')
  if(data.inside==null)delete data.inside
  if(data.inside!==undefined&&!allRooms.includes(data.inside))throw Error('Unknown room')
  for(const id of roomIds){
    const p=data.discoveries[id]
    if(!p||[p.read,p.active,p.opened].some(v=>typeof v!=='boolean')||p.opened&&!p.active)
      throw Error('Invalid discovery')
  }
  if(!Number.isSafeInteger(data.climateSeed))data.climateSeed=517
  if(data.basePace!==.5)delete data.basePace
  if(!data.pockets||typeof data.pockets!=='object'||Array.isArray(data.pockets))data.pockets={}
  return data
}
export class Store{
  data=fresh()
  writable=true
  loaded=false
  constructor(){
    try{
      const raw=localStorage.getItem(key)
      if(raw){
        const data=readJourney(raw)
        this.pace=data.basePace??1
        this.data=data;this.loaded=true
      }
    }catch{this.writable=false}
  }
  save(){
    if(!this.writable)return
    try{localStorage.setItem(key,JSON.stringify(this.data))}
    catch{this.writable=false}
  }
  exchange(){
    const blob=new Blob([JSON.stringify(this.data)],{type:'application/json'})
    const link=document.createElement('a')
    link.href=URL.createObjectURL(blob);link.download='Windrest.json';link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),30000)
  }
  async replace(file:File){
    if(file.size>4*1024*1024)throw Error('File too large')
    const data=readJourney(await file.text())
    if(!window.confirm('导入第 '+dayOf(data.minute)+' 天的存档？\n将替换本机进度，并保留一次导入前的备份。'))return
    const original=localStorage.getItem(key)
    if(original)localStorage.setItem(key+'.backup',original)
    localStorage.setItem(key,JSON.stringify(data))
    this.writable=false // pagehide must not overwrite imported progress
    location.reload()
  }
  reset(){
    try{localStorage.removeItem(key)}catch{}
  }
  pace:Pace=1
  setPace(value:number){
    const chosen=speeds.find(n=>n===value)
    if(!chosen)return
    if(chosen===.5||chosen===1)this.data.basePace=chosen
    this.pace=chosen
  }
  advance(dt:number){
    const minutes=dt*MINUTES_PER_SECOND*this.pace
    this.data.minute+=minutes
    return minutes
  }
  morning(){
    this.data.minute=(Math.floor((this.data.minute-420)/DAY)+1)*DAY+420
    this.pace=this.data.basePace??1
  }
  get time(){return clock(this.data.minute)}
  get day(){return dayOf(this.data.minute)}
  get night(){return nightAt(this.data.minute)}
  restore(hp:number,food:number,energy=0){
    const s=this.data
    s.hp=clamp(s.hp+hp,0,100)
    s.food=clamp(s.food+food,0,100)
    s.energy=clamp(s.energy+energy,0,100)
  }
}
