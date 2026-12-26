import * as T from 'three'
import {Batch,V,C,PI,tau,cos,sin,rng} from '../core/geometry'
import type {Room,Block,Point} from './room'

const oak=0xaf6135, bark=0x6d3926, walnut=0x86412a, plank=0xcf8047, cut=0xf3b864
const iron=0x263849, steel=0x466173, brass=0xe4942e, gold=0xffcc58, sand=0xe6b872
const teal=0x0e777a, pine=0x154655, aqua=0x2baba3, red=0xdd3d2a, cream=0xffedbd
const sides=[-1,1], loft=1.92, cube=new T.BoxGeometry()

class Joinery extends Batch {
  // Bake repeated furniture and wall panels into the static buffers.
  at(x:number,y:number,z:number,yaw:number,build:()=>void){
    const start=this.p.length, c=cos(yaw), s=sin(yaw)
    build()
    for(let i=start;i<this.p.length;i+=3){
      const px=this.p[i],pz=this.p[i+2],nx=this.n[i],nz=this.n[i+2]
      this.p[i]=x+c*px+s*pz;this.p[i+1]+=y;this.p[i+2]=z-s*px+c*pz
      this.n[i]=c*nx+s*nz;this.n[i+2]=-s*nx+c*nz
    }
  }
  rod(a:Point,b:Point,r:number,tint:number,n=8,ratio=1){
    this.pole(new V(...a),new V(...b),r,ratio,tint,n)
  }
  pitch(x:number,y:number,z:number,w:number,h:number,d:number,tint:number,angle:number){
    this.add(cube,x,y,z,w,h,d,tint,new T.Quaternion().setFromAxisAngle(new V(1,0,0),angle))
  }
}

// An arched pane of blown glass set in the same sea-green shutters as the exterior.
function windowBay(b:Joinery,pane:Joinery,x:number,y:number,z:number,yaw:number){
  b.at(x,y,z,yaw,()=>{
    for(const [r,depth,c] of [[.99,.11,walnut],[.885,.14,cut],[.823,.17,pine]]){
      b.box(0,.77,depth,r*2,1.54,.14,c)
      b.rod([0,1.54,depth-.068],[0,1.54,depth+.068],r,c,20)
    }
    for(const s of sides){
      b.box(s*1.332,.81,.15,.576,1.664,.143,teal)
      for(let j=0;j<10;j++)b.box(s*1.332,.11+.149*j,.243,.502,.094,.057,j%2?aqua:0x239795)
      for(const k of [.395,1.296]){
        b.box(s*1.213,k,.28,.455,.059,.044,iron)
        b.box(s*1.33,k,.31,.043,.043,.014,brass)
      }
      b.rod([s*.81,.04,.334],[s*.81,-.329,.058],.063,walnut)
    }
    b.box(0,1.146,.286,.064,2.313,.067,cream)
    for(const h of [.73,1.54])b.box(0,h,.286,1.61,.069,.067,cream)
    for(const s of sides)b.box(s*.289,1.829,.282,.782,.042,.073,cream,0,s*PI/4)
    b.box(0,-.025,.19,2.22,.128,.474,oak)
    b.box(0,.024,.22,2.253,.056,.482,cut)
  })
  pane.at(x,y,z,yaw,()=>{
    pane.box(0,.77,.256,1.506,1.533,.02,0xfff7be)
    pane.rod([0,1.54,.251],[0,1.54,.262],.753,0xd9f6ff,20)
  })
}

function door(b:Joinery,lit:Joinery){
  b.at(0,0,9.79,PI,()=>{
    for(const [r,depth,c] of [[1.347,.12,bark],[1.25,.15,plank],[1.127,.186,pine]]){
      b.box(0,1,depth,r*2,2,.134,c)
      b.rod([0,2,depth-.068],[0,2,depth+.068],r,c,20)
    }
    for(let i=-5;i<=5;i++){
      const h=2+Math.sqrt(1.185-(Math.abs(i)*.193+.097)**2)
      b.box(.193*i,h/2,.259,.18,h,.05,i%2?0x15847f:teal)
    }
    for(const h of [.43,1.77]){
      b.box(0,h,.315,2.11,.192,.118,pine)
      for(let i=-3;i<=3;i++)b.rock(.315*i,h,.385,.035,.035,.028,brass)
    }
    for(const [d,r,c] of [[.356,.484,pine],[.39,.42,brass],[.43,.37,iron]])
      b.rod([0,2.36,d-.066],[0,2.36,d],r,c,16)
    for(const a of [PI/4,-PI/4])b.box(0,2.36,.471,.634,.052,.052,pine,0,a)
    b.box(.766,1.046,.297,.204,.299,.058,iron)
    b.rock(.765,1.068,.396,.126,.129,.125,gold)
    b.box(0,.04,.35,2.65,.08,.504,oak)
  })
  lit.rod([0,2.36,9.361],[0,2.36,9.35],.327,0xffec98,16)
  lit.box(0,.107,9.486,2.01,.035,.031,0xffeea6)
}

