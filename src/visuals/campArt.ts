import * as T from 'three'
import { Batch, V, C, sin, cos, tau, PI, rng } from '../core/geometry'
import type { Kind } from '../game/store'

type XYZ = [number, number, number]
const iron=0x283b47, steel=0x536775, brass=0xf1aa42, gold=0xffda78
const bark=0x653825, walnut=0x8c4829, cedar=0xb96a37, pine=0xd98a48, cut=0xf0b867
const ivory=0xffedba, teal=0x147876, blue=0x274d65, coral=0xe84529, sides=[-1,1]
const cube=new T.BoxGeometry(1,1,1)
const motion=new WeakMap<T.Group,(t:number)=>void>()

// Build every solid part directly into the same local-space vertex batch.
class Parts extends Batch {
  beam(a:XYZ,b:XYZ,r:number,col:number,n=8,tip=1){
    this.pole(new V(...a),new V(...b),r,tip,col,n)
  }
  plate(mid:XYZ,size:XYZ,color:number,pitch:number){
    this.add(cube,...mid,...size,color,new T.Quaternion().setFromAxisAngle(new V(1,0,0),pitch))
  }
  fabric(a:XYZ,b:XYZ,c:XYZ,tint:number){
    const p=new V(...a), q=new V(...b), r=new V(...c)
    const normal=new T.Triangle(p,q,r).getNormal(new V())
    this.tri(p,q,r,tint)
    this.tri(r,q,p,tint)
    for(let k=0;k<6;k++) normal.toArray(this.n,this.n.length-18+3*k)
    for(let i=this.n.length-9;i<this.n.length;i++)this.n[i]*=-1
  }
}

// A small shared falloff texture, no Canvas or extra scene lights needed.
function haloTexture(){
  const bytes=new Uint8Array(64*64*4).fill(255)
  for(let i=0;i<4096;i++){
    const r=Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32
    bytes[4*i+3]=Math.round(255*Math.max(0,1-r)**2.4)
  }
  const texture=new T.DataTexture(bytes,64,64)
  texture.magFilter=texture.minFilter=T.LinearFilter
  texture.needsUpdate=true
  return texture
}
const haloMap=haloTexture()
function halo(root:T.Group,y:number,size:number){
  const glow=new T.Sprite(new T.SpriteMaterial({
    map:haloMap, color:0xff9725, opacity:.56, blending:T.AdditiveBlending,
    depthWrite:false, transparent:true, toneMapped:false
  }))
  glow.userData.campFX=true
  glow.position.y=y
  glow.scale.setScalar(size)
  root.add(glow)
  return glow
}

