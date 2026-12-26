import * as T from 'three'
import nursery from '../../config/grove.json'

const stock=new Map<string,T.Mesh>()
export function loadNursery(scene:T.Object3D){
  for(const name of Object.keys(nursery)){
    const plant=scene.getObjectByName(name)
    if(!(plant instanceof T.Mesh)||!plant.geometry.getAttribute('color'))throw Error('苗圃缺少顶点色模型 '+name)
    stock.set(name,plant)
  }
}
export function treeModel(name:string,scale:number,seed:number){
  const plant=stock.get(name)
  if(!plant)throw Error('未知树种 '+name)
  const tree=plant.clone()
  tree.material=new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
  tree.castShadow=tree.receiveShadow=true
  tree.rotation.y+=seed*2.39996
  const root=new T.Group()
  root.add(tree);root.scale.setScalar(scale)
  return root
}
