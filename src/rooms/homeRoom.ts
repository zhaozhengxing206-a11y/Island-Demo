import * as T from 'three'
import {Batch,V,C,PI,tau,sin,cos,rng} from '../core/geometry'
import {campArt} from '../visuals/campArt'
import type {Room,Block,Point} from './room'

const iron=0x253648,blue=0x1c5063,teal=0x147b82
const oak=0xab5732,pine=0xcf8046,ash=0xe7a260,bark=0x5c332b,walnut=0x804128
const stone=0x948477,ivory=0xffefc9,brass=0xeb9c38,gilt=0xffd36d,red=0xd53528,rust=0x9b2821
const two=[-1,1],height=3.5,radius=8.9,sectors=20,arc=tau/sectors
const stairX=5.2,stairHalf=1.39,first=4.25,last=-4.15,lip=-2.28
const box=new T.BoxGeometry()

class Parts extends Batch{
  local(x:number,y:number,z:number,a:number,build:()=>void){
    const start=this.p.length,s=sin(a),c=cos(a)
    build()
    for(let i=start;i<this.p.length;i+=3){
      const px=this.p[i],pz=this.p[i+2],nx=this.n[i],nz=this.n[i+2]
      this.p[i]=x+c*px+s*pz;this.p[i+1]+=y;this.p[i+2]=z-s*px+c*pz
      this.n[i]=c*nx+s*nz;this.n[i+2]=-s*nx+c*nz
    }
  }
  rod(a:Point,b:Point,r:number,color:number,n=8,ratio=1){
    this.pole(new V(...a),new V(...b),r,ratio,color,n)
  }
  disc(x:number,y:number,z:number,r:number,h:number,color:number,n=12,ratio=1){
    this.rod([x,y,z],[x,y+h,z],r,color,n,ratio)
  }
  pitch(x:number,y:number,z:number,w:number,h:number,d:number,color:number,p:number){
    this.add(box,x,y,z,w,h,d,color,new T.Quaternion().setFromAxisAngle(new V(1,0,0),p))
  }
}

// Sea and horizon actually sit outside the open light room. From the gallery
// the nearby skerries travel across the far cliffs as the keeper walks past.
function seascape(scene:T.Scene){
  const rand=rng(1704),sea=new Parts(),glints=new Parts(),clouds=new Parts(),isles=new Parts()
  const boat=new Parts()
  sea.disc(0,-7.25,0,248,.24,0x46c4d2,48)
  for(let j=0;j<1300;j++){
    const a=j*2.4,r=14+rand()*97,w=.185+rand()*1.18,d=.075+rand()*.189
    const point=(x:number,z:number)=>new V(x*cos(a)+(r+z)*sin(a),-7,(r+z)*cos(a)-x*sin(a))
    const color=[0x84e7df,0x2bafc3,0x239cba,0x95f1f3,0x36aec1][j%5]
    const u=point(-w,0),v=point(w,0)
    glints.tri(u,point(0,d),v,color)
    glints.tri(v,point(0,-d),u,color)
  }
  for(let i=0;i<15;i++){
    const a=i*tau/15+.211,r=42+rand()*35
    isles.local(r*sin(a),-7,r*cos(a),a,()=>{
      const h=4.7+rand()*10.6
      for(let k=-2;k<=2;k++){
        const x=3.2*k,w=2+rand()*2.7,y=h*(1-.306*Math.abs(k))*(.73+.4*rand()),z=rand()*3
        isles.disc(x,-.7,z,w*1.37,y+.7,k%2?0x567689:0x678193,7,.646)
        isles.disc(x,y-.46,z,w,.985,0x79b684,7,.693)
        if(k%2&&h>7)for(const u of two){
          isles.disc(x+u*.71,y+.156,z,.828,2.1+.78*rand(),0x317777,6,.012)
        }
        isles.disc(x,-.01,z,w*1.5,.078,0xbbf3ec)
      }
    })
  }
  for(let i=0;i<23;i++){
    const a=i*2.4
    clouds.local(106*sin(a),9+rand()*17,106*cos(a),a,()=>{
      for(let k=-2;k<=2;k++)clouds.rock(k*6,0,0,6+rand()*4,2.5+rand()*5.6,6,0xfff6e6,0,i)
    })
  }
  // Small lateen rigs break up the horizon.
  for(const a of [.154,1.89,2.73,3.31,4.67,5.895]){
    const r=27+rand()*6
    boat.local(sin(a)*r,0,cos(a)*r,a,()=>{
      boat.box(0,0,0,2.31,.438,.863,0x983920)
      boat.box(0,.186,0,2.61,.116,.997,ivory)
      boat.box(0,1.59,0,.084,3.12,.089,walnut)
      for(const s of two)boat.tri(new V(0,.511,0),new V(1.167*s,.578,0),new V(0,s<0?3.085:2.48,0),s<0?ivory:red)
    })
  }
  const seaMat=new T.MeshBasicMaterial({vertexColors:true})
  const skyMat=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
  sea.mesh(scene,false,seaMat)
  const foam=glints.mesh(scene,false,seaMat)
  const bank=clouds.mesh(scene,false,skyMat)
  bank.name='CloudBank'
  isles.mesh(scene,false,skyMat)
  const sails=boat.mesh(scene,false,skyMat)
  sails.name='DistantSails'
  const sky=C(0x85dcfa),night=C(0x14274f),dark=C(0x30518c)
  scene.background=sky
  const dome=new T.SphereGeometry(199,32,24),domeColors:number[]=[],stars:number[]=[]
  const upper=C(0x3992df)
  for(let i=0;i<dome.attributes.position.count;i++){
    const k=T.MathUtils.smoothstep(dome.attributes.position.getY(i),-12,106)
    domeColors.push(...C(0xa3edff).lerp(upper,k).toArray())
  }
  dome.setAttribute('color',new T.Float32BufferAttribute(domeColors,3))
  const skyMatte=new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide})
  scene.add(new T.Mesh(dome,skyMatte))
  for(let i=0;i<850;i++){
    const a=2.4*i,y=rand()*147+.1,r=Math.sqrt(158**2-y**2)
    stars.push(sin(a)*r,y,cos(a)*r)
  }
  const field=new T.BufferGeometry()
  field.setAttribute('position',new T.Float32BufferAttribute(stars,3))
  const pinpricks=new T.PointsMaterial({color:0xfff6ce,size:.674,depthWrite:false,transparent:true})
  scene.add(new T.Points(field,pinpricks))
  return (t:number,shade:number)=>{
    sky.set(0x85dcfa).lerp(night,shade)
    skyMatte.color.set(0xffffff).lerp(night,shade)
    pinpricks.opacity=T.MathUtils.smoothstep(shade,.76,1)
    seaMat.color.set(0xffffff).lerp(dark,shade)
    skyMat.color.set(0xffffff).lerp(dark,shade)
    foam.position.z=sin(.48*t)*.455
    foam.position.x=cos(.384*t)*.466
    sails.rotation.y=.006*t
    sails.position.y=-6.922+.063*sin(t)
    bank.rotation.y=.002*t
  }
}

