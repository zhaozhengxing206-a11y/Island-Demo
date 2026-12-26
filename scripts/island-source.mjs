import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {createCanvas,loadImage} from '@napi-rs/canvas'
import {readFileSync,writeFileSync,mkdirSync,existsSync,renameSync} from 'node:fs'
import {gzipSync} from 'node:zlib'
import {dirname} from 'node:path'
import {createIsland,obstacles} from '../src/world/island'
import {makeOcean,skySource} from '../src/visuals/ocean'
import {makeStar} from '../src/visuals/effects'
import {resources} from '../src/world/resources'
import {ground,radius,travelRadius,tower,zones,zoneAt} from '../src/world/terrain'
import {plans,furniture,names,desc} from '../src/game/store'
import {places} from '../src/world/discovery'
import {millRoom} from '../src/rooms/millRoom'
import {mineRoom} from '../src/rooms/mineRoom'
import {homeRoom} from '../src/rooms/homeRoom'
import {wreckRoom} from '../src/rooms/wreckRoom'
import {campArt} from '../src/visuals/campArt'
import {forageArt,stumpArt,toolArt,dropArt} from '../src/visuals/forageArt'
import {beachArt} from '../src/visuals/beachArt'
import {ridgeBlocks} from '../src/visuals/ridge'
import {icon} from '../src/ui/icons'
import {chartIcon} from '../src/ui/chartIcons'

const table=name=>JSON.parse(readFileSync('config/'+name+'.json','utf8'))
const pi=Math.PI,tau=pi*2
const sample=fn=>Array.from({length:2048},(_,i)=>fn(i*tau/2048))
const position=o=>o.position.toArray(),turn=o=>o.quaternion.toArray(),size=o=>o.scale.toArray()
const snapshot=o=>({p:position(o),q:turn(o),s:size(o),hide:!o.visible||o.geometry?.drawRange.count===0,
  power:o.intensity??0,tint:(o.material?.color??o.color??new T.Color()).toArray(),unlit:!!o.material?.isMeshBasicMaterial})
function pose(scene){
  const state=new Map()
  scene.traverse(n=>state.set(n,snapshot(n)))
  return state
}
const changed=(a,b)=>JSON.stringify(a)!==JSON.stringify(b)
function colliders(){
  const boxes=ridgeBlocks.map(([x,y,z,...dims])=>[9+x,ground(9,-46)+y,-46+z,...dims])
  const box=(x,z,w,h,d)=>boxes.push([x,ground(x,z)+(h-.42)/2,z,w,h+.42,d])
  box(8.7,-15,4.59,4.2,4.08)
  box(43,6.1,1.64,.286,.535)
  for(const [x,z] of [[5,-13.378],[8.7,-13]]){
    box(x,z+.31,1.65,.154,1)
    box(x,z+.165,1.46,.283,.72)
  }
  return {boxes,posts:obstacles.map(o=>({...o,y:ground(o.x,o.z)}))}
}

