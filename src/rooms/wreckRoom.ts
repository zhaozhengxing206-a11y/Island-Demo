import * as T from 'three'
import {Batch,V,C,PI,tau,sin,cos,rng} from '../core/geometry'
import type {Room,Point,Block} from './room'

const oak=0xb46940,cedar=0xcf8550,beam=0x62392e,walnut=0x8d4931,pitch=0x362836
const brass=0xf7aa35,gold=0xffdc75,rope=0xe8b269,bone=0xffe7af,iron=0x213448,steel=0x526573
const blue=0x144957,teal=0x147c81,mint=0x55dbbb,red=0xdc3a2f,burgundy=0x962c32
const sides=[-1,1],cube=new T.BoxGeometry()

class Timber extends Batch{
  line(a:Point,b:Point,r:number,col:number,ratio=1,sides=7){
    this.pole(new V(...a),new V(...b),r,ratio,col,sides)
  }
  board(a:Point,b:Point,width:number,depth:number,col:number){
    const v=new V(...b).sub(new V(...a)),mid=new V(...a).lerp(new V(...b),.5)
    const q=new T.Quaternion().setFromUnitVectors(new V(0,1,0),v.clone().normalize())
    this.add(cube,mid.x,mid.y,mid.z,width,v.length(),depth,col,q)
  }
  cloth(a:Point,b:Point,c:Point,col:number){
    const p=new V(...a),q=new V(...b),r=new V(...c)
    const n=T.Triangle.getNormal(p,q,r,new V())
    this.tri(p,q,r,col)
    this.tri(r,q,p,col)
    for(let k=0;k<6;k++)n.toArray(this.n,this.n.length-18+k*3)
    for(let k=this.n.length-9;k<this.n.length;k++)this.n[k]*=-1
  }
  ring(center:Point,r:number,w:number,col:number,plane:'xy'|'xz'|'yz',count=18){
    const [x,y,z]=center
    const p=(a:number):Point=>plane==='xy'?[x+r*sin(a),y+r*cos(a),z]
      :plane==='xz'?[x+r*sin(a),y,z+r*cos(a)]:[x,y+r*cos(a),z+r*sin(a)]
    for(let i=0;i<count;i++)this.line(p(tau*i/count),p(tau*(i+1)/count),w,col,1,6)
  }
}

