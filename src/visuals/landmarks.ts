import * as T from 'three'
import {ridgeArt} from './ridge'
import {Batch,V,PI,tau,cos,sin} from '../core/geometry'

type Landmark='mill'|'mine'|'wreck'
type P=[number,number,number]
const oak=0xa65b32, beam=0x653722, cut=0xe8ad66, plank=0xc27b43, bark=0x79422e
const pine=0xdf9550, dark=0x3e2c2a, iron=0x273b49, gold=0xffbd40
const teal=0x12686b, marine=0x103d51, azure=0x429ba4, red=0xe43c29, cream=0xffefc4
const white=0xfff7df, rope=0xcd995c, sides=[-1,1], up=new V(0,1,0)
const cube=new T.BoxGeometry()
const rotor=new WeakMap<T.Group,{mesh:T.Mesh,last:number}>()

// Bake subassemblies into a single batch. Only the mill sails need a separate
// model matrix. Cloth, siding and broken planks use flat triangles on both sides.
class Parts extends Batch {
  group(offset:P,rotation:P,build:()=>void){
    const start=this.p.length
    build()
    const q=new T.Quaternion().setFromEuler(new T.Euler(...rotation,'YXZ'))
    const v=new V(), delta=new V(...offset)
    for(let i=start;i<this.p.length;i+=3){
      v.fromArray(this.p,i).applyQuaternion(q).add(delta).toArray(this.p,i)
      v.fromArray(this.n,i).applyQuaternion(q).toArray(this.n,i)
    }
  }
  tube(a:P,b:P,r:number,tint:number,sides=8,ratio=1){
    this.pole(new V(...a),new V(...b),r,ratio,tint,sides)
  }
  strut(a:P,b:P,w:number,tint:number,d=w){
    const end=new V(...b), mid=new V(...a).lerp(end,.5), axis=end.sub(new V(...a))
    const h=axis.length(), q=new T.Quaternion().setFromUnitVectors(up,axis.normalize())
    this.add(cube,mid.x,mid.y,mid.z,w,h,d,tint,q)
  }
  face(a:P,b:P,c:P,tint:number){
    const p=new V(...a), q=new V(...b), r=new V(...c)
    const n=T.Triangle.getNormal(p,q,r,new V())
    this.tri(p,q,r,tint)
    for(let i=1;i<=3;i++)n.toArray(this.n,this.n.length-i*3)
  }
  quad(a:P,b:P,c:P,d:P,tint:number){
    this.face(a,b,c,tint)
    this.face(a,c,d,tint)
  }
  finish(root:T.Group){
    return this.mesh(root,true,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  }
}

function archedOpening(b:Parts,door=false){
  const r=door ? .627 : .343, h=door ? 1.52 : .573
  const arch=(radius:number,z:number,color:number)=>{
    b.box(0,h/2,z,2*radius,h,.15,color)
    b.tube([0,h,z-.075],[0,h,z+.075],radius,color,16)
  }
  arch(r+.113,0,door?beam:plank)
  arch(r+.047,.061,marine)
  arch(r,.09,door?teal:azure)
  if(door){
    for(let i=-3;i<=3;i++){
      const y=h+Math.sqrt(r*r-(Math.abs(i)*.169+.078)**2)
      b.box(i*.169,y/2,.17,.147,y,.031,i%2?0x1a8282:0x208b84)
    }
    for(const y of [.32,1.21]){
      b.box(-.405,y,.193,.47,.078,.041,iron)
      b.box(-.24,y,.222,.032,.032,.02,gold)
    }
    b.rock(.37,.866,.211,.061,.061,.082,gold)
    b.box(0,.015,.16,1.64,.22,.485,0xa3937e)
  }else{
    b.box(0,.43,.176,.052,.906,.035,cream)
    b.box(0,.492,.176,r*2,.055,.035,cream)
    b.box(0,.025,.1,1.084,.113,.319,beam)
    for(const s of sides){
      b.box(.56*s,.399,0,.213,.739,.125,teal)
      for(let j=0;j<5;j++)b.box(.56*s,.158+j*.12,.075,.172,.073,.05,0x20978c)
    }
  }
}

function mill(b:Parts,root:T.Group){
  const stack=(a:number,z:number,r:number,top:number,tint:number)=>{
    b.tube([0,a,0],[0,z,0],r,tint,16,top/r)
  }
  stack(-.56,.364,2.07,2.04,0xa48e7b)
  stack(.316,.499,2.094,2.052,0xd9ad7e)
  stack(.461,6.78,2.001,1.41,cream)
  stack(2.894,3.008,1.88,1.88,beam)
  stack(3.006,3.159,2.286,2.286,oak)
  stack(3.149,3.218,2.307,2.307,pine)
  stack(5.418,5.555,1.62,1.61,beam)
  stack(6.541,6.769,1.633,1.694,bark)
  stack(6.748,6.928,1.951,1.941,marine)
  // Shingled blue-green cap with a brass crown.
  for(let j=0;j<5;j++){
    const r=[1.966,1.635,1.293,.939,.557,.139]
    stack(6.893+j*.352,7.281+j*.352,r[j],r[j+1]-.068,
      [0x156274,0x1c7984,0x237f87,0x2d9393,0x3f9e95][j])
  }
  stack(8.572,8.919,.097,.052,beam)
  b.rock(0,8.739,0,.136,.131,.136,gold)
  for(let j=0;j<16;j++){
    const angle=j*tau/16, x=sin(angle)*2.183,z=cos(angle)*2.183
    for(const y of [3.514,3.883])b.strut([x,y,z],[2.183*sin(angle+tau/16),y,2.183*cos(angle+tau/16)],.064,pine)
    b.group([0,0,0],[0,angle,0],()=>{
      b.box(0,3.578,2.181,.098,.831,.097,j%2?bark:oak)
      b.box(0,4,2.181,.102,.04,.102,cut)
      b.strut([0,2.408,1.779],[0,3.05,2.204],.122,bark)
      b.strut([0,5.468,1.571],[0,6.623,1.465],.119,bark)
      if(j%2)b.strut([-.282,5.495,1.515],[.282,6.56,1.426],.084,oak)
      if(j%4===0){
        b.group([0,4.091,1.633],[-.094,0,0],()=>archedOpening(b))
        b.group([0,j===0?.112:1.07,j===0?1.991:1.932],[-.094,0,0],()=>archedOpening(b,j===0))
      }
      if(j%2===1){
        for(let k=0;k<3;k++){
          const h=.73+.146*k+.89*((j*13)%7)/7
          b.box(.159*(k%2),h,2.038-.094*h,.243+k*.042,.102,.04,k===1?0xefcf98:0xe5ba8d)
        }
      }
    })
  }
  b.tube([0,6.544,1.25],[0,6.544,2.68],.182,beam,12)
  b.tube([0,6.544,1.356],[0,6.544,1.743],.347,iron,12)
  const sail=new Parts()
  for(let i=0;i<4;i++)sail.group([0,0,0],[0,0,i*PI/2],()=>{
    sail.box(-.102,2.018,0,.143,4.03,.145,beam)
    sail.box(.751,2.499,-.056,.063,3.052,.08,oak)
    for(let j=0;j<=8;j++)sail.box(.309,1.027+j*.366,.032,1.025,.063,.066,plank)
    // Cream sailcloth bows out from the wooden lattice. Ochre tips catch the sun.
    const cloth=(u:number,v:number):P=>[-.03+.809*u,1.069+2.862*v,.088+.152*sin(u*PI)+.03*u]
    for(let j=0;j<8;j++)for(let k=0;k<4;k++){
      const u=k/4,v=j/8
      sail.quad(cloth(u,v),cloth(u+.25,v),cloth(u+.25,v+.125),cloth(u,v+.125),
        j===6?0xf49a24:j===7?0xffcb49:j%2?white:cream)
    }
    sail.box(-.1,3.879,.088,.159,.147,.069,gold)
  })
  sail.tube([0,0,-.219],[0,0,.209],.338,oak,12)
  sail.tube([0,0,.2],[0,0,.281],.28,iron,12)
  sail.tube([0,0,.268],[0,0,.355],.154,gold,8)
  const mesh=sail.finish(root)
  mesh.position.set(0,6.544,2.663)
  mesh.rotation.z=.663
  rotor.set(root,{mesh,last:NaN})
  mesh.name='Rotor'
}


function wreck(b:Parts){
  // Loft the hull from its keel to both gunwales. The bow (+X) flares up.
  const sections=[
    [-3.384,.766,1.946],[-2.863,1.019,1.791],[-2.062,1.179,1.589],
    [-1.367,1.231,1.51],[-.704,1.252,1.462],[.046,1.248,1.456],
    [.834,1.19,1.476],[1.648,1.084,1.563],[2.364,.813,1.71],
    [3.061,.382,1.877],[3.493,.019,2.064]
  ]
  function hull(index:number,level:number,side:number):P{
    const i=Math.min(9,Math.floor(index)), t=index-i
    const [x,r,y]=sections[i].map((a,j)=>a*(1-t)+sections[i+1][j]*t)
    return [x*(.74+.26*level),-.57+(y+.57)*level,side*r*(.397+.603*Math.sqrt(level))]
  }
  const end=sections.length-1
  for(let i=0;i<end;i++){
    const a=hull(i,.934,-1),c=hull(i+1,.934,1)
    b.quad(a,hull(i,.934,1),c,hull(i+1,.934,-1),i%2?pine:plank)
    b.strut(hull(i,0,0),hull(i+1,0,0),.182,beam)
    b.strut(hull(i,.937,-1),hull(i,.937,1),.038,bark)
    for(const s of sides){
      if(i!==3||s===1)b.strut(hull(i,1,s),hull(i+1,1,s),.112,teal)
      if(i%2===0) b.strut(hull(i,.52,s),hull(i,1,s),.089,bark)
      for(let j=0;j<8;j++){
        const color=j===6?marine:j===7?teal:[oak,plank,oak,bark][(i+3*j)%4]
        const lo=j/8,hi=(j+1)/8
        const torn=s>0&&(i===4||i===5)&&j>=2&&j<=5
        const missing=s<0&&i===3&&j>=4
        if(missing)continue
        if(!torn){
          b.quad(hull(i,lo,s),hull(i+1,lo,s),hull(i+1,hi,s),hull(i,hi,s),color)
        }else{
          const k=i===4?i:i+1, direction=i===4?1:-1
          const split=.253+.177*cos(j*4+i)
          b.face(hull(k,lo,s),hull(k+direction*split,lo+.023,s),hull(k,hi,s),color)
          b.face(hull(k,hi,s),hull(k+direction*(split+.183),hi,s),hull(k,lo+.063,s),color)
        }
        if(j!==7&&!torn)b.strut(hull(i,hi,s),hull(i+1,hi,s),.026,beam)
      }
    }
  }
  // The recessed timbers here darken the view into the fractured hold.
  b.box(-.653,.466,.273,3.31,1.573,.259,0x33272d)
  b.strut([-.654,.156,.554],[-.417,.878,.469],.083,bark)
  b.strut([.625,.114,.514],[.168,1.062,.542],.097,beam)
  // Stern, broken rail and a small cabin with brass-rimmed deadlights.
  for(let j=0;j<8;j++){
    const a=j/8,c=(j+1)/8
    b.quad(hull(0,a,-1),hull(0,a,1),hull(0,c,1),hull(0,c,-1),j%2?oak:plank)
  }
  b.box(-2.624,1.921,0,1.156,.755,1.537,bark,0,-.148)
  b.box(-2.612,2.285,0,1.354,.118,1.766,teal,0,-.148)
  b.box(-2.592,2.353,0,1.398,.068,1.81,plank,0,-.148)
  for(const s of sides){
    for(const x of [-2.855,-2.393]){
      const y=1.969-.153*(x+2.624)
      b.tube([x,y,.734*s],[x,y,.828*s],.179,gold,12)
      b.tube([x,y,.819*s],[x,y,.848*s],.135,marine,12)
      b.box(x,y,.846*s,.231,.029,.021,pine,0,-.156)
    }
    for(let i=0;i<4;i++){
      const p=hull(i,1,s), top:P=[p[0]-.043,p[1]+.316,p[2]]
      b.strut(p,top,.072,bark)
      if(i<2||i===2&&s>0){
        const n=hull(i+1,1,s)
        b.strut(top,[n[0]-.043,n[1]+.316,n[2]],.078,pine)
      }
    }
    for(const i of [2.714,6.437,7.288]){
      const [x,y,z]=hull(i,.729,s)
      b.tube([x,y,z-.074*s],[x,y,z+.094*s],.157,gold,12)
      b.tube([x,y,z+.086*s],[x,y,z+.101*s],.116,iron,12)
    }
  }
  b.strut(hull(end,0,0),hull(end,1,0),.178,beam)
  b.tube([1.669,1.456,0],[3.847,2.316,0],.105,bark,8,.57)
  b.tube([1.899,1.506,0],[2.123,2.676,-.116],.115,beam,8,.819)
  b.tube([2.123,2.676,-.116],[2.112,2.991,-.106],.088,cut,6,.041)
  b.tube([2.123,2.669,-.127],[2.216,2.832,-.123],.058,pine,5,.062)
  const mast=(y:number):P=>[-.273-.162*(y-1.242),y,-.084]
  b.tube(mast(1.192),mast(6.373),.136,beam,10,.51)
  for(const y of [1.74,1.88,4.959,5.272,5.349,5.844,6.289])
    b.tube(mast(y),mast(y+.055),y<2 ? .153 : .106,rope)
  // Rigging fore and aft, side shrouds and ratlines.
  b.tube([-3.176,2.521,0],mast(5.786),.024,beam)
  b.tube([3.807,2.282,0],mast(5.803),.024,beam)
  for(const s of sides){
    const lower=[hull(2.33,1,s),hull(3.317,1,s)]
    const top:P=[-.965,5.336,.81*s]
    b.tube(mast(5.336),top,.048,bark)
    for(const foot of lower)b.tube(foot,top,.019,dark,5)
    const step=(p:P,h:number):P=>[p[0]*(1-h)+top[0]*h,p[1]*(1-h)+top[1]*h,p[2]*(1-h)+top[2]*h]
    for(let j=1;j<10;j++)if(j!==4)b.tube(step(lower[0],j*.074),step(lower[1],j*.074),.014,rope,5)
  }
  // A striped, wind-filled square sail. Missing patches and irregular hems
  // leave actual openings visible against the sky from either side.
  const canvas=(i:number,j:number):P=>{
    const u=i/14,v=j/7
    const h=5.11-v*(2.46+.218*sin(i*3.401)+.12*sin(.763*i))+(u-.5)*.317
    return [mast(h)[0]+(u-.5)*(3.436+.508*v),h,.106+.602*sin(PI*v)*(.514+.486*sin(PI*u))]
  }
  b.tube([-2.897,4.924,.051],[1.166,5.312,.051],.081,bark)
  for(let i=0;i<14;i++){
    const color=Math.floor(i/2)%2?white:red
    for(let j=0;j<7;j++){
      const a=canvas(i,j), c=canvas(i+1,j+1)
      if((i===10&&j>=4)||(i===2&&j>4)||(i===6&&j===3))continue
      if((i===4||i===8||i===13)&&j===6)b.face(a,canvas(i+1,j),c,color)
      else b.quad(a,canvas(i+1,j),c,canvas(i,j+1),color)
    }
    if(i%2===0)b.tube(canvas(i,0),[canvas(i,0)[0],canvas(i,0)[1]+.066,.014],.031,rope,5)
  }
  b.face([1.296,4.091,-.124],[3.443,2.486,-.037],[1.534,2.212,-.108],cream)
  b.face([1.296,4.091,-.124],[1.534,2.212,-.108],[1.173,2.553,-.116],white)
  b.tube([1.296,4.091,-.124],[1.263,4.184,-.059],.024,bark)
  b.tube([1.534,2.212,-.108],[1.492,1.449,-.533],.021,bark)
  const flag:P=[-1.686,6.206,.045]
  b.face(mast(6.357),mast(5.883),flag,red)
  b.face(mast(6.357),flag,[-2.307,6.462,.166],red)
  b.face(mast(5.883),[-2.113,5.972,.123],flag,red)
  b.rock(-1.108,6.379,-.081,.094,.085,.09,gold)
}

export function makeLandmark(kind:Landmark):T.Group{
  const root=new T.Group(), b=new Parts()
  root.name='Landmark-'+kind
  if(kind==='mill')mill(b,root)
  if(kind==='mine'){
    const glass=new Batch()
    ridgeArt(b,glass)
    glass.mesh(root,false,new T.MeshBasicMaterial({vertexColors:true}))
  }
  if(kind==='wreck')b.group([0,0,-.118],[.105,0,-.041],()=>wreck(b))
  b.finish(root)
  return root
}
export function animateLandmark(root:T.Group,time:number,wind:number){
  const r=rotor.get(root)
  if(!r)return
  // Integrate rather than multiplying absolute time by a changing wind speed.
  if(Number.isFinite(r.last))r.mesh.rotation.z-=Math.max(0,time-r.last)*(.215+.763*wind)
  r.last=time
}
