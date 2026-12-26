import * as T from 'three'
import {IslandAudio} from '../core/audio'
import {drop,pack} from './pack'
import {Climate,conditions} from '../world/climate'
import {stars} from '../world/terrain'
import {clamp,smooth} from '../core/geometry'
import {toolArt} from '../visuals/forageArt'
import {HUD,el,notice,panel,type Menu} from '../ui/hud'
import {Store,readJourney,empty,count,items,names,CAP,CHEST,PANTRY,CAMP_LIMIT,furniture,amount,canPay,plans,kinds,transfer,upgrade,type Item,type Kind,type Station} from './store'
import {nodeLabel,Wilderness,type Node} from './wilderness'
import {covers,type Physics} from '../core/physics'
import {Expedition} from './expedition'
import {places,nextHint} from '../world/discovery'
import type {RoomId} from '../rooms/room'

export class Survival{
  readonly store=new Store()
  readonly s=this.store.data
  readonly climate=new Climate(this.s.climateSeed,this.s.minute)
  readonly hud=new HUD(this.store)
  readonly audio=new IslandAudio()
  readonly island:Wilderness
  readonly trip:Expedition
  changeView=(_yaw:number)=>{}
  private readonly gear={axe:toolArt('axe'),pick:toolArt('pick'),hammer:toolArt('hammer')}
  private readonly hand:T.Object3D
  private swing=0
  private strikeAt?:Node
  private delay=0
  private saveIn=1.5
  private nightNotice=false
  private cold=false
  private playing=false
  private exhausted=false
  held=false
  flying=false
  running=false
  yaw=this.s.yaw
  resetPlayer=()=>{}
  clearInput=()=>{}