// The abandoned helm has been rigged as a hoist. Its ropes run over
// two overhead sheaves and end at the crosspiece of the cargo grate.
function hoist(b:Timber,scene:T.Scene){
  const wheel=new Timber(),gate=new Timber(),lines=new Timber()
  for(const x of [-1.6,1.6,3.2]){
    b.line([x,4.45,-3.4],[x,4.45,-2.92],.31,walnut,1,14)
    b.line([x,4.45,-2.96],[x,4.45,-2.88],.24,brass,1,14)
    b.line([x,4.45,-2.89],[x,4.45,-2.82],.095,iron)
    b.line([x,4.72,-3.09],[x,5.53,-3.09],.085,iron)
  }
  b.line([-1.6,4.74,-3.14],[3.2,4.74,-3.14],.048,rope)
  for(const s of sides){
    const a=1.6*s
    lines.line([a,-1,0],[a,0,0],.048,rope)
    gate.box(a,.448,.205,.17,.446,.389,iron)
    gate.rock(a,.429,.406,.055,.055,.059,brass)
  }
  b.line([3.2,4.73,-3.21],[3.2,4.73,-1.37],.081,rope)
  b.box(3.2,4.57,-1.37,.3,1.95,.27,beam)
  b.line([3.2,4.5,-1.37],[3.65,4.5,-1.37],.29,brass)
  b.line([3.55,4.49,-1.37],[3.55,1.33,-1.37],.075,rope)
  b.box(3.2,.12,-1.25,1.74,.24,1.04,beam)
  for(const x of [2.68,3.72]){
    b.box(x,.86,-1.22,.24,1.46,.36,walnut)
    for(const y of [.34,1.47])b.box(x,y,-1.22,.27,.11,.42,brass)
  }
  b.box(3.2,1.29,-1.23,1.48,.38,.52,beam)
  b.line([3.2,1.33,-1.72],[3.2,1.33,-.83],.32,iron,1,12)
  for(let i=0;i<6;i++)b.line([3.2,1.33,-1.57+i*.081],[3.2,1.33,-1.5+i*.081],.37,rope,1,14)
  for(let j=0;j<8;j++){
    const a=tau*j/8
    const p=(r:number,z=0):Point=>[r*sin(a),r*cos(a),z]
    wheel.line(p(.18),p(1.02),.074,cedar)
    wheel.line(p(.28),p(.35),.09,brass)
    wheel.line(p(.84),p(1.02),.075,walnut,1.28)
    wheel.rock(...p(1.02),.085,.085,.085,j===0?mint:brass)
    wheel.rock(...p(.715,.118),.044,.044,.024,gold)
  }
  wheel.ring([0,0,0],.714,.132,walnut,'xy',24)
  wheel.ring([0,0,.092],.714,.036,brass,'xy',24)
  wheel.line([0,0,-.17],[0,0,.16],.257,brass,1,12)
  wheel.line([0,0,.163],[0,0,.181],.195,blue,1,12)
  wheel.box(0,0,.19,.192,.192,.034,mint,0,PI/4)

  for(let i=-5;i<=5;i++){
    const x=i*.38
    gate.box(x,1.84,0,.142,3.69,.17,iron)
    gate.box(x,.22,0,.184,.186,.203,steel)
  }
  for(const y of [.13,1.47,2.91,3.55]){
    gate.box(0,y,0,4.28,.18,.235,blue)
    for(let i=-5;i<=5;i++)gate.rock(i*.38,y,.131,.047,.047,.027,i%2?brass:steel)
  }
  // Brass keyhole in a diamond plate.
  gate.box(0,1.47,.134,.82,.82,.09,brass,0,PI/4)
  gate.box(0,1.47,.195,.695,.695,.04,burgundy,0,PI/4)
  gate.line([0,1.55,.21],[0,1.55,.26],.146,iron,1,12)
  gate.box(0,1.392,.24,.121,.246,.035,iron)
  const helm=wheel.mesh(scene),grate=gate.mesh(scene),cables=lines.mesh(scene)
  helm.name='Wheel'
  grate.name='Portcullis'
  cables.position.set(0,4.556,-3.225)
  helm.position.set(3.2,1.33,-.76)
  grate.position.z=-3.61
  return (travel:number)=>{
    helm.rotation.z=-travel*PI*2.43
    grate.position.y=travel*3.72
    cables.scale.y=4.1-grate.position.y
  }
}

function chartTable(b:Timber){
  const x=-3.5,z=2.2
  for(const s of sides)for(const t of sides){
    b.box(x+s*1.11,.448,z+t*.51,.177,.91,.17,walnut)
    b.box(x+s*1.11,.117,z+t*.51,.202,.108,.19,brass)
  }
  b.box(x,.764,z,2.49,.224,1.147,beam)
  for(let i=-1;i<=1;i++)b.box(x,.92,z+i*.429,2.79,.122,.421,i?oak:cedar)
  // Rolled chart with painted islets, bearings and a red X.
  b.box(x-.49,.991,z+.033,1.134,.02,.885,bone,.04)
  for(const s of sides)b.line([x-.49+s*.556,1.047,z-.445],[x-.49+s*.556,1.047,z+.513],.059,0xfad58b)
  for(let j=0;j<4;j++){
    b.rock(x-.522+.143*sin(j*2.3),1,z-.229+j*.159,.14,.008,.133,teal)
    b.box(x-.91+j*.162,1.014,z+.264-j*.097,.085,.008,.027,walnut,.5)
  }
  for(const s of sides)b.box(x-.261,1.016,z-.118,.161,.011,.033,red,.773*s)
  // The open log rests on the starboard corner.
  for(const s of sides){
    const a=x+.569+s*.241
    b.box(a,1.015,z+.194,.506,.072,.689,burgundy,0,s*.114)
    b.box(a,1.076,z+.194,.451,.081,.624,bone,0,s*.114)
    for(let j=0;j<7;j++)b.box(a,1.12,z-.052+.072*j,j===6?.148:.32,.012,.012,j?beam:red,0,s*.114)
  }
  b.box(x+.573,1.124,z+.399,.061,.012,.43,red)
  b.box(x+.574,1.048,z+.628,.061,.16,.019,red)
  const p:Point=[x+.679,1.138,z-.289]
  b.line([p[0],.985,p[2]],p,.115,blue,.73)
  b.line(p,[p[0]+.404,1.732,p[2]],.018,gold,.33)
  const end:Point=[p[0]+.413,1.777,p[2]]
  b.cloth(p,[p[0]+.123,1.551,p[2]-.049],end,bone)
  b.cloth(p,[p[0]+.291,1.39,p[2]+.036],end,0xf6b953)
  for(const [a,c,s] of [[-4.189,1.712,.37],[-2.488,1.866,.291],[-2.352,2.047,.184]]){
    b.line([a,.98,c],[a,.98+s,c],.082,teal,.94)
    b.line([a,.98+s,c],[a,1.047+s,c],.075,teal,.45)
    b.line([a,1+s,c],[a,1.167+s,c],.037,teal)
    b.line([a,1.136+s,c],[a,1.179+s,c],.041,rope)
  }
}