function door(b:Parts,lit:Parts){
  b.local(0,0,radius,PI,()=>{
    b.box(0,1.729,0,2.783,3.47,.18,0xe7c494)
    for(const [r,z,c] of [[1.208,.132,walnut],[1.114,.183,ash],[1.022,.228,blue]]){
      b.box(0,.89,z,r*2,1.78,.114,c)
      b.rod([0,1.78,z-.052],[0,1.78,z+.052],r,c,20)
    }
    for(let i=-5;i<=5;i++){
      const h=1.78+Math.sqrt(1-(.17*Math.abs(i)+.079)**2)
      b.box(i*.17,h/2,.297,.159,h,.036,i%2?teal:0x178d8b)
    }
    for(const y of [.386,1.471]){
      b.box(0,y,.329,1.943,.142,.062,blue)
      for(const s of two)b.box(s*.835,y,.377,.069,.069,.031,gilt,0,.752)
    }
    for(const [r,z,c] of [[.436,.351,blue],[.378,.393,brass],[.327,.42,iron]])
      b.rod([0,2.004,z-.071],[0,2.004,z],r,c,16)
    for(const s of two)b.box(0,2.004,.461,.555,.047,.053,brass,0,s*PI/4)
    b.box(.667,.959,.322,.173,.317,.089,iron)
    b.rock(.667,.976,.417,.105,.108,.122,gilt)
    b.box(0,.034,.254,2.33,.068,.617,oak)
  })
  lit.rod([0,2.004,radius-.416],[0,2.004,radius-.431],.278,0xffeeb1,16)
}

function lantern(b:Parts,lit:Parts,x:number,y:number,z:number){
  b.disc(x,y,z,.137,.064,iron)
  lit.disc(x,y+.064,z,.119,.264,0xffe581)
  b.disc(x,y+.32,z,.147,.06,brass)
  b.disc(x,y+.378,z,.145,.117,teal,8,.337)
  for(const s of two)for(const k of two)b.box(x+.084*s,y+.186,z+.084*k,.019,.285,.019,iron)
}