function shell(b:Joinery,pane:Joinery,blocks:Block[]){
  const rand=rng(83)
  const corners=[[-3.8,-9.8],[3.8,-9.8],[7.4,-6.2],[7.4,6.2],[3.8,9.8],[-3.8,9.8],[-7.4,6.2],[-7.4,-6.2]]
  blocks.push([0,-.2,0,15.4,.4,20],[0,8.15,0,15.4,.3,20],[0,loft/2,-7.76,15.4,loft,4.32],
    [0,1.45,9.564,2.238,2.9,.264])
  // Floor and gallery use staggered planks with a dark backing in the joints.
  for(const y of [0,loft]){
    const end=y?12:56
    b.box(0,y-.17,-9.8+.175*end,15,.212,.35*end,bark)
    for(let row=0;row<end;row++){
      const z=-9.625+.35*row
      for(let x=-7.5;x<7.5;){
        const w=Math.min(7.5-x,3.6+1.18*rand()-(x===-7.5?row%3:0))
        b.box(x+w/2,y-.035,z,Math.max(.009,w-.016),.07,.338,
          [0xc88249,0xd38a4a,0xd99552,0xc87d44,0xc9844a][Math.floor(rand()*5)])
        if(w>.6)for(const s of sides)b.box(x+w/2+s*(w/2-.106),y,z,.035,.007,.037,walnut)
        x+=w
      }
    }
  }
  b.box(0,8.17,0,15,.34,20,walnut)
  for(let i=0;i<8;i++){
    const [a,c]=corners[i],[d,e]=corners[(i+1)%8],w=Math.hypot(a-d,c-e)
    const x=(a+d)/2,z=(c+e)/2,angle=Math.atan2(c-e,d-a),u=cos(angle),v=sin(angle)
    blocks.push([x,.5*8,z,w+.27,8,.54,angle])
    b.at(x,0,z,angle,()=>{
      b.box(0,4,-.154,w+.119,8,.37,i%2?0xffdfa5:0xffe7b5)
      const n=Math.round(w/.343)
      for(let j=0;j<n;j++)b.box(-w/2+(j+.5)*w/n,.595,.065,w/n-.017,1.19,.088,j%2?oak:plank)
      for(const h of [.12,1.2,4.43,7.4]){
        b.box(0,h,.119,w,.213,.224,h>2?walnut:bark)
        b.box(0,h+.068,.242,w,.051,.057,h<2?cut:plank)
      }
      for(const s of sides){
        b.box(s*(w/2-.074),4,.106,.31,8,.387,walnut)
        b.box(s*(w/2-.927),5.256,.125,.221,2.38,.185,oak,0,s*PI/4)
        for(const y of [1.22,4.432,7.426]){
          b.box(s*(w/2-.079),y,.15,.363,.335,.366,bark)
          b.box(s*(w/2-.064),y,.353,.104,.108,.052,brass,0,PI/4)
        }
      }
      if(i===2||i===6)for(const j of [-1,0,1])b.box(j*4.111,4,.084,.241,8,.311,walnut)
      // Patches of pale bricks just visible through the limewash.
      for(let j=0;j<5;j++){
        const px=(rand()-.5)*(w-1.5),py=1.71+rand()*5.3
        for(let k=0;k<3;k++)b.box(px+(k%2)*.238,py+.175*k,.047,.395,.125,.031,k%2?0xf5c486:0xe4af73)
      }
    })
    const windowAt=(dx:number,h:number)=>windowBay(b,pane,x+u*dx,h,z-v*dx,angle)
    if(i===0)windowAt(0,3.655)
    if(i===2||i===6)for(const s of sides)windowAt(2.14*s,1.512)
    if(i===1||i===7)windowAt(0,4.98)
    if(i===3||i===5)windowAt(0,1.5)
  }
  // Octagonal roof trusses. Leave clearance above the walkable gallery.
  for(const [x,z] of corners)b.rod([x,6.646,z],[0,7.953,0],.189,bark,6)
  for(const z of [-5.7,-1.84,2.47,6.18]){
    b.box(0,6.568,z,14.864,.324,.328,bark)
    blocks.push([0,6.568,z,14.864,.324,.328])
    for(const s of sides)b.box(6.52*s,5.729,z,.206,2.309,.207,oak,0,-s*PI/4)
  }
  door(b,pane)
}