function coffer(b:Timber,scene:T.Scene){
  const z=-8.7,top=new Timber(),treasure=new Timber()
  b.box(0,.071,z,2.04,.143,1.28,beam)
  b.box(0,.464,z,1.94,.756,1.183,blue)
  for(let i=0;i<4;i++)b.box(0,.234+i*.17,z,1.951,.155,1.205,i%2?teal:0x228d88)
  for(const s of sides){
    for(const x of [.514,.918]){
      b.box(x*s,.467,z,.139,.716,1.245,brass)
      for(const y of [.244,.646])b.rock(x*s,y,z+.63,.036,.036,.027,gold)
    }
    b.box(1.013*s,.454,z,.106,.159,.28,brass)
    b.ring([1.082*s,.356,z],.133,.029,brass,'yz',10)
  }
  for(const y of [.138,.835])b.box(0,y,z,2.038,.112,1.259,brass)
  b.box(0,.765,z+.647,.311,.287,.062,brass,0,PI/4)
  b.rock(0,.762,z+.684,.143,.143,.081,mint,0,0,.71)
  b.box(0,.884,z,1.83,.021,1.071,iron)
  // The lid origin follows the rear hinge instead of the centre of the box.
  top.box(0,.04,.621,2.053,.086,1.274,brass)
  for(let j=0;j<9;j++){
    const a=(j+.5)*PI/9
    const p=(r:number):Point=>[0,.028+r*sin(a),.621+r*cos(a)]
    const rot=new T.Quaternion().setFromAxisAngle(new V(1,0,0),PI/2-a)
    top.add(cube,...p(.591),2.005,.068,.226,j%2?teal:blue,rot)
    for(const x of [-.931,-.514,.514,.931]){
      const [,h,d]=p(.636)
      top.add(cube,x,h,d,.129,.044,.235,brass,rot)
    }
    for(const s of sides){
      const edge=(i:number):Point=>[s,.029+.612*sin(i*PI/9),.621+.612*cos(i*PI/9)]
      top.cloth([s,.035,.621],edge(j),edge(j+1),blue)
    }
  }
  const random=rng(2831)
  for(let i=0;i<84;i++){
    const x=(random()-.5)*1.528,d=(random()-.5)*.866
    const cap=.931+.232*(1-Math.hypot(x,d))+.076*random()
    treasure.line([x,.882,z+d],[x,cap,z+d],.086,i%2?gold:brass,1,8)
    if(i%9===0)treasure.rock(x,cap+.063,z+d,.088,.117,.073,i%2?mint:red,0,x,d)
  }
  const lid=top.mesh(scene),coins=treasure.mesh(scene)
  lid.position.set(0,.894,z-.621)
  return (amount:number)=>{
    lid.rotation.x=-1.64*amount
    coins.position.y=-.45*T.MathUtils.smoothstep(amount,.57,.98)
    coins.visible=amount<.98
  }
}

