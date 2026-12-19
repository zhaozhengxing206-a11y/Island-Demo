import * as T from 'three'
import { Batch, C, V, cos, sin, rng, tau } from '../core/geometry'

type Site = 'pine' | 'oak' | 'ore' | 'berry'

// Every model has a single mesh. Its own material also allows per-object hit flashes.
function finish(batch:Batch, scale=1) {
  const root=new T.Group()
  batch.mesh(root)
  root.scale.setScalar(scale)
  return root
}

// A hard-edged face with optional grading towards the upper vertices.
function face(b:Batch, corners:T.Vector3[], base:number, tip=base) {
  const start=b.p.length/3, color=C(base), high=C(tip)
  const n=corners[1].clone().sub(corners[0]).cross(corners[2].clone().sub(corners[0])).normalize()
  corners.forEach((v,i)=>{
    const c=i<2?color:high
    b.p.push(v.x,v.y,v.z)
    b.n.push(n.x,n.y,n.z)
    b.c.push(c.r,c.g,c.b)
    if(i>=2)b.i.push(start,start+i-1,start+i)
  })
}

function roots(b:Batch, pine:boolean) {
  const bark=pine?0x804431:0x915138
  b.pole(new V(0,-.17,0),new V(0,.38,0),.35,.76,bark,10)
  for(let i=0;i<5;i++) {
    const a=i*tau/5+.23, r=.49+.1*cos(5.8*i)
    b.pole(new V(0,.173+.034*sin(3.8*i),0),new V(r*cos(a),-.101,r*sin(a)),.185,.42,
      i%2?bark:0x703e2c)
  }
}

function tree(b:Batch,pine:boolean,random:()=>number) {
  roots(b,pine)
  const lean=.11+random()*.145, phase=random()*tau
  const center=(h:number)=>new V(lean*h/4,h,0)
  b.pole(center(.26),center(4.28),.274,.42,pine?0x915338:0x955732,10)
  // A pair of trimmed twigs with pale end grain, below the first branches.
  for(const a of [phase,phase+2.9]) {
    const p=center(.64+random()*.41), dir=new V(.31*cos(a),.19,.31*sin(a))
    const q=p.clone().add(dir)
    b.pole(p,q,.11,.68,0x73402b)
    b.pole(q,q.clone().addScaledVector(dir,.025),.057,.98,0xe59c54)
  }
  if(pine) {
    // Scalloped boughs with a deep green underside on each tier.
    const palette=[[0x104b47,0x167050,0x228d52],[0x176348,0x23874b,0x39aa4f],
      [0x218154,0x45a947,0x75c441],[0x3e9742,0x70bd3b,0xaacf42]]
    palette.forEach(([shade,mid,light],k)=>{
      const h=1.26+.92*k, r=1.49-.24*k
      const high=k===3?5.72:h+2.22-.09*k
      const rim:T.Vector3[]=[], ring:T.Vector3[]=[]
      const n=18
      for(let j=0;j<n;j++){
        const a=phase+k*.55+tau*j/n, len=r*(j%2?.78:.99)*(.95+random()*.095)
        const low=h+.105*random()+(j%2?.14:0)
        rim.push(center(low).add(new V(len*cos(a),0,-len*sin(a))))
        ring.push(center(h+.53).add(new V(len*.644*cos(a),0,-len*.644*sin(a))))
      }
      const apex=center(high), bottom=center(h-.01)
      for(let j=0;j<n;j++){
        const l=(j+1)%n
        face(b,[rim[l],rim[j],bottom],shade)
        face(b,[rim[j],rim[l],ring[l],ring[j]],mid,light)
        face(b,[ring[j],ring[l],apex],light,k===3?0xc8dc46:mid)
      }
    })
  } else {
    const leafColors=[0x43983c,0x338f45,0x66ac33,0x57a832,0x81b933]
    for(let i=0;i<7;i++) {
      const a=phase+i*tau/7, r=1.14+.34*random(), h=2.88+.83*random()
      const tip=new V(cos(a)*r,h,sin(a)*r)
      const fork=center(1.43+.13*i).lerp(tip,.53)
      fork.y-=.24
      b.pole(center(1.43+.13*i),fork,.164,.72,0x8a4b30)
      b.pole(fork,tip,.125,.51,0x9f6039)
      b.rock(tip.x,h,tip.z,1.51,1.14+.3*random(),1.46,
        leafColors[Math.floor(random()*leafColors.length)],0,a,.26*random())
      const fringe=1.92+.3*random()
      b.rock(fringe*cos(a-.25),h+.43,fringe*sin(a-.25),.74,.74,.85,
        i%2?0x74b632:0x8ac43f,0,a,.32)
    }
    b.rock(.13,4.21,0,2.06,1.51,1.97,0x84bd35,1,phase,.14)
    for(let i=0;i<3;i++){
      const a=phase+i*tau/3
      b.rock(1.21*cos(a),4.78,1.21*sin(a),.85,.73,.91,0x9fcb39,0,a,.25)
    }
  }
}