function gallery(b:Joinery,blocks:Block[]){
  const x=4.7,start=-.32,rise=loft/12,run=.44
  // All steps are filled through to the floor. No crawlspace beneath the stairs.
  for(let i=0;i<12;i++){
    const z=start-(i+.5)*run,h=(i+1)*rise
    blocks.push([x,h/2,z,2.713,h,run])
    b.box(x,h/2,z,2.714,h,run,i%2?oak:walnut)
    b.box(x,h-.043,z+.019,2.738,.086,.452,plank)
    b.box(x,h-.026,z+.229,2.753,.058,.048,cut)
    b.box(x,h-.106,z+.226,1.232,.104,.022,teal)
    b.box(x,h+.006,z,1.232,.012,.42,i%2?teal:0x18878a)
    for(const s of sides)b.box(x+.509*s,h+.014,z,.038,.01,.416,gold)
  }
  for(let j=0;j<6;j++)b.box(-1.976,.164+.299*j,-5.626,10.851,.286,.126,j%2?plank:oak)
  for(const y of [.176,1.754])b.box(-1.976,y,-5.522,10.904,.201,.162,bark)
  function post(a:number,h:number,z:number){
    b.box(a,h+.477,z,.167,1.095,.175,bark)
    b.box(a,h+.97,z,.218,.126,.214,oak)
    b.box(a,h+1.054,z,.192,.076,.192,cut)
    b.box(a,h+.842,z,.191,.067,.181,brass)
  }
  for(const s of sides){
    const a=x+s*1.305
    for(let i=0;i<=12;i+=3)post(a,i*rise,start-i*run)
    for(const h of [.369,.919])b.pitch(a,h+loft/2,start-6*run,.113,.123,5.627,plank,Math.atan2(loft,12*run))
    // A stepped collision strip closely follows the two handrails.
    for(let i=0;i<4;i++){
      const h=(i+1)*rise*3+.946
      blocks.push([a,h/2,start-(i+.5)*run*3,.167,h,run*3])
    }
  }
  blocks.push([-2,loft+.507,-5.59,10.82,1.014,.221],[6.727,loft+.507,-5.59,1.446,1.014,.221])
  for(const a of [-7.22,-5.456,-3.69,-1.916,-.142,1.624,7.256]){
    post(a,loft,-5.595)
    b.box(a,.954,-5.526,.192,1.892,.26,bark)
    if(a<3.38)b.box(a+.821,1.007,-5.507,.134,2.166,.16,walnut,0,-.828)
  }
  for(const h of [loft+.38,loft+.923]){
    b.box(-1.942,h,-5.601,10.811,.122,.127,plank)
    b.box(6.679,h,-5.601,1.403,.122,.127,plank)
  }
}

// Both wheels have the same pitch. Their angular speeds are inversely related
// to the tooth counts, so the teeth stay interleaved while the drive spins up.
function cog(scene:T.Scene,x:number,r:number,teeth:number){
  const b=new Joinery(),large=teeth>12,arc=tau/teeth
  for(let j=0;j<teeth;j++){
    const a=arc*j,u=sin(a),v=cos(a)
    function slat(d:number,z:number,w:number,h:number,t:number,c:number){
      b.box(d*u,d*v,z,w,h,t,c,0,-a)
    }
    slat(r-.044,0,.175,.272,.339,large?cut:brass)
    slat(r-.193,0,(r-.194)*2*Math.tan(arc/2)+.042,.198,.354,large?oak:pine)
    slat(r-.157,.18,(r-.157)*2*Math.tan(arc/2)+.006,.069,.037,large?brass:gold)
    slat(r-.258,.187,(r-.262)*2*Math.tan(arc/2)+.005,.096,.055,large?pine:steel)
    if(j%2===0)slat(r-.26,.229,.053,.053,.029,gold)
    if(j%(large?3:2)===0){
      slat((r-.097)*.5,0,large?.202:.118,r-.154,.207,large?walnut:oak)
      slat((r-.097)*.5,.114,large?.129:.076,r-.171,.031,large?plank:cut)
      slat(r-.305,.041,large?.296:.139,.134,.237,brass)
      if(large)slat(.577,.14,.125,.076,.044,iron)
    }
  }
  const hub=large?.381:.211
  for(const [r,z,c] of [[hub,-.243,iron],[hub,.127,teal],[hub*.766,.218,brass],[hub*.546,.327,iron],[hub*.317,.417,gold]])
    b.rod([0,0,z-.046],[0,0,z+.12],r,c,12)
  const w=b.mesh(scene)
  w.position.set(x,2.967,-1.245)
  return w
}