function cargo(b:Timber,blocks:Block[]){
  function cask(x:number,z:number){
    const p=(y:number):Point=>[x,y,z]
    b.line(p(.014),p(.686),.476,walnut,1.23,12)
    b.line(p(.686),p(1.351),.586,oak,.81,12)
    for(let k=0;k<12;k++){
      const a=tau*(k+.5)/12
      const edge=(r:number,y:number):Point=>[x+r*sin(a),y,z+r*cos(a)]
      b.line(edge(.46,.024),edge(.566,.686),.015,beam)
      b.line(edge(.566,.686),edge(.461,1.34),.015,beam)
    }
    for(const y of [.054,.307,.914,1.196]){
      const r=.614-.161*Math.abs(.64-y)
      b.line(p(y),p(y+.088),r,iron,1,12)
      b.line(p(y+.073),p(y+.09),r+.005,steel,1,12)
    }
    b.line(p(1.352),p(1.364),.399,cedar,1,12)
    b.rock(x+.165,1.367,z,.076,.018,.081,beam)
    blocks.push([x,.677,z,1.01,1.35,1.01])
  }
  function crate(x:number,z:number,h=0){
    b.box(x,h+.623,z,1.215,1.211,1.222,walnut)
    for(const s of sides){
      for(const y of [.093,1.162]){
        b.box(x,h+y,z+.632*s,1.385,.16,.128,cedar)
        b.box(x+.632*s,h+y,z,.126,.169,1.239,oak)
      }
      for(const t of sides)b.box(x+.592*s,h+.629,z+.61*t,.155,1.013,.15,oak)
      b.box(x,h+.638,z+s*.643,1.368,.118,.091,cedar,0,s*PI/4)
    }
    blocks.push([x,h+.628,z,1.36,1.256,1.36])
  }
  crate(-4.53,7.4);crate(-4.53,7.4,1.256);crate(-3.12,7.4)
  crate(3.39,8.9);crate(4.79,8.9);crate(4.79,8.9,1.256)
  cask(-3.7,5.98);cask(-4.843,5.81);cask(4.44,7.33)
  cask(-4.6,-1.72);cask(-4.27,-6.38);cask(-3.47,-5.18)
  crate(4.7,-5.12);crate(3.27,-5.12);cask(4.61,-6.49)
  for(const [x,z] of [[-3.5,8.97],[3.4,6.34],[-3.64,-7.7]]){
    for(const r of [.34,.43,.52,.61])b.ring([x,.063,z],r,.046,rope,'xz')
  }
}

// The left-hand post carries an old stock anchor and a frayed sail.
function rigging(b:Timber,blocks:Block[]){
  for(const [x,z] of [[-2.78,-1.18],[-3.35,-9.83],[3.35,-9.83]]){
    b.line([x,0,z],[x,5.61,z],.362,beam,.83,10)
    for(const y of [.087,.786,2.31,4.57,5.18])b.line([x,y,z],[x,y+.135,z],.417,iron,1,10)
    for(let i=0;i<6;i++)b.line([x,.224+.085*i,z],[x,.298+.085*i,z],.401,rope,1,11)
    blocks.push([x,2.8,z,.81,5.6,.81])
  }
  const a=-2.78
  blocks.push([a,1.559,-.709,1.505,1.72,.181])
  b.ring([a,2.278,-.696],.139,.035,brass,'xy',12)
  b.box(a,1.484,-.688,.123,1.454,.108,iron)
  b.box(a,1.966,-.69,1.192,.151,.153,cedar)
  for(const s of sides){
    b.line([a,.742,-.69],[a+s*.478,.911,-.69],.071,steel)
    b.line([a+s*.478,.911,-.69],[a+s*.745,1.27,-.69],.074,steel)
    b.cloth([a+s*.426,1.192,-.695],[a+s*.76,1.365,-.695],[a+s*.732,.981,-.695],iron)
  }
  // Snapped mast, loose lines and red-white striped cloth from the exterior.
  blocks.push([-4.249,3.359,-.956,1.952,2.215,.571],[-2.204,4.262,-.956,2.26,2.002,.571])
  b.line([-5.18,4.039,-1.13],[-.89,5.114,-1.161],.112,oak)
  const sheet=(i:number,j:number):Point=>{
    const u=i/10,v=j/4
    return [-5.151+u*4.147+.048*v,4.036+u*1.046-v*(1.144+.34*sin(i*2.15)+.44*(1-u)),
      -1.04+.183*sin(u*PI*4)+.28*sin(v*PI)]
  }
  for(let i=0;i<10;i++)for(let j=0;j<4;j++){
    if(i===2&&j>=2||i===7&&j===3)continue
    const color=Math.floor(i/2)%2?bone:red
    b.cloth(sheet(i,j),sheet(i+1,j),sheet(i,j+1),color)
    if(j!==3||i%3)b.cloth(sheet(i+1,j),sheet(i+1,j+1),sheet(i,j+1),color)
  }
  for(const side of sides){
    const p=(u:number):Point=>[side*4.48,5.351-.931*sin(PI*u),6.51-9.843*u]
    for(let j=0;j<16;j++)b.line(p(j/16),p((j+1)/16),.038,rope)
  }
}

