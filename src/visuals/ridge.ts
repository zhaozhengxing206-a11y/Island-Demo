import {BoxGeometry,Quaternion} from 'three'
import {Batch,V,cos,sin,tau,PI,rng} from '../core/geometry'
import type {Block,Point} from '../rooms/room'

// Mine coordinates are relative to the centre of the upper landing. Positive
// Z is outdoors, in front of the cage. The station below uses the same gauge.
const rise=.16,run=.37,count=7,foot=1.95
const top=rise*(count+1),landing=foot-count*run,end=-2.5
const stairs=-2.5,width=1.52,rails=[-3.183,-1.926]
const passenger=.916, cargo=-.577
export const oreTrack=2.035,halfGauge=.473
const cartZ=1.102
const sides=[-1,1]

const solid=(x:number,z:number,w:number,d:number,h:number):Block=>[x,(h-.23)/2,z,w,h+.23,d]
export const ridgeBlocks:Block[]=[
  // Passenger doors, divider, outer posts and recessed goods bay.
  solid(-.073,-.152,2.633,2.396,6.85),
  solid(-1.536,-.015,.43,2.646,4.5),
  solid(1.175,.815,.24,1.08,3.12),
  solid(oreTrack,-1,1.62,.695,6.85),
  solid(2.858,-.033,.203,2.634,5.2),
  [oreTrack,4.519,0,1.61,3.697,2.6],
  // The rail stop and the loaded wagon are clear of the passenger steps.
  solid(oreTrack,cartZ,1.453,1.872,1.75),
  solid(oreTrack,2.189,1.442,.199,.359),
  solid(0,1.347,2.109,.798,.113),
  // Operator's landing and the winch brake at its right edge.
  solid(stairs,(landing+end)/2,width,landing-end,top),
  solid(-1.594,-1.741,.633,1.458,2.604),
  solid(stairs,end+.065,width,.13,top+.92)
]
for(let j=0;j<count;j++)ridgeBlocks.push(solid(stairs,foot-(j+.5)*run,width,run,(j+1)*rise))
for(const x of rails){
  for(let j=0;j<count;j+=2){
    const span=Math.min(2,count-j)
    ridgeBlocks.push(solid(x,foot-(j+span*.5)*run,.123,span*run,(j+span)*rise+.877))
  }
  ridgeBlocks.push(solid(x,(landing+end)/2,.123,landing-end,top+.92))
}


const beam=0x603325,oak=0x975336,wood=0xc67740,pine=0xe49b50,cut=0xffc976
const iron=0x253743,steel=0x4c6775,edge=0x8193a1,brass=0xe79633,gold=0xffc250
const green=0x146467,teal=0x188187,navy=0x123846
const wire=0xc89764,slate=0x636373
const cube=new BoxGeometry(),pitch=(a:number)=>new Quaternion().setFromAxisAngle(new V(1,0,0),a)
function rod(b:Batch,p:Point,q:Point,r:number,col:number,n=8,r2=1){
  b.pole(new V(...p),new V(...q),r,r2,col,n)
}

function lantern(b:Batch,glass:Batch,x:number,y:number,z:number){
  for(const side of sides){
    rod(b,[x,y+side*.14,z],[x,y+side*.194,z],.118,iron)
    rod(b,[x,y+side*.189,z],[x,y+side*.207,z],.085,brass)
    for(const t of sides)b.box(x+.076*side,y,z+t*.074,.016,.315,.017,iron)
  }
  rod(glass,[x,y-.14,z],[x,y+.14,z],.105,0xffeda6)
}