function tower(b:Parts,lit:Parts,blocks:Block[]){
  const width=2*radius*Math.tan(arc/2),rand=rng(951)
  for(let i=0;i<sectors;i++){
    const a=i*arc,x=radius*sin(a),z=-radius*cos(a)
    blocks.push([x,4.582,z,width+.128,9.164,.533,-a])
    b.local(x,0,z,-a,()=>{
      if(i!==10){
        // Bottom courses of stone, deep window sills and painted pine lintels.
        const blank=[4,5,6,9,11,14,18].includes(i)
        const h=blank?height:.992
        b.box(0,h/2,-.126,width+.067,h,.274,0xffe3b6)
        for(let k=0;k<3;k++){
          const y=.145+.277*k,start=-width/2
          for(let j=0;j<3;j++){
            const w=width/3
            b.box(start+w*(j+.5),y,.04,w-.018,.261,.135,
              [0xcbaf96,0xeecfae,0xd5b398,0xe2c8ad][Math.floor(rand()*4)])
          }
        }
        b.box(0,.936,.049,width+.056,.144,.327,oak)
        b.box(0,1.012,.083,width+.049,.056,.353,ash)
        b.box(0,3.121,0,width+.061,.339,.155,0xffe4b5)
        if(!blank){
          b.box(0,1.992,0,.075,2.001,.095,blue)
          b.box(0,2.474,0,width,.072,.142,blue)
          b.box(0,2.943,.074,width,.198,.179,teal)
          for(const s of two){
            b.box(s*1.227,1.992,0,.127,2.002,.169,blue)
            b.box(s*1.073,2.414,.102,.264,1.037,.148,i%2?ivory:red,0,s*.067)
            b.box(s*1.093,1.922,.104,.214,.111,.155,brass)
            b.box(s*1.063,1.473,.102,.274,.799,.135,i%2?ivory:red,0,-s*.071)
          }
        }
      }
      b.box(0,3.314,0,width+.11,.314,.354,walnut)
      b.box(0,3.459,.052,width+.156,.088,.373,ash)
      b.box(0,3.867,-.039,width+.079,.748,.185,blue)
      for(let j=-4;j<=4;j++)b.box(j*.292,3.899,.051,.279,.576,.069,j%2?teal:0x1c787b)
      b.box(0,4.223,.042,width+.052,.123,.323,pine)
      b.box(0,4.29,.074,width+.047,.049,.319,gilt)
      b.box(0,6.92,0,width+.017,.081,.112,blue)
      b.box(0,7.699,-.043,width+.034,.428,.216,teal)
      b.box(0,7.511,.092,width+.049,.179,.171,blue)
      b.box(0,7.421,.102,width+.055,.042,.2,brass)
      const u=width*.5-.018
      b.box(u,3.981,0,.261,8.071,.265,walnut)
      b.box(u,5.96,.12,.137,3.439,.049,teal)
      for(const h of [.182,3.341,4.235,7.446]){
        b.box(u,h,.036,.354,.266,.344,iron)
        b.box(u,h,.219,.131,.131,.039,brass,0,PI/4)
      }
      b.box(u-.414,7.088,.082,.092,1.081,.093,blue,0,-PI/4)
      b.rod([0,7.842,0],[0,9.674,radius],.155,i%2?oak:walnut,6)
    })
  }
  // A splayed roof lined in midnight blue over the brass lamp housing.
  const ceiling=new T.CylinderGeometry(.21,9.28,2.12,sectors,1,true)
  ceiling.scale(-1,1,1)
  b.add(ceiling,0,8.852,0,1,1,1,blue)
  b.disc(0,9.524,0,.835,.372,bark)
  blocks.push([0,8,0,18.5,.56,18.5],[0,1.475,8.655,2.173,2.95,.392])
  door(b,lit)
}

function decks(b:Parts,blocks:Block[]){
  // The gallery stops at the front edge of the stairwell. Clip the floor
  // planks to the tower shell so nothing sticks out beneath the sea windows.
  const rand=rng(41),xL=stairX-stairHalf,xR=stairX+stairHalf
  function planks(y:number,z0:number,z1:number,maxX:number){
    const n=Math.ceil((z1-z0)/.334),depth=(z1-z0)/n
    for(let j=0;j<n;j++){
      const z=z0+(j+.5)*depth,edge=Math.sqrt(82.68-z*z)
      const end=Math.min(maxX,edge)
      b.box((end-edge)/2,y-.09,z,end+edge,.134,depth+.004,bark)
      for(let x=-edge;x<end-.001;){
        const w=Math.min(end-x,3.421+rand()-(x===-edge?.829*(j%3):0))
        const tint=[0xc27a45,0xc78349,0xd98d4e,0xcd8548,0xd89156][Math.floor(rand()*5)]
        b.box(x+w/2,y-.029,z,Math.max(.01,w-.013),.058,depth-.012,tint)
        if(w>.629)for(const s of two)b.box(x+w/2+s*(w/2-.082),y,z,.028,.006,.033,walnut)
        x+=w
      }
    }
  }
  planks(0,-8.932,8.932,9.36)
  planks(height,-8.932,last,9.36)
  planks(height,last,lip,xL)
  blocks.push([0,-.183,0,18.6,.366,18.6],
    [0,height-.157,(last-8.932)/2,18.6,.314,8.932+last],
    [(xL-9.3)/2,height-.157,(last+lip)/2,xL+9.3,.314,lip-last])
  // Joists under the gallery and corner posts by the lower kitchen.
  for(const z of [-7.128,-5.22,-4.237,lip-.144]){
    const l=Math.sqrt(81-z*z),r=z>last?xL:l
    b.box((r-l)/2,height-.224,z,r+l,.154,.264,walnut)
  }
  for(const x of [-3.314,3.447]){
    b.box(x,1.661,-4.444,.252,3.304,.252,walnut)
    for(const y of [.236,2.68,3.049])b.box(x,y,-4.444,.293,.18,.293,iron)
    blocks.push([x,1.668,-4.444,.282,3.336,.282])
  }
  const plank=(a:number,d:number,z:number)=>{
    b.box((a+d)/2,height-.187,z,d-a,.318,.148,bark)
    b.box((a+d)/2,height-.052,z+.055,d-a,.112,.122,ash)
    for(const h of [height+.426,height+.936])
      b.box((a+d)/2,h,z,d-a,.113,.122,h>height+.8?pine:blue)
    const n=Math.ceil((d-a)/.345)
    for(let j=0;j<=n;j++){
      const x=a+(d-a)*j/n
      if(j%5===0||j===n)post(x,height,z)
      else b.box(x,height+.482,z,.053,.874,.059,teal)
    }
    blocks.push([(a+d)/2,height+.49,z,d-a,.98,.167])
  }
  function post(x:number,y:number,z:number){
    b.box(x,y+.474,z,.158,1.082,.155,blue)
    b.box(x,y+.932,z,.191,.167,.194,pine)
    b.box(x,y+1.044,z,.204,.077,.203,gilt)
    b.box(x,y+.742,z,.181,.079,.183,brass)
  }
  plank(-8.624,xL,lip)
  plank(xR,7.879,last)
  const count=20,rise=height/count,tread=(first-last)/count
  // The red runner wraps down every riser and continues onto the landing.
  for(let i=0;i<count;i++){
    const z=first-tread*(i+.5),h=(i+1)*rise
    blocks.push([stairX,h/2,z,2*stairHalf,h,tread])
    b.box(stairX,h/2,z,stairHalf*2,h,tread,i%2?oak:walnut)
    b.box(stairX,h-.042,z+.013,stairHalf*2,.084,tread+.022,pine)
    b.box(stairX,h-.022,z+.232,stairHalf*2,.044,.032,ash)
    b.box(stairX,h+.003,z+.019,1.182,.013,tread+.032,i%2?red:0xb7332c)
    b.box(stairX,h-rise*.5,z+.252,1.182,rise,.025,rust)
    for(const s of two){
      b.box(stairX+s*.513,h+.011,z+.026,.041,.012,tread+.014,gilt)
      b.box(stairX+s*.513,h-rise*.5,z+.279,.041,rise,.044,ash)
    }
  }
  for(const x of [xL,xR]){
    for(let i=0;i<=count;i++){
      const y=i*rise,z=first-i*tread
      if(i%5===0)post(x,y,z)
      else b.box(x,y+.483,z,.074,.864,.076,teal)
      if(i<count){
        const top=y+1.074
        blocks.push([x,top/2,z-tread*.5,.153,top,tread])
      }
    }
    const a=Math.atan2(rise,tread)
    for(const h of [.32,.907,.968])b.pitch(x,height/2+h,(first+last)/2,.147,.094,
      Math.hypot(height,first-last),h<.4?blue:h<.94?oak:ash,a)
  }
}