function deck(b:Timber,blocks:Block[]){
  const random=rng(372)
  blocks.push([0,-.25,-.6,11.8,.5,23.2],[0,5.86,-.6,11.8,.55,23.2],
    [0,2.8,10.97,11.8,5.6,.44],[0,2.8,-12.16,11.8,5.6,.44])
  b.box(0,-.148,-.6,11.8,.222,23.2,pitch)
  b.box(0,5.75,-.6,11.8,.3,23.2,beam)
  for(let j=0;j<27;j++){
    const x=(j-13)*.43
    let z=-12.088
    for(let i=0;i<5;i++){
      const d=i===4?10.91-z:i===0?2+3*random():4.387
      b.box(x,-.042,z+d/2,.42,.084,d-.014,[oak,walnut,0xa8613e,0xb9784e][Math.floor(random()*4)])
      for(const s of sides)b.box(x+.132*s,.001,z+.069,.036,.004,.036,beam,PI/4)
      for(let k=0;k<3;k++)b.box(x+random()*.325-.162,.001,z+d*(.2+.59*random()),.01,.003,.19+.34*random(),walnut)
      z+=d
    }
    b.box(x,5.62,-.6,.42,.102,23.2,j%3?walnut:beam)
  }
  // Inlaid compass rose and a patterned runner leading into the stern cabin.
  for(const [r,y,c] of [[1.79,.007,brass],[1.74,.011,blue],[1.596,.015,teal]])
    b.line([0,.002,2.23],[0,y,2.23],r,c,1,32)
  for(let j=0;j<16;j++){
    const a=tau*j/16
    const p=(a:number,r:number,y:number):Point=>[sin(a)*r,y,2.23-cos(a)*r]
    b.box(...p(a,1.67,.016),.049,.008,.087,gold,-a)
    if(j%2)continue
    const d=j%4?1.1:1.538
    const tip=p(a,d,.024)
    for(const s of sides)b.cloth(p(a,0,.019),p(a+s*PI/4,.315,.026),tip,s>0?bone:j===0?red:brass)
  }
  b.line([0,.02,2.23],[0,.032,2.23],.216,blue,1,16)
  b.line([0,.033,2.23],[0,.039,2.23],.136,brass,1,12)
  b.box(0,.01,-7.683,4.49,.02,6.18,burgundy)
  for(const s of sides){
    for(const r of [1.99,2.14])b.box(r*s,.023,-7.69,.043,.009,6.08,brass)
    for(let j=0;j<16;j++)b.box(s*2.059,.026,-4.886-j*.371,.096,.012,.096,bone,PI/4)
  }
  for(let j=0;j<8;j++){
    const z=9.77-j*2.918
    b.box(0,5.3,z,11.52,.543,.306,beam)
    blocks.push([0,5.3,z,11.52,.543,.306])
    for(const s of sides){
      b.board([s*5.364,3.672,z],[s*3.81,5.241,z],.319,.284,walnut)
      b.board([s*5.037,.017,z],[s*5.553,2.791,z],.297,.314,walnut)
      b.board([s*5.553,2.791,z],[s*5.29,5.29,z],.316,.359,beam)
      b.box(s*5.312,1.415,z,.375,.226,.36,iron)
      blocks.push([s*5.33,2.55,z,.544,5.1,.34])
    }
  }
}

