import * as T from 'three'
import {V,C,cos,sin,tau,Batch,rng} from '../core/geometry'
import {radius,edge,ground} from '../world/terrain'
import {precipitation,type Weather} from './precipitation'

const pass=`
  varying vec3 world;
  void main() {
    world=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`
const swell=`
  varying vec3 world;
  uniform float time,wind,travel;
  void main(){
    world=(modelMatrix*vec4(position,1.)).xyz;
    float roll=sin(dot(world.xz,vec2(.33,-.68))+time*1.7+travel*.4);
    roll+=.55*sin(dot(world.xz,vec2(-.71,.25))+time*2.);
    world.y+=roll*(.014+wind*.115)*(1.-smoothstep(83.,129.,length(world.xz)));
    gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
  }`
const noise=`
  varying vec3 world;
  uniform float time, dusk, night, cloud, rain, mist, wind, travel, thunder;
  uniform vec3 lightDir, haze;
  float hash(vec2 p) {
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.103,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
  }
  float value(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),
               mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
  }`
const atmosphere=noise+`
  void main(){
    vec3 v=normalize(world-cameraPosition);
    float h=max(0.,v.y);
    vec3 horizon=mix(vec3(.84,.966,1.),vec3(1.,.67,.45),dusk);
    vec3 high=mix(vec3(.095,.55,.93),vec3(.19,.19,.53),dusk);
    vec3 mid=mix(vec3(.28,.777,1.),vec3(.93,.51,.59),dusk);
    vec3 c=mix(horizon,mid,smoothstep(-.03,.25,h));
    c=mix(c,high,pow(smoothstep(.09,.76,h),.66));
    float gap=length(v-lightDir);
    float visible=smoothstep(.024,.145,lightDir.y);
    c+=vec3(.52,.34,.13)*exp(-gap*5.)*visible;
    c=mix(c,vec3(1.,1.,.85),(1.-smoothstep(.048,.053,gap))*visible);
    vec3 evening=mix(vec3(.25,.39,.55),vec3(.043,.079,.236),smoothstep(-.07,.42,h));
    if(night>.001){
      vec2 grid=v.xz/(1.+h)*95.;
      float seed=hash(floor(grid));
      evening+=step(.925,seed)*(1.-smoothstep(.016,.09,length(fract(grid)-.5)))*
        smoothstep(.02,.23,h)*(.58+.26*sin(time*2.+seed*227.));
    }
    evening+=vec3(.31,.46,.54)*exp(-gap*14.)*visible;
    evening=mix(evening,vec3(.97,1.,.89),(1.-smoothstep(.041,.044,gap))*visible);
    c=mix(c,evening,night);
    if(cloud>.001||rain>.001){
      // Planar high clouds and a faster, darker layer below the cumulus.
      vec2 p=v.xz/(.21+h)*2.56-vec2(.035,-.017)*travel;
      float a=value(p)*.59+value(p*2.19+7.)*.28+value(p*5.48)*.13;
      float cover=max(cloud,rain);
      float veil=smoothstep(.72-.56*cover,.89-.54*cover,a)*smoothstep(0.,.22,cover);
      float silver=smoothstep(.17,.52,a)*exp(-gap*3.5);
      vec3 grey=mix(vec3(.71,.825,.91),vec3(.17,.23,.36),night);
      vec3 billow=grey*(1.35-.41*a-.31*rain)+silver*.20;
      c=mix(c,billow,min(1.,veil+.32*rain));
      c=mix(c,grey*.68,(.18+.21*value(p*3.1-.068*travel))*rain);
    }
    c=mix(c,haze,mist*(1.-smoothstep(.02,.56,h))*.91);
    c+=vec3(.12,.145,.18)*thunder*(.26+.74*max(0.,dot(v,normalize(vec3(.66,.18,-1.)))));
    gl_FragColor=vec4(c,1.);
  }`