// The upper and lower landings share a passenger gate, a recessed freight
// shutter and their symbols. The lift arrows point in opposite directions.
export function liftGates(b:Batch,glass:Batch,below:boolean){
  const s=below?-1:1,z=below?9.871:passenger
  const cart=below?z:cargo
  b.box(0,1.33,z-.078*s,2.31,2.714,.13,iron)
  b.box(oreTrack,1.33,cart-.078*s,1.646,2.714,.13,iron)
  for(let k=0;k<12;k++){
    const x=(k-5.5)*.17
    b.box(x,1.316,z,.159,2.413,.081,k%2?green:teal)
    glass.box(x,1.789,z+.043*s,.127,.618,.024,below?0x8edada:0x61bec3)
  }
  for(let k=0;k<10;k++){
    b.box(oreTrack,.238+k*.238,cart,1.54,.222,.115,k%3?steel:0x516f73)
  }
  for(const dir of sides){
    b.box(.502*dir,.802,z+.062*s,1.382,.103,.071,steel,0,.767*dir)
    b.box(.048*dir,1.354,z+.101*s,.084,2.502,.061,iron)
    for(const y of [.211,1.443,1.793,2.102,2.405]){
      b.box(.533*dir,y,z+.079*s,.956,.077,.059,iron)
      if(y!==1.793)b.box(.924*dir,y,z+.117*s,.04,.04,.02,gold)
    }
    b.box(.19*dir,1.126,z+.145*s,.059,.345,.077,gold)
    b.box(oreTrack+.536*dir,1.316,cart+.084*s,.086,2.43,.046,iron)
  }
  for(const x of [-1.177,1.177,2.851]){
    const t=x>2?cart:z
    b.box(x,1.341,t,.232,2.812,.281,steel)
    for(const y of [.24,2.386])b.box(x,y,t,.251,.146,.307,brass)
    if(x<2)lantern(b,glass,x,1.831,z+.259*s)
  }
  b.box(0,2.661,z,2.588,.266,.381,oak)
  const plaque=below?z-.205:1.281
  b.box(0,2.724,plaque,.711,.578,.12,brass)
  b.box(0,2.724,plaque+.071*s,.65,.523,.048,navy)
  for(const dir of sides)glass.box(.104*dir,2.68+.044*(1-s),plaque+.102*s,.329,.067,.025,0xffe79a,0,.722*dir*s)
  glass.box(0,2.77-.046*(1-s),plaque+.103*s,.077,.277,.023,0xffe79a)
  // Cargo emblem, matched by the small cart sign in the right drift.
  b.box(oreTrack,1.597,cart+.079*s,.823,.644,.067,brass)
  b.box(oreTrack,1.597,cart+.13*s,.768,.584,.043,navy)
  b.box(oreTrack,1.648,cart+.156*s,.406,.19,.034,edge)
  b.box(oreTrack,1.724,cart+.162*s,.497,.049,.037,gold)
  for(const dir of sides)rod(b,[oreTrack+dir*.121,1.492,cart+.16*s],
    [oreTrack+dir*.121,1.492,cart+.197*s],.059,gold)
}

function serviceStairs(b:Batch){
  // Full risers and packed side cheeks prevent the traveller entering the
  // gap underneath the treads. The newels follow the real step heights.
  for(let i=0;i<count;i++){
    const z=foot-(i+.5)*run,h=(i+1)*rise
    b.box(stairs,h/2-.087,z,width-.065,h+.14,run-.005,i%2?beam:oak)
    b.box(stairs,h-.043,z,width,.086,run-.009,i%2?wood:pine)
    b.box(stairs,h-.028,z+run*.5,width,.056,.024,cut)
    for(const s of sides)b.box(stairs+.508*s,h+.003,z+.102,.035,.008,.034,iron)
  }
  const mid=(end+landing)*.5
  b.box(stairs,(top-.36)*.5,mid,width-.21,top+.192,landing-end-.134,beam)
  for(let j=0;j<6;j++)b.box(stairs,top-.06,landing-(j+.5)*.31,width,.12,.303,j%2?wood:pine)
  for(const x of rails){
    for(const z of [end+.065,landing]){
      b.box(x,.467,z,.174,1.49,.174,oak)
      b.box(x,.027,z,.243,.511,.251,slate)
    }
    for(const z of [end+.065,landing,foot-3*run,foot-.062]){
      const y=z<=landing?top:(foot-z)*rise/run+.12
      b.box(x,y+.423,z,.131,.994,.131,oak)
      b.box(x,y+.869,z,.155,.128,.154,iron)
      b.box(x,y+.949,z,.148,.04,.145,brass)
    }
    for(const y of [-.079,.4,.875]){
      const z0=landing,z1=foot-.049
      const h0=top+y,h1=rise+y
      b.add(cube,x,(h0+h1)*.5,(z0+z1)*.5,.12,y<0?.176:.103,Math.hypot(z1-z0,h0-h1),
        y<0?oak:wood,pitch(Math.atan2(h0-h1,z1-z0)))
      b.box(x,h0,mid,.121,.113,landing-end,wood)
    }
  }
  for(const y of [.4,.875])b.box(stairs,top+y,end+.065,width-.12,.112,.116,wood)
  for(const s of sides){
    const z=mid+.737*s
    b.box(stairs-.682,.679,mid,.116,1.92,.108,pine,PI/2,.931*s)
    b.box(stairs,.588,z,width-.056,.128,.136,wood)
  }
}


