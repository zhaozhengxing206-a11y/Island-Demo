import {chartIcon} from './chartIcons'
import {icon} from './icons'
import {clock,dayOf,dayLength,speeds,forecast,nightAt,phase,skyLabel,conditions,weatherAt,type Sky} from '../world/climate'
import {districts,edge,radius,trails,zoneAt,zones,type Zone} from '../world/terrain'
import {resources} from '../world/resources'
import {plans,count,PANTRY,furniture,type Data,type Store} from '../game/store'
import {cos,sin,tau} from '../core/geometry'
import {places,roomAt,finished,roomIds,nextHint} from '../world/discovery'
import type {Room,RoomId,Spot,Interaction} from '../rooms/room'

type Point={x:number,z:number}
export type Fix=Point&{yaw:number,y?:number}
export type Pin=Point&{name:string}
const distance=(a:Point,b:Point)=>Math.round(Math.hypot(a.x-b.x,a.z-b.z))
const symbol=(sky:Sky,time:number)=>sky==='clear'&&nightAt(time)?'moon':sky
export function skyMark(store:Store,k:Zone){
  const s=store.data,w=weatherAt(s.minute,s.climateSeed)
  const area=s.inside?places[s.inside].name:districts[k].name
  return chartIcon(symbol(w,s.minute),33)+`<span><b>${skyLabel(s.minute,s.climateSeed)}${store.pace!==1?' ×'+store.pace:''}</b><small>${area}</small></span>`
}
export function report(store:Store){
  const {minute:m,climateSeed:seed}=store.data
  const entries=forecast(m,seed),sky=entries[0].sky
  const next=entries[1].time
  return `<div class="weather-now ${nightAt(m)?'afterdark':''}">
    ${chartIcon(symbol(sky,m),74)}
    <div><small>第 ${store.day} 天 · ${phase(m)}</small><strong>${clock(m)}　${skyLabel(m,seed)}</strong></div>
    <div class="sun-times">日出　06:00<br>入夜　19:30</div></div>
    <p class="outlook">${skyLabel(m,seed)===conditions[sky].name?'':'天气正在过渡。'}${conditions[sky].hint}</p>
    <div class="subline">海岛预报<b>下个时段　${clock(next)}</b></div>
    <div class="forecast">${entries.map(({time,sky},i)=>`<div class="${i?'':'now'}"><small>${!i?'现在':(dayOf(time)>dayOf(m)?'次日 ':'')+clock(time)}</small>${chartIcon(symbol(sky,time),38)}<b>${conditions[sky].name}</b></div>`).join('')}</div>
    <div class="subline">时间流速<b>当前每 ${dayLength/store.pace} 分钟过完一天</b></div>
    <div class="speeds">${speeds.map(n=>`<button data-op="pace-${n}" aria-pressed="${n===store.pace}" class="${n===store.pace?'primary':''}">
      ${n===.5?'舒缓':n===1?'正常':n===2?'加快':'快速'} ×${n}<small>${dayLength/n} 分钟 / 天</small></button>`).join('')}</div>
    <p class="tip">流速影响天气、饥饿、受冻和资源再生。菜单中暂停。舒缓和正常档会保存，加速只持续到睡醒或重新加载。</p>`
}

