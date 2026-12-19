import * as T from 'three'
import {halfGauge,liftGates,oreTrack} from '../visuals/ridge'
import {Batch,V,C,tau,sin,cos,rng} from '../core/geometry'
import type {Block,Point,Room} from './room'

const sides=[-1,1]
const coal=0x1b2535,iron=0x35435b,steel=0x77869a,edge=0xbac3bf
const bark=0x663a30,oak=0xa35932,pine=0xcd8046,cut=0xefaa62
const brass=0xf9a633,gold=0xffdd77,coral=0xff4527,teal=0x117782
const archLamp=2.012
const granite=[0x384561,0x465372,0x565e7c,0x495373,0x394765,0x353953]
const up=new V(0,1,0),cube=new T.BoxGeometry()

class Stonework extends Batch{
  bar(a:Point,b:Point,r:number,color:number,ratio=1,n=8){
    this.pole(new V(...a),new V(...b),r,ratio,color,n)
  }
  timber(a:Point,b:Point,w:number,color:number,d=w){
    const p=new V(...a),axis=new V(...b).sub(p),length=axis.length()
    p.addScaledVector(axis,.5)
    this.add(cube,p.x,p.y,p.z,w,length,d,color,new T.Quaternion().setFromUnitVectors(up,axis.normalize()))
  }
  facet(a:T.Vector3,b:T.Vector3,c:T.Vector3,base:number,cap=base){
    const n=T.Triangle.getNormal(a,b,c,new V())
    this.tri(a,b,c,base,cap)
    for(let i=1;i<=3;i++)n.toArray(this.n,this.n.length-i*3)
  }
}