function brace(b:Batch,a:Point,c:Point,w:number,color:number,d=w){
  const p=new V(...a),u=new V(...c).sub(p),h=u.length()
  p.addScaledVector(u,.5)
  b.add(cube,p.x,p.y,p.z,w,h,d,color,new Quaternion().setFromUnitVectors(new V(0,1,0),u.normalize()))
}

function frame(b:Batch){
  b.box(.651,.009,-.04,4.459,.192,2.633,slate)
  b.box(0,.014,1.342,2.109,.198,.798,edge)
  for(let i=0;i<6;i++)b.box(0,.115,1.081+i*.104,1.998,.012,.061,steel)
  // Back wall of the shaft, with footings that reach the uneven rock.
  b.box(.636,1.386,-1.142,4.336,2.825,.193,beam)
  for(let k=0;k<19;k++)b.box(-1.351+k*.222,1.434,-1.241,.201,2.629,.071,k%3?oak:wood)
  for(const s of sides){
    const z=1.118*s
    for(const x of [-1.35,1.148,2.819]){
      if(x===1.148&&s===1){
        b.box(x,4.725,z,.219,3.89,.214,oak)
        continue
      }
      const h=x>2?3.229:6.67
      b.box(x,.057,z,.326,.591,.419,slate)
      b.box(x,h/2,z,.219,h,.214,oak)
      for(const y of [.365,2.77,3.107,6.382]){
        if(y>h)continue
        b.box(x,y,z,.263,.154,.269,iron)
        b.box(x,y,z+.134*s,.079,.078,.028,brass,0,PI/4)
      }
    }
    b.box(.724,2.886,z,4.494,.207,.232,wood)
    b.box(.724,3.038,z,4.542,.112,.267,cut)
    // The cross-bents sit in front of and behind the moving cables.
    brace(b,[-1.348,3.057,z],[-.203,5.358,z],.174,wood)
    brace(b,[1.15,3.057,z],[-.203,5.358,z],.174,wood)
    b.box(-.127,5.317,z,2.74,.188,.221,oak)
    b.box(-.203,5.334,z,.423,.41,.299,iron)
    b.box(-.114,6.549,z,2.955,.155,.188,wood)
    brace(b,[2.802,3.134,z],[1.146,4.928,z],.18,oak)
    brace(b,[2.843,.367,z],[2.843,2.703,-z],.126,wood)
    brace(b,[1.155,4.863,z],[1.155,6.501,-z],.108,wood)
  }
  // Leave a recess behind both drum flanges, clear of the vertical cables.
  b.box(-1.288,.765,.044,.14,1.525,2.092,beam)
  b.box(-1.288,2.653,.044,.14,.223,2.092,beam)
  b.box(-.976,2.04,.044,.083,1.149,1.863,iron)
  b.box(.83,2.899,0,3.711,.156,1.904,steel)
  for(let j=-4;j<=4;j++)b.box(.828,2.986,j*.199,3.69,.022,.158,j%2?edge:steel)
  for(const x of [-.91,2.491])b.box(x,3.031,0,.146,.08,1.592,iron)
  brace(b,[2.802,.321,-1.302],[1.106,2.734,-1.302],.118,wood)
  for(const x of [-1.344,1.15,2.82]){
    b.box(x,3.062,0,.206,.198,2.396,wood)
    if(x>2)continue
    b.box(x,5.315,0,.182,.152,2.394,oak)
    brace(b,[x,6.43,-1.451],[x,6.834,1.457],.167,beam)
  }
  b.box(1.182,1.371,.017,.144,2.534,1.936,oak)
  brace(b,[-1.362,.344,-1.302],[1.159,2.763,-1.302],.136,wood)
  brace(b,[-1.362,2.756,-1.302],[1.159,.334,-1.302],.136,wood)
  b.box(.626,1.064,-1.321,4.558,.15,.113,oak)
  b.box(2.837,.301,.008,.167,.163,2.27,iron)
  // Weathered sloping cap and buttressed returns over the large sheaves.
  for(let k=0;k<13;k++){
    const d=k===2?2.308:k===9?2.422:2.896+.107*sin(k*3.57)
    b.add(cube,-1.681+k*.259,6.735+.069*(d-2.9),-.017+(d-2.9)*.5,
      .255,.094,d,[0xbe4f2a,0xd57138,0x99442e,0xb85430][k%4],pitch(-.139))
  }
  // The same crossed picks hang above the underground stores.
  const sign=2.002
  b.box(sign,2.617,1.285,1.015,.746,.126,brass)
  b.box(sign,2.617,1.356,.941,.678,.042,navy)
  for(const s of sides){
    b.box(sign+.015*s,2.573,1.397,.573,.053,.051,cut,0,.748*s)
    b.box(sign+.209*s,2.76,1.421,.247,.067,.071,0xfff2d1,0,-.822*s)
  }
}

