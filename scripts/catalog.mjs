// Run the same data loaders as the game, then export spreadsheet-friendly views.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { runnerImport } from 'vite'
import { resolve } from 'node:path'
const read = file => readFileSync(file, 'utf8')
const table = key => JSON.parse(read('config/' + key + '.json'))
const { module: { resources } } = await runnerImport(resolve('src/world/resources.ts'), { configFile: false })
const { module: { items, names, plans } } = await runnerImport(resolve('src/game/store.ts'), { configFile: false })
const { districts } = table('world')
const { conditions } = table('climate')
const { capacity, upgrade } = table('buildings')
const models = table('models')
const assets = []
const clips = []
const grove = table('grove')
for (const [id, row] of Object.entries(models)) {
  if (!/^[a-z]+$/.test(id) || !/^assets\/[\w-]+\.glb$/.test(row.file)) throw Error('config/models.json · ' + id)
  const file = 'public/' + row.file
  const bytes = readFileSync(file)
  if (bytes.toString('ascii',0,4)!=='glTF' || bytes.readUInt32LE(4)!==2 || bytes.readUInt32LE(8)!==bytes.length)
    throw Error(file + ' 不是完整的 glTF 2.0 二进制模型')
  const gltf = JSON.parse(bytes.toString('utf8',20,20+bytes.readUInt32LE(12)))
  if ([...gltf.buffers, ...(gltf.images ?? [])].some(item => item.uri && !item.uri.startsWith('data:')))
    throw Error(file + ' 含外部引用，请将资源嵌入 GLB 再打包')
  for (const name of row.requiredNodes) {
    if (gltf.nodes.filter(n => n.name === name).length !== 1) throw Error(file + ' 缺少节点或名字重复 ' + name)
  }
  if(id==='traveler')for(const name of ['Chop','Run','Swim']){
    const clip=gltf.animations?.find(c=>c.name===name)
    if(!clip?.channels?.length)throw Error('角色缺少动作 '+name)
    const duration=Math.max(...clip.samplers.map(s=>gltf.accessors[s.input].max[0]))
    const joints=[...new Set(clip.channels.map(c=>gltf.nodes[c.target.node].name))]
    if(!(duration>0)||!['Body','LegL','LegR','ArmL','ArmR','Scarf'].every(j=>joints.includes(j)))
      throw Error(name+' 的转轴或时长无效')
    clips.push([name,Math.round(duration*1000),clip.channels.length,joints.join(' / '),row.source])
  }
  if(id==='grove'){
    if(Object.keys(grove).length!==10||row.requiredNodes.length!==10)throw Error('苗圃预期包含十种树木')
    for(const name of Object.keys(grove)){
      const mesh=gltf.meshes[gltf.nodes.find(n=>n.name===name)?.mesh]
      if(!mesh||mesh.primitives.some(p=>p.attributes.COLOR_0==null))throw Error('热带树缺少顶点色 '+name)
    }
  }
  assets.push([id,row.title,row.source,row.collection,file,bytes.length,gltf.nodes.length,gltf.meshes.length,
    gltf.materials?.length ?? 0,row.requiredNodes.join(' / ')])
}

mkdirSync('catalog', {recursive:true})
function csv(file, header, rows) {
  const encode = cell => {
    if (typeof cell === 'number' && Number.isFinite(cell)) return String(cell)
    if (typeof cell !== 'string') throw Error(file + ' 包含无效单元格')
    const value = /^\s*[=+\-@]/.test(cell) ? "'"+cell : cell
    return '"'+value.replaceAll('"','""')+'"'
  }
  const contents = [header,...rows].map(row=>row.map(encode).join(',')).join('\r\n')
  writeFileSync('catalog/'+file+'.csv', '\uFEFF'+contents+'\r\n')
}
const qty = price => items.map(k => price[k] ?? 0)
const materials = items.map(k => names[k])
csv('motions',['动作','时长（毫秒）','曲线组','部件','源文件'],clips)
csv('grove',['网格','名称','数量','采集存档键','源文件'],Object.entries(grove).map(([name,row])=>
  [name,row.name,row.sites.length,resources.filter(r=>r.tree===name).map(r=>r.key).join(' / '),models.grove.source]))
csv('models',['模型 ID','名称','源文件','导出集合','游戏文件','字节','节点数','网格数','材质数','必需节点'],assets)
csv('resource-sites',['序号','存档键','类型','操作文字','区域','X','Z','缩放','工具','采集次数','再生（游戏小时）',...materials],
  resources.map((r,i)=>[i+1,r.key,r.kind,r.label,districts[r.zone].name,r.x,r.z,r.s,
    r.tool?names[r.tool]:'徒手',r.hits,r.regrow/60,...qty(r.reward)]))
csv('regions',['区域 ID','区域','地图 X','地图 Z','可采点数','木材合计','石块合计','蓝晶矿合计','野莓合计','烤莓串合计'],
  Object.entries(districts).map(([zone,area])=>{
    const sites=resources.filter(r=>r.zone===zone)
    return [zone,area.name,area.x,area.z,sites.length,...items.map(k=>sites.reduce((total,r)=>total+(r.reward[k]??0),0))]
  }))
csv('buildings',['建筑 ID','名称','宽（米）','高（米）','深（米）',...materials,'说明'],
  Object.entries(plans).map(([id,v])=>[id,v.name,...v.size,...qty(v.cost),v.description]))
csv('weather',['天气 ID','名称','云量','降雨','风','雾','雷雨','提示'],
  Object.entries(conditions).map(([id,w])=>[id,w.name,w.cloud,w.rain,w.wind,w.mist,w.storm,w.hint]))
csv('exploration',['场景 ID','名称','机关提示','开箱路线',...materials],
  Object.entries(table('discoveries')).map(([id,r])=>[id,r.name,r.hint,r.route,...qty(r.loot)]))
console.log('目录已生成 ·', assets.length, '个 GLB ·', resources.length, '个资源点 ·', Object.keys(plans).length,
  '种建造图纸 · 背包',capacity.bag,'· 强化所需',JSON.stringify(upgrade))