// Little-endian gzip. Unity's WindrestImporter reads the header and creates
// native meshes, materials, animation clips and a prefab for each art object.
function model(name,root,clips=[],states=null){
  const nodes=[],blobs=[]
  let points=0,triangles=0
  function visit(o,parent){
    if(o.isSprite||o.isPoints||o.isLine||o.isLight&&!o.isPointLight||o.isMesh&&o.material.isShaderMaterial&&o.name!=='HoldWater')return
    const key=o.name||'Part'+nodes.length
    const rest=states?.[0].get(o)??snapshot(o)
    const data={name:key,parent,rest}
    if(states){
      const on=states[1].get(o),open=states[2].get(o)
      if(changed(rest,on)&&!['Drive','Millstone','Pinion'].includes(key))data.on=on
      if(changed(on,open)&&!['Drive','Millstone','Pinion'].includes(key))data.open=open
    }
    if(o.isPointLight)data.range=o.distance||8
    const id=nodes.push(data)-1
    if(o.isMesh){
      const g=o.geometry,m=o.material
      if(!g.getAttribute('normal'))g.computeVertexNormals()
      const {position:p,normal:n,color:c,uv}=g.attributes
      if(!p.count)return
      const idx=g.index
      const count=idx?.count??p.count
      if(count%3)throw Error('Invalid geometry '+name)
      const bytes=Buffer.alloc(p.count*36+count*4)
      for(let i=0;i<p.count;i++){
        const k=i*36
        bytes.writeFloatLE(p.getX(i),k)
        bytes.writeFloatLE(p.getY(i),k+4)
        bytes.writeFloatLE(-p.getZ(i),k+8)
        bytes.writeFloatLE(n.getX(i),k+12)
        bytes.writeFloatLE(n.getY(i),k+16)
        bytes.writeFloatLE(-n.getZ(i),k+20)
        const rgb=(v)=>Math.round(255*T.MathUtils.clamp(
          (v<.0031308?v*12.92:1.055*v**(1/2.4)-.055),0,1))
        bytes[k+24]=c?rgb(c.getX(i)):255
        bytes[k+25]=c?rgb(c.getY(i)):255
        bytes[k+26]=c?rgb(c.getZ(i)):255
        bytes[k+27]=255
        bytes.writeFloatLE(uv?.getX(i)??0,k+28)
        bytes.writeFloatLE(uv?.getY(i)??0,k+32)
      }
      const get=i=>idx?idx.getX(i):i
      for(let i=0;i<count;i+=3){
        const k=p.count*36+i*4
        bytes.writeUInt32LE(get(i),k);bytes.writeUInt32LE(get(i+2),k+4);bytes.writeUInt32LE(get(i+1),k+8)
      }
      blobs.push(bytes)
      points+=p.count;triangles+=count/3
      const emission=m.emissive?.clone().multiplyScalar(m.emissiveIntensity).toArray()??[0,0,0]
      Object.assign(data,{points:p.count,count,cast:o.castShadow,emission,
        alpha:m.transparent?m.opacity:1,side:m.side,glow:m.blending===T.AdditiveBlending})
    }
    for(const child of o.children)visit(child,id)
  }
  visit(root,-1)
  const actions=clips.map(c=>({name:c.name,duration:c.duration,tracks:c.tracks.map(t=>{
    const [joint,attr]=t.name.split('.')
    return {joint,attr,times:Array.from(t.times),values:Array.from(t.values)}
  })}))
  const json=Buffer.from(JSON.stringify({name,nodes,actions}))
  const prefix=Buffer.alloc(8)
  prefix.write('WRI1');prefix.writeInt32LE(json.length,4)
  const payload=gzipSync(Buffer.concat([prefix,json,...blobs]),{level:5})
  if(!points)throw Error('Empty artwork '+name)
  return {payload,points,triangles,nodes:nodes.length}
}

function drawMap(world){
  const canvas=createCanvas(1024,1024)
  const g=canvas.getContext('2d')
  g.scale(8,8);g.translate(44,65)
  g.fillStyle='#328da0';g.fillRect(-44,-65,128,128)
  g.beginPath()
  for(let i=0;i<720;i++){
    const a=tau*i/720
    g.lineTo(5+Math.cos(a)*radius(a),Math.sin(a)*radius(a))
  }
  g.closePath()
  for(const [w,c] of [[4,'#51b8bb'],[2,'#a6dfcb'],[1,'#f4d790']]){
    g.lineWidth=w;g.strokeStyle=c;g.stroke()
  }
  g.clip()
  for(let i=-44;i<84;i+=.5)for(let j=-65;j<63;j+=.5){
    g.fillStyle={cape:'#8eca73',ridge:'#aba589',meadow:'#c6ce67',pines:'#4d9d6a',cove:'#f4d18c'}[zoneAt(i,j)]
    g.fillRect(i,j,.53,.53)
    g.fillStyle='rgba(11,70,54,'+Math.max(0,ground(i,j)*.015)+')'
    g.fillRect(i,j,.53,.53)
  }
  g.lineJoin='round';g.lineCap='round'
  for(const route of [[[0,19],[0,12],[2.3,6],[3,-2],[5,-11],[5,-14]],...world.trails]){
    g.beginPath()
    for(const [x,z] of route)g.lineTo(x,z)
    g.strokeStyle='#946939';g.lineWidth=1.06;g.stroke()
    g.strokeStyle='#ffe4a8';g.lineWidth=.75;g.stroke()
  }
  return canvas.toBuffer('image/png')
}