const waves=noise+`
  uniform sampler2D shoreline;
  void main(){
    vec2 p=world.xz;
    vec2 q=p-vec2(5.,0.);
    vec2 coast=texture2D(shoreline,vec2(atan(q.y,q.x+.00001)/6.2831853,.5)).rg;
    float beach=(length(q)-dot(coast,vec2(255.,1.)))/18.;
    float dist=length(world-cameraPosition);
    float f=value(p*.35+vec2(-.16*travel,.18*time));
    float surf=beach+f*.055+(.016+.019*wind)*sin(p.x+2.*time);
    float t=time*.4+travel*.53;
    float chop=value(p*vec2(.28,1.85)+vec2(t,t*.48)+f);
    float wave=value(p*vec2(.83,4.9)+vec2(t,-t*.6));
    float shallows=1.-smoothstep(.06,1.3,surf+chop*.1);
    vec3 c=mix(vec3(.035,.52,.79),vec3(.07,.825,.84),shallows);
    c=mix(c,vec3(.32,.95,.852),1.-smoothstep(.12,.47,surf));
    c+=.09*chop+.04*f+.07*smoothstep(.73,.76,chop);
    c=mix(c,c*vec3(.85,.55,.84)+vec3(.18,.09,.13),dusk);
    vec3 ray=normalize(world-cameraPosition);
    vec2 glitter=vec2(chop-.5,wave-.5)*(.23+.18*wind);
    vec3 reflected=reflect(ray,normalize(vec3(glitter.x,1.,glitter.y)));
    float reflection=max(dot(reflected,lightDir),0.);
    float strength=(1.-cloud*.63)*(1.-rain*.92)*smoothstep(.024,.145,lightDir.y);
    float glint=(pow(reflection,20.)*.48+pow(reflection,134.)*.96)*strength;
    c+=vec3(1.,.69,.36)*glint*(.62+.48*dusk);
    float foam=smoothstep(.79-.12*wind,.83-.1*wind,wave)*smoothstep(.42,.7,chop)
      *(1.-smoothstep(54.,123.,dist));
    // The southern beach slopes under the sea before the modelled cliff rim.
    // Break the surf into short crests and leave the swimming area readable.
    float inlet=smoothstep(36.,43.,p.y)*smoothstep(1.,8.,p.x)*(1.-smoothstep(32.,39.,p.x));
    float swash=surf+inlet*.053+.014*wave;
    float lace=wave*.55+chop*.45;
    foam+=(1.-smoothstep(.026,.079,swash))*(.19+.64*smoothstep(.24,.71,lace));
    foam+=(1.-smoothstep(.004,.016,abs(swash-.077)))*(.26+.61*chop);
    foam+=(1.-smoothstep(.003,.013,abs(swash-.22)))*smoothstep(.22,.61,lace);
    c=mix(c,vec3(1.,.995,.94),min(foam,1.));
    c=mix(c,mix(vec3(.56,.84,.97),vec3(.91,.59,.55),dusk),smoothstep(46.,176.,dist));
    vec3 midnight=vec3(.023,.137,.266)+vec3(.01,.18,.18)*shallows+.043*chop;
    midnight+=vec3(.36,.57,.66)*glint+.42*min(1.,foam);
    c=mix(c,mix(midnight,vec3(.19,.33,.48),smoothstep(49.,167.,dist)),night);
    c=mix(c,c*vec3(.45,.58,.67)+vec3(.077,.072,.084),cloud*.42+rain*.51);
    c+=vec3(.045,.065,.098)*thunder;
    c=mix(c,haze,max(mist*smoothstep(6.,68.,dist),smoothstep(164.,394.,dist)));
    gl_FragColor=vec4(c,1.);
  }`

// The offline Unity bake translates these two small fragment programs to HLSL.
export const skySource={noise,atmosphere,waves}
// Pack whole metres and the fractional part in RG. Linear interpolation
// remains continuous through both byte carries and the seam at angle zero.
function coastMap(){
  const n=1024,data=new Uint8Array(n*4)
  for(let i=0;i<n;i++){
    const r=radius(((i+.5)/n-(i>=n/2?1:0))*tau)
    data[i*4]=Math.floor(r)
    data[i*4+1]=Math.round((r-Math.floor(r))*255)
    data[i*4+3]=255
  }
  const tex=new T.DataTexture(data,n,1,T.RGBAFormat,T.UnsignedByteType)
  tex.magFilter=tex.minFilter=T.LinearFilter
  tex.wrapS=T.RepeatWrapping
  tex.needsUpdate=true
  return tex
}