function compass(b:Parts){
  // Two colours of wool on each needle of a mariner's rose.
  const z=1.23
  for(const [r,y,c] of [[2.61,.003,blue],[2.495,.01,gilt],[2.453,.016,teal],[2.017,.022,ivory],[1.946,.028,blue]])
    b.disc(0,y,z,r,.01,c,48)
  for(let i=0;i<32;i++){
    const t=tau*i/32
    b.box(sin(t)*2.233,.033,z+cos(t)*2.233,.063,.011,i%4?.185:.331,i%4?ivory:gilt,t)
    if(i%4===0){
      const p=(w:number,d:number)=>new V(w*cos(t)+d*sin(t),.043,z+d*cos(t)-w*sin(t))
      const tip=p(0,i%8?1.431:1.976)
      b.tri(p(0,0),p(-.372,.383),tip,i===16?red:gilt)
      b.tri(p(0,0),tip,p(.372,.383),i===16?rust:ivory)
    }
  }
  b.disc(0,.043,z,.281,.01,brass,16)
  b.disc(0,.053,z,.213,.008,teal,16)
  for(let i=0;i<16;i++)b.box((i-7.5)*.142,.016,7.591,.13,.023,1.058,i%2?oak:pine)
}

function kettle(b:Parts,x:number,y:number,z:number,c:number){
  b.local(x,y,z,0,()=>{
    b.disc(0,0,0,.172,.119,c,12,1.35)
    b.disc(0,.116,0,.231,.174,c,12,.743)
    b.disc(0,.286,0,.179,.041,brass)
    b.disc(0,.326,0,.079,.061,iron)
    b.rod([-.125,.117,.02],[-.327,.316,.028],.082,c,8,.637)
    for(let i=0;i<8;i++){
      const p=(k:number):Point=>[.188*cos(k*PI/8),.216+.288*sin(k*PI/8),0]
      b.rod(p(i),p(i+1),.022,iron,6)
    }
  })
}

