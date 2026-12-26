import './ui/ui.css'
import './ui/survival.css'
import './ui/journal.css'
import {lightDirection} from './world/climate'
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {C,min,max} from './core/geometry'
import {createIsland,tower,ground} from './world/island'
import {makeOcean} from './visuals/ocean'
import {controls} from './core/controls'
import {el} from './ui/hud'
import {Survival} from './game/survival'
import {loadPhysics,Physics} from './core/physics'
import {effects} from './visuals/effects'
import models from '../config/models.json'
import {loadNursery} from './visuals/nursery'

async function main(){
  const canvas=el('game') as HTMLCanvasElement
  const renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const scene=new T.Scene()
  const fog=new T.FogExp2(0xc8eafd,.0127)
  scene.fog=fog
  const camera=new T.PerspectiveCamera(55,1,.07,430)
  let interior=false
  function resize(){
    renderer.setPixelRatio(min(devicePixelRatio,1.65))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=(interior?65:55)+max(0,1-camera.aspect)*18
    camera.updateProjectionMatrix()
  }
  resize();addEventListener('resize',resize)
  const ambient=new T.HemisphereLight(0xfffaff,0xffe6db,1.82)
  const sun=new T.DirectionalLight(0xfff1cc,2.21)
  sun.position.set(-23,35,18)
  sun.castShadow=true
  Object.assign(sun.shadow.camera,{left:-31,right:31,top:32,bottom:-30,near:.5,far:142})
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.021
  sun.shadow.bias=-.00018
  scene.add(sun,sun.target,ambient)
  const loader=new GLTFLoader()
  async function model(key:keyof typeof models){
    const embedded=document.getElementById('model-'+key)?.textContent
    const gltf=embedded
      ? await loader.parseAsync(Uint8Array.from(atob(embedded),c=>c.charCodeAt(0)).buffer,'')
      : await loader.loadAsync(import.meta.env.BASE_URL+models[key].file)
    gltf.scene.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=o.receiveShadow=true})
    if(key!=='grove')scene.add(gltf.scene)
    return gltf
  }
  const assets=Promise.all([model('beacon'),model('traveler'),model('grove'),loadPhysics()])
  const coast=makeOcean(scene)
  const land=createIsland(scene)
  const [{scene:beacon},{scene:scout,animations},grove]=await assets
  loadNursery(grove.scene)
  beacon.position.set(tower[0],ground(...tower),tower[1])
  const lamp=new T.PointLight(0xffac43,0,10,1.65)
  lamp.position.copy(beacon.position).add(new T.Vector3(0,10.25,1.24))
  scene.add(lamp)
  scene.updateMatrixWorld(true)
  const physics=new Physics(land.geo)
  // Cut away only surfaces that pass between the explorer and the camera.
  // Shadows keep their original silhouettes. Flying disables the cutaway.
  const focus={value:new T.Vector4()}
  function fade(root:T.Object3D){
    root.traverse(o=>{
      if(!(o instanceof T.Mesh)||o.userData.campFX)return
      o.material.onBeforeCompile=(s:T.WebGLProgramParametersWithUniforms)=>{
        s.uniforms.focus=focus
        s.vertexShader='varying vec3 surface;\n'+s.vertexShader.replace('#include <project_vertex>',
          '#include <project_vertex>\n surface=(modelMatrix*vec4(transformed,1.)).xyz;')
        s.fragmentShader='uniform vec4 focus; varying vec3 surface;\n'+s.fragmentShader.replace('#include <clipping_planes_fragment>',`
          #include <clipping_planes_fragment>
          if (focus.w>0.5) {
            vec3 gaze=focus.xyz-cameraPosition;
            vec3 delta=surface-cameraPosition;
            float f=dot(gaze,delta)/max(.001,dot(gaze,gaze));
            if(f<.976){
              float radius=mix(2.15,1.04,smoothstep(.13,1.,f));
              float fade=smoothstep(.8*radius,1.18*radius,length(delta-gaze*f));
              float dither=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
              if (fade<=dither) discard;
            }
          }
        `)
      }
    })
  }
  for(const root of [beacon,...land.scenery])fade(root)
  const game=new Survival(scene,scout,physics,fade)
  const control=controls(camera,scout,beacon,game,animations)
  const pickups=effects(scene,game.s.stars,n=>game.reward(n))
  const eveningColor=C(0xf79554),mist=C(0xe49c92),sky=C(0xb0bafd),bounce=C(0xf0abab)
  let before=performance.now(),t=0,night=game.night
  const moon=C(0x9bbbff),midnight=C(0x364d75)
  const direction=new T.Vector3(),center=new T.Vector3(20,5,-3)
  const overcast=C(0xa5becf),greyNight=C(0x344764),haze=C(0xa5becf),wet=C(0x849cac)
  function frame(now:number){
    const dt=min(.0667,max(.0001,(now-before)*.001));before=now
    if(control.paused||document.hidden){
      game.audio.setWeather(0,0,0)
      return
    }
    t+=dt
    control.move(dt,t)
    game.tick(dt,t)
    focus.value.set(scout.position.x,scout.position.y+1,scout.position.z,control.flying?0:1)
    const dusk=control.dusk
    night=T.MathUtils.damp(night,game.night,3.2,dt)
    const w=game.climate.air
    if(interior!==game.indoors){
      interior=game.indoors
      resize()
    }
    const shade=night+(1-night)*(.32*w.cloud+.24*w.rain+.12*w.mist)
    game.trip.render(t,dt,shade,camera,control.flying||el('hud').hidden)
    if(game.trip.current){
      const bleed=game.s.inside==='mine'?0:.2
      game.audio.setWeather(w.rain*bleed,w.wind*bleed,w.storm*bleed)
      renderer.render(game.trip.current.scene,camera)
      el('loading').hidden=true
      return
    }
    game.audio.setWeather(w.rain,w.wind,w.storm)
    lightDirection(game.s.minute,direction)
    sun.color.set(0xfff1cc).lerp(eveningColor,dusk).lerp(moon,night).lerp(overcast,w.cloud*.55)
    sun.intensity=(2.36-1.14*night)*(1-.7*w.cloud-.21*w.rain)*(.82+.22*direction.y)*T.MathUtils.smoothstep(direction.y,.025,.165)
    // Widen the shadow frustum and thin the fair-weather haze for aerial surveys.
    const aerial=control.flying?T.MathUtils.smoothstep(camera.position.y,19,62):0
    sun.target.position.copy(scout.position).lerp(center,aerial)
    sun.position.copy(sun.target.position).addScaledVector(direction,65+6*aerial)
    const shadowScale=1/(1+1.26*aerial)
    if(sun.shadow.camera.zoom!==shadowScale){
      sun.shadow.camera.zoom=shadowScale
      sun.shadow.camera.updateProjectionMatrix()
    }
    ambient.color.set(0xeffbff).lerp(sky,dusk).lerp(overcast,w.cloud*.31)
    ambient.groundColor.set(0xffdecc).lerp(bounce,dusk).lerp(overcast,w.cloud*.52)
    ambient.intensity=2.02-dusk*.42-.63*night+.19*w.cloud-.56*w.rain
    haze.copy(overcast).lerp(greyNight,night)
    fog.density=.0118-.008*aerial+.039*w.mist+.005*w.rain
    fog.color.set(0xb4e5ff).lerp(mist,dusk).lerp(midnight,night)
      .lerp(haze,Math.min(.83,w.mist+.26*w.cloud))
    lamp.intensity=dusk*16+5*w.mist
    land.meadow.material.color.set(0xffffff).lerp(wet,w.rain*.59)
    land.update(t,w.wind)
    coast(t,dusk,night,w,camera,direction)
    pickups(t,dt,scout.position,dusk,control.flying)
    renderer.render(scene,camera)
    el('loading').hidden=true
  }
  frame(before)
  renderer.setAnimationLoop(frame)
}
main().catch(e=>{
  console.error(e)
  el('loading').textContent='场景启动失败，请使用 Play.cmd 并开启浏览器硬件加速。'+e.message
})