function drive(scene:T.Scene,b:Joinery,blocks:Block[]){
  blocks.push([-1.68,2.486,-1.55,3.46,4.972,2.124],[.871,2.12,-1.704,1.821,4.24,1.65],
    [-1.58,.775,-.47,2.02,1.55,2.058],[.74,.437,-.377,1.08,.874,1.216],
    [.74,1.168,-.085,.987,.611,.332])
  const wheel=cog(scene,-1.585,1.55,24),pinion=cog(scene,.74,.775,12)
  // Iron shod posts and the horizontal windshaft under the cap.
  for(const x of [-3.136,-1.585,.055,1.48]){
    b.box(x,3.203,-2.1,.326,6.406,.36,walnut)
    for(const h of [.295,1.096,3.033,4.817,5.833]){
      b.box(x,h,-2.1,.381,.21,.418,iron)
      for(const s of sides)b.rock(x,h,-2.1+s*.213,.051,.051,.032,brass)
    }
    b.box(x,.155,-2.1,.61,.311,.616,0x877c70)
  }
  for(const h of [.659,2.971,4.796,5.727]){
    b.box(-.824,h,-2.19,5.272,.298,.452,oak)
    b.box(-.824,h+.08,-1.95,5.289,.05,.083,plank)
  }
  for(const x of [-1.585,.74]){
    b.rod([x,2.967,-2.62],[x,2.967,-1.194],.181,oak,10)
    for(const z of [-2.51,-1.915,-1.543])b.rod([x,2.967,z],[x,2.967,z+.124],.276,iron,12)
    b.rod([x,2.967,-2.685],[x,2.967,-2.603],.154,brass)
  }
  // A pair of millstones on a low octagonal bed. The lower stone stays fixed.
  // A horizontal peg wheel turns the axle through a right angle, leaving
  // the windshaft hub visible from the entrance.
  const zStone=-.47
  const rotor=new Joinery()
  for(const [a,d,r,c] of [[0,.39,1.053,bark],[.325,.482,1.082,plank],[.48,.814,.95,0x968c85],[.756,.79,.96,0x635355]])
    b.rod([-1.585,a,zStone],[-1.585,d,zStone],r,c,16)
  rotor.rod([0,.824,0],[0,1.134,0],.937,0xd1c2a7,16)
  rotor.rod([0,1.129,0],[0,1.179,0],.722,0xe3d3ab,16)
  for(let j=0;j<16;j++){
    const a=tau*j/16
    rotor.box(.494*sin(a),1.175,.494*cos(a),.035,.015,.476,0x978476,a+.26)
    rotor.box(.924*sin(a),.983,.924*cos(a),.066,.183,.015,0x968575,a)
  }
  rotor.rod([0,1.157,0],[0,1.509,0],.154,plank)
  rotor.rod([0,1.182,0],[0,1.271,0],.875,oak,12)
  rotor.rod([0,1.218,0],[0,1.249,0],.892,brass,12)
  rotor.rod([0,1.452,0],[0,1.549,0],.216,iron)
  for(let i=0;i<12;i++){
    const a=tau*(i+.5)/12
    rotor.rod([.775*sin(a),1.229,.775*cos(a)],[.775*sin(a),1.481,.775*cos(a)],.077,cut)
  }
  const stone=rotor.mesh(scene)
  wheel.name='Drive'
  pinion.name='Pinion'
  stone.name='Millstone'
  stone.position.set(-1.585,0,zStone)
  // Front workstand with a scarlet lever. The handle moves across the brass scale.
  for(const s of sides)b.box(.74+s*.372,.38,-.337,.148,.76,.883,bark)
  b.box(.74,.664,-.337,1.017,.25,1.084,teal)
  b.box(.74,.791,-.337,1.067,.076,1.116,cut)
  b.box(.74,.64,.209,.902,.144,.029,pine)
  for(const s of sides)for(let j=0;j<3;j++)
    b.box(.74+s*(.125+.105*j),.64,.228,.033,.109,.021,gold,0,.419*s)
  for(let j=-4;j<=4;j++)b.box(.74+.1*j,.837,-.005,.049,.017,.09,j===4?aqua:iron)
  b.box(.74,.845,-.178,.941,.046,.225,iron)
  b.rod([.74,.854,-.278],[.74,.854,.104],.174,brass,12)
  b.rod([.74,.854,.096],[.74,.854,.148],.112,gold,8)
  const handle=new Joinery()
  handle.rod([0,0,0],[0,.641,0],.067,iron)
  handle.rod([0,.401,0],[0,.468,0],.087,brass)
  handle.rod([0,.463,0],[0,.654,0],.103,red)
  handle.rock(0,.63,0,.148,.151,.148,0xf44925,1)
  const lever=handle.mesh(scene)
  lever.position.set(.74,.854,-.098)
  let progress=0,speed=0,angle=0
  return (dt:number,on:boolean)=>{
    progress=T.MathUtils.damp(progress,on?1:0,11,dt)
    speed=T.MathUtils.damp(speed,on?.62:0,2.4,dt)
    angle+=dt*speed
    lever.rotation.z=.685-1.37*progress
    wheel.rotation.z=angle
    pinion.rotation.z=PI/12-2*angle
    stone.rotation.y=-angle*2
  }
}