function hob(scene:T.Scene,b:Parts,lit:Parts,blocks:Block[]){
  const z=-4.891
  blocks.push([0,1.612,-5.634,2.22,3.224,.609],[0,.659,z,2.185,1.318,1.326])
  b.local(0,0,z,0,()=>{
    b.box(0,1.593,-.743,2.201,3.186,.575,stone)
    for(const s of two){
      b.box(1.071*s,1.589,-.745,.107,3.178,.637,walnut)
      b.box(.832*s,.139,.045,.172,.278,.923,iron)
      b.box(1.017*s,.66,.054,.103,.853,1.084,rust)
    }
    for(let i=0;i<8;i++){
      const count=i%2?6:5
      for(let j=0;j<count;j++){
        const w=1.996/count
        b.box(w*(j-(count-1)/2),1.172+.154*i,-.428,w-.013,.139,.074,[teal,0x219897,0x147177][(j+i)%3])
      }
    }
    b.box(0,.621,.024,2.039,.837,1.016,red)
    b.box(0,.263,.024,2.147,.127,1.108,iron)
    b.box(0,1.054,.023,2.16,.132,1.093,iron)
    b.box(0,1.014,.056,2.174,.039,1.123,brass)
    b.box(-.283,.648,.568,1.17,.648,.098,bark)
    b.box(-.283,.648,.615,1.067,.556,.071,iron)
    b.box(-.283,.661,.654,.941,.422,.016,0x481618)
    for(const s of two){
      b.box(.657,.664+.142*s,.548,.521,.238,.073,rust)
      b.box(.657,.664+.142*s,.592,.431,.139,.043,red)
      b.rod([.657,.664+.142*s,.617],[.657,.664+.142*s,.679],.06,gilt)
      b.rod([s*.857,.914,.564],[s*.857,.914,.704],.047,brass)
    }
    b.rod([-.991,.914,.71],[.991,.914,.71],.031,gilt)
    for(let i=-3;i<=3;i++)b.box(-.283+i*.128,.581,.75,.029,.264,.034,iron)
    b.box(-.283,.491,.758,1.047,.046,.039,iron)
    kettle(b,-.597,1.124,.123,0xd97529)
    b.disc(.385,1.124,.091,.279,.234,teal,12,1.105)
    b.disc(.385,1.358,.091,.319,.044,ivory)
    b.disc(.385,1.401,.091,.303,.042,blue,12,.538)
    b.disc(.385,1.442,.091,.082,.059,iron)
    b.box(.385,1.298,.091,.822,.061,.085,iron)
    b.box(0,2.351,-.258,2.423,.149,.548,oak)
    b.box(0,2.409,-.243,2.451,.06,.578,ash)
    b.box(0,2.819,-.417,1.988,.691,.104,walnut)
    b.box(0,2.814,-.351,1.774,.551,.037,blue)
    for(const s of two)for(const j of [0,1,2])b.box((.348+.17*j)*s,2.818,-.32,.077,.077,.061,ivory,0,PI/4)
    b.rod([0,2.819,-.341],[0,2.819,-.266],.253,brass,20)
    b.rod([0,2.819,-.268],[0,2.819,-.251],.206,ivory,20)
    // An enamel pressure gauge on the stove.
    for(let i=-4;i<=4;i++){
      const a=i*.48
      b.box(.16*sin(a),2.819+.16*cos(a),-.241,.019,.053,.023,i>2?red:iron,0,-a)
    }
    b.box(.042,2.855,-.224,.161,.021,.025,red,0,.714)
    b.rock(0,2.819,-.212,.034,.033,.018,iron)
  })
  const flames=new Parts()
  for(let i=0;i<9;i++){
    const u=i*.097-.39
    flames.rock(u,.035,.011,.132,.081,.045,0xe8461a,0,i)
    flames.rod([u,.032,0],[u+.047*sin(4*i),.324+.089*cos(2.4*i),-.007],.093,i%2?0xff7c17:0xffad25,7,.011)
    flames.rock(u,.11,.039,.077,.126,.033,0xffea6e)
  }
  const fire=flames.mesh(scene,false,new T.MeshBasicMaterial({vertexColors:true}))
  fire.name='Hearth'
  fire.position.set(-.283,.477,z+.694)
  const glow=new T.PointLight(0xff791f,6,5.5,1.67)
  glow.position.set(-.284,.702,z+1.067)
  scene.add(glow)
  // Hearth shelves, crockery and two pots of jam.
  for(const s of two){
    const x=s*1.946
    blocks.push([x,.659,-5.075,1.626,1.318,.892])
    b.box(x,.535,-5.075,1.596,1.07,.853,blue)
    b.box(x,1.076,-5.075,1.681,.096,.963,pine)
    for(const k of two){
      b.box(x+.38*k,.541,-4.64,.722,.841,.081,teal)
      b.box(x+.38*k,.541,-4.584,.604,.699,.067,0x288f8a)
      b.rock(x+.133*k,.72,-4.519,.043,.043,.053,brass)
    }
    if(s<0)for(let i=0;i<3;i++){
      const u=x-.391+.375*i
      b.disc(u,1.129,-5.064,.158,.321,[red,ivory,teal][i],10)
      b.disc(u,1.446,-5.064,.174,.067,ash,10)
      b.box(u,1.291,-4.913,.166,.093,.012,gilt)
    }else for(let i=0;i<4;i++)b.disc(x-.23,1.13+i*.058,-5.064,.235,.054,ivory,16,1.154)
  }
  lantern(b,lit,2.411,1.124,-4.987)
  return (t:number)=>{
    fire.scale.y=.911+.134*cos(12*t)+.074*cos(21*t)
    fire.rotation.z=.046*sin(9.9*t)
    glow.intensity=5.976+.63*cos(12*t)+.473*sin(9.7*t)
  }
}