// Retain metre-scale swell over navigable water and use a handful of much
// wider strips out to the far plane, even from the limits of free flight.
function waterGrid(){
  const g=new T.PlaneGeometry(152,152,152,152)
  const p=g.getAttribute('position')
  const stretch=(x:number)=>{
    const d=Math.abs(x),off=Math.max(0,d-65)
    return Math.sign(x)*(d*1.85+.309*off**3)
  }
  for(let i=0;i<p.count;i++)p.setXY(i,stretch(p.getX(i)),stretch(p.getY(i)))
  return g
}
export function makeOcean(scene:T.Scene){
  const rand=rng(996)
  const uniforms={dusk:{value:0},time:{value:0},night:{value:0},
    wind:{value:0},rain:{value:0},cloud:{value:0},mist:{value:0},travel:{value:0},thunder:{value:0},
    shoreline:{value:coastMap()},lightDir:{value:new V()},haze:{value:C(0xb4e5ff)}}
  const sky=new T.Mesh(new T.SphereGeometry(305,34,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,vertexShader:pass,fragmentShader:atmosphere,uniforms
  }))
  sky.renderOrder=-5
  scene.add(sky)
  const sea=new T.Mesh(waterGrid(),new T.ShaderMaterial({
    vertexShader:swell,fragmentShader:waves,uniforms
  }))
  sea.rotation.x=-Math.PI/2
  scene.add(sea)
  const clouds=new Batch(),far=new Batch()
  for(let j=0;j<34;j++){
    const a=j*2.4,r=107+rand()*48,y=7+rand()**2*30,s=3+rand()*6
    const col=C('#fffefa')
    for(let k=0;k<10;k++){
      const dx=(k-5)*s*.53,z=cos(a)*r-sin(a)*dx,x=sin(a)*r+cos(a)*dx
      const m=.33+.77*rand()*(1-Math.abs(k-5)*.145)
      clouds.rock(x,y+s*m*.42,z,s*(.69+m*.45),s*m,s*(.65+m*.32),col,m>.63?1:0,a+rand()*.28,.08)
    }
  }
  const cloudMat=new T.MeshLambertMaterial({vertexColors:true,fog:false,emissive:0x8098ae})
  const vapor=clouds.mesh(scene,false,cloudMat)
  vapor.name='Clouds'
  vapor.receiveShadow=false
  const backdrop=[[-44,-56,10],[-58,-49,6],[-25,-46,3.3],[-15,-81,7],[24,-53,7],
    [51,-42,13],[56,-32,6],[47,10,5],[61,55,21],[7,64,8],[-35,56,11],[-48,26,4],[-67,-2,13]]
  // Push headlands and boats away from all nearby promontories, preserving
  // the original bearings as seen from the island.
  function offshore(x:number,z:number,clearance:number){
    const a=Math.atan2(z,x-5)
    let d=Math.hypot(x-5,z)
    for(let k=0;k<64;k++){
      const u=5+cos(a)*d,v=sin(a)*d
      let free=edge(u,v)>1.02
      for(let j=0;j<12&&free;j++){
        free=edge(u+clearance*cos(j*tau/12),v+clearance*sin(j*tau/12))>1.015
      }
      if(free)return [u,v]
      d+=1.5
    }
    return [5+cos(a)*d,sin(a)*d]
  }
  for(const [bx,bz,s] of backdrop){
    const [x,z]=offshore(bx,bz,s*2.4+6)
    for(let k=0;k<6;k++){
      const a=x+(rand()-.5)*s*2,b=z+rand()*s,h=s*(.48+rand()*.65),w=s*(.55+rand()*.51)
      far.rock(a,h*.25,b,w,h*.8,w*.74,k%2?0x576f82:0x6c7884,0,rand(),.12)
      far.rock(a,h*.71,b,w*.85,h*.44,w*.67,k%2?0x638d64:0x739863,0,rand(),.12)
      for(let n=0;n<4;n++){
        const p=new V(a+rand()*s*.5,h*.95,b)
        far.pole(p,p.clone().add(new V(0,1.5+rand()*s*.32,0)),.41+rand()*.53,.06,0x32665b)
      }
    }
  }
  far.mesh(scene,false)
  const boats=[[-20,-12,1.1],[-28,4,.75],[34,-18,1.3],[29,24,.86],[-18,28,1],
    [18,-65,.92],[61,15,1.2],[3,66,.89]].map(([bx,bz,s])=>{
    const [x,z]=offshore(bx,bz,3*s)
    const b=new Batch()
    b.rock(0,0,0,2,.52,.75,0xa54f35)
    b.box(0,.36,0,2.8,.15,.81,0xffedcb)
    b.pole(new V(),new V(0,4.8,0),.055,.62,0x774331)
    b.tri(new V(-1.79,.78,0),new V(-.09,.78,0),new V(-.09,4.46,0),0xffffef)
    b.tri(new V(.12,1,0),new V(1.54,1,0),new V(.12,3.8,0),0xffd896)
    b.tri(new V(-.8,4.55,0),new V(0,4.29,0),new V(0,4.78,0),0xf65536)
    const boat=b.mesh(scene,false,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
    boat.position.set(x,.1,z)
    boat.name='Dinghy'
    boat.scale.setScalar(s);boat.rotation.y=.54
    return boat
  })
  const wing=new Batch()
  wing.tri(new V(0,0,0),new V(.26,0,.17),new V(.74,.2,.24),0xfffffa)
  wing.tri(new V(.26,0,.17),new V(.82,.12,.31),new V(.74,.2,.24),0x4b5664)
  const gulls=Array.from({length:12},(_,i)=>{
    const root=new T.Group(),mat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
    const right=wing.mesh(root,false,mat),left=right.clone()
    root.name='Gull-'+i;right.name='RightWing';left.name='LeftWing'
    left.scale.x=-1;root.add(left)
    scene.add(root)
    return {root,left,right,i}
  })
  const shower=precipitation(scene)
  const rose=C(0x8f5164),blue=C(0x152348),slate=C(0x29364a)
  let last=0,travel=0
  return (t:number,dusk:number,night:number,w:Weather,camera:T.Camera,lightDir:T.Vector3)=>{
    travel+=Math.max(0,t-last)*w.wind
    last=t
    const pulse=w.storm*Math.pow(Math.max(0,sin(.376*t+.18*sin(.77*t))),8)
    uniforms.thunder.value=pulse
    uniforms.wind.value=w.wind;uniforms.cloud.value=w.cloud
    uniforms.rain.value=w.rain;uniforms.mist.value=w.mist
    uniforms.travel.value=travel
    uniforms.lightDir.value.copy(lightDir)
    if(scene.fog)uniforms.haze.value.copy(scene.fog.color).convertLinearToSRGB()
    sky.position.copy(camera.position)
    shower(t,travel,night,w,camera.position)
    uniforms.night.value=night
    uniforms.dusk.value=dusk;uniforms.time.value=t
    vapor.rotation.y=t*.00165+travel*.005
    vapor.position.set(camera.position.x,Math.max(0,camera.position.y-13)*.25,camera.position.z)
    vapor.scale.y=1+.28*w.cloud
    cloudMat.emissive.set(0x869ab5).lerp(rose,dusk).lerp(blue,night)
      .lerp(slate,.57*w.rain).multiplyScalar(1+pulse*.58)
    if(scene.fog)cloudMat.emissive.lerp(scene.fog.color,w.mist*.91)
    cloudMat.color.setScalar((1-night*.89)*(1-.42*w.rain-.15*w.cloud)*(1-w.mist*.91))
    for(const b of boats){
      b.rotation.z=sin(t*1.3+b.position.x)*(.081+w.wind*.115)
      b.position.y=.08+(.072+w.wind*.079)*cos(t*1.4+b.position.z)
    }
    for(const {root,left,right,i} of gulls){
      const a=t*.105+i*.59+travel*.021,r=15+sin(i*4)*7
      const x=-6+cos(a)*r,z=-10+sin(a)*r
      const bank=ground(x,z)*(1-T.MathUtils.smoothstep(edge(x,z),1,1.32))
      root.position.set(x,Math.max(8+3.5*sin(a*2+i)+i*.5,bank+3.5),z)
      root.rotation.y=-a;root.rotation.z=.22*sin(a*3)
      right.rotation.z=.4*sin(4*t+i)*(.6+.45*cos(t+i))
      left.rotation.z=-right.rotation.z
    }
  }
}