function coffer(scene:T.Scene,b:Joinery,blocks:Block[]){
  const x=-1.15,z=-8.45
  blocks.push([x,loft+.476,z,1.713,.952,1.057])
  b.at(x,loft,z,0,()=>{
    b.box(0,.127,0,1.661,.206,.986,bark)
    for(const s of sides){
      b.box(0,.431,.424*s,1.57,.504,.131,teal)
      b.box(.733*s,.436,0,.119,.491,.835,pine)
      for(const j of sides){
        b.box(.589*s,.403,.49*j,.117,.562,.073,brass)
        for(const y of [.221,.492])b.rock(.589*s,y,.53*j,.034,.034,.023,gold)
      }
      b.box(0,.666,.443*s,1.639,.077,.124,gold)
      b.box(.756*s,.664,0,.104,.079,.913,brass)
      b.rod([.608*s,.721,-.444],[.466*s,.721,-.444],.075,iron)
    }
    b.box(0,.546,.53,.237,.233,.049,brass,0,PI/4)
    b.rod([0,.561,.546],[0,.561,.566],.055,iron)
  })
  const lid=new Joinery()
  lid.box(0,.079,.439,1.621,.16,.985,teal)
  for(let i=-3;i<=3;i++){
    const a=i*.213,y=.688*cos(a)-.411,d=.44+.688*sin(a)
    lid.pitch(0,y,d,1.603,.064,.147,i%2?0x168682:teal,a)
    for(const s of sides)lid.pitch(s*.589,y+.027,d,.124,.082,.148,brass,a)
  }
  lid.box(0,.074,.917,1.669,.103,.084,gold)
  for(const s of sides)lid.box(.798*s,.169,.447,.051,.152,.691,pine)
  const top=lid.mesh(scene)
  top.position.set(x,loft+.704,z-.449)
  return (dt:number,opened:boolean)=>{
    top.rotation.x=T.MathUtils.damp(top.rotation.x,opened?-1.814:0,6.5,dt)
  }
}

function lamp(b:Joinery,light:Joinery,x:number,y:number,z:number){
  b.rod([x,y,z],[x,y+.092,z],.177,iron)
  b.rod([x,y+.367,z],[x,y+.434,z],.163,brass)
  b.rod([x,y+.419,z],[x,y+.557,z],.178,pine,8,.42)
  for(const s of sides)for(const f of sides)
    b.rod([x+.093*s,y+.083,z+.093*f],[x+.103*s,y+.396,z+.103*f],.021,iron,5)
  light.rod([x,y+.085,z],[x,y+.381,z],.136,0xffef95,8,1.036)
}