function sleeping(b:Parts,lit:Parts,blocks:Block[]){
  const x=-5.663,z=-3.987,a=.872
  blocks.push([x,.35,z,1.835,.701,2.53,a],[x-sin(a)*1.15,.664,z-cos(a)*1.15,1.891,1.328,.192,a])
  b.local(x,0,z,a,()=>{
    b.box(0,.338,0,1.809,.223,2.499,walnut)
    for(const s of two)for(const k of two){
      b.box(s*.824,k<0?.589:.356,k*1.177,.145,k<0?1.178:.712,.164,oak)
      b.rock(s*.824,k<0?1.193:.73,k*1.177,.093,.107,.094,brass)
    }
    b.box(0,.807,-1.177,1.683,.849,.146,oak)
    b.box(0,.871,-1.09,1.452,.555,.103,pine)
    b.box(0,1.223,-1.193,1.736,.118,.19,ash)
    b.box(0,.553,0,1.681,.216,2.267,ivory)
    for(const s of two)b.rock(.4*s,.708,-.784,.494,.144,.341,ivory,1,.096*s)
    b.box(0,.57,.397,1.746,.253,1.541,rust)
    for(let i=0;i<5;i++)for(let j=0;j<7;j++){
      const u=(i-2)*.341,t=.398+(j-3)*.218
      b.box(u,.699,t,.342,.026,.22,(i+j)%2?red:0xe64b31)
      if((i+j)%2)b.box(u,.714,t,.09,.011,.09,gilt,PI/4)
    }
    b.box(0,.726,-.266,1.738,.057,.223,ivory)
    for(const d of [.828,.949])b.box(0,.718,d,1.748,.014,.042,ivory)
    b.box(0,.612,1.173,1.683,.181,.094,oak)
    b.box(0,.431,1.222,1.44,.067,.033,ash)
  })
  b.disc(-7.068,0,-2.609,.382,.079,walnut)
  b.disc(-7.068,.069,-2.609,.113,.685,oak)
  b.disc(-7.068,.747,-2.609,.446,.088,ash)
  lantern(b,lit,-7.068,.841,-2.609)
  blocks.push([-7.068,.596,-2.609,.847,1.192,.837])
}

function furniture(scene:T.Scene,b:Parts,lit:Parts,blocks:Block[]){
  const chest=campArt('chest'),bench=campArt('bench')
  chest.position.set(-6.976,0,.77);chest.rotation.y=PI/2
  bench.position.set(-5.267,height,-5.744);bench.rotation.y=.741
  scene.add(chest,bench)
  b.local(-5.267,height,-5.744,.741,()=>{
    for(const s of two)b.box(.891*s,-.295,0,.233,.31,1.608,walnut)
  })
  blocks.push([-6.976,.431,.77,1.307,.862,.858,PI/2],[-5.267,height+.712,-5.744,2.151,1.424,1.114,.741])
  // The sea chest sits in front of the keeper's bookcase.
  const rand=rng(273)
  b.local(-8.028,0,.883,PI/2,()=>{
    b.box(0,1.027,0,2.855,2.054,.372,walnut)
    for(const s of two)b.box(s*1.416,1.046,.149,.117,2.095,.518,oak)
    for(let j=0;j<4;j++){
      const y=.533*j+.473
      b.box(0,y,.127,2.878,.078,.554,pine)
      if(j===3)continue
      for(let i=0;i<21;i++){
        const h=.261+rand()*.19,u=-1.281+.128*i
        const color=[red,pine,gilt,ivory,teal,blue,iron][Math.floor(rand()*7)]
        b.box(u,y+h/2+.037,.271,.122,h,.21,color)
        b.box(u,y+.137,.382,.108,.023,.016,brass)
      }
    }
  })
  blocks.push([-7.917,1.08,.883,.585,2.16,2.881])
}