// The map and the coast shader sample the same shoreline as the physical mesh.
const scale=4.02
const xy=(x:number,z:number)=>[171+x*scale,263+z*scale]
const points=(path:number[][])=>path.map(([x,z])=>xy(x,z).map(n=>n.toFixed(1)).join(',')).join(' ')
const shore=points(Array.from({length:344},(_,i)=>{
  const a=i*tau/344,r=radius(a)
  return [5+cos(a)*r,sin(a)*r]
}))
const oldPath=[[1,18],[0,15],[-.7,10],[2,6],[4,0],[4.5,-11],[5,-15]]
const tracks=[oldPath,...trails].map(path=>`<polyline points="${points(path)}"/>`).join('')
const circle=(x:number,z:number,r:number,fill:string)=>`<circle cx="${x.toFixed(1)}" cy="${z.toFixed(1)}" r="${r}" fill="${fill}"/>`
const resourceColor={pine:'#176044',oak:'#176044',log:'#176044',berry:'#d84042',stone:'#5f5960',pebble:'#5f5960',ore:'#195ae2'}
const chart=`<defs>
    <pattern id="graticule" width="40.2" height="40.2" patternUnits="userSpaceOnUse"><path d="M0 40.2V0H40.2" fill="none" stroke="#d8fff4" stroke-width="1" opacity=".24"/></pattern>
    <clipPath id="coast"><polygon points="${shore}"/></clipPath>
  </defs>
  <rect width="500" height="500" fill="url(#graticule)"/>
  <g stroke-linejoin="round"><polygon fill="#3aafba" stroke="#66ced0" stroke-width="34" points="${shore}"/>
    <polygon fill="#a7ce65" stroke="#cef4cd" stroke-width="15" points="${shore}"/>
    <polygon fill="#a0ca62" stroke="#ffdb86" stroke-width="9" points="${shore}"/></g>
  <g clip-path="url(#coast)">
    <path fill="#65ad6b" d="M296 67Q255 115 287 140T301 216Q361 258 468 199V0Z"/>
    <path fill="#c6d665" d="M269 205Q253 273 276 334T261 412L472 375V220Q405 269 269 205"/>
    <path fill="#f2d288" d="M88 379Q171 356 213 398T351 384L430 465L143 512Z"/>
    <path fill="#b7ba8b" d="M59 144Q158 117 194 150T261 159Q310 103 275 67L220 0L20 82Z"/>
    <path fill="#928877" d="M102 93Q184 96 206 124T267 93L221 16L120 15Z"/>
    <g fill="#eee5c5" opacity=".7"><path d="m151 73 15-26 17 26-12-5-5 4-7-5Z M231 60l12-19 12 19-12-4Z M134 115l11-20 13 20-10-4Z"/></g>
    ${resources.filter(n=>n.tool==='axe').map((n,i)=>{
      const [x,y]=xy(n.x,n.z)
      return `<path transform="translate(${Math.round(x)} ${Math.round(y)})" fill="${i%2?'#328358':'#25644e'}" opacity=".57" d="M0-7 4 0H2L6 5H-6L-2 0H-4Z"/>`
    }).join('')}
    <g fill="none" stroke-linecap="round" stroke-linejoin="round"><g stroke="#b39054" stroke-width="7">${tracks}</g><g stroke="#ffe5a0" stroke-width="5">${tracks}</g></g>
  </g>
  <g transform="translate(53 80)" fill="#fff5d2"><circle r="22" fill="#197e8b" stroke="#ffe2a1"/><path d="M0-26 7 4 0 0-7 4Z"/><path d="M0 23-7 4 0 0 7 4Z" fill="#ff9466"/><text text-anchor="middle" y="-31" font-size="17" font-weight="bold">北</text></g>
  <path d="M26 455v8h80.4v-8" stroke="#fff6cd" stroke-width="3" fill="none"/>
  <text x="65" y="447" text-anchor="middle" font-size="15" fill="#fff6cd">20 米</text>`

export function pinFor(k:string,s:Data):Pin|undefined{
  if(k==='home')return places.home
  const site=roomAt(k as Zone)
  if(site)return places[site]
  if(zones.includes(k as Zone))return districts[k as Zone]
  const b=s.camp.find(b=>'camp'+b.id===k)
  if(b)return {x:b.x,z:b.z,name:plans[b.kind].name}
}
export function customPin(u:number,v:number):Pin|undefined{
  const x=(u*500-171)/scale,z=(v*500-263)/scale
  if(edge(x,z)>.965)return
  return {x,z,name:'标记点'}
}
function position(p:Point){
  const [a,b]=xy(p.x,p.z)
  return `left:${a/5}%;top:${b/5}%`
}
export function atlas(s:Data,p:Fix,pin?:Pin){
  const camps=s.camp.filter(b=>b.kind!=='fence').sort((a,b)=>distance(p,a)-distance(p,b))
  const here=zoneAt(p.x,p.z)
  const marks=resources.filter(n=>!s.depleted[n.key]).map(n=>{
    const [x,y]=xy(n.x,n.z)
    return circle(x,y,4.2,'#fffae2')+circle(x,y,3,resourceColor[n.kind])
  }).join('')
  return `<div class="atlas-grid">
    <div class="map-area">
      <svg id="chart" viewBox="0 0 500 500" aria-label="岛屿地形图">${chart}<g class="res-points">${marks}</g></svg>
      ${zones.map(k=>{
        const home=roomAt(k)==='home'
        return `<button class="map-tag${home?' residence':''}" data-op="nav-${home?'home':k}" title="前往${home?places.home.name:districts[k].name}" style="${position(districts[k])}">${chartIcon(k,41)}<span>${home?'我的家':districts[k].name}</span></button>`
      }).join('')}
      ${camps.map(b=>`<button class="camp-pin" data-op="nav-camp${b.id}" title="${plans[b.kind].name}" style="${position(b)}">${icon(b.kind,24)}</button>`).join('')}
      ${pin?`<div class="marker" style="${position(pin)}">${chartIcon('pin',34)}</div>`:''}
      <div class="you" style="${position(p)};transform:translate(-50%,-50%) rotate(${-p.yaw}rad)"><svg width="26" height="26" viewBox="0 0 26 26"><path fill="#ff5636" stroke="#fff" stroke-linejoin="round" stroke-width="2" d="m13 1 10 23-10-5-10 5Z"/></svg></div>
    </div>
    <div class="routes"><div class="subline">${districts[here].name}<b>探索完成　${roomIds.filter(id=>finished(s.discoveries[id])).length} / ${roomIds.length}</b></div>
      ${zones.map(k=>{
        const id=roomAt(k),home=id==='home'
        const label=!id?'':home?'我的家':finished(s.discoveries[id])?'已探索':'可进入'
        return `<button class="route${home?' residence':''}" data-op="nav-${home?'home':k}">${chartIcon(k,37)}<div><strong>${districts[k].name}</strong>${label?`<em>${label}</em>`:''}<p>${districts[k].detail}</p></div><small>${distance(p,districts[k])} m</small></button>`
      }).join('')}
      ${camps.length?`<button class="route home" data-op="nav-camp${camps[0].id}">${icon(camps[0].kind,30)}最近的${plans[camps[0].kind].name}<small>${distance(p,camps[0])} m</small></button>`:''}
      <label class="layers"><input type="checkbox" id="layer">显示可采集资源</label>
      <div class="key"><span>木材</span><span>石块</span><span>蓝晶</span><span>野莓</span></div>
      ${pin?`<button class="unpin" data-op="nav-clear">取消导航 · ${pin.name}</button>`:'<p class="tip">点选地点导航，靠近入口按 E 进入。</p>'}
    </div>
  </div>`
}