function bulkheads(b:Timber,lit:Timber,blocks:Block[]){
  // Stern windows look out over a strip of moving sea beyond the transom.
  b.box(0,2.8,10.971,11.73,5.65,.127,pitch)
  for(let i=0;i<16;i++){
    const y=.177+i*.351
    b.box(0,y,10.86,11.61,.348,.194,i%2?walnut:oak)
    if(i<3||i>11)b.box(0,y,-12.032,11.64,.348,.206,i%2?blue:teal)
    else for(const s of sides)b.box(4.385*s,y,-12.032,2.858,.348,.206,i%2?blue:teal)
    if(i>=11)b.box(0,y,-3.613,4.54,.346,.351,i%2?blue:teal)
    for(const s of sides)b.box(3.952*s,y,-3.613,3.696,.346,.352,i%2?blue:teal)
  }
  for(let j=-3;j<=3;j++){
    const h=j%3===0?.215:.122
    b.box(.982*j,2.605,-11.943,h,3.325,.309,j%3===0?beam:brass)
  }
  for(const y of [1.022,2.452,3.53,4.21])b.box(0,y,-11.902,6.086,y<1.1?.218:.106,.276,brass)
  for(const y of [.349,3.826,5.23])b.box(0,y,-11.791,11.53,.161,.149,beam)
  blocks.push([0,4.722,-3.6,4.55,1.994,.56])
  for(const s of sides){
    const x=s*3.95
    blocks.push([x,2.8,-3.61,3.84,5.6,.57],[s*5.678,2.8,-.6,.718,5.6,23.4])
    b.box(5.849*s,2.8,-6.601,.096,5.664,11.187,pitch)
    b.box(5.849*s,2.8,8.086,.096,5.664,5.819,pitch)
    if(s<0)b.box(5.849*s,2.8,2.038,.085,5.664,6.387,pitch)
    b.box(2.184*s,2.8,-3.627,.358,5.63,.609,beam)
    for(const y of [.31,1.19,3.58,4.952]){
      b.box(2.184*s,y,-3.626,.403,.196,.663,brass)
      b.rock(2.184*s,y,-3.263,.058,.058,.037,iron)
    }
    b.box(x,1,-3.394,3.33,.104,.124,brass)
    b.box(x,3.678,-3.395,3.33,.132,.146,beam)
    b.box(x,4.192,-11.543,1.606,2.779,.238,burgundy)
    b.box(x,2.84,-11.538,1.612,.131,.266,brass)
    blocks.push([x,4.192,-11.543,1.607,2.782,.266])
    // The escape ladder terminates in a bright open hatch.
    b.line([s*.668,.035,10.119],[s*.668,5.662,10.6],.096,rope)
    b.box(s*1.329,2.8,10.613,.318,5.633,.334,beam)
    for(let j=0;j<16;j++){
      const y=.19+j*.351
      const cut=s>0&&j>1&&j<13
      if(!cut)b.box(5.714*s,y,-.61,.219,.347,23.13,j%3===1?oak:walnut)
      else{
        const lo=.168+.873*cos(j*3.07)+.187*sin(j)
        const hi=4.196+.817*sin(j*2.43)
        b.box(5.714,y,(lo-12.18)/2,.219,.347,lo+12.18,j%2?cedar:oak)
        b.box(5.714,y,(hi+10.93)/2,.219,.347,10.93-hi,j%2?walnut:oak)
        for(const q of [lo,hi]){
          const dir=q===lo?1:-1
          b.cloth([5.598,y-.16,q],[5.55,y+.13,q+dir*.556],[5.598,y+.167,q],cedar)
        }
      }
    }
    // Riveted portholes.
    for(const z of s<0?[1.99,7.724,-6.381,-9.046]:[7.724,-6.381,-9.046]){
      b.line([5.625*s,2.499,z],[5.441*s,2.499,z],.838,iron,1,18)
      b.ring([5.357*s,2.499,z],.664,.131,brass,'yz')
      lit.line([5.422*s,2.499,z],[5.349*s,2.499,z],.568,0x8ef7ff,1,18)
      for(let k=0;k<9;k++)b.rock(5.223*s,2.499+.662*sin(tau*k/9),z+.662*cos(tau*k/9),.039,.039,.04,beam)
    }
  }
  b.box(0,3.864,-3.602,4.466,.252,.522,beam)
  b.box(0,3.806,-3.327,4.112,.059,.06,brass)
  b.box(0,2.74,10.691,2.347,5.39,.211,blue)
  for(let i=0;i<15;i++)b.box(0,.237+i*.362,10.118+i*.032,1.505,.109,.112,cedar)
  lit.box(0,4.698,10.574,2.352,1.47,.124,0x9efbff)
  blocks.push([0,2.8,10.44,1.556,5.6,.656])
}

