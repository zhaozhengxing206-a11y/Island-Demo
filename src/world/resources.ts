import siteTable from '../../config/resource-sites.json'
import resourceTable from '../../config/resources.json'
import nursery from '../../config/grove.json'
import {edge,zoneAt,zones,type Zone} from './terrain'
import {checkFields,checkPrice,checkText,type Price,type Tool} from '../game/store'

const kinds=['oak','pine','ore','stone','berry','pebble','log'] as const
export type Site=typeof kinds[number]
export type Resource={kind:Site,key:string,x:number,z:number,s:number,r:number,height:number,zone:Zone,tree?:string,
  hits:number,tool?:Tool,reward:Price,label:string,regrow:number}

type Harvest={label:string,hits:number,regrowHours:number,reward:Price}
type Rule=Harvest & {
  tool:Tool|null,radius:number,height:number,
  zones?:Partial<Record<Zone,Partial<Harvest>>>
}
const validSize=(n:number)=>Number.isFinite(n)&&n>0
function checkHarvest(path:string,rule:Harvest){
  checkText(path+'.label',rule.label)
  checkPrice(path+'.reward',rule.reward)
  if(!Number.isSafeInteger(rule.hits)||rule.hits<1)throw Error(path+'.hits 必须是正整数')
  if(!validSize(rule.regrowHours)||!validSize(rule.regrowHours*60))
    throw Error(path+'.regrowHours 必须是正数')
}

const source='config/resources.json'
const harvestFields=['label','hits','regrowHours','reward']
checkFields(source,resourceTable,kinds)
const rules=resourceTable as Record<Site,Rule>
for(const kind of kinds){
  const base=rules[kind],path=source+'.'+kind
  checkFields(path,base,[...harvestFields,'tool','radius','height'],['zones'])
  checkHarvest(path,base)
  if(base.tool!==null&&base.tool!=='axe'&&base.tool!=='pick')throw Error(path+'.tool 应为 axe、pick 或 null')
  if(!validSize(base.radius)||!validSize(base.height))throw Error(path+' 的 radius 和 height 必须是正数')
  if(base.zones===undefined)continue
  checkFields(path+'.zones',base.zones,[],zones)
  for(const [zone,overrides] of Object.entries(base.zones)){
    const key=path+'.zones.'+zone
    checkFields(key,overrides,[],harvestFields)
    checkHarvest(key,{...base,...overrides})
  }
}

// Preserve the legacy kind_x_z save key. Index order determines the seed for
// each model, so load in authored order rather than sorting by region.
const sites='config/resource-sites.json'
const occupied=new Set<string>()
const species=new Map<string,{tree:string,name:string}>()
for(const [tree,row] of Object.entries(nursery))for(const [x,z] of row.sites){
  const key=x+'_'+z
  if(species.has(key)||!siteTable.some(r=>r.x===x&&r.z===z&&['pine','oak'].includes(r.kind)))
    throw Error('config/grove.json · 树种点位无效或重复 '+key)
  species.set(key,{tree,name:row.name})
}
if(!Array.isArray(siteTable)||!siteTable.length)throw Error(sites+' 需要至少一个点位')
export const resources:readonly Resource[]=siteTable.map((row,index)=>{
  const path=sites+' 第 '+(index+1)+' 个点位'
  checkFields(path,row,['kind','x','z','scale'])
  const {x,z,scale:s}=row,kind=row.kind as Site
  if(!kinds.includes(kind))throw Error(path+' 未知资源类型 '+kind)
  if(!Number.isFinite(x)||!Number.isFinite(z)||edge(x,z)>.965)throw Error(path+' 坐标超出海岛活动范围')
  const coords=x+'_'+z
  if(occupied.has(coords))throw Error(path+' 坐标重复 '+coords)
  occupied.add(coords)
  const zone=zoneAt(x,z),base=rules[kind]
  const r=base.radius*s,height=base.height*s
  if(!validSize(s)||!validSize(r)||!validSize(height))throw Error(path+' 的 scale 无效')
  const {label,hits,regrowHours,reward}={...base,...base.zones?.[zone]}
  const plant=species.get(coords)
  return {x,z,kind,key:kind+'_'+coords,zone,s,tree:plant?.tree,label:plant?'砍伐'+plant.name:label,reward:{...reward},
    regrow:regrowHours*60,hits,tool:base.tool??undefined,height,r}
})