// Use separate plans for the two decks. The workbench sits directly above
// the bed, so a single projection would make their marks overlap.
const signs:Record<Interaction,string>={
  lever:'M-13 10V-10M-13 6H13V10M13 6V-3H-2V6M-5-1a2.5 2.5 0 1 1-5 0 2.5 2.5 0 1 1 5 0',
  note:'M-11-1H11Q10 9 5 9H-5Q-10 9-11-1ZM-14-1H14M-6-6Q-10-9-6-12M1-6Q-3-9 1-12M8-6Q4-9 8-12',
  chest:'M-12 9V-4Q-12-10-6-10H6Q12-10 12-4V9ZM-12-2H12M0-2V3',
  bench:'M-13-3H13V1H-13ZM-10 1V10M10 1V10M0-3V-10M-6-10H6M-10 6H10',
  exit:'M2-12H12V12H2M6 0H-13M-6-7L-13 0-6 7'
}
function sign(k:Interaction){
  const fill=k==='exit'?'#246697':k==='bench'?'#0e716e':'#a75026'
  return `<circle r="19" stroke="#fffcdf" stroke-width="2.3" fill="${fill}"/><path stroke="#fff9de" stroke-width="2.6" fill="none" stroke-linecap="round" stroke-linejoin="round" d="${signs[k]}"/>`
}
const headingArrow=(p:Fix)=>`<path transform="translate(${p.x} ${p.z}) rotate(${-p.yaw*180/Math.PI})" d="M0-1.13 .85.8 0 .54-.85.8Z" fill="#f25132" stroke="#fff" stroke-width=".2"/>`
function homeGuide(room:Room,p:Fix,s:Data){
  const ground:Interaction[]=['lever','note','chest','exit']
  const current=(p.y??0)>3.1?'二楼':'一楼'
  const plan=(upper:boolean)=>{
    const level=upper?'二楼':'一楼',here=level===current
    const list:Interaction[]=upper?['bench']:ground
    const markers=list.map(k=>{
      const point=room.spots[k]
      if(!point)return ''
      return `<g transform="translate(${point[0]} ${point[2]}) scale(.074)"><title>${k==='exit'?'出口':furniture[k].name}</title>${sign(k)}</g>`
    }).join('')
    const stations=list.map(k=>{
      const label=k==='exit'?'出口':furniture[k].name
      const status=k==='chest'?count(s.homeStorage)+' / '+PANTRY:k==='bench'&&s.upgraded?'已强化':''
      return `<div class="fixture"><svg viewBox="-21 -21 42 42" aria-hidden="true">${sign(k)}</svg>${label}${status?`<b>${status}</b>`:''}</div>`
    }).join('')
    return `<section class="floor${here?' current':''}">
      <div class="subline">${level} · ${upper?'灯室':'起居室'}${here?'<b>你在这里</b>':''}</div>
      <svg class="floor-chart" viewBox="-10 -10 20 20" role="img" aria-label="灯塔${level}平面图">
        <defs><clipPath id="deck-${level}"><circle r="8.9"/></clipPath></defs>
        <circle r="8.9" stroke="#5d7668" stroke-width=".45" fill="#f5ebd0"/>
        <g clip-path="url(#deck-${level})">
          <path d="${upper?'M-9-9H9V-4.15H3.81V-2.28H-9Z':'M-9-9H9V9H-9Z'}" fill="#edc68d" stroke="#886341" stroke-width=".18"/>
          <path d="M3.81-4.15H6.59V4.25H3.81Z" fill="#be8555" stroke="#795438" stroke-width=".16"/>
          <path d="${Array.from({length:11},(_,i)=>`M3.86 ${-4.15+.7*(i+1)}h2.67`).join('')}" stroke="#ffe2a1" stroke-width=".16"/>
          ${upper?'<circle cy="-5.667" r="1.2" fill="#ffe37e" stroke="#927037" stroke-width=".24"/>':''}
          <path d="${upper?'M5.2-5.32H3L2.2-3.48H-3.1L-3.6-4':'M.8 4.65H4Q5.2 4.65 5.2 3.6V-3.69'}" stroke="#12615e" stroke-width=".32" fill="none" stroke-dasharray=".52 .38"/>
          <path d="${upper?'M-4.24-4.73l1.71.74-1.12 1.09Z':'M5.2-4.28l-.94 1.6h1.88Z'}" fill="#12615e"/>
        </g>
        ${markers}
        ${here?headingArrow(p):''}
      </svg>
      ${stations}
      ${upper?`<p class="tip">从一楼右侧上楼，沿栏杆向左走到工作台。</p><p class="tip">靠近家具按 E 使用，按 R 返回岛上。</p>`:''}
    </section>`
  }
  return `<div class="home-plans">${plan(false)}${plan(true)}</div>
    <footer><button class="text" data-op="leave">走出灯塔 (R)</button><button class="primary" data-op="close">收起地图</button></footer>`
}