function writingTable(b:Joinery,lit:Joinery,blocks:Block[]){
  blocks.push([-5.2,.493,2.1,2.542,.986,1.196,.588],
    [-5.357,1.127,2.204,2.031,.284,.783,.588],[-4.22,1.271,1.575,.486,.557,.529,.59])
  b.at(-5.2,0,2.1,.588,()=>{
    for(const s of sides)for(const f of sides){
      b.box(s*1.066,.442,f*.442,.162,.884,.162,bark)
      b.box(s*1.066,.12,f*.442,.186,.117,.187,iron)
    }
    b.box(0,.748,0,2.233,.267,1.016,walnut)
    for(let j=-1;j<=1;j++)b.box(0,.911,.376*j,2.501,.152,.359,plank)
    for(const s of sides){
      b.box(.54*s,.761,.53,.966,.219,.058,oak)
      b.rock(s*.54,.762,.599,.065,.063,.066,brass)
      b.box(.211*s,1.035,.037,.453,.086,.575,red)
      b.box(.206*s,1.104,.037,.394,.087,.526,cream,0,.078*s)
      for(let j=0;j<6;j++)b.box(.193*s,1.151,-.136+j*.069,(j%3===0?.149:.275),.012,.019,pine,0,.078*s)
    }
    b.box(0,1.128,.296,.046,.035,.213,red)
    for(let j=0;j<3;j++)b.box(-.873,1.061+.126*j,.014,.461,.121,.608,[pine,red,teal][j],j*.114)
    b.rod([.641,.975,-.199],[.641,1.135,-.199],.102,pine)
    b.rod([.641,1.134,-.199],[.641,1.19,-.199],.072,brass)
    b.rod([.64,1.141,-.199],[.847,1.617,-.241],.014,bark)
    b.rock(.809,1.54,-.234,.075,.221,.044,cream,0,.147,-.401)
  })
  lamp(b,lit,-4.22,.995,1.575)
}

function stores(b:Joinery,blocks:Block[]){
  const rand=rng(814)
  const sack=(x:number,y:number,z:number,h:number,open:boolean)=>{
    const profile=open?[.301,.441,.437,.381,.4]:[.309,.47,.388,.106,.209]
    const heights=[0,.3,.684,.873,1]
    for(let i=0;i<4;i++){
      const tint=[0xd69456,0xeab774,0xf2ca8a,0xffdb93][i]
      b.rod([x,y+h*heights[i],z],[x,y+h*heights[i+1],z],profile[i],tint,10,profile[i+1]/profile[i])
    }
    b.rod([x,y+h*.857,z],[x,y+h*.905,z],open?.411:.146,open?teal:bark,10)
    if(open)for(let j=0;j<25;j++){
      const a=j*2.4,r=.065*Math.sqrt(j)
      b.rock(x+sin(a)*r,y+h+.121-.91*r*r,z+cos(a)*r,.086,.069,.079,j%2?0xffd66b:0xf4ac35)
    }
    for(const s of sides)b.box(x+.058*s,y+h*.457,z+.445,.043,.219,.032,red,0,.392*s)
  }
  const barrel=(x:number,y:number,z:number)=>{
    b.rod([x,y,z],[x,y+.58,z],.39,walnut,12,1.217)
    b.rod([x,y+.58,z],[x,y+1.138,z],.475,oak,12,.82)
    b.rod([x,y+1.129,z],[x,y+1.153,z],.348,plank,12)
    for(const [h,r] of [[.083,.421],[.523,.489],[.967,.425]])
      b.rod([x,y+h,z],[x,y+h+.079,z],r,iron,12)
  }
  const wheat=(x:number,y:number,z:number)=>{
    for(let j=0;j<22;j++){
      const a=2.4*j,s=sin(a),c=cos(a),r=.23+rand()*.19,h=1.067+rand()*.526
      b.rod([x-.202*s,y,z-.202*c],[x+r*s,y+h,z+r*c],.026,sand,5)
      b.rod([x+r*s,y+h,z+r*c],[x+(r+.097)*s,y+h+.257,z+(r+.097)*c],.057,j%2?gold:brass,6,.253)
    }
    for(let j=0;j<3;j++)b.rod([x,y+.541+j*.049,z],[x,y+.59+j*.049,z],.166,red,10)
  }
  for(const [x,y,z,w,h,d] of [[-6.388,loft,-6.77,1.34,1.626,1.05],[2.065,loft,-8.637,3.36,1.328,1.395],
    [-5.943,0,-4.556,2.275,1.526,1.759],[6.773,0,2.735,.948,1.335,2.957],
    [-4.682,0,7.247,1.861,1.32,1.022],[2.716,0,8.951,1.373,1.245,1.011]])
    blocks.push([x,y+h/2,z,w,h,d])
  barrel(-6.402,loft,-6.488);wheat(-5.727,loft,-7.334)
  sack(1.053,loft,-8.629,1.167,true);sack(1.967,loft,-8.814,1.211,false)
  sack(1.803,loft,-8.043,.817,true);barrel(3.086,loft,-8.658)
  wheat(-6.671,0,-4.886);barrel(-5.858,0,-4.981)
  sack(-5.17,0,-4.39,1.057,false);sack(-6.35,0,-4.064,.88,true)
  wheat(6.801,0,1.779);sack(6.821,0,2.811,1.215,false);sack(6.72,0,3.792,.946,true)
  barrel(-5.156,0,7.211);sack(-4.175,0,7.36,1.1,false)
  sack(2.446,0,8.97,.936,true);wheat(3.097,0,8.813)
  for(const [x,y,z] of [[1.73,loft,-7.5],[-5.936,0,-3.417],[6.082,0,3.578],[2.446,0,8.226],[-1.531,0,.607]])
    for(let i=0;i<37;i++){
      const a=i*2.4,r=rand()*.86
      b.box(x+r*sin(a),y+.009,z+r*cos(a),.029,.016,.089,i%3?gold:cream,a)
    }
}