// Rings of staggered rock faces wrap both the gallery and the central pillar.
// Floor colour darkens near the walls and under fixed machinery.
function cavern(b:Stonework,blocks:Block[],rand:()=>number){
  const pick=()=>granite[Math.floor(rand()*granite.length)]
  function wall(x:number,z:number,w:number,d:number,inside:boolean){
    const outward=inside?-1:1, steps=[Math.ceil(w/1.6),Math.ceil(d/1.6)]
    const corners=[[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]]
    let prev:T.Vector3[]=[]
    for(const h of [-.48,.72,2.6,4.63,6.2,7.4]){
      const ring:T.Vector3[]=[]
      for(let j=0;j<4;j++){
        const [ax,az]=corners[j],[bx,bz]=corners[(j+1)%4]
        for(let k=0;k<steps[j%2];k++){
          const u=(k+(k===0?0:rand()*.62-.31))/steps[j%2]
          const s=outward*((h>4.6?.46*(h-4.6):0)+rand()*.54-.38)
          const dx=j===1||j===3||k===0?Math.sign((ax+u*(bx-ax))-x):0
          const dz=j===0||j===2||k===0?Math.sign((az+u*(bz-az))-z):0
          ring.push(new V(ax+u*(bx-ax)+s*dx,h+rand()*.69-.35,az+u*(bz-az)+s*dz))
        }
      }
      if(prev.length)for(let i=0;i<ring.length;i++){
        const j=(i+1)%ring.length
        b.facet(prev[i],prev[j],ring[i],pick())
        b.facet(ring[i],prev[j],ring[j],pick())
      }
      prev=ring
    }
  }
  wall(0,-2,17.6,24,true)
  wall(0,-4.8,3.5,5.4,false)
  blocks.push([0,-.2,-2,20,.4,26],[0,6.1,-2,20,.8,26],
    [-9.4,3,-2,1.58,6.5,26],[9.4,3,-2,1.58,6.5,26],
    [0,3,-14.6,18,6.5,1.2],[0,3,10.6,18,6.5,1.2],
    [0,3,-4.8,3.74,6.5,5.66],[0,2,-1.5,3.5,4.2,1.32],[0,1.17,-.483,2.2,2.46,1.13])
  b.box(0,6.95,-2,20,1.47,26,0x172336)
  for(let i=0;i<93;i++){
    const x=18*rand()-9,z=25*rand()-14.5
    b.rock(x,6.66,z,1.55+rand(),.84+rand()*.65,1.35+rand(),pick(),0,rand()*3,.23)
    if(i%3===0)b.bar([x,6.4,z],[x+.16,4.87+rand(),z-.17],.42+rand()*.3,0x28344e,.04,5)
  }
  const floor=[0x726977,0x727385,0x706d79,0x6a6979,0x636473,0x757483]
  const tone=()=>floor[Math.floor(rand()*floor.length)]
  let prev:T.Vector3[]=[]
  for(let j=0;j<=36;j++){
    const row:T.Vector3[]=[]
    for(let i=0;i<=28;i++)row.push(new V(i*.7-9.8+rand()*.4-.2,-rand()*.022,j*.7-14.6+rand()*.4-.2))
    if(prev.length)for(let i=1;i<row.length;i++){
      b.facet(prev[i-1],row[i-1],prev[i],tone())
      b.facet(prev[i],row[i-1],row[i],tone())
    }
    prev=row
  }
  for(let i=0;i<b.p.length;i+=3){
    const x=Math.abs(b.p[i]),y=b.p[i+1],z=b.p[i+2]
    if(y>.1)continue
    const nearest=Math.min(8.8-x,12-Math.abs(z+2),
      Math.max(x-1.85,Math.abs(z+4.8)-2.9),Math.max(x-1.75,Math.abs(z+1.5)-.65))
    const ao=.39+.61*T.MathUtils.smoothstep(nearest,-.18,1.38)
    for(let k=0;k<3;k++)b.c[i+k]*=ao
  }
  // Talus collects in pockets, leaving the route clear.
  for(const s of sides){
    for(const end of [-11.9,7.9]){
      blocks.push([s*7.42,1.92,end,2.8,4,4.2])
      for(let k=0;k<9;k++){
        b.rock(s*(7.49+rand()),rand()*2.4-.34,end+rand()*2-1,1.66,1.25+rand()*.8,1.48,pick(),0,k,.45)
      }
    }
    for(let i=0;i<36;i++){
      const z=rand()*22-13,x=s*(8.84-rand()*.15)
      b.rock(x,.025,z,.29+rand()*.27,.11+rand()*.32,.3+rand()*.33,pick(),0,z,.25)
    }
  }
  for(let i=0;i<73;i++){
    const x=rand()*16.8-8.4,z=rand()*22.8-13.4
    for(let j=0;j<5;j++){
      const r=.042+rand()*.096
      b.rock(x+rand()*.92-.46,.007,z+rand()*.71-.35,r,r*.4,r*.8,pick(),0,j,.15)
    }
  }
}

// Prism tips and fractured edges glow independently of the lantern circuit.
function crystals(stone:Stonework,glow:Stonework,x:number,z:number,size:number,rand:()=>number){
  const colors=[0x28dfee,0x29b0fc,0x65fcff,0x4df4fa,0x267be2,0x2295ec]
  for(let i=0;i<10;i++){
    const a=i*tau/9,w=i?size*(.052+.052*rand()):size*.139
    const da=i?.21*size:.04*size,h=i?size*(.18+.61*rand()):size
    const base=new V(x+da*cos(a),.012,z+da*sin(a))
    stone.rock(base.x,.08,base.z,w*1.77,w*.83,w*1.74,granite[i%6],0,a,.3)
    const axis=new V(cos(a)*h*(i?.6:.085),h,sin(a)*h*(i?.36:.12))
    const rot=new T.Quaternion().setFromUnitVectors(up,axis.clone().normalize())
    const ring=(j:number,v:number,r:number)=>{
      const t=j*tau/6+a+.2
      return new V(r*cos(t),0,r*sin(t)).applyQuaternion(rot).add(base).addScaledVector(axis,v)
    }
    const tip=base.clone().add(axis)
    for(let j=0;j<6;j++){
      const p=ring(j,0,w*.73),q=ring(j+1,0,w*.73)
      const u=ring(j,j%2?.69:.78,w),v=ring(j+1,j%2?.78:.69,w)
      const color=colors[(i+j)%6]
      glow.facet(q,p,u,0x142e91,color)
      glow.facet(u,v,q,color,0x142e91)
      glow.facet(v,u,tip,j%2?0x89fcff:0x24cbff,0xf1ffff)
      if(j%3===0)glow.facet(u,u.clone().lerp(v,.12),p.clone().lerp(u,.47),0xfffaff,color)
    }
  }
}


