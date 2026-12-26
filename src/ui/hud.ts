import {icon} from './icons'
import {pack,type Drop} from '../game/pack'
import {grid,bindGrid,instructions} from './pack'
import './pack.css'
import {chartIcon} from './chartIcons'
import {atlas,customPin,pinFor,report,skyMark,roomGuide,type Pin} from './journal'
import type {Room} from '../rooms/room'
import {nextHint,places} from '../world/discovery'
import {stars,zoneAt} from '../world/terrain'
import {nightAt,weatherAt,skyLabel,clock,dayOf} from '../world/climate'
import {CAP,CHEST,PANTRY,canPay,count,desc,items,kinds,names,plans,upgrade,type Item,type Price,type Station,type Kind,type Store} from '../game/store'

export const el=(id:string)=>document.getElementById(id)!
export const panel=el('guide') as HTMLDialogElement
let timer=0
export function notice(text:string){
  const msg=el('message')
  msg.textContent=text;msg.classList.add('show')
  clearTimeout(timer)
  timer=window.setTimeout(()=>msg.classList.remove('show'),2400)
}
export type Menu='map'|'weather'|'bag'|'build'|'help'|'station'|'reset'|'demolish'|'recover'|'note'|'exchange'
const render=(id:string,markup:string)=>{
  const box=el(id)
  if(box.dataset.html!==markup){
    box.innerHTML=markup
    box.dataset.html=markup
  }
}
const button=(text:string,action:string,cls='',disabled=false)=>`<button type="button" class="${cls}" data-op="${action}" ${disabled?'disabled':''}>${text}</button>`
const tools=['axe','pick','berry','meal','bag','hammer'] as const
const label=['伐木斧','矿镐','吃野莓','吃烤莓串','背包','建造']
const shortcuts=['1','2','3','4','I','B']
const health=[['heart','生命'],['food','饱食'],['energy','体力']]
const mission=[
  ['扎营准备','靠近树木和蓝晶矿脉，长按 E'],
  ['点亮营火','按 B 选择营火，在空地放置'],
  ['搭建庇护所','准备木材和石块，搭建帐篷'],
  ['安定下来','去灯塔二楼或营地工作台强化工具'],
  ['海岛家园','营地已经建成，继续自由探索']
]
export class HUD{
  menu:Menu='help'
  selected:Item='wood'
  station?:Station
  room?:Room
  dispatch:(op:string)=>void=()=>{}
  shift:(move:Drop)=>void=()=>{}
  private lastGoal=''
  private lastStats=''
  private fix={x:0,y:0,z:0,yaw:0}
  private pin?:Pin
  private lastWeather=''
  constructor(readonly store:Store){
    el('total').textContent=String(stars.length)
    el('atlas').innerHTML=chartIcon('map',29)
    const {x,z,yaw}=store.data
    this.fix={x,y:0,z,yaw}
    bindGrid(panel,move=>this.shift(move))
    panel.addEventListener('click',e=>{
      const chart=(e.target as Element).closest('#chart')
      if(!chart)return
      const bounds=chart.getBoundingClientRect()
      const pin=customPin((e.clientX-bounds.left)/bounds.width,(e.clientY-bounds.top)/bounds.height)
      if(!pin){el('feedback').textContent='请选择岛上可步行的陆地';return}
      this.pin=pin
      this.dispatch('close')
    })
    el('stats').innerHTML='<div id="renewal"></div><div id="condition"></div>'+health.map(([k,v],i)=>`<div class="gauge g${i}">${icon(k,30)}<div><i></i><b></b></div><span class="sr">${v}</span></div>`).join('')
    el('belt').innerHTML=tools.map((k,i)=>`<button class="slot" data-op="${k}" title="${label[i]} (${shortcuts[i]})" aria-label="${label[i]}"><span>${shortcuts[i]}</span>${icon(k,37)}<b></b></button>`).join('')
    const delegate=(e:MouseEvent)=>{
      const btn=(e.target as HTMLElement).closest<HTMLButtonElement>('button[data-op]')
      if(!btn||btn.disabled)return
      btn.blur();this.dispatch(btn.dataset.op!)
    }
    for(const id of ['belt','guide','quest','instruction'])el(id).addEventListener('click',delegate)
    panel.addEventListener('cancel',e=>{e.preventDefault();this.dispatch('close')})
    panel.addEventListener('click',e=>{if(e.target===panel)this.dispatch('close')})
    panel.onclose=()=>el('game').focus()
    this.draw()
  }
  navigate(k:string){
    this.pin=pinFor(k,this.store.data)
    if(!this.pin)notice('已取消导航')
  }
  location(p:{x:number,y:number,z:number},yaw:number){
    this.fix.x=p.x;this.fix.y=p.y;this.fix.z=p.z;this.fix.yaw=yaw
    const pin=this.pin,b=el('bearing')
    if(!pin||this.room){
      if(!b.hidden)b.hidden=true
      return
    }
    b.hidden=false
    const dx=pin.x-p.x,dz=pin.z-p.z,d=Math.hypot(dx,dz)
    if(d<2.4){
      b.hidden=true
      this.pin=undefined
      notice('已到达 · '+pin.name)
      return
    }
    const a=yaw+Math.atan2(dx,-dz)
    b.style.setProperty('--angle',a+'rad')
    render('bearing','<i>↑</i>'+pin.name+'　'+Math.round(d)+' m')
  }
  draw(){
    const s=this.store.data
    const stamp=[Math.ceil(s.hp),Math.ceil(s.food),Math.ceil(s.energy)].join(',')
    if(this.lastStats!==stamp){
      this.lastStats=stamp
      const gauges=el('stats').querySelectorAll<HTMLElement>('.gauge')
      ;[s.hp,s.food,s.energy].forEach((value,i)=>{
        const n=Math.ceil(value),g=gauges[i]
        g.style.setProperty('--level',n+'%')
        g.querySelector('b')!.textContent=String(n)
        g.title=health[i][1]+' '+n+' / 100'
        g.classList.toggle('low',n<20)
      })
    }
    const k=zoneAt(this.fix.x,this.fix.z)
    const weather=[s.inside,k,this.store.pace,skyLabel(s.minute,s.climateSeed),nightAt(s.minute)].join(',')
    if(weather!==this.lastWeather){
      this.lastWeather=weather
      render('almanac',skyMark(this.store,k))
    }
    const time='第 '+this.store.day+' 天　'+this.store.time
    if(el('clock').textContent!==time)el('clock').textContent=time
    if(el('number').textContent!==String(s.stars.length))el('number').textContent=String(s.stars.length)
    const cells=el('belt').querySelectorAll('button')
    for(let i=0;i<2;i++)cells[i].classList.toggle('chosen',s.tool===tools[i])
    for(let i=2;i<4;i++){
      const n=s.bag[i===2?'berry':'meal'],num=cells[i].querySelector('b')!
      if(num.textContent!==String(n))num.textContent=String(n)
      cells[i].classList.toggle('empty',n===0)
    }
    if(s.inside==='home'){
      const used=count(s.homeStorage),mark='home'+used
      if(this.lastGoal!==mark){
        this.lastGoal=mark
        render('quest',`<button class="goal" data-op="map"><strong><i></i>灯塔之家　储物 ${used} / ${PANTRY}</strong><span>一楼休息、烹饪　右侧上楼强化工具</span><span class="room-tip">M 基地平面图　 R 返回岛上</span></button>`)
      }
      return
    }
    if(s.inside){
      const id=s.inside,p=s.discoveries[id],steps=Number(p.read)+Number(p.active)+Number(p.opened)
      const mark=id+steps+p.active+p.opened
      if(this.lastGoal!==mark){
        this.lastGoal=mark
        render('quest',`<button class="goal" data-op="map"><strong><i></i>${places[id].name}　${steps} / 3</strong><span>${nextHint(id,p)}</span><span class="room-tip">M 探索记录　 R 返回岛上</span></button>`)
      }
      return
    }
    // Show the missing ingredients again if a different blueprint used the supplies.
    const q=s.quest===1&&!canPay(s.bag,plans.fire.cost)?0:s.quest
    const atBench=q===3&&s.camp.some(b=>b.kind==='bench')
    const mark=[q,s.food<20,s.bag.wood,s.bag.stone,s.bag.ore,atBench].join(',')
    if(mark===this.lastGoal)return
    this.lastGoal=mark
    const target=q===0?plans.fire.cost:q===2?plans.tent.cost:q===3?upgrade:undefined
    const low=s.food<20
    const tags=target&&!low?this.price(target):''
    const heading=low?'需要进食':mission[q][0]
    const hint=low?'按 3 吃野莓，按 4 吃烤莓串':atBench?'靠近工作台，按 E 强化工具':mission[q][1]
    render('quest', `<button class="goal" data-op="${low||atBench?'bag':q===3?'map':q===0?'help':'hammer'}"><strong><i></i>${heading}</strong><span>${hint}</span>${tags}</button>`)
  }
  price(cost:Price){
    const bag=this.store.data.bag
    return '<div class="cost">'+items.filter(k=>cost[k]).map(k=>
      `<span title="${names[k]}" class="${bag[k]>=cost[k]!? 'enough':'missing'}">${icon(k,23)}${bag[k]}<small> / ${cost[k]}</small></span>`).join('')+'</div>'
  }
  tooltip(text:string,n=0,max=0){
    render('prompt',text?`<button id="interact"><kbd>E</kbd>${text}${max?`<i style="--done:${n/max*100}%"></i>`:''}</button>`:'')
  }
  blueprint(kind:Kind|null,error='',moving=false){
    document.body.classList.toggle('placing',!!kind)
    if(!kind){render('instruction','');return}
    render('instruction',`<div class="placement"><strong class="${error?'bad':''}">${error||(moving?'移动'+plans[kind].name:plans[kind].name+' · 可放置')}</strong>
    ${button('<kbd>Q</kbd> 旋转','rotate')}${button('<kbd>E</kbd> '+(moving?'确认':'放置'),'place','',!!error)}${button('<kbd>Esc</kbd> 取消','cancel')}</div>`)
  }
  open(menu:Menu,building?:Station){
    this.menu=menu
    if(building)this.station=building
    this.refresh()
    if(!panel.open)panel.showModal()
    panel.scrollTop=0
  }
  refresh(){
    const s=this.store.data,b=s.bag,station=this.station
    const menu=this.menu
    const fixed=station&&'name' in station
    const where=fixed?station.name:station?plans[station.kind].name:'营地'
    const site=s.inside&&places[s.inside]
    const titles={map:site?.name??'岛屿地图',note:site&&'actions' in site?site.actions.note.slice(2):'',weather:'时间与天气',bag:'旅行背包',build:'营地建造',station:where,help:'生存手册',reset:'重新开始',recover:'重新出发',demolish:'拆除'+where,exchange:'导入旅程'}
    const emblems={map:'map',note:'star',weather:'sun',bag:'bag',build:'hammer',station:station?.kind??'fire',help:'star',reset:'sun',recover:'heart',demolish:'hammer',exchange:'bag'}
    const canClose=menu!=='recover'
    let body=''
    if(menu==='map')body=s.inside&&this.room?roomGuide(s.inside,this.room,this.fix,s):atlas(s,this.fix,this.pin)
    else if(menu==='note'&&site&&'note' in site){
      body=`<div class="letter"><small>${site.name}　·　遗落的信笺</small>${site.note.split('\n').map(p=>'<p>'+p+'</p>').join('')}</div>
        <footer>${button('查看平面图','map','text')}${button('收起手记','close','primary')}</footer>`
    }
    else if(menu==='weather')body=report(this.store)
    else if(menu==='bag'){
      if(!b[this.selected])this.selected=items.find(item=>b[item]>0)??'wood'
      const k=this.selected
      body=`${grid(pack(s),k)}${instructions()}
        <div class="detail"><div><strong>${count(b)?names[k]+' × '+b[k]:'背包还是空的'}</strong><p>${count(b)?desc[k]:'靠近树木、蓝晶矿或野莓丛，长按 E 采集。'}</p></div>
        <aside>${k==='berry'||k==='meal'?button('食用',k,'primary',b[k]===0):site?'':button('查看建造','hammer','primary')}
        ${b[k]?button('丢弃 1 件','discard','text'):''}</aside></div>
        <div class="subline">随身工具 <b>${s.upgraded?'已强化 · 采集力 ×2':'基础 · 可在工作台强化'}</b></div>
        <div class="gear">${(['axe','pick'] as const).map(t=>button(icon(t,38)+names[t]+(t===s.tool?' · 已装备':''),t,t===s.tool?'picked':'')).join('')}</div>`
    }else if(menu==='build'){
      body=`<div class="subline">选择图纸 <b>移动和转向选址，放置时扣料</b></div><div class="blueprints">`+
        kinds.map(k=>{
          const p=plans[k],enough=canPay(b,p.cost)
          return `<article>${icon(k,58)}<strong>${p.name}</strong><p>${p.description}</p>${this.price(p.cost)}${button(enough?'选择位置':'材料不足','plan-'+k,'primary',!enough)}</article>`
        }).join('')+'</div>'
    }else if(menu==='station'&&station){
      const k=station.kind
      const actions:Record<Kind,string>={
        fire:button('烤制一串','cook','primary',b.berry<2)+this.price({berry:2}),
        tent:button('睡到清晨','sleep','primary',s.food<=12),
        bench:s.upgraded?'工具已经强化':button('强化工具','upgrade','primary',!canPay(b,upgrade))+this.price(upgrade),
        fence:'',lamp:'',chest:''
      }
      body=`<div class="station-item">${icon(k,82)}<div><p>${fixed?station.description:plans[k].description}</p><div>${actions[k]}</div></div></div>`
      if(k==='chest'){
        body=grid(pack(s),undefined,true)+instructions(true)+grid(pack(s,station),undefined,true)
      }
      body+=fixed?`<footer>${button('查看平面图','map','text')}${button('返回灯塔','close','primary')}</footer>`
        :`<footer>${button(count(station.storage)?'清空后可拆除':'拆除建筑','demolish','text',!!count(station.storage))}${button('移动建筑','move','relocate')}${button('返回海岛','close','primary')}</footer>`
    }else if(menu==='help'){
      body=`<div class="helptext"><p>长按 <b>E</b> 砍树、采矿或摘野莓，工具会自动切换。搭起营火，再建帐篷，度过第一晚。</p>
      <dl><dt>行走 / 奔跑 / 跳跃</dt><dd>WASD 或方向键 / Shift / 空格</dd>
      <dt>转向 / 缩放</dt><dd>鼠标拖动 / 滚轮</dd>
      <dt>采集 / 使用建筑</dt><dd>E 或画面内的交互按钮</dd>
      <dt>斧头 / 矿镐 / 进食</dt><dd>1 / 2 / 3、4</dd>
      <dt>背包 / 建造</dt><dd>I 或 Tab / B</dd>
      <dt>旋转 / 放置 / 取消</dt><dd>Q / E / Esc</dd>
      <dt>飞行 / 升降 / 回到起点</dt><dd>F / 空格、Shift / R</dd>
      <dt>地图导航 / 天气预报</dt><dd>M / T</dd>
      <dt>隐藏界面 / 暂停</dt><dd>H / Esc</dd></dl>
      <p>按 M 查看各地特产，点击地图可导航。按 T 查看预报或改变时间流速。雨天野莓生长更快，靠近帐篷可避雨。</p>
      <p>灯塔是你的家。走到塔门前按 E 进屋，一楼有储物箱、床和炉灶，右侧楼梯通向工作台。</p>
      <p>在落帆湾向南走入橘色浮标内的海面即可游泳。按住 Shift 加速游回沙滩。</p>
      <p>采集后靠近原地可查看刷新倒计时。建筑占用的资源点会等到空出来再生长。靠近自建建筑按 E 可移动或拆除，搬箱子时物资随箱带走。</p>
      <p>靠近风车门、矿井升降架或沉船破口按 E 进入。室内按 M 查看平面图，阅读手记、启动机关、搜寻补给。按 R 回到入口外。</p>
      <p>岛上有 ${stars.length} 颗星芒，拾取可恢复体力与生命。天黑后在室外远离火源会受冻，饥饿时会失去生命。帐篷可以过夜，营火可以烤野莓和取暖。</p>
      <small>${this.store.writable?'自动保存在当前浏览器 · 第 '+this.store.day+' 天':'存档不可用，本次进度可能无法保留'}</small></div>
      <div class="cargo-tools"><span>与 Windows 版交换进度</span>${button('导出存档','export')}${button('导入存档','import')}<input id="journey-file" type="file" accept=".json,application/json" hidden></div>
      <footer>${button('重新开始','reset','text')}${button('继续探索','close','primary')}</footer>`
    }else if(menu==='exchange'&&this.store.pending){
      const next=this.store.pending
      body=`<div class="subline">第 ${dayOf(next.minute)} 天 · ${clock(next.minute)}<b>${next.inside?places[next.inside].name:'海岛户外'}</b></div>
        <div class="detail">${icon('bag',56)}<div><strong>背包 ${count(next.bag)} 件 · 星芒 ${next.stars.length} 颗</strong>
        <p>自建营地 ${next.camp.length} 座 · 家庭储物 ${count(next.homeStorage)} 件</p></div></div>
        <p>将替换当前浏览器第 ${this.store.day} 天的进度。导入前会保留一次本机备份。</p>
        <footer>${button('取消','back','text')}${button('确认导入','load-journey','primary')}</footer>`
    }else if(menu==='reset'||menu==='demolish'){
      body=`<p class="ask">${menu==='reset'?'清除此浏览器的当前存档，从第一天重新开始？背包和营地将被清空。':'拆除后全部材料将退回背包。确定拆除吗？'}</p>
        <footer>${button('取消','back','text')}${button('确认'+(menu==='reset'?'重新开始':'拆除'),'confirm','danger')}</footer>`
    }else if(menu==='recover'){
      body=`<p class="ask">你耗尽了生命。清晨醒来时，工具、营地和物资都会保留。</p><footer>${button('回到海岸','recover','text')}${button('在灯塔醒来','recover-home','primary')}</footer>`
    }
    panel.innerHTML=`<div class="sheet ${menu==='map'&&site?'room-map':menu}"><div class="heading">${menu==='map'||menu==='note'?chartIcon(site?.zone??'map',42):menu==='weather'?chartIcon(weatherAt(s.minute,s.climateSeed),42):icon(emblems[menu],45)}<h2>${titles[menu]}</h2>${canClose?button('×','close','close'):''}</div>
      <div class="paper">${body}<div id="feedback" role="status"></div></div></div>`
  }
}