// Hexagonal prisms use alternating facets and a pale split termination.
function crystal(b:Batch,base:T.Vector3,tip:T.Vector3,r:number,turn:number) {
  const axis=tip.clone().sub(base), q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),axis.clone().normalize())
  const ring=(i:number,h:number,radius:number)=>{
    const a=turn+i*tau/6
    return new V(radius*cos(a),0,-radius*sin(a)).applyQuaternion(q).add(base).addScaledVector(axis,h)
  }
  const lower=Array.from({length:6},(_,i)=>ring(i,0,r*.85))
  const shoulder=lower.map((_,i)=>ring(i,i%2?.66:.76,r))
  const colors=[0x32eaff,0x189fe8,0x52dfff,0x219bff,0x1dc8f4,0x86ffff]
  face(b,[...lower].reverse(),0x143997)
  for(let i=0;i<6;i++) {
    const j=(i+1)%6
    face(b,[lower[i],lower[j],shoulder[j],shoulder[i]],i%2?0x1448a9:0x117dda,colors[i])
    face(b,[shoulder[i],shoulder[j],tip],i%2?0x77f4ff:0x28cdff,0xf2ffff)
  }
}

function vein(b:Batch,spent:boolean,random:()=>number) {
  const t=random()*tau
  if(!spent){
    b.rock(-.09,.336,-.06,.708,.5,.638,0x53647e,0,t,.35)
    b.rock(.36,.307,.12,.51,.42,.49,0x738ba2,0,t+.8,-.23)
    crystal(b,new V(-.16,.6,-.04),new V(-.27,1.37,-.11),.206,t)
  }
  for(let j=0;j<7;j++){
    const a=t+j*tau/7, x=cos(a), z=sin(a)
    const r=.5+.13*random()
    b.rock(r*x,.075,r*z,.29,spent?.16:.31,.31,j%2?0x71869a:0x43556f,0,a,.19)
    if(!spent&&j%2===0){
      const h=.86+.28*random()
      crystal(b,new V(.338*x,.344,.338*z),new V(.72*x,h,.72*z),.127+.04*random(),a)
      crystal(b,new V(.438*x,.224,.438*z),new V(.74*x+.117*z,.654,.74*z-.117*x),.088,a+.24)
    }
  }
  if(spent)b.rock(0,.052,0,.532,.24,.5,0x475b71,0,.1)
}

function fruit(b:Batch,x:number,y:number,z:number,r:number) {
  b.rock(x,y,z,r,r*1.12,r,0xff272b,0,.81,.21)
  b.rock(x-r*.47,y+r*.59,z+r*.49,r*.212,r*.209,r*.212,0xffb886)
}

function shrub(b:Batch,spent:boolean,random:()=>number) {
  const h=spent?.31:.52, phase=random()*tau
  b.rock(0,h,0,.493,h*.76,.451,spent?0x42913d:0x58b043,0,phase,.2)
  for(let j=0;j<8;j++){
    const a=j*tau/8+phase, x=cos(a),z=sin(a), y=h*(.536+.43*random())
    b.pole(new V(0,-.068,0),new V(.412*x,y,.412*z),.048,.45,0x885635,5)
    b.rock(x*.404,y,z*.404,.319,h*.67,.31,j%2?0x1c8844:0x449d38,0,a,.39)
    if(!spent){
      fruit(b,x*.594,y+.228,z*.594,.094)
      fruit(b,x*.608-z*.105,y+.112,z*.608+x*.105,.078)
      b.rock(.51*x,y+.315,.51*z,.143,.057,.079,0x8ed83d,0,-a,.41)
      if(j%2===0)fruit(b,.292*x,.803,.292*z,.087)
    }
  }
}

export function forageArt(kind:Site,scale:number,seed:number):T.Group {
  const b=new Batch(), random=rng(seed)
  if(kind==='ore')vein(b,false,random)
  else if(kind==='berry')shrub(b,false,random)
  else tree(b,kind==='pine',random)
  return finish(b,scale)
}

function cutEnd(b:Batch,p:T.Vector3,dir:T.Vector3,r:number) {
  const rings=[0xffcf78,0xc2783d,0xffd081,0xe8a05a]
  rings.forEach((c,i)=>{
    const a=p.clone().addScaledVector(dir,r*i*.014)
    b.pole(a,a.clone().addScaledVector(dir,.015*r),r*(.91-i*.203),1,c,10)
  })
}

