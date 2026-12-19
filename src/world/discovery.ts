import type {Ruin, Spot} from '../rooms/room'
import type {Item,Price} from '../game/store'
import {districts,type Zone} from './terrain'
import discoveries from '../../config/discoveries.json'
import buildings from '../../config/buildings.json'

export const roomIds=['mill','mine','wreck'] as const
export const allRooms=[...roomIds,'home'] as const
export type Progress={read:boolean,active:boolean,opened:boolean}
const blank=():Progress=>({read:false,active:false,opened:false})
export const initialDiscoveries=()=>({mill:blank(),mine:blank(),wreck:blank()})
export const finished=(p:Progress)=>p.opened&&p.read
// The walkable thresholds double as map navigation targets.
function threshold(zone:Zone){
  const {x,z}=districts[zone]
  return {zone,x,z}
}
type Site={
  name:string,zone:Zone,x:number,z:number,
  actions:Record<Spot,string>,hint:string,clue:string,activated:string,
  note:string,route:string,loot:Price
}
// Do not import runtime constants from store here. Store loads discovery to
// create fresh saves and would read partially initialised data.
const itemIds:Item[]=['wood','stone','ore','berry','meal']
function adventure(id:Ruin,zone:Zone):Site{
  const row=discoveries?.[id]
  function check(ok:boolean,key:string,rule:string){
    if(!ok)throw Error('config/discoveries.json · '+id+'.'+key+' '+rule)
  }
  for(const k of ['name','hint','clue','activated','route','note'] as const)
    check(typeof row?.[k]==='string'&&!!row[k].trim(),k,'应为非空文本')
  for(const k of ['exit','note','lever','chest'] as const){
    const label=row.actions?.[k]
    check(typeof label==='string'&&!!label.trim(),'actions.'+k,'应为非空文本')
  }
  check(!!row.loot&&typeof row.loot==='object'&&!Array.isArray(row.loot),'loot','应为物品数量表')
  let count=0
  for(const [item,n] of Object.entries(row.loot)){
    check(itemIds.includes(item as Item),'loot.'+item,'物品 ID 无效')
    check(Number.isSafeInteger(n)&&n>0,'loot.'+item,'应为正整数')
    count+=n
  }
  check(count>0&&count<=buildings.capacity.bag,'loot','奖励总量应在 1 到背包容量之间')
  return {...row,...threshold(zone)}
}
const adventures:Record<Ruin,Site>={
  mill:adventure('mill','meadow'),mine:adventure('mine','ridge'),wreck:adventure('wreck','cove')
}
export const places={...adventures,home:{name:'灯塔之家',...threshold('cape')}}
export const roomAt=(k:Zone)=>allRooms.find(id=>places[id].zone===k)
export function nextHint(id:Ruin,p:Progress){
  const site=places[id]
  return !p.active?site.hint:!p.opened?site.route:!p.read?site.clue:'探索完成 · 补给已领取'
}