// Open water is seen through both the torn planking and the stern windows.
// A moving patch of refracted light falls across the deck below the breach.
function tide(scene:T.Scene){
  const sky=C(0xbceeff),dark=C(0x214b74)
  const background=sky.clone()
  scene.background=background
  scene.fog=new T.Fog(0x78b6be,10,39)
  const uniforms={t:{value:0},night:{value:0}}
  const vertexShader=`
    varying vec3 p;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
    }`
  const material=new T.ShaderMaterial({uniforms,vertexShader,fragmentShader:`
    uniform float t,night;
    varying vec3 p;
    void main(){
      vec2 q=p.xz;
      float a=sin(q.y*3.4+q.x+t*1.7+sin(q.x*2.0-t));
      float b=cos(q.x*1.5-q.y*4.7+t*1.4+cos(q.x-t*.36));
      vec3 c=mix(vec3(.10,.81,.84),vec3(.09,.55,.81),smoothstep(7.,24.,length(q)));
      float d=length(cameraPosition-p);
      c+=.037*(a+b)+(.48*(1.-smoothstep(11.,22.,d)))*smoothstep(1.72,1.87,a+b);
      c=mix(c,vec3(.71,.91,1.),smoothstep(20.,76.,d));
      gl_FragColor=vec4(c*mix(vec3(1.),vec3(.15,.37,.56),night),1.);
    }`})
  const sea=new T.Mesh(new T.PlaneGeometry(190,190),material)
  sea.name='HoldWater'
  sea.rotation.x=-PI/2
  scene.add(sea)
  const shoal=new Batch()
  for(const [x,z,s] of [[-7,-25,3.4],[-3,-28,1.8],[24,6,3],[19,-7,2.2],[27,-7,4.2]]){
    shoal.rock(x,.62,z,s*1.2,s*.78,s,0x477681,0,.31)
    shoal.rock(x,s*.49,z,s*1.07,s*.58,s*.89,0x468c7c,0,.31)
    shoal.rock(x+s*.11,s*.785,z,s*.813,s*.423,s*.74,0x789c58,0,.31)
  }
  shoal.mesh(scene,false)
  const shine=new T.Mesh(new T.PlaneGeometry(8,5.67),new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms,vertexShader,fragmentShader:`
    uniform float t,night;
    varying vec3 p;
    void main(){
      vec2 q=p.xz;
      float d=length((q-vec2(4.,2.22))*vec2(.242,.366));
      float f=sin(q.x*3.2+sin(q.y*3.+t)+t);
      float g=cos(q.y*5.3+sin(q.x*3.-t)-.83*t);
      float caustic=1.-smoothstep(.03,.22,abs(f+g+sin(2.35*q.y+1.3*t)));
      float alpha=(1.-smoothstep(.18,1.,d))*(.21+.39*caustic);
      gl_FragColor=vec4(.22,.88,1.,alpha*(1.-.44*night));
    }`
  }))
  shine.position.set(4,.041,2.22)
  shine.rotation.x=-PI/2
  scene.add(shine)
  const light=new T.PointLight(0x60e5ff,27,9,1.63)
  light.position.set(4.9,2.821,2.13)
  scene.add(light)
  return (t:number,night:number)=>{
    uniforms.t.value=t;uniforms.night.value=night
    background.copy(sky).lerp(dark,night)
    scene.fog!.color.copy(sky).lerp(dark,.44+.55*night)
    light.intensity=(27+2.3*sin(t))*(1-.49*night)
    sea.position.y=-.356+.073*sin(t*1.73)
  }
}