// Riveted timber sets and diagonals flank each opening.
function portal(b:Stonework,blocks:Block[],x:number,z:number,r:number,top:number){
  b.box(x,top,z,2*r+.73,.36,.4,oak)
  b.box(x,top+.2,z,2*r+.86,.095,.46,pine)
  for(const s of sides){
    const u=x+s*r
    blocks.push([u,top*.5,z,.52,top,.52])
    b.box(u,top/2,z,.38,top,.38,oak)
    b.box(u-s*.17,top/2,z,.05,top,.384,pine)
    b.box(u,.15,z,.59,.32,.58,granite[1])
    b.timber([u,top-1.49,z],[u-s*1.49,top,z],.218,pine,.24)
    for(const h of [.43,top-1.4,top-.32,top]){
      b.box(u,h,z,.433,.182,.443,iron)
      for(const side of sides)b.bar([u,h,z],[u,h,z+.245*side],.052,brass,1,6)
    }
    for(const t of [.14,.57,.88]){
      const y=top*t
      b.timber([u-.1,y,z+.191],[u-.056,y+.331,z+.191],.018,bark)
    }
  }
  blocks.push([x,top,z,2*r,.43,.46])
}

// Painted wayfinding boards over the two drifts.
function sign(b:Stonework,x:number){
  const y=3.581,z=-1.907
  for(const s of sides)b.bar([x+s*.53,4.348,z],[x+s*.53,y,z],.019,iron)
  b.box(x,y,z,1.504,.762,.128,cut)
  b.box(x,y,z+.062,1.424,.678,.055,x<0?0x812e25:teal)
  for(const s of sides)b.rock(x+.614*s,y,z+.096,.037,.036,.021,brass)
  if(x<0){
    for(const s of sides)b.box(x-.038*s,y+.114*s,z+.096,.102,.357,.037,gold,0,-.731)
    b.box(x,y,z+.095,.312,.08,.036,gold)
  }else{
    b.box(x,y,z+.108,.52,.232,.034,edge)
    b.box(x,y+.107,z+.109,.636,.064,.037,gold)
    for(const s of sides)b.bar([x+.156*s,y-.186,z+.089],[x+.156*s,y-.186,z+.141],.079,brass)
  }
}

function lift(b:Stonework,bright:Stonework,blocks:Block[]){
  // Both bays use the same gate and pictograms as the upper landing.
  liftGates(b,bright,true)
  blocks.push([.83,1.9,9.9,4.42,4,.495])
  b.box(.83,1.493,10.134,4.367,3.2,.429,coal)
  b.box(.83,3.041,9.818,4.532,.136,.517,pine)
  for(const x of [-1.198,2.865]){
    b.box(x,3.862,9.813,.251,4.728,.375,oak)
    b.box(x,3.533,9.813,.303,.227,.416,iron)
  }
  for(const s of sides)b.bar([.711+s*.914,3.09,9.748],[.711+s*.914,6.4,9.748],.041,steel)
}