// Two ropes share a winding axle. Each leaves its drum tangentially, crosses
// a grooved head sheave and terminates in an eye on its own load-spreading yoke.
function winch(b:Batch){
  const drum=-1.478,y=2.045,hub=-.203,h=5.346,r=.914
  const left=hub-r,right=hub+r
  rod(b,[hub,h,-1.34],[hub,h,1.34],.128,steel,12)
  rod(b,[drum,y,-1.757],[drum,y,.998],.088,iron,12)
  b.box(drum,1.634,0,.264,.126,2.08,beam)
  for(const s of sides){
    const z=.616*s
    rod(b,[hub,h,1.289*s],[hub,h,1.38*s],.153,brass,10)
    rod(b,[hub,h,1.351*s],[hub,h,1.403*s],.086,iron,6)
    rod(b,[drum,y,z-.253],[drum,y,z+.253],.319,iron,14)
    for(let k=-3;k<=3;k++)rod(b,[drum,y,z+k*.066-.031],[drum,y,z+k*.066+.031],.36,wire,18)
    for(const dir of sides){
      const t=z+.256*dir
      rod(b,[drum,y,t],[drum,y,t+.04*dir],.415,steel,16)
      rod(b,[drum,y,t+.041*dir],[drum,y,t+.059*dir],.352,iron,16)
    }
    b.box(drum,1.018,.991*s,.209,2.097,.164,oak)
    b.box(drum,y,.991*s,.254,.286,.194,steel)
    rod(b,[left,y,z],[left,h,z],.039,wire)
    rod(b,[right,h,z],[right,3.606,z],.039,wire)
    rod(b,[hub,h,z-.154],[hub,h,z+.154],.183,steel,12)
    const ring=(i:number,rad:number,depth:number):Point=>[hub+rad*cos(i*tau/24),h+rad*sin(i*tau/24),depth]
    for(let k=0;k<24;k++){
      for(const side of sides){
        const depth=z+.109*side
        brace(b,ring(k,r,depth),ring(k+1,r,depth),.108,iron,.068)
      }
      rod(b,ring(k,r-.044,z),ring(k+1,r-.044,z),.053,steel)
      if(k<12)rod(b,ring(k,r,z),ring(k+1,r,z),.041,wire)
      if(k%3===0){
        brace(b,[hub,h,z],ring(k,r-.074,z),.085,pine,.127)
        const [x,v]=ring(k,r,z)
        b.box(x,v,z+.149*s,.049,.05,.028,gold)
      }
    }
    b.box(.711,3.079,z,3.94,.106,.122,steel)
    for(const e of sides)brace(b,[right,3.547,z],[right+e*1.744,3.087,z],.094,iron)
    b.box(right,3.548,z,.163,.198,.155,brass)
    rod(b,[right,3.575,z],[right,3.746,z],.062,iron)
  }
  // Brake and gear reduction face the operator's landing.
  b.box(-1.574,.742,-1.794,.604,1.819,1.305,beam)
  b.box(-1.574,1.812,-1.811,.587,.69,1.162,steel)
  b.box(-1.574,2.145,-1.811,.599,.072,1.176,iron)
  for(const z of [-1.363,-2.217]){
    b.box(-1.577,1.811,z,.599,.584,.097,brass)
    b.box(-1.883,1.945,z,.031,.055,.063,iron)
  }
  rod(b,[drum,y,-1.26],[drum,y,-1.43],.244,brass,14)
  for(let i=0;i<8;i++)b.box(drum,y,-1.365,.556,.057,.11,iron,0,i*PI/8)
  const a:Point=[-1.581,2.122,-1.883],l:Point=[-1.662,2.476,-2.038]
  rod(b,a,l,.039,iron)
  rod(b,[-1.82,l[1],l[2]],[-1.55,l[1],l[2]],.061,gold,10)
  for(let k=0;k<4;k++)b.box(-1.881,1.65+k*.079,-1.806,.039,.03,.398,iron)
}


