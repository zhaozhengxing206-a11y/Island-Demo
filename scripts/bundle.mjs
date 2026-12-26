// Portable projects have a single top-level folder. Only include shipping inputs,
// game builds and documentation. Ignore caches, personal files and nested backups.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, lstatSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { zipSync, unzipSync } from 'fflate'

const name='Island-Demo'
const files=new Map()
const sha256=data=>createHash('sha256').update(data).digest('hex')
function add(path) {
  if(!lstatSync(path).isFile())throw Error('Expected regular file '+path)
  files.set(path,readFileSync(path))
}
function walk(dir,pattern) {
  const list=readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name<b.name?-1:a.name>b.name?1:0)
  for(const entry of list){
    if(entry.name.startsWith('.')||['node_modules','__pycache__'].includes(entry.name))continue
    const file=dir+'/'+entry.name
    if(entry.isDirectory())walk(file,pattern)
    else if(entry.isFile()&&pattern.test(file))add(file)
  }
}
for(const path of [
  'README.md','AGENTS.md','AI_HANDOFF.md','.gitignore','.gitattributes','.nvmrc',
  'package.json','package-lock.json','tsconfig.json','index.html','Play.cmd','Edit.cmd','Export.cmd','Update.cmd'
])add(path)
walk('art',/\.(blend|py|mjs|md)$/)
walk('public',/\.(glb|svg|png|jpg|webp|ogg|wav|txt)$/)
walk('config',/\.(json|md)$/)
walk('catalog',/\.(csv|md)$/)
walk('src',/\.(ts|css|md)$/)
walk('scripts',/\.mjs$/)
walk('docs',/\.(md|svg|txt)$/)
// Unity reconstructs Library from exactly these three source directories.
// Never include preferences, the machine's editor install or any player saves.
walk('WindrestUnity/Assets',/\.(asset|meta|unity|prefab|mat|shader|hlsl|shadergraph|inputactions|isle|cs|asmdef|asmref|uxml|uss|tss|ttf|png|jpg|svg|json|md|txt|anim|controller|scenetemplate)$/i)
walk('WindrestUnity/Packages',/\/(manifest|packages-lock)\.json$/)
walk('WindrestUnity/ProjectSettings',/\.(asset|txt|json|xml)$/)
walk('dist',/\.(html|js|css|glb|svg|png|jpg|webp|ogg|wav|txt|wasm)$/)
for(const path of ['art/Workshop.blend','art/Grove.blend','dist/index.html','dist/Windrest.html','src/main.ts',
  'docs/DEPLOY.md','docs/UNITY.md','WindrestUnity/ProjectSettings/ProjectVersion.txt','WindrestUnity/Packages/manifest.json',
  'WindrestUnity/Assets/Windrest/Scenes/Island.unity','WindrestUnity/Assets/Windrest/Resources/Port/traveler.isle']){
  if(!files.has(path))throw Error('Missing '+path)
}
const manifest=[...files].map(([path,buf])=>sha256(buf)+'  '+path+'\n').join('')
files.set('SHA256SUMS.txt',Buffer.from(manifest))
const input=Object.fromEntries([...files].map(([path,buf])=>[name+'/'+path,buf]))
const archive=zipSync(input,{level:7,mtime:new Date(2000,0,1)})
const check=unzipSync(archive)
for(const [path,buf] of Object.entries(input)) {
  if(!buf.equals(check[path]))throw Error('Archive mismatch '+path)
}
mkdirSync('releases',{recursive:true})
writeFileSync('releases/'+name+'.zip',archive)
writeFileSync('releases/'+name+'.zip.sha256',sha256(archive)+'  '+name+'.zip\n')
console.log('releases/'+name+'.zip',files.size+' files',archive.length+' bytes',sha256(archive))
