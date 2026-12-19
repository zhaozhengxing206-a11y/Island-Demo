import * as T from 'three'
import { Batch, V, cos, sin, tau, rng } from '../core/geometry'

// Flat faces keep the split timber and the calcite bands crisp at a distance.
function face(b:Batch, color:number, ...points:T.Vector3[]) {
  const n=points[1].clone().sub(points[0]).cross(points[2].clone().sub(points[0])).normalize()
  const tint=new T.Color(color), start=b.p.length/3
  points.forEach((v,i)=>{
    b.p.push(v.x,v.y,v.z)
    b.n.push(n.x,n.y,n.z)
    b.c.push(tint.r,tint.g,tint.b)
    if(i>=2)b.i.push(start,start+i-1,start+i)
  })
}

function driftwood(b:Batch,rand:()=>number) {
  function branch(left:T.Vector3,right:T.Vector3,r:number,bark:number) {
    const axis=right.clone().sub(left).normalize()
    const up=new V(0,1,0), side=new V().crossVectors(axis,up).normalize()
    up.crossVectors(side,axis)
    const rays=Array.from({length:9},(_,i)=>{
      const a=i*tau/9
      return up.clone().multiplyScalar(cos(a)).addScaledVector(side,sin(a)).multiplyScalar(r*(.87+rand()*.19))
    })
    const ends=[left,right].map((p,k)=>rays.map((ray,i)=>
      p.clone().addScaledVector(ray,k?.82:1).addScaledVector(axis,(k?1:-1)*r*(rand()*.35+(i===3?.65:0)))))
    for(let j=0;j<9;j++){
      const next=(j+1)%9
      face(b,j===8?0xde9859:j===4?0x693921:bark,ends[0][j],ends[0][next],ends[1][next],ends[1][j])
    }
    for(const [k,end] of ends.entries()) {
      const rim=k?end:end.slice().reverse()
      const center=k?right:left
      const heart=rim.map(v=>center.clone().lerp(v,.62))
      for(let j=0;j<9;j++){
        const next=(j+1)%9
        face(b,0xffd38a,rim[j],rim[next],heart[next],heart[j])
        face(b,j===3?0x884225:0xd68c49,heart[j],heart[next],center)
      }
    }
  }
  branch(new V(-.55,.12,-.13),new V(.49,.1,-.22),.133,0x885136)
  branch(new V(-.61,.13,.18),new V(.62,.12,.09),.14,0xad6339)
  branch(new V(-.42,.32,-.06),new V(.48,.31,.045),.125,0xb97a43)
  const fork=new V(.21,.31,.02),tip=new V(.38,.45,-.11)
  b.pole(fork,tip,.067,.65,0x8c4e2d,6)
  b.pole(tip,new V(.39,.46,-.12),.043,.88,0xffce82,6)
  b.pole(new V(-.21,.15,.2),new V(-.33,.28,.32),.045,.35,0x814427,6)
}

function limestone(b:Batch,rand:()=>number) {
  function slab(x:number,z:number,w:number,h:number,d:number,tint:number) {
    const phase=rand()*tau
    const corners=Array.from({length:8},(_,i)=>{
      const a=phase+i*tau/8
      return {u:cos(a)*(.9+.18*rand()),v:-sin(a)*(.87+.18*rand()),noise:rand()-.5}
    })
    // Both edges follow the same fracture so the mineral seam wraps the whole rock.
    const ring=(y:number,r:number,tilt:number)=>corners.map(({u,v,noise})=>
      new V(x+w*(u*r-.19*y),h*(y+tilt*(u*.17+v*.08+noise*.14)),z+d*(v*r+.1*y)))
    const rings=[ring(0,.95,0),ring(.45,.932,1),ring(.515,.929,1),ring(.81,.91,.51),ring(.97,.64,.32)]
    const shades=[0x65758a,0xf5f1d9,tint,0xa9b7c0]
    for(let j=0;j<8;j++){
      const next=(j+1)%8
      for(let k=0;k<4;k++){
        const low=rings[k],high=rings[k+1]
        face(b,shades[k],low[j],low[next],high[next],high[j])
      }
      face(b,0xc1ccd1,rings[4][j],rings[4][next],new V(x-.2*w,h,z))
    }
  }
  slab(-.11,-.13,.55,1.11,.49,0x899bae)
  slab(.36,.12,.42,.7,.45,0x7b899c)
  slab(-.28,.28,.35,.48,.31,0x97a8b4)
  for(let i=0;i<7;i++){
    const a=i*tau/7
    b.rock(.62*cos(a),.082,.57*sin(a),.16,.1+rand()*.06,.17,i%2?0x889ba7:0x566d82,0,a,.17)
  }
}

export function beachArt(kind:'log'|'pebble'|'stone',scale:number,seed:number):T.Group {
  const root=new T.Group(), b=new Batch(), rand=rng(seed)
  if(kind==='log')driftwood(b,rand)
  else if(kind==='stone')limestone(b,rand)
  else {
    // A cool, water-polished stack, with one honey-coloured pebble near its foot.
    const pebble=(x:number,y:number,z:number,r:number,tint:number)=>
      b.rock(x,y,z,r,r*.58,r*.77,tint,1,rand()*.81-.4,rand()*.29-.14)
    pebble(-.185,.11,-.04,.26,0x668597)
    pebble(.18,.113,-.12,.227,0x93adba)
    pebble(.05,.073,.18,.171,0x526b80)
    pebble(-.02,.258,-.067,.193,0xd6d9cc)
    pebble(.31,.062,.092,.111,0xe5b774)
    pebble(-.24,.05,.201,.095,0x9db7bc)
  }
  const geo=b.mesh(root).geometry
  geo.computeBoundingBox()
  const box=geo.boundingBox!, center=box.getCenter(new V()),size=box.getSize(new V())
  const [width,height]=kind==='log'?[1.3,.46]:kind==='pebble'?[.9,.36]:[1.45,1.12]
  geo.translate(-center.x,-box.min.y,-center.z)
  geo.scale(width/size.x,height/size.y,width/size.x)
  root.scale.setScalar(scale)
  return root
}