export function stumpArt(kind:Site,scale:number):T.Group {
  const b=new Batch()
  if(kind==='ore')vein(b,true,rng(91))
  else if(kind==='berry')shrub(b,true,rng(14))
  else{
    roots(b,kind==='pine')
    cutEnd(b,new V(0,.38,0),new V(0,1,0),.266)
    for(let j=0;j<5;j++){
      const t=j*2.42
      b.box(.474*cos(t),.03,.473*sin(t),.11,.05,.193,j%2?0xffd188:0xda8741,t,.2)
    }
  }
  return finish(b,scale)
}

// Tool heads are bevelled cross sections swept along Z. The cutting edge faces -Z.
type Slice = [z:number,y:number,width:number,height:number,tint:number]
function head(b:Batch,sections:Slice[]) {
  let prev:T.Vector3[]=[]
  sections.forEach(([z,y,w,h,tint],k)=>{
    const ring=[[-.73,-1],[.73,-1],[1,-.77],[1,.77],[.73,1],[-.73,1],[-1,.77],[-1,-.77]]
      .map(([u,v])=>new V(w*u,y+h*v,z))
    if(k===0)face(b,[...ring].reverse(),tint)
    else for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length
      face(b,[prev[i],prev[j],ring[j],ring[i]],tint)
    }
    if(k===sections.length-1)face(b,ring,tint)
    prev=ring
  })
}

export function toolArt(kind:'axe'|'pick'|'hammer'):T.Group {
  const b=new Batch()
  const brass=0xffac2b, iron=0x455771, steel=0x819ab1, edge=0xd3f7ff
  const band=(start:number,end:number,r:number,color:number)=>
    b.pole(new V(0,start,0),new V(0,end,0),r,1,color,9)
  band(-.12,.535,.034,0xc56b2d)
  band(-.124,-.087,.042,0x613029)
  band(-.095,.104,.039,0x803724)
  band(-.103,-.082,.044,brass)
  band(.101,.119,.043,brass)
  band(.285,.375,.039,0x764327)
  for(let j=0;j<4;j++)band(.286+.02*j,.302+.02*j,.041,j%2?0xffd889:0xe49a48)
  band(.366,.414,.05,iron)
  if(kind==='axe')head(b,[
    [-.224,.421,.007,.119,edge],[-.192,.42,.026,.115,edge],[-.136,.436,.035,.082,steel],
    [-.069,.456,.051,.06,iron],[.069,.456,.057,.062,iron],[.095,.456,.051,.056,steel]
  ])
  if(kind==='pick')head(b,[
    [-.304,.348,.004,.007,edge],[-.238,.41,.023,.027,edge],[-.127,.454,.038,.042,steel],
    [-.066,.462,.046,.055,iron],[.066,.462,.046,.055,iron],[.135,.454,.039,.042,iron],
    [.233,.411,.042,.023,steel],[.276,.371,.043,.007,edge]
  ])
  if(kind==='hammer')head(b,[
    [-.194,.452,.076,.08,edge],[-.173,.452,.086,.09,edge],[-.145,.452,.086,.09,steel],
    [-.133,.452,.075,.08,brass],[.117,.452,.075,.08,iron],[.129,.452,.086,.09,brass],
    [.155,.452,.086,.09,steel],[.173,.452,.076,.08,edge]
  ])
  band(.515,.536,.04,brass)
  const width=kind==='hammer'?.076:kind==='axe'?.056:.046
  b.pole(new V(-width-.002,.456,0),new V(width+.002,.456,0),.031,1,brass,8)
  return finish(b)
}

export function dropArt(kind:'wood'|'stone'|'ore'|'berry'):T.Group {
  const b=new Batch()
  if(kind==='wood'){
    const axis=new V(.86,.14,-.49).normalize(), at=(d:number)=>axis.clone().multiplyScalar(d)
    b.pole(at(-.168),at(.168),.094,1,0xa7552c,10)
    for(const s of [-1,1]){
      cutEnd(b,at(.168*s),at(s),.094)
      b.pole(at(.075*s),at(.097*s),.102,1,0xffc16b,10)
    }
  }else if(kind==='stone'){
    b.rock(0,0,0,.168,.134,.151,0x919dab,0,.6,.26)
    b.rock(.073,-.04,.085,.086,.075,.078,0x5f708b)
  }else if(kind==='ore'){
    crystal(b,new V(-.037,-.15,0),new V(.019,.185,-.042),.106,.45)
    crystal(b,new V(.006,-.115,.01),new V(.124,.07,.066),.062,.22)
  }else{
    fruit(b,-.065,0,-.027,.094)
    fruit(b,.067,-.022,.014,.101)
    fruit(b,-.023,-.061,.086,.078)
    b.pole(new V(.022,.042,.013),new V(0,.148,0),.018,.62,0x447332,5)
    for(const s of [-1,1])b.rock(.071*s,.121,.03*s,.092,.042,.054,0x7ec938,0,-.37,s*.5)
  }
  return finish(b)
}