function tapestry(b:Joinery){
  // The miller's wheat sheaf repeats on the stair wall and woven entrance mat.
  b.box(2.548,5.117,-2.257,1.126,2.262,.052,teal)
  b.box(2.548,4.012,-2.257,.797,.797,.043,teal,0,PI/4)
  b.rod([1.825,6.204,-2.259],[3.254,6.204,-2.259],.052,cut)
  for(const s of sides){
    b.rod([2.548+s*.485,6.222,-2.259],[2.548+s*.485,7.95,-2.259],.019,sand,6)
    b.box(2.548+s*.474,5.09,-2.222,.029,2.129,.024,gold)
    for(let j=0;j<4;j++)b.rock(2.548+s*.106,4.726+.188*j,-2.217,.056,.138,.039,gold,0,0,-.653*s)
  }
  b.rock(2.548,5.527,-2.217,.054,.151,.039,gold)
  b.box(2.548,4.781,-2.208,.027,1.014,.031,cream)
  for(const [x,y,z,w,d] of [[0,0,6.365,2.446,4.276],[-1.148,loft,-7.793,2.92,3.308]]){
    b.box(x,y+.009,z,w,.019,d,teal)
    for(const s of sides){
      for(const j of [0,1])b.box(x+s*(w/2-.093-j*.096),y+.024,z,j?.021:.051,.014,d-.084,cream)
      b.box(x,y+.021,z+s*(d/2-.111),w-.158,.013,.046,gold)
      for(let j=-2;j<=2;j++)b.box(x+j*.345,y+.024,z+s*(d/2-.392),.143,.015,.143,s===1?cream:gold,PI/4)
    }
  }
}

function sunbeams(scene:T.Scene){
  const ray=new Batch(),rand=rng(171)
  // Project the window mullions across the floor. The light curtains fade out
  // towards the middle of the room; the dust stays in motion after dark.
  for(const z of [-2.14,2.14]){
    const project=(x:number,y:number,v:number)=>new V(x,y-.655*(x+7.12),z+v-.238*(x+7.12))
    for(const s of sides)for(let i=0;i<3;i++){
      const a=1.577+.744*i,h=i===2?.48:.629
      for(const j of [0,1]){
        const p=(u:number,v:number)=>project((a+h*u-.034)/.655-7.12,a+u*h,s*(.061+.654*v))
        ray.tri(p(j,j),p(1-j,j),p(j,1-j),0xffdc75)
      }
      const v=s*.577
      const p=project(-7.109,a,v),q=project(-7.109,a+h,v)
      const r=project(-1.136,a+h,v),t=project(-1.136,a,v)
      ray.tri(p,q,r,0x9b681f,0x120e04)
      ray.tri(t,r,p,0x120e04,0x9b681f)
    }
  }
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.3,
    depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide,forceSinglePass:true})
  ray.mesh(scene,false,mat)
  const cloud=new T.BufferGeometry(),xyz=new Float32Array(276*3)
  for(let j=0;j<xyz.length;j+=3){
    xyz[j]=-6.165+rand()*10.89
    xyz[j+1]=rand()*4.87+.088
    xyz[j+2]=rand()*10.256-5.07
  }
  cloud.setAttribute('position',new T.BufferAttribute(xyz,3))
  const mote=new T.PointsMaterial({color:0xffecb4,size:.024,transparent:true,opacity:.75,depthWrite:false,blending:T.AdditiveBlending})
  const dust=new T.Points(cloud,mote)
  scene.add(dust)
  return (t:number,night:number)=>{
    mat.opacity=.246*(1-night)
    mote.opacity=.729-.42*night+.058*sin(1.219*t)
    dust.position.set(.171*sin(t*.527),.119*sin(t*.759),.125*cos(.46*t))
  }
}