// Seven bending tongues and airborne embers share one small dynamic mesh.
function flames(root:T.Group){
  const fx=new Batch(), ring=7, count=7
  const heights=[0,.18,.5,.78,1], radii=[.58,1,.69,.42,.016]
  const shades=[0xff3c08,0xffa108,0xfff473,0xff7d02,0xff2804].map(C)
  for(let k=0;k<count;k++)for(let j=0;j<5;j++)for(let i=0;i<ring;i++){
    const index=fx.p.length/3, next=i+1===ring?index+1-ring:index+1
    fx.p.push(0,0,0)
    fx.n.push(0,1,0)
    const tint=shades[j].clone().multiplyScalar(i%3===0 ? .83 : 1)
    tint.toArray(fx.c,fx.c.length)
    if(j)fx.i.push(index-ring,next-ring,index,next-ring,next,index)
  }
  const sparkStart=fx.p.length/3, sparks=16
  for(let i=0;i<sparks;i++){
    const k=fx.p.length/3
    for(let j=0;j<6;j++){
      fx.p.push(0,0,0)
      fx.n.push(0,1,0)
      fx.c.push(1,i%2 ? .76 : .42,.045)
    }
    for(let j=0;j<4;j++){
      const a=k+j,b=k+(j+1)%4
      fx.i.push(a,b,k+4,b,a,k+5)
    }
  }
  const mesh=fx.mesh(root,false,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
  mesh.userData.campFX=true
  mesh.name='Bonfire'
  mesh.geometry.boundingSphere=new T.Sphere(new V(0,1,0),1.34)
  const pos=mesh.geometry.getAttribute('position') as T.BufferAttribute
  pos.setUsage(T.DynamicDrawUsage)
  const glow=halo(root,.65,2.5)
  motion.set(root,t=>{
    let n=0
    for(let k=0;k<count;k++){
      const angle=k*tau/6+t*.42, sx=sin(angle), sz=cos(angle)
      const phase=t*(7+.61*k)+k*3.8
      const rise=(k ? .65 : 1.01)+.15*sin(phase)+.049*cos(phase*1.72)
      for(let j=0;j<5;j++){
        const h=heights[j], width=(k ? .134 : .212)*radii[j]*(1+.11*sin(phase+j*.83))
        const drift=(k ? .226 : 0)*(1-.34*h*h)
        const x=sx*drift+h*h*(.035+.077*sin(phase*.72-h))
        const z=sz*drift+h*h*.078*cos(phase*.69+h)
        for(let i=0;i<ring;i++){
          const a=i*tau/ring+k
          pos.setXYZ(n++,x+width*sin(a),.195+rise*h,z+width*cos(a))
        }
      }
    }
    for(let i=0;i<sparks;i++){
      const h=(t*(.61+.072*(i%6))+.618*i)%1, phase=i*2.4+h*4
      const x=.282*sin(phase)+.33*h*h,z=.237*cos(phase*1.13)
      const y=.39+h*(1.11+.25*sin(i*3.5)),r=.017*sin(PI*h)
      const k=sparkStart+6*i
      pos.setXYZ(k,x+r,y,z); pos.setXYZ(k+1,x,y,z-r)
      pos.setXYZ(k+2,x-r,y,z); pos.setXYZ(k+3,x,y,z+r)
      pos.setXYZ(k+4,x,y+2.2*r,z); pos.setXYZ(k+5,x,y-2*r,z)
    }
    pos.needsUpdate=true
    glow.material.opacity=.58+.075*sin(10.4*t)+.055*sin(17.7*t)
  })
}

function fire(b:Parts,root:T.Group){
  const random=rng(31)
  b.beam([0,-.36,0],[0,.084,0],.549,0x443632,14,.91)
  for(let i=0;i<12;i++){
    const t=i*tau/12, x=.557*sin(t),z=.557*cos(t)
    b.rock(x,-.049,z,.194,.24+random()*.057,.154,
      [0x89776b,0x6e6765,0x9a9084,0x776e68][i%4],0,t+.18*random(),random()*.5)
  }
  for(let i=0;i<3;i++)for(const s of sides){
    const a=.17+i*1.29, h=.145+i*.106
    const p=(u:number):XYZ=>[u*cos(a)+s*.156*sin(a),h,s*.156*cos(a)-u*sin(a)]
    b.beam(p(-.387),p(.387),.079,i%2?walnut:bark)
    for(const e of sides){
      b.beam(p(.385*e),p(.399*e),.06,cut)
      b.beam(p(.398*e),p(.401*e),.026,cedar)
    }
  }
  flames(root)
}

function tent(b:Parts){
  // Raised wooden deck. Keep the sills below grade even on sloping ground.
  for(const s of sides){
    b.box(0,-.078,s*1.11,3.09,.493,.125,walnut)
    b.box(1.466*s,-.078,0,.106,.493,2.26,bark)
    for(const e of sides)b.box(s*1.474,-.125,e*1.112,.181,.602,.19,cedar)
  }
  for(let i=-6;i<=6;i++)b.box(i*.246,.194,0,.24,.091,2.5,i%3?pine:cedar)
  const angle=Math.atan2(1.751,1.448), length=Math.hypot(1.751,1.448)
  for(const s of sides){
    const slope=(d:number,z:number,offset=0):XYZ=>[
      s*(1.448-d*cos(angle)+offset*sin(angle)),.239+d*sin(angle)+offset*cos(angle),z
    ]
    for(let i=-1;i<=1;i++)
      b.box(...slope(length*.5,i*.724),length,.041,.728,i===0?0xffbe40:0xfaa22c,0,-s*angle)
    for(const z of [-1.067,-.363,.363,1.067]){
      const edge=Math.abs(z)>1
      b.box(...slope(length*.5,z,.005),length,.052,edge ? .098 : .031,edge?ivory:0xe88422,0,-s*angle)
    }
    b.box(...slope(.142,0,.009),.245,.057,2.21,0xdf5e24,0,-s*angle)
    b.box(...slope(.288,0,.015),.04,.05,2.21,ivory,0,-s*angle)
    // A contrasting stitched diamond on both canvas panels.
    b.box(...slope(1.29,0,.029),.576,.016,.43,teal,0,-s*angle)
    for(const e of sides)for(const f of sides){
      b.fabric(slope(1.29,0,.041),slope(1.29+e*.232,0,.041),slope(1.29,f*.12,.041),ivory)
    }
    for(const e of sides){
      b.beam([1.402*s,.209,1.087*e],[-.045*s,2.085,1.087*e],.05,walnut)
      b.beam([1.49*s,.162,1.151*e],[1.54*s,.406,1.178*e],.041,bark,6)
      b.beam(slope(.629,.993*e,.03),[1.533*s,.354,1.17*e],.015,ivory,5)
    }
    // Open front panels and rolled door flaps, bound with leather straps.
    const base:XYZ=[1.42*s,.24,1.055], peak:XYZ=[0,1.974,1.055]
    const foot:XYZ=[.823*s,.24,1.068], lintel:XYZ=[0,1.61,1.071]
    b.fabric(base,peak,foot,0xf79d2b)
    b.fabric(foot,peak,lintel,0xf79d2b)
    const roll=(u:number):XYZ=>[.832*s*(1-u),.247+u*1.377,1.099]
    b.beam(roll(0),roll(1),.102,ivory,9,.72)
    for(const u of [.19,.69])
      b.beam(roll(u),roll(u+.048),.112-u*.027,teal)
  }
  b.fabric([-1.44,.24,-1.063],[1.44,.24,-1.063],[0,1.989,-1.063],0xc96321)
  b.beam([0,2.006,-1.18],[0,2.006,1.21],.054,bark)
  b.beam([0,1.991,.87],[0,2.35,.87],.022,walnut)
  b.fabric([0,2.335,.87],[0,2.104,.87],[.506,2.23,.96],coral)
  b.rock(0,2.35,.87,.042,.042,.042,brass)
  b.box(0,.252,.113,1.665,.024,2.029,0xad3928)
  for(const z of [.834,.93,1.011])b.box(0,.269,z,1.645,.016,.028,ivory)
  b.box(-.087,.319,-.057,1.174,.123,1.553,blue)
  b.box(-.087,.386,.104,1.21,.122,1.163,teal)
  for(const z of [.291,.345,.549])b.box(-.087,.45,z,1.205,.017,.026,ivory)
  b.rock(-.12,.45,-.622,.48,.141,.215,ivory,1,.11)
  b.beam([-.668,.504,-.36],[.492,.504,-.36],.116,0x4ba7a0,10)
}

function fence(b:Parts){
  for(const s of sides){
    const x=s*1.037
    b.box(x,.231,0,.188,1.338,.193,walnut)
    b.box(x,.913,0,.211,.075,.216,cut)
    b.box(x,.965,0,.178,.049,.179,pine)
    for(const y of [.806,.849])b.box(x,y,0,.203,.031,.204,brass)
  }
  for(const y of [.272,.695]){
    b.box(0,y,0,2.29,.158,.156,pine)
    b.box(0,y+.073,0,2.294,.022,.16,cut)
    for(const s of sides)for(const e of sides)
      b.beam([1.039*s,y,.094*e],[1.039*s,y,.114*e],.03,iron,6)
  }
  b.box(0,.488,0,1.966,.104,.101,cedar,0,.215)
}

function chest(b:Parts){
  b.box(0,.297,0,1.257,.511,.782,bark)
  for(const s of sides)for(const e of sides)b.box(.487*s,-.121,.277*e,.16,.562,.172,walnut)
  for(let i=0;i<3;i++)b.box(0,.147+.154*i,0,1.275,.144,.802,[cedar,pine,cedar][i])
  b.box(0,.069,0,1.301,.08,.839,iron)
  b.box(0,.548,0,1.305,.062,.834,iron)
  // Slats and straps follow the curved lid.
  for(let k=-3;k<=3;k++){
    const a=k*.326, y=.399+.401*cos(a), z=.401*sin(a)
    b.plate([0,y,z],[1.291,.067,.137],k%2?cedar:pine,a)
    for(const s of sides){
      b.plate([s*.479,y+.032*cos(a),z+.032*sin(a)],[.106,.047,.145],iron,a)
      if(k%2)b.rock(s*.479,y+.057*cos(a),z+.057*sin(a),.022,.019,.019,brass)
    }
  }
  b.beam([-.628,.407,0],[.628,.407,0],.386,walnut,16)
  for(const s of sides){
    b.box(s*.479,.309,0,.105,.495,.834,iron)
    for(const e of sides)for(const y of [.142,.461])
      b.box(.479*s,y,e*.423,.036,.036,.012,brass)
    b.box(.648*s,.351,0,.051,.078,.251,steel)
  }
  b.box(0,.542,.412,.232,.22,.046,brass)
  b.box(0,.568,.44,.145,.136,.023,gold,0,PI/4)
  b.beam([0,.568,.448],[0,.568,.462],.033,iron)
  b.box(0,.533,.46,.027,.046,.01,iron)
}

function bench(b:Parts){
  for(const s of sides){
    for(const e of sides){
      b.box(.891*s,.223,.414*e,.144,1.312,.146,walnut)
      b.box(.891*s,.662,.414*e,.165,.082,.159,iron)
    }
    b.box(0,.756,.415*s,1.967,.158,.136,cedar)
    b.box(.892*s,.26,0,.154,.097,.958,cedar)
    b.box(s*.845,1.134,-.439,.088,.631,.112,walnut)
  }
  b.box(0,.309,0,1.81,.061,.712,bark)
  for(let i=0;i<3;i++){
    b.box(0,.39+i*.097,0,1.19-i*.104,.09,.344,i%2?pine:cedar,i*.063)
    b.box(0,.862,(i-1)*.361,2.1,.105,.351,i%2?pine:cut)
  }
  for(const y of [1.151,1.337])b.box(0,y,-.389,1.892,.176,.074,cedar)
  // Rack with chisels and an iron saw.
  for(let j=0;j<3;j++){
    const x=j*.169-.662
    b.beam([x,1.233,-.306],[x,1.408,-.306],.044,[blue,coral,teal][j])
    b.box(x,1.125,-.306,.053,.221,.027,steel)
  }
  b.box(-.497,1.225,-.297,.553,.061,.124,bark)
  b.box(.394,1.237,-.318,.635,.129,.039,steel,0,.1)
  b.box(.675,1.271,-.318,.191,.197,.078,walnut,0,.1)
  for(let j=0;j<9;j++)b.box(.111+j*.051,1.147+.0051*j,-.318,.047,.049,.031,steel,0,.86)
  // A curled plan and a diagonally laid hammer.
  b.box(.406,.923,.105,.756,.013,.543,ivory)
  for(const x of [.051,.761])b.beam([x,.964,-.18],[x,.964,.39],.051,0xffdf9b,10)
  for(let j=0;j<4;j++)b.box(.298,.933,.013+.069*j,j%2 ? .265 : .179,.008,.014,teal)
  b.box(.565,.934,.129,.124,.008,.124,teal,PI*.25)
  b.beam([-.832,.972,.366],[-.347,.972,-.074],.038,walnut)
  b.beam([-.826,.972,.36],[-.678,.972,.226],.046,coral)
  b.box(-.366,.979,-.062,.342,.125,.127,iron,-.844)
  b.box(-.488,.979,-.198,.064,.139,.152,steel,-.844)
}

function lamp(b:Parts,root:T.Group){
  b.beam([0,-.431,0],[0,.225,0],.239,steel,8,.91)
  b.beam([0,.194,0],[0,.367,0],.214,iron,8,.62)
  b.beam([0,.269,0],[0,1.819,0],.104,walnut,8,.78)
  for(const y of [.328,.463,1.536,1.619])
    b.beam([0,y,0],[0,y+.047,0],.119,y===.328||y===1.619?brass:iron)
  b.beam([0,1.67,0],[0,1.805,0],.102,iron,8,2.13)
  b.beam([0,1.805,0],[0,1.862,0],.218,brass)
  const panes=new Parts()
  panes.beam([0,1.854,0],[0,2.273,0],.166,0xffed94,8,1.16)
  panes.mesh(root,false,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}))
  for(let i=0;i<8;i++){
    const a=i*tau/8
    b.beam([.179*sin(a),1.841,.179*cos(a)],[.211*sin(a),2.274,.211*cos(a)],.017,iron,5)
  }
  b.beam([0,2.239,0],[0,2.295,0],.248,iron)
  b.beam([0,2.292,0],[0,2.462,0],.259,teal,8,.255)
  b.beam([0,2.421,0],[0,2.521,0],.068,brass,8,.69)
  b.rock(0,2.542,0,.061,.061,.061,gold)
  const glow=halo(root,2.071,1.891)
  motion.set(root,t=>{glow.material.opacity=.59+.03*sin(5*t)})
}

const builders={fire,tent,fence,chest,bench,lamp}
export function campArt(kind:Kind):T.Group{
  const root=new T.Group(), b=new Parts()
  root.name='Camp-'+kind
  builders[kind](b,root)
  b.mesh(root)
  animateCamp(root,0)
  return root
}
export function animateCamp(root:T.Group,t:number):void{
  motion.get(root)?.(t)
}