function lights(b:Timber,scene:T.Scene,blocks:Block[]){
  const light=new Timber()
  const bytes=new Uint8Array(32*32*4).fill(255)
  for(let i=0;i<1024;i++){
    const d=Math.hypot(i%32-15.5,Math.floor(i/32)-15.5)/16
    bytes[i*4+3]=Math.round(255*Math.max(0,1-d)**2.42)
  }
  const map=new T.DataTexture(bytes,32,32)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  const halo=new T.SpriteMaterial({map,color:0xffac43,blending:T.AdditiveBlending,
    depthWrite:false,transparent:true,opacity:.772})
  for(const [x,y,z] of [[-3.617,2.935,2.69],[2.25,3.183,-2.706],[0,3.931,8.812],[-2.433,3.047,-8.693],[2.433,3.047,-8.693]]){
    blocks.push([x,y+.044,z,.436,.75,.436])
    b.line([x,y+.356,z],[x,5.59,z],.023,rope)
    b.line([x,y+.199,z],[x,y+.419,z],.251,blue,.34,8)
    b.line([x,y-.333,z],[x,y-.229,z],.19,brass,1.22,8)
    light.line([x,y-.233,z],[x,y+.209,z],.171,0xffed9a,1.18,8)
    for(let j=0;j<6;j++){
      const a=tau*j/6
      b.line([x+.185*sin(a),y-.23,z+.185*cos(a)],[x+.214*sin(a),y+.215,z+.214*cos(a)],.018,iron)
    }
    const glow=new T.Sprite(halo)
    glow.position.set(x,y,z)
    glow.scale.setScalar(2.7)
    scene.add(glow)
  }
  light.mesh(scene,false,new T.MeshBasicMaterial({vertexColors:true}))
  const lamps=[[-3.354,2.38,2.686,15],[2.151,2.34,-1.243,17],[0,2.848,-8.134,25],[0,3.472,8.837,14]]
    .map(([x,y,z,power])=>{
      const lamp=new T.PointLight(0xffb05d,power,8,1.7)
      lamp.position.set(x,y,z)
      scene.add(lamp)
      return {lamp,power}
    })
  const sky=new T.HemisphereLight(0xe2f5ff,0xfeb98e,1.372)
  const rim=new T.DirectionalLight(0xacffff,1.023)
  rim.position.set(4,8,-9)
  rim.castShadow=true
  Object.assign(rim.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:.2,far:34})
  rim.shadow.mapSize.set(1024,1024)
  rim.shadow.normalBias=.023
  rim.shadow.bias=-.0003
  scene.add(sky,rim)
  return (t:number,night:number)=>{
    sky.intensity=1.372-.307*night
    rim.intensity=1.023-.531*night
    lamps.forEach(({lamp,power},i)=>lamp.intensity=power*(1+.036*sin(t*4.8+i)+.017*cos(t*11.62+i*3)))
    halo.opacity=.78+.06*sin(t*5.13)
  }
}

export function wreckRoom():Room{
  const scene=new T.Scene(),shell=new Timber(),b=new Timber(),lit=new Timber(),blocks:Block[]=[]
  scene.name='赤帆号 · 货舱与船尾室'
  deck(shell,blocks)
  bulkheads(shell,lit,blocks)
  cargo(b,blocks)
  rigging(b,blocks)
  chartTable(b)
  const raise=hoist(b,scene),open=coffer(b,scene)
  blocks.push([-3.5,.893,2.2,2.793,1.786,1.298],[3.2,1.184,-1.114,1.907,2.368,1.124],
    [0,.713,-8.7,2.029,1.42,1.285])
  const water=tide(scene),lanterns=lights(b,scene,blocks)
  // Key light passes through the hull. Opaque props and the explorer still cast shadows.
  shell.mesh(scene,false)
  b.mesh(scene)
  const glass=new T.MeshBasicMaterial({vertexColors:true})
  lit.mesh(scene,false,glass)
  const moon=C(0x5986bb)
  let travel=-1,amount=-1
  return {
    scene,blocks,spawn:[0,0,6.8],
    gates:[[0,1.855,-3.521,4.179,3.71,.565]],
    spots:{exit:[0,1.697,10.026],note:[-3.5,1.597,2.2],lever:[3.2,2.381,-.543],chest:[0,1.781,-8.7]},
    update(t,dt,active,opened,night){
      travel=travel<0?+active:Math.min(+active,travel+dt*1.172)
      amount=amount<0?+opened:Math.min(+opened,amount+dt*1.63)
      raise(travel*travel*(3-2*travel))
      open(amount*amount*(3-2*amount))
      water(t,night)
      lanterns(t,night)
      glass.color.set(0xffffff).lerp(moon,night)
    }
  }
}