function railway(b:Stonework,blocks:Block[]){
  // A curved narrow-gauge spur leads from the lift to the stopped skip.
  const track=new T.CatmullRomCurve3([[oreTrack,9.8],[oreTrack,6],[2.21,4.46],[3.61,1.93],
    [4.48,.32],[4.48,-2.85],[6.54,-5.71],[6.54,-8.24]].map(([x,z])=>new V(x,0,z)))
  const count=42
  let last:Point[]=[]
  for(let i=0;i<=count;i++){
    const p=track.getPointAt(i/count),d=track.getTangentAt(i/count)
    const a=Math.atan2(-d.x,-d.z),pair:Point[]=[]
    b.box(p.x,.005,p.z,1.48,.065,.181,i%3?bark:oak,a)
    for(const s of sides){
      const x=p.x-halfGauge*d.z*s,z=p.z+halfGauge*d.x*s
      const cur:Point=[x,.069,z]
      if(i){
        const prev=last[s===1?1:0]
        b.timber(prev,cur,.076,steel)
        b.timber([prev[0],.108,prev[2]],[x,.108,z],.027,edge)
      }
      if(i%2)b.box(x,.039,z,.162,.05,.132,iron,a)
      pair.push(cur)
    }
    last=pair
  }
  const x=6.54,z=-7.07
  blocks.push([x,.663,z,1.29,1.38,1.93])
  for(const s of sides){
    for(const t of sides){
      b.bar([x+s*.378,.312,z+t*.509],[x+s*.54,.312,z+t*.509],.22,coal,1,12)
      b.bar([x+s*.52,.312,z+t*.509],[x+s*.57,.312,z+t*.509],.157,steel,1,12)
      b.bar([x+s*.52,.312,z+t*.509],[x+s*.596,.312,z+t*.509],.066,brass,1,6)
    }
    b.box(x+.578*s,.84,z,.129,.684,1.75,steel,0,-.17*s)
    for(const t of sides){
      b.box(x+.641*s,.84,z+.593*t,.094,.69,.094,iron,0,-.17*s)
      for(const h of [.614,1.094])b.rock(x+s*(.696+.17*(h-.84)),h,z+.593*t,.045,.045,.045,brass)
    }
    b.box(x,.826,z+s*.826,1.19,.683,.091,steel)
    b.box(x,.84,z+s*.875,.34,.34,.034,brass,0,.785)
    b.box(x,.84,z+s*.899,.21,.21,.026,coal,0,.785)
  }
  for(const h of [.471,1.158])b.box(x,h,z,h<1?1.189:1.47,.107,1.829,iron)
  const random=rng(495)
  for(let i=0;i<27;i++){
    const a=random()-.5,c=random()*1.41-.705
    b.rock(x+a,1.23-(a*a+c*c)*.41,z+c,.231,.231,.239,granite[i%6],0,i,.48)
  }
}

function survey(b:Stonework,blocks:Block[]){
  const x=6.7,z=-2.8
  blocks.push([x,.464,z,1.97,.928,1.03],[7.957,.693,-2.914,1.18,1.396,.49])
  for(const s of sides){
    for(const t of sides)b.box(x+.84*s,.427,z+.342*t,.119,.845,.13,bark)
    b.box(x,.78,z+.375*s,1.96,.178,.13,oak)
    b.box(x,.436,z+.377*s,1.947,.119,.078,pine,0,.21*s)
  }
  for(let i=-1;i<2;i++)b.box(x,.883,z+i*.332,2.012,.103,.325,i===0?pine:cut)
  // A clothbound survey log, wavy pages, a pencil and a rolled plan.
  b.box(x,.963,z+.027,.96,.041,.679,0x942c2b)
  for(const s of sides){
    b.box(x+.22*s,1.016,z+.031,.437,.073,.616,0xffde8b,0,s*.09)
    b.box(x+.22*s,1.062,z+.031,.437,.019,.616,0xfff4d1,0,s*.09)
    for(let j=0;j<5;j++)b.box(x+.216*s,1.077,z-.138+j*.068,j%2?.212:.29,.009,.019,iron,0,s*.09)
  }
  b.bar([x-.8,.976,z+.174],[x-.507,.976,z-.177],.025,coral)
  b.bar([x+.58,1.019,z-.326],[x+.82,1.019,z+.182],.101,0xfbdc9c,1,10)
  b.box(x+.728,1.015,z-.012,.23,.23,.058,teal,.442)
  // A retired pick hung by the survey bench.
  b.bar([8.36,.025,-2],[8.19,1.405,-2.24],.053,pine)
  b.box(8.19,1.34,-2.24,.194,.177,.167,steel)
  for(const s of sides)b.bar([8.19,1.34,-2.24],[8.15,1.227,-2.24+s*.497],.077,steel,.09)
}

