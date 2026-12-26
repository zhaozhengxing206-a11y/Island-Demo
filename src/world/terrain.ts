import {abs,cos,sin,tau,hypot,max,min,smooth,clamp} from '../core/geometry'
import world from '../../config/world.json'

check(!!world&&typeof world==='object'&&!Array.isArray(world),'文件根节点','应为对象')
// The models, collider origins and levelled ground stay aligned. Editable
// map pins are the walkable thresholds in world.districts, not these pivots.
export const tower=[5,-15] as const
export const landmarks={mill:[43,4],mine:[9,-46],wreck:[20,44]} as const
export type Zone=keyof typeof world.districts
export const zones:Zone[]=['cape','ridge','pines','meadow','cove']
export const districts=world.districts
export const stars=world.stars
export const trails=world.trails
export function zoneAt(x:number,z:number):Zone{
  if(z< -26+.57*(x-15)&&x<23-.22*(z+23))return 'ridge'
  if(z< -9+.18*(x-35)&&x>18)return 'pines'
  if(z>26+.2*(x-20))return 'cove'
  if(x>19+.08*z)return 'meadow'
  return 'cape'
}

// Keep every point of the old western headland inside the expanded coastline.
function original(t:number){
  return 1+.06*sin(t*3+1.4)+.038*cos(t*5-.3)+.024*sin(t*9+.2)+.017*sin(t*15)
}
export function oldEdge(x:number,z:number){
  const a=(x-5)/13.8,b=z/24.5
  return hypot(a,b)/original(Math.atan2(b,a))
}
const banks=[55,58,45,48,56,54,50,32,14,11,10,11,12,10,13,26,46,54,60,62,51,57,58,49]
export function radius(t:number){
  const u=((t/tau)%1+1)%1*24,i=Math.floor(u),k=u-i
  const a=banks[(i+23)%24],b=banks[i%24],c=banks[(i+1)%24],d=banks[(i+2)%24]
  const curve=b+.5*k*(c-a+k*(2*a-5*b+4*c-d+k*(3*(b-c)+d-a)))
  const coast=curve+1.12*sin(11*t+.36)+.66*cos(17*t)+.37*sin(23*t)
  return max(coast,1/oldEdge(5+cos(t),sin(t)))
}
export function edge(x:number,z:number){
  return hypot(x-5,z)/radius(Math.atan2(z,x-5))
}

// A submerged ledge follows the southern strand. Keep the cliffs impassable.
export function bay(t:number){
  const r=radius(t),x=5+cos(t)*r
  return smooth(sin(t)*r,38,43)*smooth(x,1,8)*(1-smooth(x,32,39))
}
export function travelRadius(t:number){
  const r=radius(t)
  return r*.965+(r*.035+11)*bay(t)
}
export function boundary(x:number,z:number){
  return hypot(x-5,z)/travelRadius(Math.atan2(z,x-5))
}

const mix=(a:number,b:number,k:number)=>a+(b-a)*k
const hill=(x:number,z:number,a:number,b:number)=>Math.exp(-((x/a)**2+(z/b)**2))
export function ground(x:number,z:number){
  const old=oldEdge(x,z)
  const h=3.6+.16*sin(.51*x+.27*z)+.24*cos(.35*z-.22*x)+.34*sin(x*.36)+.85*smooth(x,4,14)+.46*smooth(z,15,21)
       +1.4*smooth(-z,0,14)+1.13*hill(x-13,z-3,Math.sqrt(35),Math.sqrt(35))
  const lawn=mix(h,5.15,1-smooth(max(abs(x-6.7)-4,abs(z+15)-3),0,3.5))
  if(old<=1)return lawn
  let y=3.75+.59*sin(x*.22+z*.08)+.29*cos(z*.46-x*.12)+.17*sin(.53*x+.44*z)
  y+=9.85*hill(x-10,z+44,19,18)+4.7*hill(x-37,z+25,16,17)+2.9*hill(x-44,z-6,14,14)
  y+=1.23*hill(x-28,z-23,9,8)
  y=mix(y,1.08+.18*cos(x*.43)+.11*sin(z*.85),smooth(z,24,42))
  if(z>30)y=mix(y,.43,smooth(edge(x,z),.82,1)*smooth(z,30,41))
  y=mix(13.4,y,smooth(hypot(x-9,z+46),3.4,9))
  y=mix(6.55,y,smooth(hypot(x-43,z-4),3.3,9))
  y=mix(1.03,y,smooth(hypot(x-20,z-44),4.1,7.6))
  const height=mix(lawn,y,smooth(old,1,1.56))
  if(z<35)return height
  return mix(height,-.59,bay(Math.atan2(z,x-5))*smooth(edge(x,z),.965,1))
}

function check(ok:boolean,key:string,rule:string){
  if(!ok)throw Error('config/world.json · '+key+' '+rule)
}
function point(pair:number[],key:string){
  check(Array.isArray(pair)&&pair.length===2&&pair.every(Number.isFinite),key,'应包含两个坐标值 [x, z]')
  const [x,z]=pair
  check(edge(x,z)<=.965,key,'位于可行走边界以外')
  return [x,z] as const
}
export const start=point(world.start,'start')
for(const zone of zones){
  const row=districts?.[zone],path='districts.'+zone
  for(const k of ['name','detail','icon'] as const)
    check(typeof row?.[k]==='string'&&!!row[k].trim(),path+'.'+k,'应为非空文本')
  point([row.x,row.z],path)
  check(zoneAt(row.x,row.z)===zone,path,'导航坐标不在所属区域内')
}
// Collected stars are stored by index. Existing sites can move but must
// not be deleted or reordered in a shipped map.
check(Array.isArray(stars)&&stars.length>=10,'stars','需保留旧存档的 10 个星芒编号')
const locations=new Set<string>()
stars.forEach((p,i)=>{
  const key='stars['+i+']'
  point(p,key)
  check(!locations.has(p.join()),key,'星芒坐标重复')
  locations.add(p.join())
})
check(Array.isArray(trails),'trails','应为路线数组')
trails.forEach((path,i)=>{
  const key='trails['+i+']'
  check(Array.isArray(path)&&path.length>=2,key,'每条小路至少需要两个点')
  path.forEach((p,j)=>{
    const id=key+'['+j+']'
    const [x,z]=point(p,id)
    if(j)check(x!==path[j-1][0]||z!==path[j-1][1],id,'与前一个点重合')
  })
})

export function trailDistance(x:number,z:number){
  let minSq=1e5
  for(const path of trails)for(let i=1;i<path.length;i++){
    const [a,b]=path[i-1],[c,d]=path[i],dx=c-a,dz=d-b
    const t=clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1)
    minSq=min(minSq,(a+dx*t-x)**2+(b+dz*t-z)**2)
  }
  return Math.sqrt(minSq)
}