// Soft pools of occlusion keep heavy objects grounded on the shadowed side
// of the mill. Each fan uses vertex alpha, so these share a single draw call.
function contacts(scene:T.Scene){
  const p:number[]=[],rgba:number[]=[],index:number[]=[]
  const spots=[
    [-1.59,0,-.47,1.571,1.53],[.74,0,-.326,.95,.88],[-.85,0,-2.095,3.168,.986],
    [-5.2,0,2.1,1.824,1.171],[-6.049,0,-4.457,2.097,1.727],[6.745,0,2.789,1.091,2.36],
    [-4.718,0,7.24,1.767,1.227],[2.76,0,8.876,1.498,1.177],
    [2.115,loft,-8.359,2.698,1.79],[-6.28,loft,-6.68,1.608,1.172],[-1.15,loft+.016,-8.457,1.56,1.15]
  ]
  for(const [x,y,z,w,d] of spots){
    const offset=p.length/3
    p.push(x,y+.011,z);rgba.push(1,1,1,1)
    for(let j=0;j<16;j++){
      const a=tau*j/16
      p.push(x+w*cos(a),y+.011,z+d*sin(a));rgba.push(1,1,1,0)
      index.push(offset,offset+1+(j+1)%16,offset+1+j)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  g.setIndex(index)
  scene.add(new T.Mesh(g,new T.MeshBasicMaterial({color:0x3c1820,vertexColors:true,transparent:true,depthWrite:false,opacity:.664})))
}

export function millRoom():Room{
  const scene=new T.Scene(),blocks:Block[]=[]
  scene.background=C(0x433034)
  scene.fog=new T.FogExp2(0xf8c682,.022)
  const b=new Joinery(),walls=new Joinery(),pane=new Joinery(),lit=new Joinery()
  shell(walls,pane,blocks)
  gallery(b,blocks)
  const turn=drive(scene,b,blocks),open=coffer(scene,b,blocks)
  writingTable(b,lit,blocks)
  tapestry(b)
  stores(b,blocks)
  for(const [x,y,z] of [[3.385,1.078,-.327],[-3.68,loft+1.078,-5.596],[2.156,3.508,1.933],[-3.556,3.615,2.42]]){
    lamp(b,lit,x,y,z)
    blocks.push([x,y+.279,z,.336,.56,.336])
    if(y>3)b.rod([x,y+.556,z],[x,8,z],.025,iron)
  }
  // Only furniture, machinery and the explorer cast shadows. The sun passes
  // through the shell, so the rotating spokes throw shadows on the plaster.
  walls.mesh(scene,false)
  b.mesh(scene)
  lit.mesh(scene,false,new T.MeshBasicMaterial({vertexColors:true}))
  contacts(scene)
  const glass=new T.MeshBasicMaterial({vertexColors:true})
  pane.mesh(scene,false,glass)
  const glow=sunbeams(scene)
  const ambient=new T.HemisphereLight(0xfff6ed,0xffc8af,1.82)
  const sun=new T.DirectionalLight(0xffecc3,2.114)
  sun.position.set(-15,9.825,3.57)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-11.7,right:11.7,top:12,bottom:-8,near:1,far:35})
  sun.shadow.normalBias=.019
  sun.shadow.bias=-.00031
  const lantern=new T.PointLight(0xffac46,7,10,1.56),galleryLight=new T.PointLight(0xffb254,5,8,1.61)
  lantern.position.set(2.146,3.363,1.91)
  galleryLight.position.set(-3.56,3.756,-5.76)
  scene.add(sun,sun.target,ambient,lantern,galleryLight)
  const moon=C(0x699fea),shade=C(0x96b2ff)
  return {
    scene,blocks,spawn:[0,0,5.7],
    spots:{exit:[0,1.76,9.48],note:[-5.2,1.45,2.1],lever:[.74,1.68,.1],chest:[-1.15,3.35,-8.45]},
    update(t,dt,active,opened,night){
      turn(dt,active)
      open(dt,opened)
      glow(t,night)
      glass.color.set(0xffffff).lerp(moon,night)
      sun.color.set(0xffedc9).lerp(shade,night)
      sun.intensity=2.117-1.366*night
      ambient.intensity=1.886-.793*night
      ambient.color.set(0xfff8ee).lerp(shade,night*.503)
      lantern.intensity=7+12*night+.378*cos(t*6)
      galleryLight.intensity=5+8*night+.271*sin(t*4.5)
    }
  }
}
