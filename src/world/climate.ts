import {cos,sin,PI,smooth,max,rng,V} from '../core/geometry'
import type {Weather} from '../visuals/precipitation'
import climate from '../../config/climate.json'

check(!!climate&&typeof climate==='object'&&!Array.isArray(climate),'文件根节点','应为对象')
// Saves store absolute in-game minutes. Only the wall-clock rate changes.
export const DAY=1440,INTERVAL=120
export const dayLength=climate.dayLengthMinutes
export const MINUTES_PER_SECOND=DAY/(60*dayLength)
export const TRANSITION=climate.transitionMinutes
export const speeds=[.5,1,2,4] as const
export type Pace=typeof speeds[number]
export const clock=(minute:number)=>{
  const t=Math.floor(minute)%DAY
  return String(Math.floor(t/60)).padStart(2,'0')+':'+String(t%60).padStart(2,'0')
}
export const dayOf=(minute:number)=>Math.floor(minute/DAY)+1
export const nightAt=(minute:number)=>minute%DAY<360||minute%DAY>=1170
export function phase(minute:number){
  const t=minute%DAY
  return t<300?'深夜':t<360?'黎明':t<540?'清晨':t<720?'上午':t<840?'正午':t<1050?'午后':t<1170?'黄昏':'夜晚'
}
const skies=['clear','cloudy','rain','fog','storm'] as const
const channels=['cloud','rain','wind','mist','storm'] as const
export type Sky=typeof skies[number]
export const conditions:Record<Sky,Weather&{name:string,hint:string}>=climate.conditions
function check(ok:boolean,key:string,rule:string){
  if(!ok)throw Error('config/climate.json · '+key+' '+rule)
}
function ratio(n:number,key:string){
  check(Number.isFinite(n)&&n>=0&&n<=1,key,'应为 0 到 1 的数值')
}
function sequence(row:string[],n:number,key:string){
  check(Array.isArray(row)&&row.length===n,key,'应有 '+n+' 个天气 ID')
  row.forEach((id,i)=>check(skies.includes(id as Sky),key+'['+i+']','天气 ID 无效'))
  return row as Sky[]
}
check(Number.isFinite(dayLength)&&Number.isFinite(MINUTES_PER_SECOND)&&MINUTES_PER_SECOND>0,'dayLengthMinutes','应为正数')
check(Number.isFinite(TRANSITION)&&TRANSITION>=0&&TRANSITION<=INTERVAL,'transitionMinutes','应在 0 至 120 之间')
check(Number.isFinite(climate.rainGrowthRate)&&climate.rainGrowthRate>0,'rainGrowthRate','应为正数')
ratio(climate.morningFogChance,'morningFogChance')
for(const id of skies){
  const row=conditions?.[id],path='conditions.'+id+'.'
  for(const k of ['name','hint'] as const)check(typeof row?.[k]==='string'&&!!row[k].trim(),path+k,'应为非空文本')
  for(const k of channels)ratio(row[k],path+k)
}
const opening=sequence(climate.opening,DAY/INTERVAL,'opening')
check(Array.isArray(climate.fronts)&&climate.fronts.length>=4,'fronts','至少应有 4 组，第四组用于清晨')
const fronts=climate.fronts.map((row,i)=>sequence(row,4,'fronts['+i+']'))
// Pick independent 8-hour fronts. Looking up the absolute slot also works after a sleep or reload.
export function weatherAt(minute:number,seed:number):Sky{
  const k=Math.floor(minute/INTERVAL)
  if(k<12)return opening[Math.max(0,k)]
  const random=rng((seed^Math.imul(Math.floor(k/4),0x7feb352d))>>>0)
  const n=random()
  const front=k%12<4&&n<climate.morningFogChance?3:Math.floor(random()*fronts.length)
  return fronts[front][k%4]
}
export function skyLabel(minute:number,seed:number){
  const now=weatherAt(minute,seed),before=weatherAt(minute-INTERVAL,seed)
  if(now===before||minute%INTERVAL>=TRANSITION)return conditions[now].name
  if(conditions[before].rain&&!conditions[now].rain&&minute%INTERVAL<15)return '雨渐停'
  return {clear:'转晴中',cloudy:'转多云',rain:'转阵雨',fog:'起雾中',storm:'转雷雨'}[now]
}
export function forecast(minute:number,seed:number){
  const start=Math.floor(minute/INTERVAL)*INTERVAL
  return Array.from({length:6},(_,i)=>{
    const time=start+i*INTERVAL
    return {time,sky:weatherAt(time,seed)}
  })
}
// Calculate the ready time once, including rain that happens while sleeping.
export function berryReady(minute:number,duration:number,seed:number){
  let t=minute
  while(duration>0){
    const end=(Math.floor(t/INTERVAL)+1)*INTERVAL
    const rate=conditions[weatherAt(t,seed)].rain?climate.rainGrowthRate:1
    if(duration<=(end-t)*rate)return t+duration/rate
    duration-=(end-t)*rate
    t=end
  }
  return t
}
export function daylight(minute:number){
  const m=minute%DAY
  return {
    dusk:max(1-smooth(m,325,480),smooth(m,990,1180)),
    night:max(1-smooth(m,285,390),smooth(m,1140,1230))
  }
}
export function lightDirection(minute:number,out:InstanceType<typeof V>){
  const m=minute%DAY
  const day=m>=360&&m<1170
  const a=day?(m-360)/810*PI:((m+270)%DAY)/630*PI
  // The sun rises in the east. Moonlight takes over in the twilight.
  return out.set(cos(a),.028+sin(a),-.53+.38*sin(a)).normalize()
}
export class Climate{
  readonly air:Weather={cloud:0,rain:0,wind:0,mist:0,storm:0}
  sky:Sky='clear'
  dusk=0
  night=0
  constructor(readonly seed:number,minute:number){this.sample(minute)}
  sample(minute:number){
    this.sky=weatherAt(minute,this.seed)
    const from=conditions[weatherAt(max(0,minute-INTERVAL),this.seed)],to=conditions[this.sky]
    const blend=TRANSITION===0?1:smooth(minute%INTERVAL,0,TRANSITION)
    for(const k of channels){
      this.air[k]=from[k]+(to[k]-from[k])*blend
    }
    const daylightNow=daylight(minute)
    this.dusk=daylightNow.dusk;this.night=daylightNow.night
  }
}