function keepsakes(b:Parts,lit:Parts,blocks:Block[]){
  // A potted coastal succulent with lobed waxy leaves.
  function plant(x:number,y:number,z:number){
    b.disc(x,y,z,.167,.284,0xc8552d,10,1.442)
    b.disc(x,y+.24,z,.247,.067,0xe4843d,10)
    b.disc(x,y+.294,z,.214,.023,bark,10)
    b.disc(x,y+.154,z,.211,.029,ivory,10)
    for(let i=0;i<11;i++){
      const a=i*2.4,r=i>7?.088:.173
      const h=.455+.123*Math.cos(i*3.04)+(i>7?.123:0)
      b.local(x,y,z,-a,()=>b.rock(r,h,0,.091,.245,.071,
        [0x537e41,0x489458,0x96bc48,0x288557][i%4],0,.065,-.827))
    }
  }
  plant(-7.898,2.115,1.719)
  plant(-7.943,2.115,-.119)
  plant(-3.921,height+.018,-6.662)
  plant(2.714,0,-4.176)
  blocks.push([-3.921,height+.372,-6.662,.432,.737,.426],[2.714,.365,-4.176,.502,.73,.482])
  // Stowed rope and a striped life ring beside the inside face of the stair.
  b.local(3.798,0,-1.13,-PI/2,()=>{
    b.box(0,.19,.013,2.201,.092,.053,ash)
    b.box(0,1.826,.013,2.201,.094,.053,pine)
    for(let j=0;j<24;j++){
      const a=tau*j/24
      b.box(.47*sin(a),1.027+.47*cos(a),.068,.156,.179,.156,j%6<3?ivory:red,0,-a)
      b.rod([.672*sin(a),1.028+.672*cos(a),.081],[.672*sin(a+tau/24),1.028+.672*cos(a+tau/24),.081],.021,ash,5)
    }
    for(const h of [.49,1.565])b.box(0,h,.159,.067,.282,.035,ivory)
  })
  // Mooring coat and scarf on the hooks by the door.
  const a=11*arc
  b.local(radius*sin(a),0,-radius*cos(a),-a,()=>{
    b.box(0,2.231,.092,1.971,.182,.129,walnut)
    for(let i=-2;i<=2;i++)b.rod([.389*i,2.23,.092],[.389*i,2.297,.263],.033,brass)
    b.box(-.363,1.584,.186,.624,1.156,.177,0xfca525)
    b.rock(-.363,2.183,.19,.322,.237,.156,0xffb32a)
    for(const s of two){
      b.box(-.363+s*.366,1.768,.162,.169,.692,.148,brass,0,s*.259)
      b.box(-.363+s*.211,1.331,.282,.129,.136,.031,0xe88020)
    }
    b.box(-.363,1.53,.282,.027,1.047,.032,ivory)
    b.box(-.363,1.115,.283,.622,.066,.036,ivory)
    b.box(.606,1.723,.17,.179,1.114,.134,red,0,-.039)
    for(let j=0;j<3;j++)b.box(.595,1.24+j*.085,.247,.177,.049,.031,ivory)
  })
  const c=9*arc
  b.local(radius*sin(c),0,-radius*cos(c),-c,()=>{
    b.box(0,2.042,.059,1.764,1.195,.113,walnut)
    b.box(0,2.042,.121,1.634,1.063,.032,ivory)
    b.box(0,2.042,.153,1.502,.922,.029,0x7bc8dd)
    b.box(0,1.746,.174,1.504,.321,.023,teal)
    b.rock(-.473,2.248,.193,.147,.144,.023,gilt)
    b.box(.187,1.904,.196,.614,.143,.019,oak)
    b.box(.187,2.144,.195,.031,.53,.035,bark)
    b.box(.347,2.132,.206,.242,.317,.019,ivory,0,.109)
    b.box(.055,2.087,.204,.213,.236,.02,red,0,-.105)
  })
  // A signal pennant string hangs at the front of the mezzanine.
  const hem=(u:number):Point=>[-7.958+11.244*u,3.497-.285*Math.abs(sin(2*PI*u)),lip+.129]
  for(let j=0;j<28;j++){
    const [x,y,z]=hem((j+.5)/28)
    b.rod(hem(j/28),hem((j+1)/28),.019,ash,5)
    if(j%2===1){
      const color=[red,ivory,teal,gilt][(j-1)/2%4]
      const left=new V(x-.213,y,z),right=new V(x+.213,y,z),end=new V(x,y-.328,z+.049)
      b.tri(left,end,right,color);b.tri(left,right,end,color)
    }
  }
  // Table lamp and rolled charts above the bookcase.
  for(let i=0;i<3;i++)b.rod([-7.81,2.183+.029*i,.634+.14*i],[-7.81,2.48+.043*i,.639+.14*i],.067,ivory,8)
  lantern(b,lit,-7.815,2.112,1.287)
}

function footprints(scene:T.Scene){
  // Darken the floor beneath the heavier fixtures without extra shadow maps.
  const pts:number[]=[],rgba:number[]=[],indices:number[]=[]
  for(const [x,y,z,w,d,a] of [[-5.663,0,-3.987,1.617,2.032,.872],[-6.976,0,.77,.889,1.29,0],
    [-7.072,0,-2.58,.77,.778,0],[0,0,-4.83,3.729,1.344,0],[0,height,-5.667,1.84,1.84,0],
    [-5.267,height,-5.744,1.926,.993,.741]]){
    const base=pts.length/3
    pts.push(x,y+.013,z);rgba.push(1,1,1,1)
    for(let i=0;i<20;i++){
      const u=w*cos(i*arc),v=d*sin(i*arc)
      pts.push(x+u*cos(a)+v*sin(a),y+.013,z+v*cos(a)-u*sin(a));rgba.push(1,1,1,0)
      indices.push(base,base+1+(i+1)%20,base+1+i)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  geo.setAttribute('color',new T.Float32BufferAttribute(rgba,4))
  geo.setIndex(indices)
  scene.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,color:0x321228,transparent:true,opacity:.63,depthWrite:false})))
}

