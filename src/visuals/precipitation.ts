import * as T from 'three'
import {rng} from '../core/geometry'
import {ground,edge} from '../world/terrain'

export type Weather = {cloud:number,rain:number,wind:number,storm:number,mist:number}

// World-space streaks repeat in a box around the eye. Moving the camera only
// recycles drops at the far side, so turning doesn't rotate the rain.
const streaks=`
  attribute vec4 seed;
  uniform float time, travel, wind, rain;
  varying float alpha;
  varying vec2 v;
  void main(){
    const vec3 box=vec3(33.,23.,33.);
    vec3 drift=vec3(5.6*travel,-time*(12.+seed.w*5.),-2.9*travel);
    vec3 p=mod(seed.xyz*box+drift-cameraPosition+box*.5,box)-box*.5;
    float dist=length(p);
    float lengthScale=(.17+.28*seed.w)*(.78+rain*.4);
    vec3 trace=vec3(-.38*wind,1.,.196*wind)*lengthScale;
    vec3 up=mat3(viewMatrix)*trace;
    vec3 eye=mat3(viewMatrix)*p;
    vec2 across=vec2(up.y,-up.x)/max(length(up.xy),.001);
    eye+=up*position.y*.5;
    eye.xy+=across*(.005+.00084*dist)*position.x;
    gl_Position=projectionMatrix*vec4(eye,1.);
    v=position.xy;
    float fade=smoothstep(1.8,4.,dist)*(1.-smoothstep(10.,16.,dist));
    alpha=fade*(.20+.34*seed.w)*sqrt(rain);
  }`
const streakColor=`
  varying float alpha;
  varying vec2 v;
  uniform float night;
  void main(){
    float a=alpha*(1.-abs(v.x)*.84)*(.61-.38*v.y);
    gl_FragColor=vec4(mix(vec3(.87,.96,1.),vec3(.66,.84,1.),night),a);
  }`
const impacts=`
  attribute vec4 origin;
  attribute vec2 slope;
  uniform float time,rain;
  varying vec2 v;
  varying float phase,alpha,spray;
  void main(){
    phase=fract(time*(1.65+origin.w*.76)+origin.w*92.);
    spray=abs(position.z);
    float radius=(.09+.135*origin.w)*(.75+rain*.25);
    vec2 delta=position.xy*radius;
    vec3 p=origin.xyz+vec3(delta.x,dot(slope,delta),delta.y);
    if(spray>.5){
      float age=min(1.,phase*2.6);
      float arc=age*(1.-age)*4.;
      float angle=origin.w*51.+position.z*.47;
      vec2 hop=vec2(cos(angle),sin(angle))*position.z*age*radius;
      p=origin.xyz+vec3(hop.x,dot(slope,hop)+arc*radius*.68,hop.y);
      p.xz+=position.x*vec2(viewMatrix[0][0],viewMatrix[2][0])*.016*arc;
      p.y+=position.y*.028*arc;
    }
    alpha=rain*(1.-smoothstep(10.,16.,length(cameraPosition-p)));
    v=position.xy;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }`
const splashColor=`
  varying vec2 v;
  varying float phase,alpha,spray;
  uniform float night;
  void main(){
    float r=length(v);
    float pulse=(1.-smoothstep(.017,.133,abs(r-.08-.76*phase)))*(1.-phase);
    float center=(1.-smoothstep(.05,.38,r))*(1.-smoothstep(.05,.24,phase));
    float wet=(1.-smoothstep(.35,.92,r))*.15;
    vec3 sparkle=mix(vec3(.88,.99,1.),vec3(.48,.74,1.),night);
    if(spray>.5){
      gl_FragColor=vec4(sparkle,.69*alpha*(1.-smoothstep(.4,1.,r)));
      return;
    }
    vec3 c=mix(vec3(.11,.26,.35),sparkle,smoothstep(.015,.35,pulse+center));
    gl_FragColor=vec4(c,alpha*(wet+.54*pulse+.2*center));
  }`

export function precipitation(scene:T.Scene){
  const rand=rng(65023)
  const uniforms={time:{value:0},travel:{value:0},rain:{value:0},night:{value:0},wind:{value:0}}
  function sprites(vertexShader:string,fragmentShader:string,layers=[0]){
    const geometry=new T.InstancedBufferGeometry()
    const points=layers.flatMap(z=>[-1,-1,z,1,-1,z,1,1,z,-1,1,z])
    geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
    geometry.setIndex(layers.flatMap((_,k)=>[0,1,2,0,2,3].map(i=>i+4*k)))
    const mat=new T.ShaderMaterial({vertexShader,fragmentShader,uniforms,transparent:true,
      side:T.DoubleSide,depthWrite:false,forceSinglePass:true})
    const mesh=new T.Mesh(geometry,mat)
    mesh.frustumCulled=false
    mesh.visible=false
    scene.add(mesh)
    return mesh
  }
  const drops=sprites(streaks,streakColor),splash=sprites(impacts,splashColor,[0,1,-1])
  drops.renderOrder=8
  const count=3500
  drops.geometry.setAttribute('seed',new T.InstancedBufferAttribute(Float32Array.from({length:4*count},rand),4))
  // A toroidal ground grid updates only the rows exposed by camera travel.
  const n=27, span=1.12
  const points=new T.InstancedBufferAttribute(new Float32Array(n*n*4),4).setUsage(T.DynamicDrawUsage)
  const slopes=new T.InstancedBufferAttribute(new Float32Array(n*n*2),2).setUsage(T.DynamicDrawUsage)
  splash.geometry.setAttribute('origin',points)
  splash.geometry.setAttribute('slope',slopes)
  splash.geometry.instanceCount=n*n
  let lastX=Infinity,lastZ=Infinity
  function updateGround(cx:number,cz:number){
    const left=Math.floor(cx/span)-13, back=Math.floor(cz/span)-13
    if(left===lastX&&back===lastZ)return
    for(let ix=left;ix<left+n;ix++)for(let iz=back;iz<back+n;iz++){
      if(ix>=lastX&&ix<lastX+n&&iz>=lastZ&&iz<lastZ+n)continue
      const i=((ix%n+n)%n)*n+(iz%n+n)%n
      const x=(ix+rand())*span,z=(iz+rand())*span
      const land=edge(x,z)<1,y=land?ground(x,z):0
      points.setXYZW(i,x,y+(land?.042:.029),z,rand())
      slopes.setXY(i,land?(ground(x+.12,z)-y)/.12:0,land?(ground(x,z+.12)-y)/.12:0)
    }
    lastX=left;lastZ=back
    points.needsUpdate=slopes.needsUpdate=true
  }
  return (time:number,travel:number,night:number,w:Weather,eye:T.Vector3)=>{
    drops.visible=w.rain>.002
    splash.visible=drops.visible&&eye.y<23
    if(!drops.visible)return
    uniforms.time.value=time;uniforms.travel.value=travel
    uniforms.night.value=night;uniforms.wind.value=w.wind;uniforms.rain.value=w.rain
    drops.geometry.instanceCount=Math.ceil(count*(.27+.73*w.rain))
    if(splash.visible)updateGround(eye.x,eye.z)
  }
}