// Project the same oriented collision boxes as the Rapier room into the plan.
// Drawing low surfaces first leaves the loft steps and movable gate legible.
export function roomGuide(id:RoomId,room:Room,p:Fix,s:Data){
  if(id==='home')return homeGuide(room,p,s)
  const site=places[id],progress=s.discoveries[id]
  const list:Spot[]=['note','lever','chest','exit']
  const done=[progress.read,progress.active,progress.opened,false]
  const blocks=[...room.blocks,...(!progress.active&&room.gates?room.gates:[])]
    .filter(([,y,,,h])=>y-h/2<2.45&&y+h/2>.01)
    .sort((a,b)=>a[1]-b[1])
    .map(([x,y,z,w,h,d,a=0])=>{
      const fill=h>2?'#52665c':w>10||d<.6&&w>2?'#d7a168':'#a87852'
      return `<rect transform="translate(${x} ${z}) rotate(${-a*180/Math.PI})" x="${-w/2}" y="${-d/2}" width="${w}" height="${d}" rx=".07" fill="${fill}" stroke="#774831" stroke-width=".045"/>`
    })
  return `<div class="room-grid">
    <svg viewBox="-10.8 -15.5 21.6 27.5" aria-label="${site.name}平面图">
      <defs><pattern id="localGrid" patternUnits="userSpaceOnUse" width="2" height="2"><path d="M0 2V0H2" fill="none" stroke="#cead77" stroke-width=".05"/></pattern></defs>
      <rect x="-11" y="-16" width="22" height="29" fill="url(#localGrid)"/>
      ${blocks.join('')}
      ${list.map((k,i)=>{
        const [x,,z]=room.spots[k]
        return `<g transform="translate(${x} ${z})"><circle r="1.04" stroke="#fff9d8" stroke-width=".18" fill="${done[i]?'#207766':i===3?'#2775a0':'#a75026'}"/><text y=".43" font-size="1.3" text-anchor="middle" font-weight="bold" fill="white">${i+1}</text></g>`
      }).join('')}
      ${headingArrow(p)}
    </svg>
    <div><div class="subline">探索记录 <b>${done.filter(Boolean).length} / 3</b></div>
      ${list.map((k,i)=>`<div class="checkpoint ${done[i]?'checked':''}"><b>${i+1}</b>${site.actions[k]}${done[i]?'<em>✓</em>':''}</div>`).join('')}
      <p>${nextHint(id,progress)}</p>
      ${progress.read?'<button class="text" data-op="note">重读手记</button>':''}
    </div>
    </div><footer><button class="text" data-op="leave">返回岛上 (R)</button><button class="primary" data-op="close">继续探索</button></footer>`
}
