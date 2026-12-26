import {CAP,CHEST,PANTRY,count,empty,items,type Bag,type Data,type Item,type Station} from './store'

export type Stack={item:Item,n:number}
export type Slots=(Stack|null)[]
export type Container={id:string,bag:Bag,cap:number,slots:Slots}
export type Drop={src:string,dst:string,from:number,to:number,half:boolean}

// Counts remain authoritative for the v1 save. Reconcile only when opening a grid,
// so collecting, crafting and pre-grid saves never need special slot migrations.
export function pack(data:Data,chest?:Station):Container{
  const id=chest?('id' in chest?'box'+chest.id:'home'):'bag'
  const bag=chest?.storage??data.bag
  const cap=chest?('id' in chest?CHEST:PANTRY):CAP
  const length=id==='home'?18:12
  const map=data.pockets??={}
  const old=map[id]
  const left={...bag}
  const slots:Slots=Array.from({length},(_,i)=>{
    const cell=Array.isArray(old)&&old[i]
    if(!cell||!items.includes(cell.item)||!Number.isSafeInteger(cell.n)||cell.n<1)return null
    const k:Item=cell.item,n=Math.min(cell.n,left[k])
    left[k]-=n
    return n?{item:k,n}:null
  })
  for(const item of items)if(left[item]){
    const stack=slots.find(c=>c?.item===item)
    if(stack)stack.n+=left[item]
    else{
      let index=slots.indexOf(null)
      if(index<0){
        // Twelve occupied cells for five item types always have a duplicate.
        index=slots.findIndex((s,i)=>slots.findIndex(c=>s!.item===c!.item)!==i)
        const other=slots.find(s=>s!.item===slots[index]!.item)!
        other.n+=slots[index]!.n
      }
      slots[index]={item,n:left[item]}
    }
  }
  map[id]=slots
  return {id,bag,cap,slots}
}
export function drop(a:Container,b:Container,i:number,j:number,half=false){
  const src=a.slots[i],dst=b.slots[j]
  if(!src||dst===undefined||a===b&&i===j)return ''
  const swap=!!dst&&dst.item!==src.item
  if(swap&&half)return '请把半组物品拖到空格或同类物品上'
  const n=half?Math.ceil(src.n/2):src.n
  const delta=n-(swap?dst.n:0)
  if(a!==b&&(count(a.bag)-delta>a.cap||count(b.bag)+delta>b.cap))return '空间不足 · 物品已放回原处'
  if(swap){
    a.slots[i]=dst;b.slots[j]=src
  }else{
    b.slots[j]={item:src.item,n:n+(dst?.n??0)}
    src.n-=n
    if(!src.n)a.slots[i]=null
  }
  for(const pack of new Set([a,b])){
    const total=empty()
    for(const c of pack.slots)if(c)total[c.item]+=c.n
    Object.assign(pack.bag,total)
  }
  return ''
}