export async function bake(project){
  const path=project+'/Assets/Windrest/Resources/Port'
  const pending=new Map(),stats=[]
  // Both engines share the same colour ramps, foam bands, cloud noise and sun.
  function hlsl(source){
    return source.replace(/varying .*?;|uniform .*?;/g,'')
      .replace(/\bvec([234])\b/g,'float$1').replace(/\bmix\(/g,'lerp(')
      .replace(/\bfract\(/g,'frac(').replace(/\batan\(/g,'atan2(')
      .replace(/texture2D/g,'tex2D').replace(/\bhash\b/g,'wrHash')
      .replace(/\bvalue\b/g,'wrNoise').replace(/cameraPosition/g,'wrEye')
      .replace(/gl_FragColor=float4\(c,1\.\);/g,'return float4(SRGBToLinear(max(c,0)),1);')
      .replace(/\bpoint\b/g,'wrPoint').replace(/[ \t]+$/gm,'')
  }
  const {noise,atmosphere,waves}=skySource
  let source='// Generated from src/visuals/ocean.ts by npm run sync:unity\n'+hlsl(noise)
  for(const [id,code] of [['Sea',waves],['Sky',atmosphere]])
    source+=hlsl(code.slice(noise.length)).replace('void main()', 'float4 wr'+id+'(float3 world)')
  pending.set('../../Shaders/SkyWater.hlsl',Buffer.from(source+'\n'))
  function add(key,root,clips=[],states=null){
    const {payload,...entry}=model(key,root,clips,states)
    pending.set(key+'.isle',payload);stats.push({key,...entry})
  }
  const loader=new GLTFLoader()
  for(const [key,asset] of Object.entries(table('models'))){
    const bytes=readFileSync('public/'+asset.file)
    const {scene,animations}=await loader.parseAsync(new Uint8Array(bytes).buffer,'')
    scene.traverse(o=>{if(o.isMesh)o.castShadow=o.receiveShadow=true})
    for(const name of asset.requiredNodes)if(!scene.getObjectByName(name))throw Error('Missing '+name)
    if(key==='grove'){
      for(const name of asset.requiredNodes)add(name,scene.getObjectByName(name))
    }else{
      if(key==='traveler'&&['Swim','Run','Chop'].some(name=>!animations.some(a=>a.name===name)))
        throw Error('Traveler motion missing')
      add(key,scene,animations)
    }
  }
  const map=new T.Scene()
  const land=createIsland(map)
  land.meadow.name='Meadow'
  map.children.at(-2).name='Grass'
  map.children.at(-1).name='Flowers'
  pending.set('Meadow.png',land.meadow.material.map.image.toBuffer('image/png'))
  add('Island',map)
  const bg=new T.Scene()
  const tick=makeOcean(bg)
  tick(0,0,0,table('climate').conditions.clear,new T.PerspectiveCamera(),new T.Vector3())
  // Unity assigns prefab child identifiers from their hierarchy paths.
  // Each boat needs its own stable path when the ocean is exported again.
  let serial=0
  bg.traverse(o=>{if(o.name==='Dinghy')o.name='Dinghy-'+(++serial)})
  add('Horizon',bg)
  const rooms={}
  for(const [id,make] of Object.entries({mill:millRoom,mine:mineRoom,wreck:wreckRoom,home:homeRoom})){
    const {scene,spawn,spots,blocks,gates,update}=make()
    // Capture lever- and lid-driven transforms separately, including gate visibility.
    const states=[[false,false],[true,false],[true,true]].map(([active,open])=>{
      update(0,8,active,open,0);return pose(scene)
    })
    add('Room-'+id,scene,[],states)
    rooms[id]={...places[id],spawn,spots,blocks,gates:gates??[]}
  }
  const samples=new Map()
  const sites=resources.map((site,i)=>{
    const {kind,tree}=site
    const seed=1717+i*31
    const art=tree??(kind+'-'+i%6)
    if(!tree&&!samples.has(art)){
      const object=['log','pebble','stone'].includes(kind)?beachArt(kind,1,seed):forageArt(kind,1,seed)
      add(art,object);samples.set(art,true)
    }
    return {...site,art,y:ground(site.x,site.z),spin:tree?seed*2.39996%tau:0}
  })
  for(const key of ['pine','oak','ore','berry'])add('Spent-'+key,stumpArt(key,1))
  for(const key of Object.keys(plans))add('Camp-'+key,campArt(key))
  for(const key of ['axe','pick','hammer'])add('Tool-'+key,toolArt(key))
  for(const key of ['wood','berry','ore','stone'])add('Drop-'+key,dropArt(key))
  add('Star',new T.Mesh(makeStar(),new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
  const world=table('world')
  const meta={...world,...table('buildings'),...colliders(),rooms,sites,plans,names,desc,zones,furniture,
    tower:[tower[0],ground(...tower),tower[1]],climate:table('climate'),
    radii:sample(radius),limits:sample(travelRadius)}
  pending.set('Atlas.png',drawMap(world))
  pending.set('World.json',Buffer.from(JSON.stringify(meta)))
  async function paint(name,svg){
    const canvas=createCanvas(128,128),ctx=canvas.getContext('2d')
    ctx.drawImage(await loadImage(Buffer.from(svg)),0,0,128,128)
    pending.set('Icons/'+name+'.png',canvas.toBuffer('image/png'))
  }
  for(const name of [...Object.keys(names),...Object.keys(plans),'bag','hammer','heart','food','energy','star','hand','sun','moon'])
    await paint(name,icon(name,128))
  for(const name of [...zones,'map','pin','clear','cloudy','rain','fog','storm'])await paint(name,chartIcon(name,128))
  await paint('mark',readFileSync('public/mark.svg','utf8'))
  const outline=shapes=>'<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 24 24" fill="none" stroke="white" stroke-width="1.95" stroke-linejoin="round" stroke-linecap="round">'+shapes+'</svg>'
  const speaker='<path d="M3 9h4l5-4v14l-5-4H3z"/>'
  await paint('sound',outline(speaker+'<path d="M16 8.6a5 5 0 0 1 0 6.8M19 5.7a9 9 0 0 1 0 12.6"/>'))
  await paint('silent',outline(speaker+'<path d="m16 10 5 5m0-5-5 5"/>'))
  await paint('help',outline('<path stroke-width="2.6" d="M7.7 7.8a4.4 4.4 0 1 1 6.4 4.1c-1.4.7-2.1 1.3-2.1 3"/><circle cx="12" cy="19.3" r=".7" fill="white"/>'))
  await paint('flight',outline('<path d="m2 10 20-8-8 20-3-9-9-3Zm9 3L22 2"/>'))
  await paint('walker',outline('<circle cx="14" cy="4" r="2"/><path d="m5 13 3-4 5-1 3 4h4M13 8l-2 7-6 6m6-6 4 1 2 6"/>'))
  await paint('north',outline('<path fill="#e84529" d="M12 2 21 21 12 17 3 21Z"/>'))
  let changes=0
  for(const [filename,bytes] of pending){
    const file=path+'/'+filename
    if(existsSync(file)&&readFileSync(file).equals(bytes))continue
    mkdirSync(dirname(file),{recursive:true})
    const stage=file+'.stage~'
    writeFileSync(stage,bytes);renameSync(stage,file)
    changes++
  }
  console.log('Windrest · '+changes+'/'+pending.size+' files updated · '+sites.length+' sites · '+stats.length+' models · '+
    stats.reduce((n,s)=>n+s.triangles,0)+' triangles · '+Math.round([...pending.values()].reduce((n,b)=>n+b.length,0)/1024)+' KiB')
}