function breaker(b:Stonework,blocks:Block[]){
  const x=-6.9,z=-5.6
  blocks.push([x,.865,z,1.34,1.73,1.05],[-8.016,1.31,z,1.14,2.62,.57])
  b.box(-7.936,1.173,z,.134,2.326,.141,iron)
  b.box(x,.12,z,1.37,.24,1.09,coal)
  b.box(x,.647,z,1.05,1.092,.861,iron)
  for(const s of sides){
    b.box(x+.492*s,.686,z,.105,.968,.91,brass)
    for(let j=0;j<6;j++)b.box(x+.544*s,.489+j*.073,z,.048,.024,.43,coal)
    b.box(x+s*.276,1.23,z,.082,.376,.344,iron)
  }
  b.box(x,1.116,z,1.219,.074,1.01,brass)
  b.box(x,.698,z+.438,.411,.411,.032,brass,0,.785)
  b.box(x,.698,z+.459,.348,.348,.024,coal,0,.785)
  for(const s of sides)b.box(x-.019*s,.696+.074*s,z+.484,.073,.244,.035,gold,0,-.694)
  b.box(x,.696,z+.483,.172,.06,.038,gold)
  b.bar([x-.365,1.324,z],[x+.365,1.324,z],.087,steel)
  const handle=new Stonework()
  for(const s of sides){
    handle.box(.19*s,.316,0,.075,.654,.093,edge)
    handle.bar([.173*s,.619,0],[.35*s,.619,0],.089,brass)
  }
  handle.bar([-.281,.619,0],[.281,.619,0],.102,coral,1,12)
  return handle
}

function vault(b:Stonework,blocks:Block[]){
  const z=-12
  blocks.push([0,.525,z,1.76,1.062,1.092],[0,.91,-12.797,1.754,1.82,.64])
  for(const s of sides){
    b.box(.947*s,1.21,-13.063,.2,2.52,.194,bark)
    b.box(.947*s,2.138,-13.063,.248,.15,.235,brass)
  }
  for(const h of [.479,1.353,2.343])b.box(0,h,-13.061,2.201,.169,.156,oak)
  // A crossed-pick seal repeats the plaque on the headframe above ground.
  b.box(0,2.349,-12.956,1.202,.811,.109,brass)
  b.box(0,2.349,-12.89,1.132,.749,.042,teal)
  for(const s of sides){
    b.box(.013*s,2.323,-12.85,.661,.054,.051,cut,0,.739*s)
    b.box(.236*s,2.547,-12.812,.29,.069,.08,edge,0,-.815*s)
  }
  for(const s of sides){
    b.box(.619*s,.174,z,.236,.345,1.02,iron)
    b.box(.79*s,.454,z,.117,.624,.937,teal)
    b.box(0,.454,z+.46*s,1.723,.624,.108,teal)
    for(const t of sides){
      b.box(.57*s,.443,z+.52*t,.127,.523,.044,brass)
      for(const y of [.288,.609])b.rock(.57*s,y,z+.548*t,.03,.032,.023,gold)
    }
  }
  b.box(0,.221,z,1.759,.147,1.07,iron)
  b.box(0,.297,z,1.54,.052,.82,coal)
  b.box(0,.728,z+.54,.211,.181,.063,brass)
  for(const s of sides){
    b.box(.82*s,.729,z,.139,.079,1.065,brass)
    b.box(0,.729,z+.473*s,1.755,.079,.123,brass)
  }
  const lid=new Stonework()
  lid.box(0,.132,.533,1.748,.266,1.058,teal)
  lid.box(0,.263,.533,1.72,.087,1.01,steel)
  for(const s of sides){
    lid.box(s*.57,.158,.533,.128,.336,1.074,brass)
    lid.box(0,.043,.533+s*.499,1.774,.087,.094,iron)
  }
  lid.box(0,.089,1.094,.293,.287,.078,brass,0,.785)
  lid.box(0,.089,1.145,.173,.173,.051,coal,0,.785)
  lid.box(0,.089,1.176,.087,.087,.022,gold,0,.785)
  // Crossed picks on the inner side of the lid.
  for(const s of sides){
    lid.box(.021*s,-.021,.56,.624,.058,.046,cut,.82*s)
    lid.box(.238*s,-.026,.327,.228,.067,.079,edge,-.75*s)
  }
  return lid
}