function optic(scene:T.Scene,b:Parts,lit:Parts,blocks:Block[]){
  const z=-5.667,rotor=new Parts(),facets=new Parts(),mount=height+1.919
  const assembly=new T.Group()
  assembly.name='Fresnel'
  assembly.position.set(0,mount,z)
  scene.add(assembly)
  blocks.push([0,height+1.64,z,2.051,3.28,2.051])
  b.local(0,height,z,0,()=>{
    b.disc(0,0,0,1.164,.141,iron,20)
    b.disc(0,.127,0,1.071,.159,brass,20,.827)
    b.disc(0,.279,0,.856,.623,blue,20,.809)
    for(let j=0;j<16;j++){
      const a=tau*j/16
      b.rod([.871*sin(a),.308,.871*cos(a)],[.713*sin(a),.911,.713*cos(a)],.043,teal,6)
      b.rock(1.067*sin(a),.149,1.067*cos(a),.047,.043,.05,gilt)
    }
    b.disc(0,.79,0,.762,.181,brass,20,1.32)
    b.disc(0,2.856,0,1.146,.157,teal,24,.831)
    b.disc(0,3.001,0,.938,.383,blue,24,.294)
    b.disc(0,3.325,0,.328,.131,brass)
    b.disc(0,3.44,0,.173,1.437,iron)
  })
  for(const s of two){
    rotor.disc(0,.894*s-.068,0,1.026,.136,iron,24)
    rotor.disc(0,.894*s-.022,0,1.041,.043,gilt,24)
  }
  for(let j=0;j<8;j++){
    const a=(j+.5)*tau/8
    rotor.box(.966*sin(a),0,.966*cos(a),.063,1.814,.091,brass,a)
    for(const s of two)rotor.box(.969*sin(a),s*.677,.969*cos(a),.092,.086,.115,iron,a)
  }
  // Fluted glass annuli surround a luminous mantle. Circular bull's-eye
  // prisms and two opposed beams turn with the brass cage.
  for(let j=-6;j<=6;j++){
    const r=.929-.174*Math.pow(j/6,2)
    const prism=new T.CylinderGeometry(r-.049,r,.118,24,1,true)
    facets.add(prism,0,j*.128,0,1,1,1,j%2?0xffe291:0x91faf5)
  }
  for(const s of two){
    rotor.rod([0,0,.844*s],[0,0,.976*s],.587,iron,24)
    rotor.rod([0,0,.976*s],[0,0,1.026*s],.547,brass,24)
    for(let i=0;i<5;i++){
      const r=.495-i*.097,d=1.027+i*.018
      facets.rod([0,0,s*d],[0,0,s*(d+.017)],r,i%2?0xffb63f:0xffef84,24)
    }
  }
  rotor.mesh(assembly)
  facets.mesh(assembly,false,new T.MeshBasicMaterial({vertexColors:true,transparent:true,opacity:.78,depthWrite:false}))
  lit.rock(0,mount,z,.499,.687,.499,0xfffdd3,1)
  const shaft=new T.CylinderGeometry(1.553,.44,17,24,1,true)
  shaft.translate(0,8.5,0)
  const colors:number[]=[]
  for(let i=0;i<shaft.attributes.position.count;i++)
    colors.push(1,.784,.337,Math.max(0,1-shaft.attributes.position.getY(i)/17))
  shaft.setAttribute('color',new T.Float32BufferAttribute(colors,4))
  const mat=new T.MeshBasicMaterial({vertexColors:true,transparent:true,blending:T.AdditiveBlending,
    side:T.DoubleSide,forceSinglePass:true,depthWrite:false})
  for(const s of two){
    const beam=new T.Mesh(shaft,mat)
    beam.rotation.x=s*PI/2;beam.position.z=1.103*s
    assembly.add(beam)
  }
  const warm=new T.PointLight(0xffb033,10,9,1.636)
  warm.position.set(.061,mount,z+1.183)
  scene.add(warm)
  return (t:number,shade:number)=>{
    assembly.rotation.y=.514*t
    mat.opacity=.065+.172*shade
    warm.intensity=8.5+shade*10
  }
}

export function homeRoom():Room{
  const scene=new T.Scene(),blocks:Block[]=[],walls=new Parts(),b=new Parts(),lit=new Parts()
  const coast=seascape(scene)
  tower(walls,lit,blocks)
  decks(walls,blocks)
  compass(walls)
  const fire=hob(scene,b,lit,blocks)
  sleeping(b,lit,blocks)
  furniture(scene,b,lit,blocks)
  keepsakes(b,lit,blocks)
  footprints(scene)
  const turn=optic(scene,b,lit,blocks)
  walls.mesh(scene,false)
  b.mesh(scene)
  lit.mesh(scene,false,new T.MeshBasicMaterial({vertexColors:true}))
  const sun=new T.DirectionalLight(0xffe3c4,2.365)
  sun.position.set(-13,14,7.62)
  sun.castShadow=true
  sun.shadow.mapSize.set(1024,1024)
  Object.assign(sun.shadow.camera,{left:-11,right:11,top:14,bottom:-11,near:1,far:40})
  sun.shadow.normalBias=.017;sun.shadow.bias=-.00024
  const ambient=new T.HemisphereLight(0xfffaf0,0xffc098,1.82)
  const lamp=new T.PointLight(0xffbd61,7,6.89,1.561)
  lamp.position.set(-6.75,1.516,-2.44)
  scene.add(sun,sun.target,ambient,lamp)
  const night=C(0x79a2ff)
  return {
    scene,blocks,spawn:[0,0,4.68],
    spots:{exit:[0,1.776,8.38],note:[0,1.667,-4.65],lever:[-5.663,1.087,-3.987],
      chest:[-6.976,1.161,.77],bench:[-5.267,height+1.548,-5.744]},
    update(t,_dt,_active,_opened,shade){
      coast(t,shade)
      turn(t,shade)
      fire(t)
      ambient.color.set(0xfff8e9).lerp(night,shade*.709)
      ambient.intensity=1.961-.821*shade
      sun.color.set(0xffe7c0).lerp(night,shade)
      sun.intensity=2.292-1.46*shade
      lamp.intensity=4.37+shade*8.275+.39*cos(t*4.128)
    }
  }
}