  constructor(scene:T.Scene,private player:T.Object3D,readonly physics:Physics,fade:(object:T.Object3D)=>void){
    this.island=new Wilderness(scene,physics,this.s,fade)
    this.trip=new Expedition(scene,player,physics,this.s)
    if(this.s.inside)this.changeRoom(this.s.inside)
    this.hand=player.getObjectByName('ArmR')!
    for(const g of Object.values(this.gear)){
      this.hand.add(g)
      g.position.set(.06,-.34,-.03)
      g.rotation.set(-1.29,0,-.22)
      g.scale.setScalar(1.17)
    }
    this.hud.dispatch=op=>this.action(op)
    this.hud.shift=d=>{
      if(!panel.open)return
      const bags=[pack(this.s)]
      const box=this.hud.station
      if(this.hud.menu==='station'&&box?.kind==='chest')bags.push(pack(this.s,box))
      const a=bags.find(c=>c.id===d.src),b=bags.find(c=>c.id===d.dst)
      if(!a||!b)return
      const item=a.slots[d.from]?.item
      const warning=drop(a,b,d.from,d.to,d.half)
      if(warning)return this.feedback(warning)
      if(item)this.hud.selected=item
      this.start();this.hud.refresh();this.persist()
    }
    el('prompt').onpointerdown=e=>{
      e.preventDefault();el('prompt').setPointerCapture(e.pointerId);this.interact()
    }
    el('prompt').onlostpointercapture=()=>{this.held=false}
    window.addEventListener('pagehide',()=>this.persist())
    document.addEventListener('visibilitychange',()=>{if(document.hidden)this.persist()})
    if(!this.store.writable)notice('此浏览器无法保存进度')
    else if(this.island.resettled)notice('矿场改建 · '+this.island.resettled+' 件建筑已移到附近空地')
    else if(this.store.loaded)notice('已继续第 '+this.store.day+' 天的旅程')
  }
  get placing(){return !!this.island.preview}
  get indoors(){return !!this.s.inside}
  private changeRoom(id?:RoomId){
    this.clearInput();this.cancel()
    this.island.target=undefined
    this.trip.switchTo(id)
    this.hud.room=this.trip.current
    this.hud.tooltip('')
    document.body.classList.toggle('indoors',!!id)
    const label=id==='home'?'基地平面图':id?'探索记录':'岛屿地图'
    el('atlas').setAttribute('aria-label',label)
    el('atlas').title=label+' (M)'
    this.yaw=this.player.rotation.y=id?0:this.s.yaw
    this.changeView(this.yaw)
    this.running=false
    this.audio.inside(id)
    this.persist()
  }
  private explore(id:RoomId){
    const action=this.trip.nearby()
    if(!action)return notice(id==='home'?'走近设施按 E 使用 · 按 M 查看基地平面图':nextHint(id,this.s.discoveries[id]))
    if(action==='exit')return this.action('leave')
    const [x,,z]=this.trip.current!.spots[action]!,pos=this.player.position
    this.player.rotation.y=Math.atan2(pos.x-x,pos.z-z)
    if(id==='home')return this.open('station',{...furniture[action],storage:this.s.homeStorage})
    if(action==='bench')return
    const site=places[id],progress=this.s.discoveries[id]
    if(action==='note'){
      progress.read=true
      this.audio.hit('plant')
      return this.open('note')
    }
    if(!this.physics.grounded)return
    if(action==='lever'&&!progress.active){
      progress.active=true
      this.trip.activate()
      this.audio.hit(id==='mine'?'stone':'build')
      notice(site.activated)
    }else if(action==='chest'&&!progress.opened){
      if(!progress.active)return notice('箱子上了锁 · '+site.hint)
      const missing=count(this.s.bag)+amount(site.loot)-CAP
      if(missing>0)return notice('背包还需腾出 '+missing+' 格 · 补给已保留')
      progress.opened=true
      transfer(this.s.bag,site.loot,1)
      this.audio.pickup(5)
      notice(items.filter(k=>site.loot[k]).map(k=>names[k]+' +'+site.loot[k]).join('　'))
    }else return this.open('map')
    this.persist()
  }
  get busy(){return this.swing>0}
  get stroke(){return 1-this.swing/.58}
  get swimming(){return !this.indoors&&this.player.position.y<-.24}
  // Close the last step of the swing through the same collision motor as walking.
  approach(v:T.Vector3,dt:number){
    const n=this.strikeAt
    v.set(0,0,0)
    if(!n)return
    v.set(n.x-this.player.position.x,0,n.z-this.player.position.z)
    const distance=v.length()
    v.setLength(clamp((distance-n.r-.68)/dt,0,4.45))
  }
  get canRun(){return !this.exhausted&&this.s.energy>0&&!this.busy}
  get dusk(){return this.climate.dusk}
  get night(){return this.climate.night}
  private morning(){
    this.store.morning()
    this.climate.sample(this.s.minute)
    this.cold=false
  }
  start(){this.playing=true}
  persist(){
    if(!this.playing)return
    if(!this.indoors){
      this.s.x=this.player.position.x;this.s.z=this.player.position.z
      if(!this.flying)this.s.yaw=this.yaw
    }
    const writable=this.store.writable
    this.store.save()
    if(writable&&!this.store.writable)notice('本机存档写入失败，请检查浏览器存储空间')
  }
  reward(n:number){
    this.store.restore(12,0,30)
    el('score').animate([{transform:'scale(1.15)'},{transform:'scale(1)'}],{duration:450})
    notice(n===stars.length?'岛上的星芒已全部集齐！':'拾获星芒 · 生命 +12　体力 +30')
    this.audio.pickup(n);this.persist()
  }
  open(menu:Menu,b?:Station){
    if(menu!=='exchange')this.store.pending=undefined
    this.clearInput()
    this.held=false;this.swing=0;this.strikeAt=undefined
    this.hud.location(this.player.position,this.yaw)
    this.hud.open(menu,b)
    this.persist()
  }
  cancel(){
    this.island.cancel();this.hud.blueprint(null);this.held=false
  }
  private close(){
    this.store.pending=undefined
    this.held=false;this.clearInput()
    panel.close();this.hud.draw()
  }
  private feedback(msg:string){
    if(panel.open)el('feedback').textContent=msg
    else notice(msg)
  }
  private eat(k:'berry'|'meal'){
    const s=this.s,meal=k==='meal'
    if(!s.bag[k])return this.feedback(meal?'在营火或灯塔炉灶旁用两颗野莓烤制':'靠近红色果丛，按 E 采摘')
    if(s.food>99&&s.hp>=100&&(!meal||s.energy>=100))return this.feedback('现在已经饱了')
    s.bag[k]--
    this.store.restore(meal?25:4,meal?48:18,meal?100:0)
    this.audio.hit('food')
    if(panel.open)this.hud.refresh()
    this.feedback('吃掉'+names[k]+' · 饱食 '+Math.ceil(s.food)+'/100')
  }
  action(op:string){
    const s=this.s,bag=s.bag,b=this.hud.station,m=this.hud.menu
    if(this.swimming&&(op==='hammer'||op.startsWith('plan-')))return this.feedback('游到岸上再建造')
    if(panel.open&&m==='recover'&&op!=='recover'&&op!=='recover-home')return
    if(op==='close'){this.close();return}
    if(op==='back'){this.open(m==='reset'||m==='exchange'?'help':'station');return}
    if(op==='help'){this.open('help');return}
    if(op==='export'&&m==='help'){this.persist();this.store.exchange();return}
    if(op==='import'&&m==='help'){
      const picker=el('journey-file') as HTMLInputElement
      picker.value=''
      picker.onchange=async()=>{
        const file=picker.files?.[0]
        if(!file)return
        try{
          if(file.size>4*1024*1024)throw Error('File too large')
          const data=readJourney(await file.text())
          if(!picker.isConnected||!panel.open)return
          this.store.pending=data;this.open('exchange')
        }catch{this.feedback('存档不兼容或文件过大 · 已保留原进度')}
      }
      picker.click();return
    }
    if(op==='load-journey'&&m==='exchange'&&panel.open){
      try{this.store.replace()}
      catch{this.feedback('无法写入浏览器存储 · 已保留原进度')}
      return
    }
    if(s.inside){
      if(op==='leave'){
        if(panel.open)this.close()
        this.start()
        this.changeRoom()
        this.audio.hit('wood')
        notice('已返回岛上')
        return
      }
      if(op==='note'&&s.inside!=='home'&&s.discoveries[s.inside].read){this.open('note');return}
      if(op==='hammer'||op.startsWith('plan-'))return this.feedback('请回到岛上建造营地')
    }
    if(op==='map'||op==='weather'){
      if(panel.open&&m===op)this.close()
      else this.open(op)
      return
    }
    if(op.startsWith('pace-')){
      this.store.setPace(Number(op.slice(5)))
      this.close()
      this.start()
      this.persist()
      notice('时间流速 ×'+this.store.pace)
      return
    }
    if(op.startsWith('nav-')){
      this.hud.navigate(op.slice(4))
      this.close()
      return
    }
    if(op==='reset'||(op==='demolish'&&b&&'id' in b&&m==='station')){this.open(op);return}
    if(op==='confirm'&&m==='reset'){
      this.playing=false
      this.store.reset()
      location.reload()
      return
    }
    if(this.flying&&op!=='recover'){notice('按 F 返回角色后再操作');return}
    if(op==='bag'||op==='hammer'){
      if(this.placing)this.cancel()
      const page=op==='bag'?'bag':'build'
      if(panel.open&&m===page)this.close()
      else this.open(page)
      return
    }
    if(op==='cancel'){this.cancel();return}
    this.start()
    if(op==='axe'||op==='pick'){
      if(this.busy)return
      this.cancel();s.tool=op
      if(panel.open)this.close()
      notice('已装备'+names[op])
    }else if(op==='berry'||op==='meal'){
      this.eat(op)
    }else if(op.startsWith('select-')){
      this.hud.selected=op.slice(7) as Item
      this.hud.refresh()
    }else if(op==='tidy'&&panel.open){
      if(s.pockets){
        delete s.pockets.bag
        if(m==='station'&&b?.kind==='chest')delete s.pockets['id' in b?'box'+b.id:'home']
      }
      this.hud.refresh()
    }else if(op==='discard'){
      const k=this.hud.selected
      if(bag[k])bag[k]--
      this.hud.refresh()
    }else if(op.startsWith('plan-')){
      const k=op.slice(5) as Kind
      if(!kinds.includes(k)||!canPay(bag,plans[k].cost))return
      if(s.camp.length>=CAMP_LIMIT)return this.feedback('营地已满，请先拆除一些建筑')
      this.close()
      this.island.begin(k)
      this.hud.tooltip('')
      this.island.locate(this.player.position,this.yaw)
    }else if(op==='move'&&m==='station'&&panel.open&&b&&'id' in b&&s.camp.includes(b)){
      this.close()
      this.island.begin(b.kind,b,this.yaw)
      this.hud.tooltip('')
      this.island.locate(this.player.position,this.yaw)
      notice('移动'+plans[b.kind].name+' · 确认前保留原位')
    }else if(op==='rotate'&&this.island.preview){
      this.island.preview.turn+=Math.PI/4
    }else if(op==='place'&&this.island.preview){
      const g=this.island.preview
      this.island.locate(this.player.position,this.yaw)
      if(g.reason)return notice(g.reason)
      if(!this.physics.grounded)return notice('落地后才能建造')
      const p=plans[g.kind]
      if(g.source){
        this.island.relocate()
        notice('已移动'+p.name)
      }else{
        if(!canPay(bag,p.cost))return notice('材料不足')
        const entry={id:++s.built,kind:g.kind,x:g.object.position.x,z:g.object.position.z,yaw:g.object.rotation.y,storage:empty()}
        this.island.build(entry)
        transfer(bag,p.cost,-1);s.camp.push(entry)
        notice(p.name+'已建成 · 靠近按 E 使用')
      }
      this.cancel();this.audio.hit('build')
    }else if((op==='recover'||op==='recover-home')&&m==='recover'&&panel.open){
      this.close()
      this.store.restore(85,65,100)
      this.start()
      this.morning()
      if(op==='recover-home'){
        s.x=places.home.x;s.z=places.home.z;s.yaw=0
        this.changeRoom('home')
      }else{
        if(s.inside)this.changeRoom()
        this.resetPlayer()
      }
    }else if(b&&panel.open&&('id' in b?s.camp.includes(b):s.inside==='home')){
      if(op==='cook'&&b.kind==='fire'&&bag.berry>=2){
        bag.berry-=2;bag.meal++
        this.hud.refresh();this.feedback('烤莓串 +1 · 按 4 食用')
        this.audio.hit('food')
      }else if(op==='sleep'&&b.kind==='tent'&&s.food>12){
        this.morning()
        this.store.restore(100,-12,100)
        this.close();notice('第 '+this.store.day+' 天 · 早安，生命和体力已恢复')
      }else if(op==='upgrade'&&b.kind==='bench'&&!s.upgraded&&canPay(bag,upgrade)){
        transfer(bag,upgrade,-1);s.upgraded=true;this.hud.refresh();this.audio.hit('build')
        this.feedback('斧和镐的采集力已翻倍')
      }else if((op.startsWith('take-')||op.startsWith('give-'))&&b.kind==='chest'){
        const take=op.startsWith('take-'),k=op.slice(5) as Item
        const from=take?b.storage:bag,to=take?bag:b.storage
        if(!from[k])return
        if(count(to)>=(take?CAP:'id' in b?CHEST:PANTRY))return this.feedback('空间不足')
        from[k]--;to[k]++;this.hud.refresh()
      }else if(op==='confirm'&&m==='demolish'&&'id' in b){
        const p=plans[b.kind]
        if(count(b.storage))return this.feedback('请先清空储物箱')
        if(count(bag)+amount(p.cost)>CAP)return this.feedback('背包空间不足，请先腾出位置')
        if(s.pockets)delete s.pockets['box'+b.id]
        this.island.remove(b);transfer(bag,p.cost,1);this.close()
        notice('已拆除'+p.name+'，材料全部返还')
      }
    }
    this.hud.draw();this.persist()
  }
  private entrance(){
    const id=this.trip.threshold()
    if(!id)return
    // Older saves allowed building on the doorstep. Use the object up close,
    // then let the player step back a metre to interact with the entrance.
    const p=this.player.position
    const near=this.island.select(p,this.yaw)
    if(near&&!('hits' in near)&&covers(near.kind,near.x,near.z,near.yaw,p.x,p.z,1.05))return
    return id
  }
  interact(){
    if(this.flying||panel.open||this.swing>0||this.swimming)return
    this.start()
    if(this.placing){this.action('place');return}
    if(this.s.inside){this.explore(this.s.inside);return}
    const door=this.entrance()
    if(door){
      if(!this.physics.grounded)return notice('落地后再进入')
      this.persist()
      this.changeRoom(door)
      this.audio.hit('wood')
      notice('进入'+places[door].name+' · 按 M 查看平面图')
      return
    }
    const target=this.island.select(this.player.position,this.yaw)
    if(!target){notice('走近资源或建筑 · 按 M 查看地图');return}
    if(!('hits' in target)){this.open('station',target);return}
    if(!this.physics.grounded)return
    if(count(this.s.bag)+amount(target.reward)>CAP){this.held=false;notice('背包空间不足 · 按 I 整理');return}
    if(this.s.energy<4){this.held=false;notice('稍作休息，恢复体力');return}
    if(target.tool)this.s.tool=target.tool
    this.held=true
    this.strikeAt=target;this.swing=.58
    this.player.rotation.y=Math.atan2(this.player.position.x-target.x,this.player.position.z-target.z)
  }
  private impact(n:Node){
    const s=this.s
    if(Math.hypot(n.x-this.player.position.x,n.z-this.player.position.z)>n.r+2.09)return
    this.store.restore(0,0,-4);this.delay=.6
    this.audio.hit(n.kind==='berry'?'plant':n.reward.stone?'stone':'wood')
    if(this.island.strike(n,this.player.position)){
      transfer(s.bag,n.reward,1)
      notice(items.filter(k=>n.reward[k]).map(k=>names[k]+' +'+n.reward[k]).join('　'))
      this.held=false
    }
    this.persist()
  }
  private get atStove(){return this.s.inside==='home'&&this.trip.nearby()==='note'}
  private cycle(dt:number){
    const s=this.s
    if(!this.playing||this.flying)return
    const last=this.climate.sky
    const minutes=this.store.advance(dt)
    this.climate.sample(s.minute)
    if(!this.indoors&&last!==this.climate.sky)notice('天气变化 · '+conditions[this.climate.sky].name+'　'+this.store.time)
    const warm=this.indoors?this.atStove:this.island.warm
    const exposed=!this.indoors&&!warm&&!this.island.sheltered
    const air=this.climate.air
    const rain=exposed?air.rain:0
    // Hunger and cold are per three game minutes, recovery uses real seconds.
    const elapsed=minutes/3
    if(this.running)this.delay=.75
    this.delay-=dt
    this.store.restore(0,-elapsed*(this.running?.27:.145),
      dt*(this.running?-16-7*rain:this.delay>0?0:18-(exposed?air.storm*8:0)))
    if(s.energy<=.1)this.exhausted=true
    if(s.energy>23)this.exhausted=false
    const cold=this.store.night&&!warm&&!this.indoors
    if(cold!==this.cold){
      if(cold)notice('入夜了 · 靠近营火取暖或进入帐篷休息')
      this.cold=cold
    }
    if(s.food<18&&!this.nightNotice){notice('快饿了 · 采摘果丛，按 3 吃野莓');this.nightNotice=true}
    if(s.food>20)this.nightNotice=false
    this.store.restore(elapsed*((s.food<=0?-2:0)+(cold?-.35-rain*.28:0))+(warm&&s.food>15?dt*1.45:0),0)
    this.saveIn-=dt
    if(this.saveIn<0){this.persist();this.saveIn=2}
  }
  tick(dt:number,time:number){
    const s=this.s,p=this.player.position,w=this.island
    if(this.swimming&&this.placing)this.cancel()
    if(!this.indoors)w.tick(p,dt,time,this.dusk)
    this.cycle(dt)
    if(s.hp<=0){
      this.cancel()
      this.open('recover')
      return
    }
    const condition=s.food<=0?'饥饿 · 生命流失':this.atStove?(s.hp<100&&s.food>15?'炉灶旁 · 生命恢复':'炉灶旁 · 温暖'):this.indoors?'室内 · 避风御寒':w.warm?(s.hp<100&&s.food>15?'取暖 · 生命恢复':'营火旁 · 温暖'):this.store.night?'受冻 · 寻找营火':''
    const status=condition||(this.swimming?'落帆湾 · 浮标内游泳':this.climate.air.rain>.1?(w.sheltered?'帐篷旁 · 避雨':'淋雨 · 奔跑更费力'):'')
    if(el('condition').textContent!==status)el('condition').textContent=status
    const remaining=this.indoors||this.placing||this.flying?'':w.renewal(p,this.store.pace)
    if(el('renewal').textContent!==remaining)el('renewal').textContent=remaining
    this.hud.location(p,this.yaw)
    if(this.flying||this.placing||this.swimming){
      w.target=undefined;this.hud.tooltip('')
      if(w.preview){
        w.locate(p,this.yaw)
        this.hud.blueprint(w.preview.kind,w.preview.reason,!!w.preview.source)
      }
    }else if(this.indoors||(!this.busy&&this.entrance())){
      w.target=undefined
      this.hud.tooltip(this.trip.prompt())
    }else{
      const target=this.strikeAt??w.select(p,this.yaw)
      if(!target)this.hud.tooltip('')
      else if('hits' in target)this.hud.tooltip(nodeLabel(target)+(target.hits>1?' · 长按':''),s.damage[target.key]??0,target.hits)
      else this.hud.tooltip('使用'+plans[target.kind].name)
    }
    const g=this.placing?'hammer':s.tool
    for(const [k,node] of Object.entries(this.gear))node.visible=!this.indoors&&!this.swimming&&k===g&&(!this.strikeAt||!!this.strikeAt.tool)
    const grip=this.gear[g]
    grip.rotation.x=-1.29
    if(this.swing>0){
      this.swing=Math.max(0,this.swing-dt)
      const u=1-this.swing/.58
      const hit=smooth(u,.31,.55)
      grip.rotation.x-=1.09*smooth(u,0,.31)*(1-hit)+.52*hit*(1-smooth(u,.68,1))
      if(this.strikeAt&&u>=.54){this.impact(this.strikeAt);this.strikeAt=undefined}
      if(!this.swing&&this.held)this.interact()
    }
    if(s.quest===0&&canPay(s.bag,plans.fire.cost))s.quest=1
    if(s.camp.some(b=>b.kind==='fire'))s.quest=Math.max(s.quest,2)
    if(s.quest>=2&&s.camp.some(b=>b.kind==='tent'))s.quest=Math.max(s.quest,3)
    if(s.quest>=3&&s.upgraded)s.quest=4
    this.hud.draw()
  }
}