function lamp(b:Stonework,glass:Stonework|null,x:number,y:number,z:number){
  for(const s of sides){
    b.bar([x,y+.147*s,z],[x,y+.201*s,z],.134,iron)
    b.bar([x,y+.196*s,z],[x,y+.224*s,z],.107,brass)
  }
  for(let j=0;j<6;j++){
    const u=x+.116*cos(j*tau/6),v=z+.116*sin(j*tau/6)
    b.bar([u,y-.174,v],[u,y+.183,v],.011,iron,1,5)
  }
  glass?.bar([x,y-.152,z],[x,y+.155,z],.112,0xfff2af,1,8)
  b.bar([x,y+.217,z],[x,y+.299,z],.06,iron)
}

// Festoon follows the left fork. Sparks of light travel to the vault in order.
function wire(scene:T.Scene,b:Stonework){
  const bulbs=[[-6.9,-5.61],[-6.11,-7.4],[-5.02,-9.46],[-3.36,-10.57],[-1.7,-11.31],[0,-12]]
  const glass=new Stonework()
  glass.bar([0,-.152,0],[0,.155,0],.112,0xfff2af)
  const g=glass.mesh(scene,false,new T.MeshBasicMaterial({vertexColors:true}))
  let prev:Point=[-7.44,.381,-5.6]
  const cable=(at:Point)=>{
    b.bar(prev,at,.036,coal,1,6)
    prev=at
  }
  cable([-7.93,.435,-5.6])
  cable([-7.93,4.2,-5.6])
  const bulbs3d=bulbs.map(([x,z],i)=>{
    const h=3.07+.24*sin(i*2.78)
    cable([(x+prev[0])*.5,3.96,(z+prev[2])*.5])
    cable([x,4.21,z])
    b.bar([x,4.18,z],[x,h+.245,z],.027,iron)
    b.bar([x,4.15,z],[x,5.96,z],.015,steel)
    lamp(b,null,x,h,z)
    const bulb=g.clone()
    bulb.position.set(x,h,z)
    scene.add(bulb)
    return bulb
  })
  scene.remove(g)
  const on=new T.MeshBasicMaterial({vertexColors:true}),off=new T.MeshLambertMaterial({color:0x749698})
  const track=new T.CatmullRomCurve3([[-6.91,.025,-5.58],[-6.29,.025,-7.16],[-5.59,.025,-8.96],
    [-4.11,.025,-10.38],[-2.26,.025,-11.14],[0,.025,-11.94]].map(([x,y,z])=>new V(x,y,z)))
  const lit=new Stonework()
  const count=46
  let last=track.getPointAt(0)
  for(let i=1;i<=count;i++){
    const p=track.getPointAt(i/count),q=last.clone().lerp(p,.77)
    b.pole(last,p,.052,1,coal,6)
    const lift=new V(0,.046,0)
    lit.pole(last.clone().add(lift),q.add(lift),.018,1,0xffde62,6)
    last=p
  }
  const streak=lit.mesh(scene,false,new T.MeshBasicMaterial({vertexColors:true}))
  const perLink=streak.geometry.index!.count/count
  return (power:number)=>{
    bulbs3d.forEach((p,i)=>p.material=power>(i+.12)/6?on:off)
    streak.geometry.setDrawRange(0,Math.floor(power*count)*perLink)
  }
}