function oreCart(b:Batch){
  const x=oreTrack,z=cartZ,rand=rng(135)
  // The gauge and the rails on the cage bed line up with the mine drift.
  for(let k=0;k<8;k++)b.box(x,.094,-.47+k*.373,1.402,.104,.179,k%2?beam:oak)
  b.box(x,.254,2.192,1.416,.217,.15,iron)
  for(const s of sides){
    b.box(x+s*halfGauge,.16,.846,.081,.086,2.865,steel)
    b.box(x+s*halfGauge,.201,.846,.103,.027,2.859,edge)
    b.box(x+.538*s,.271,2.269,.241,.124,.034,gold)
    const u=x+.619*s
    for(const t of sides){
      const v=z+.524*t
      rod(b,[x,.424,v],[x+.558*s,.424,v],.072,iron)
      rod(b,[x+.411*s,.424,v],[x+.535*s,.424,v],.214,iron,12)
      rod(b,[x+.529*s,.424,v],[x+.566*s,.424,v],.161,edge,12)
      rod(b,[x+.541*s,.424,v],[x+.61*s,.424,v],.069,brass,6)
      b.box(u,.932,v,.093,.695,.086,steel,0,-s*.182)
      for(const h of [.733,1.178])b.rock(u+s*(.049+(h-.932)*.184),h,v,.03,.031,.031,gold)
    }
    b.box(x+s*.552,.934,z,.112,.648,1.704,steel,0,-s*.182)
    b.box(x,.932,z+.841*s,1.223,.65,.081,steel)
    b.box(x,.933,z+.892*s,.337,.337,.039,brass,0,PI*.25)
    b.box(x,.933,z+.914*s,.221,.221,.019,iron,0,PI*.25)
  }
  b.box(x,.582,z,1.181,.132,1.773,iron)
  b.box(x,1.243,z,1.417,.104,1.814,iron)
  for(let i=0;i<23;i++){
    const dx=rand()*.85-.42,dz=rand()*1.339-.65
    b.rock(x+dx,1.268,z+dz,.205,.107+rand()*.102,.181,i%2?slate:steel,0,i,.37)
    if(i%3)continue
    const cap:Point=[x+dx*1.19,1.484+rand()*.312,z+dz*1.14]
    rod(b,[x+dx,1.261,z+dz],cap,.112,i%2?0x228ebe:0x44d1eb,5,.77)
    rod(b,cap,[cap[0]+dx*.084,cap[1]+.152,cap[2]+dz*.07],.087,0xa2fcff,5,.016)
  }
}

export function ridgeArt(b:Batch,glass:Batch){
  liftGates(b,glass,false)
  frame(b)
  winch(b)
  serviceStairs(b)
  oreCart(b)
}
