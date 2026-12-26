import * as T from 'three'
import {clamp,cos,sin,V,max,min} from './geometry'
import {edge,ground,start} from '../world/island'
import {panel,el,notice} from '../ui/hud'
import type {Survival} from '../game/survival'
const damp=T.MathUtils.damp
function toggle(id:string,on:boolean,label:string){
  const e=el(id)
  e.classList.toggle('active',on)
  e.title=label
  e.setAttribute('aria-label',label)
}

export function controls(camera:T.PerspectiveCamera,player:T.Object3D,beacon:T.Object3D,game:Survival,clips:T.AnimationClip[]){
  const {audio,physics}=game
  const keys=new Set<string>()
  const pos=player.position,velocity=new V(),direction=new V(),pivot=new V(),offset=new V()
  const part=(name:string)=>player.getObjectByName(name)!
  const [body,al,ar,ll,lr,tail]=['Body','ArmL','ArmR','LegL','LegR','Scarf'].map(part)
  // Keep Rapier on the submerged shelf while the rig follows the swell.
  const rig=new T.Group()
  rig.add(...player.children)
  player.add(rig)
  const mixer=new T.AnimationMixer(player)
  const loops=Object.fromEntries(clips.map(clip=>[clip.name,mixer.clipAction(clip)]))
  let current:T.AnimationAction|undefined
  const ripple=new T.Mesh(new T.RingGeometry(.58,.637,44),new T.MeshBasicMaterial({
    color:0xecffff,transparent:true,opacity:.66,side:T.DoubleSide,depthWrite:false}))
  ripple.rotation.x=-Math.PI/2
  player.parent!.add(ripple)
  const boom=new T.Raycaster()
  const shoulder=new V()
  const touch=new T.Vector2()
  let yaw=0,pitch=.135,zoom=7.25,arm=zoom
  let phase=0,stride=0,wasGrounded=true,jump=false,flight=false
  let dusk=game.dusk,foot=0,drift=0
  let saved=[0,0]
  const reset=()=>{
    pos.set(start[0],ground(...start),start[1])
    player.rotation.y=0
    velocity.set(0,0,0)
    yaw=0;pitch=.11;zoom=arm=7.25
    physics.spawn(pos);wasGrounded=true;game.yaw=0;game.cancel()
    flight=false;updateFlight()
  }
  function updateFlight(){
    game.flying=flight;game.held=false
    document.body.classList.toggle('flying',flight)
    toggle('flight',flight,flight?'返回步行 (F)':'自由飞行 (F)')
    jump=false;velocity.set(0,0,0)
  }
  function fly(){
    if(game.busy)return
    if(game.indoors){notice('请回到岛上再飞行');return}
    game.cancel();flight=!flight
    if(flight){
      saved=[yaw,pitch]
      camera.position.y+=1.7;pitch=.28
    }else [yaw,pitch]=saved
    updateFlight()
    notice(flight?'自由飞行 · 再按 F 返回角色':'已返回步行')
  }
  function clear(){
    keys.clear();jump=false;touch.set(0,0);game.held=false
    padKnob.style.transform=''
  }
  const help=()=>game.open('help')
  el('help').onclick=help
  el('flight').onclick=fly
  el('sound').onclick=()=>{
    const active=audio.toggle()
    toggle('sound',active,active?'静音':'开启声音')
    notice(active?'海岛声音已开启':'声音已关闭')
  }
  el('almanac').onclick=()=>game.action('weather')
  el('atlas').onclick=()=>game.action('map')
  el('bearing').onclick=()=>game.action('map')
  document.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>b.blur()))
  const bindings:Record<string,string>={KeyB:'hammer',KeyM:'map',KeyT:'weather',Tab:'bag',KeyI:'bag',Digit1:'axe',Digit2:'pick',Digit3:'berry',Digit4:'meal',KeyQ:'rotate'}
  window.addEventListener('keydown',e=>{
    if(e.ctrlKey||e.metaKey||e.altKey)return
    if(panel.open){
      if(!e.repeat&&e.code==='KeyR'&&game.indoors&&game.hud.menu==='map'){
        e.preventDefault();game.action('leave');return
      }
      if(!e.repeat&&['KeyI','KeyB','KeyM','KeyT','Tab'].includes(e.code)){
        e.preventDefault();game.action(bindings[e.code])
      }
      return
    }
    if(e.code==='Space'&&document.activeElement instanceof HTMLButtonElement)return
    if(['Space','Tab','ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.code)) e.preventDefault()
    if(e.repeat)return
    if(bindings[e.code]){game.action(bindings[e.code]);return}
    keys.add(e.code)
    if(['KeyW','KeyA','KeyS','KeyD','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))game.start()
    switch(e.code){
      case 'Space':jump=true;break
      case 'KeyE':game.interact();break
      case 'KeyR':
        if(game.indoors)game.action('leave')
        else if(!game.busy){game.start();reset();game.persist();notice('已回到起点')}
        break
      case 'KeyF':fly();break
      case 'KeyH':el('hud').hidden=!el('hud').hidden;break
      case 'Escape':e.preventDefault();if(game.placing)game.cancel();else help()
    }
  })
  window.addEventListener('keyup',e=>{keys.delete(e.code);if(e.code==='KeyE')game.held=false})
  window.addEventListener('blur',clear)

  const canvas=el('game'),pad=el('pad'),padKnob=pad.firstElementChild as HTMLElement
  game.clearInput=clear;game.resetPlayer=reset
  let drag=-1,dx=0,dy=0,moved=0
  canvas.onpointerdown=e=>{
    if(drag>=0)return
    moved=0;drag=e.pointerId;dx=e.clientX;dy=e.clientY
    canvas.setPointerCapture(drag)
  }
  canvas.onpointermove=e=>{
    if(e.pointerId!==drag)return
    moved+=Math.abs(e.clientX-dx)+Math.abs(e.clientY-dy)
    yaw-=(e.clientX-dx)*.006
    pitch=clamp(pitch-(e.clientY-dy)*.005,flight?-1.51:-.26,flight?1.51:1.03)
    dx=e.clientX;dy=e.clientY
  }
  canvas.onpointerup=e=>{
    if(drag===e.pointerId&&moved<6&&e.button===0&&e.pointerType==='mouse'&&(game.island.target||game.placing||game.trip.prompt())){
      game.interact();game.held=false
    }
  }
  canvas.onlostpointercapture=()=>{drag=-1}
  canvas.oncontextmenu=e=>e.preventDefault()
  canvas.onwheel=e=>{e.preventDefault();if(!flight)zoom=game.indoors?clamp(zoom+e.deltaY*.003,2.25,5.6):clamp(zoom+e.deltaY*.005,3,11)}
  const joystick=(e:PointerEvent)=>{
    if(!pad.hasPointerCapture(e.pointerId))return
    const rect=pad.getBoundingClientRect()
    touch.set(e.clientX-rect.left-rect.width/2,e.clientY-rect.top-rect.height/2).divideScalar(38).clampLength(0,1)
    padKnob.style.transform='translate('+touch.x*33+'px,'+touch.y*33+'px)'
  }
  pad.onpointerdown=e=>{game.start();pad.setPointerCapture(e.pointerId);joystick(e)}
  pad.onpointermove=joystick
  pad.onlostpointercapture=()=>{touch.set(0,0);padKnob.style.transform=''}
  for(const [id,key] of [['jump','Space'],['down','ShiftLeft']]){
    const b=el(id)
    b.onpointerdown=e=>{game.start();b.setPointerCapture(e.pointerId);keys.add(key);jump=id==='jump'}
    b.onlostpointercapture=()=>keys.delete(key)
  }
  game.changeView=heading=>{
    clear();velocity.set(0,0,0)
    yaw=heading;pitch=game.indoors?.158:.135
    zoom=arm=game.indoors?3.52:7.25
    wasGrounded=true;stride=0
    document.body.classList.toggle('indoors',game.indoors)
    canvas.animate([{filter:'brightness(.28)'},{filter:'brightness(1)'}],{duration:360})
  }
  if(game.indoors)game.changeView(0)
  else{
    pos.set(game.s.x,ground(game.s.x,game.s.z),game.s.z)
    player.rotation.y=yaw=game.s.yaw
    physics.spawn(pos)
  }

  function move(dt:number,time:number){
    const held=(a:string,b:string)=>+(keys.has(a)||keys.has(b))
    const forward=held('KeyW','ArrowUp')-held('KeyS','ArrowDown')-touch.y
    const right=held('KeyD','ArrowRight')-held('KeyA','ArrowLeft')+touch.x
    const run=held('ShiftLeft','ShiftRight')
    direction.set(cos(yaw)*right-sin(yaw)*forward,0,-sin(yaw)*right-cos(yaw)*forward)
      .clampLength(0,1)
    game.yaw=yaw
    game.running=false
    if(flight){
      physics.move(pos,velocity,dt,false)
      camera.rotation.set(-pitch,yaw,0,'YXZ')
      direction.set(right,0,-forward).applyQuaternion(camera.quaternion)
      direction.y+=Number(keys.has('Space'))-run
      camera.position.addScaledVector(direction.clampLength(0,1),dt*10)
      const p=camera.position
      p.x=clamp(p.x,-105,105);p.z=clamp(p.z,-105,105)
      const aboveIsland=edge(p.x,p.z)<1.07
      p.y=clamp(p.y,aboveIsland?ground(p.x,p.z)+.69:.65,112)
      jump=false
    }else{
      game.running=!!(run||touch.length()>.92)&&game.canRun&&direction.lengthSq()>.01
      direction.multiplyScalar(game.swimming?(game.running?3.95:2.42):game.running?game.indoors?5.8:7.35:game.placing?2.45:4.1)
      if(game.busy)game.approach(velocity,dt)
      else velocity.lerp(direction,1-Math.exp(-dt*15))
      const speed=velocity.length()
      if(speed>.1){
        const target=Math.atan2(-velocity.x,-velocity.z)
        player.rotation.y+=Math.atan2(sin(target-player.rotation.y),cos(target-player.rotation.y))*(1-Math.exp(-dt*16))
      }
      const motion=physics.move(pos,velocity,dt,jump&&!game.busy&&!game.placing&&!game.swimming)
      if(motion.jumped)audio.jump()
      if(motion.landed)audio.land()
      wasGrounded=physics.grounded
      jump=false
      // Shorten the boom at solid walls but leave enough room for a full-body view.
      const dist=game.placing?Math.max(zoom,7):zoom
      const angle=game.placing?Math.max(pitch,.71):pitch
      const lookHeight=game.indoors?1.31:game.swimming?min(1.55,zoom*.235):
        min(1.17+zoom*.175,.225*zoom+.81*T.MathUtils.smoothstep(zoom,3.2,7.25))
      pivot.copy(pos);pivot.y+=lookHeight
      if(game.placing){pivot.x-=sin(yaw)*.85;pivot.z-=cos(yaw)*.85}
      offset.set(sin(yaw)*cos(angle),sin(angle),cos(yaw)*cos(angle))
      if(game.indoors){
        const clear=physics.cameraClearance(pivot,offset,dist)
        arm=clear<arm?clear:damp(arm,clear,8,dt)
        // Switch to an eye-level view when a wall leaves no space behind the head.
        player.visible=arm>(player.visible?1.29:1.53)
        camera.position.copy(pivot).addScaledVector(offset,player.visible?arm:.02)
        if(player.visible){
          // Offset the view so the explorer doesn't cover the lever or loot.
          shoulder.set(cos(yaw),0,-sin(yaw))
          const shift=physics.cameraClearance(camera.position,shoulder,min(.77,arm*.23)*min(1,camera.aspect*.82))
          camera.position.addScaledVector(shoulder,shift)
        }
        camera.rotation.set(-angle,yaw,0,'YXZ')
      }else{
        boom.set(pivot,offset);boom.far=dist+.2
        const hit=boom.intersectObject(beacon,true)[0]
        const desired=hit?max(3,hit.distance-.25):dist
        arm=desired<arm?desired:damp(arm,desired,9,dt)
        pivot.y-=max(0,1-arm/zoom)*(lookHeight-1.17)
        camera.position.copy(pivot).addScaledVector(offset,arm)
        const floor=max(.39,ground(camera.position.x,camera.position.z)+.43)
        camera.position.y=max(camera.position.y,floor)
        camera.lookAt(pivot)
      }
      phase+=dt*speed*2.65
      if(!game.swimming&&wasGrounded&&speed>1.4&&Math.floor(phase/Math.PI)!==foot){
        foot=Math.floor(phase/Math.PI);audio.step()
      }
    }
    const speed=flight?0:velocity.length()
    drift+=game.climate.air.wind*dt
    ripple.visible=game.swimming
    rig.position.y=0
    if(ripple.visible){
      const roll=sin(pos.x*.33-pos.z*.68+time*1.7+drift*.4)+.55*sin(-pos.x*.71+pos.z*.25+time*2)
      const surface=roll*(.014+.115*game.climate.air.wind)
      rig.position.y=surface-.627-pos.y
      ripple.position.set(pos.x,surface+.049,pos.z)
      const f=time%1
      ripple.scale.set(1+f,.92+f,1);ripple.material.opacity=.7*(1-f)
    }
    const next=game.busy?loops.Chop:game.swimming?loops.Swim:game.running&&wasGrounded?loops.Run:undefined
    if(next!==current){
      current?.stop()
      current=next
      current?.reset().play()
    }
    dusk=damp(dusk,game.dusk,3.2,dt)
    if(current){
      if(game.busy)current.time=game.stroke*current.getClip().duration
      mixer.update(game.busy?0:dt*(game.swimming?(speed>.2?1:.37):1.21))
      return
    }
    stride=damp(stride,wasGrounded?min(1,speed*.18):0,14,dt)
    const swing=sin(phase)*.92*stride
    ll.rotation.x=wasGrounded?swing:.65
    lr.rotation.x=wasGrounded?-swing:-.38
    al.rotation.x=-swing*.75;ar.rotation.x=swing*.75
    al.rotation.z=wasGrounded?-.04:-1.1;ar.rotation.z=-al.rotation.z
    const rise=.021*sin(time*2.8)+.059*stride*Math.abs(sin(phase))
    body.position.y=baseBody+rise
    al.position.y=baseArm+rise;ar.position.y=baseArm+rise
    body.rotation.x=-.115*stride
    body.rotation.z=.035*cos(phase)*stride
    tail.rotation.y=.22*sin(time*4.5+phase*.2)
    tail.rotation.z=.115*sin(time*5.5)+.2*stride
  }
  const baseBody=body.position.y,baseArm=al.position.y
  return {move,get dusk(){return dusk},get flying(){return flight},get paused(){return panel.open}}
}