function auras(scene:T.Scene){
  const bytes=new Uint8Array(64*64*4).fill(255)
  for(let i=0;i<4096;i++){
    const f=Math.max(0,1-Math.hypot(i%64-31.5,Math.floor(i/64)-31.5)/32)
    bytes[4*i+3]=Math.round(255*f*f*f)
  }
  const map=new T.DataTexture(bytes,64,64)
  map.magFilter=map.minFilter=T.LinearFilter
  map.needsUpdate=true
  return (x:number,y:number,z:number,color:number,size:number,opacity:number)=>{
    const sprite=new T.Sprite(new T.SpriteMaterial({
      map,color,transparent:true,opacity,blending:T.AdditiveBlending,depthWrite:false
    }))
    sprite.scale.setScalar(size)
    sprite.position.set(x,y,z)
    scene.add(sprite)
    return sprite
  }
}

function dust(scene:T.Scene,rand:()=>number){
  const motes=new T.BufferGeometry()
  const xyz=new T.BufferAttribute(new Float32Array(158*3),3)
  for(let i=0;i<xyz.count;i++)xyz.setXYZ(i,rand()*15-7.5,rand()*4.84,rand()*22-13)
  motes.setAttribute('position',xyz)
  const dots=new T.Points(motes,new T.PointsMaterial({size:.025,opacity:.72,
    color:0xaff9ff,transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  scene.add(dots)
  return (t:number)=>{
    dots.position.set(.11*sin(t*.73),.13*cos(t*.39),.17*sin(t*.43))
    dots.material.opacity=.51+.12*sin(t*1.49)
  }
}

export function mineRoom():Room{
  const scene=new T.Scene(),blocks:Block[]=[],rand=rng(724)
  const rock=new Stonework(),glass=new Stonework(),shell=new Stonework()
  scene.background=C(0x172538)
  scene.fog=new T.FogExp2(0x162840,.036)
  cavern(shell,blocks,rand)
  lift(rock,glass,blocks)
  portal(rock,blocks,0,2.76,4.01,4.51)
  for(const s of sides){
    for(const z of [-2.05,-7.52])portal(rock,blocks,5.013*s,z,2.979,4.41)
    sign(rock,4.86*s)
    // Long stringers hold the gallery together.
    for(const x of [2.024,8.006])rock.box(s*x,4.736,-4.79,.262,.219,6.73,bark)
    rock.bar([s*3.96,4.48,2.718],[s*5.15,3.83,.214],.042,coal)
    rock.bar([s*5.15,3.83,.214],[s*5.82,4.41,-2.05],.042,coal)
    const x=s*archLamp
    rock.bar([x,4.46,2.761],[x,3.485,2.761],.031,iron)
    lamp(rock,glass,x,3.214,2.761)
  }
  railway(rock,blocks)
  survey(rock,blocks)
  const handle=breaker(rock,blocks).mesh(scene)
  handle.position.set(-6.9,1.324,-5.6)
  const lid=vault(rock,blocks).mesh(scene)
  lid.position.set(0,.784,-12.532)
  const energize=wire(scene,rock)
  // Quartz fans break up the silhouette of the narrow pillar between the drifts.
  crystals(rock,glass,0,-1.68,3.623,rand)
  const fans=[[-8.13,.67,1.51],[8.09,2.9,2.13],[-6.68,-10.34,2.37],
    [5.28,-13.4,1.9],[2.31,-13.53,1.11],[1.01,-7.71,1.26]]
  for(const [x,z,h] of fans){
    crystals(rock,glass,x,z,h,rand)
    blocks.push([x,h*.47,z,h*1.09,h,h*.772])
  }
  // Bake the reflected blue light from the remote seams without additional
  // point lights. The central crystal has a separate pulsing light.
  for(let i=0;i<shell.c.length;i+=3){
    for(const [x,z,h] of fans){
      const d2=(shell.p[i]-x)**2+(shell.p[i+1]-.52*h)**2+(shell.p[i+2]-z)**2
      const weight=Math.max(0,1-d2/(h*h*1.5))**2
      shell.c[i+1]+=.32*weight
      shell.c[i+2]+=.66*weight
    }
  }
  lamp(rock,glass,7.72,1.136,-2.93)
  rock.bar([7.77,.039,-2.93],[7.77,1.019,-2.93],.073,iron)
  lamp(rock,glass,-7.91,2.466,-5.6)
  // The fill light can reach the floor through the roof. Machinery and the
  // player cast contact shadows on the shell, separately from the gem glow.
  shell.mesh(scene,false,new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
  rock.mesh(scene)
  glass.mesh(scene,false,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}))

  scene.add(new T.HemisphereLight(0xbcdcff,0xa287a0,1.66))
  const fill=new T.DirectionalLight(0xaed9ff,1.29)
  fill.position.set(-5,17.5,5.5)
  fill.target.position.z=-2
  fill.castShadow=true
  fill.shadow.mapSize.set(1024,1024)
  Object.assign(fill.shadow.camera,{left:-15.5,right:15.5,top:16,bottom:-16,near:1,far:36})
  fill.shadow.normalBias=.019
  fill.shadow.bias=-.00027
  scene.add(fill,fill.target)
  const light=(x:number,y:number,z:number,color:number,intensity:number,distance:number)=>{
    const p=new T.PointLight(color,intensity,distance,1.83)
    p.position.set(x,y,z)
    scene.add(p)
    return p
  }
  const aura=auras(scene),motes=dust(scene,rand)
  for(const s of sides){
    light(archLamp*s,2.991,2.81,0xff9b38,17.5,7.9)
    aura(archLamp*s,3.212,2.765,0xff9a31,2.51,.81)
    aura(1.177*s,1.831,9.556,0xff9a31,2.07,.73)
  }
  const quartz=light(0,1.791,.077,0x15caff,22.6,7.75)
  aura(.162,2.46,-.93,0x228aff,5.9,.48)
  light(7.38,1.63,-2.59,0xffac45,6.5,5.53)
  aura(7.72,1.136,-2.93,0xffac45,2.17,.71)
  light(-7.34,2.28,-5.42,0xff8d2f,9.1,5.67)
  aura(-7.91,2.466,-5.6,0xff8d2f,2.44,.71)
  const circuit=light(0,2.57,-11.51,0xffae49,0,8.91)
  const vaultGlow=aura(0,2.997,-11.97,0xffab3b,3.6,0)
  let power=0,first=true
  return {
    scene,blocks,spawn:[0,0,5.7],
    spots:{exit:[0,1.6,9.61],lever:[-6.9,1.8,-5.6],note:[6.7,1.55,-2.8],chest:[0,1.4,-12]},
    update(t,dt,active,opened){
      power=active?(first?1:Math.min(1,power+.76*dt)):0
      energize(power)
      const turn=active?.984:-.822,open=opened?-1.74:0
      handle.rotation.x=first?turn:T.MathUtils.damp(handle.rotation.x,turn,16,dt)
      lid.rotation.x=first?open:T.MathUtils.damp(lid.rotation.x,open,7,dt)
      first=false
      circuit.intensity=19.7*T.MathUtils.smoothstep(power,.77,1)
      vaultGlow.material.opacity=circuit.intensity*.039
      quartz.intensity=22.6+1.6*sin(t*1.97)+.8*sin(t*3.17)
      motes(t)
    }
  }
}
