import * as T from 'three'
export const {sin,cos,abs,PI,hypot,sqrt,min,max,pow}=Math
export const tau=PI*2
export const V=T.Vector3
export const C=(hex:number|string)=>new T.Color(hex)
export function rng(seed:number){
  return ()=> (seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296
}
export const clamp=T.MathUtils.clamp
export const smooth=T.MathUtils.smoothstep
type Tint=T.ColorRepresentation
const primitives = new Map<string,T.BufferGeometry>()
const identity = new T.Quaternion()
const point = new V(), up=new V(0,1,0)
// Bake colored low-poly pieces into one indexed geometry per layer.
export class Batch{
  p:number[]=[]
  n:number[]=[]
  c:number[]=[]
  i:number[]=[]
  add(base:T.BufferGeometry,x:number,y:number,z:number,w:number,h:number,d:number,tint:Tint,rot=identity){
    const a=base.attributes, offset=this.p.length/3, color=new T.Color(tint)
    for(let j=0;j<a.position.count;j++){
      point.fromBufferAttribute(a.position,j)
      point.set(point.x*w,point.y*h,point.z*d).applyQuaternion(rot)
      this.p.push(x+point.x,y+point.y,z+point.z)
      point.fromBufferAttribute(a.normal,j)
      point.set(point.x/w,point.y/h,point.z/d).normalize().applyQuaternion(rot)
      this.n.push(point.x,point.y,point.z)
      this.c.push(color.r,color.g,color.b)
    }
    const idx=base.index
    for(let j=0;j<(idx?.count??a.position.count);j++) this.i.push(offset+(idx?idx.getX(j):j))
  }
  rock(x:number,y:number,z:number,w:number,h:number,d:number,tint:Tint,detail=0,turn=0,tilt=0){
    const key='gem'+detail
    if(!primitives.has(key)) primitives.set(key,new T.DodecahedronGeometry(1,detail))
    this.add(primitives.get(key)!,x,y,z,w,h,d,tint,new T.Quaternion().setFromEuler(new T.Euler(tilt*.3,turn,tilt)))
  }
  pole(a:T.Vector3,b:T.Vector3,r:number,ratio:number,tint:Tint,sides=7){
    const key=sides+'_'+ratio
    if(!primitives.has(key)) {
      const g=new T.CylinderGeometry(ratio,1,1,sides).toNonIndexed()
      g.computeVertexNormals()
      primitives.set(key,g)
    }
    const mid=a.clone().lerp(b,.5),diff=b.clone().sub(a)
    this.add(primitives.get(key)!,mid.x,mid.y,mid.z,r,diff.length(),r,tint,
      new T.Quaternion().setFromUnitVectors(up,diff.normalize()))
  }
  box(x:number,y:number,z:number,w:number,h:number,d:number,tint:Tint,turn=0,tilt=0){
    if(!primitives.has('box')) primitives.set('box',new T.BoxGeometry(1,1,1))
    this.add(primitives.get('box')!,x,y,z,w,h,d,tint,new T.Quaternion().setFromEuler(new T.Euler(0,turn,tilt)))
  }
  tri(a:T.Vector3,b:T.Vector3,c:T.Vector3,tint:Tint,top=tint){
    const color=new T.Color(tint),light=new T.Color(top)
    const offset=this.p.length/3
    this.p.push(a.x,a.y,a.z,b.x,b.y,b.z,c.x,c.y,c.z)
    this.n.push(0,1,0,0,1,0,0,1,0)
    this.c.push(color.r,color.g,color.b,color.r,color.g,color.b,light.r,light.g,light.b)
    this.i.push(offset,offset+1,offset+2)
  }
  mesh(parent:T.Object3D,shadow=true,mat:T.Material=new T.MeshLambertMaterial({vertexColors:true})){
    const g=new T.BufferGeometry()
    for(const [key,array] of [['position',this.p],['normal',this.n],['color',this.c]] as const)
      g.setAttribute(key,new T.Float32BufferAttribute(array,3))
    g.setIndex(this.i)
    const m=new T.Mesh(g,mat)
    m.castShadow=shadow
    m.receiveShadow=true
    parent.add(m)
    return m
  }
}
