// One local release path. Unity owns native builds, Node owns Blender + the
// shared asset export and the online/offline Three.js builds. Never publish here.
import {spawnSync} from 'node:child_process'
import {closeSync,existsSync,mkdirSync,openSync,readFileSync,renameSync,rmSync,statSync,writeFileSync} from 'node:fs'
import {basename,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {randomUUID} from 'node:crypto'
import {setTimeout as delay} from 'node:timers/promises'
import {restorePackages} from './restore-packages.mjs'

const root=fileURLToPath(new URL('../',import.meta.url))
process.chdir(root)
const project=resolve('WindrestUnity')
const local=resolve('.aitest/delivery')
const only=process.argv.includes('--shared')
const art=process.argv.includes('--art')||(!only&&!process.argv.includes('--no-art'))
mkdirSync(local,{recursive:true})
const help='安装工程指定的 Unity 编辑器，或将 UNITY_EDITOR 指向对应的 Unity.exe。'
const log=join(local,'shared.log')
function run(file,args,opts={}){
  const result=spawnSync(file,args,{cwd:root,windowsHide:true,stdio:'inherit',...opts})
  if(result.error)throw result.error
  if(result.status!==0)throw Error(basename(file)+' '+args[0]+' 未完成，请查看 .aitest/delivery/ 下的日志')
}
function prepare(){
  const fd=openSync(log,'w')
  function node(...args){
    console.log('Windrest >',args.join(' '))
    run(process.execPath,args,{stdio:['ignore',fd,fd],env:{...process.env,PYTHONDONTWRITEBYTECODE:'1'}})
  }
  try{
    if(art)node('art/blender.mjs','export')
    node('node_modules/typescript/bin/tsc','--noEmit')
    node('scripts/catalog.mjs')
    node('node_modules/vite/bin/vite.js','build','--base=./')
    node('scripts/package-game.mjs')
    node('scripts/bake-island.mjs')
  }finally{
    closeSync(fd)
    console.log(readFileSync(log,'utf8').trim().split('\n').slice(-12).join('\n'))
  }
}
function editor(){
  const version=readFileSync(join(project,'ProjectSettings/ProjectVersion.txt'),'utf8').match(/m_EditorVersion:\s*([^\s]+)/)?.[1]
  if(!version)throw Error(help)
  if(process.env.UNITY_EDITOR)return process.env.UNITY_EDITOR
  const hub=join(process.env.ProgramFiles||'C:/Program Files','Unity','Hub','Editor',version,'Editor','Unity.exe')
  if(existsSync(hub))return hub
  const localCli=join(process.env.LOCALAPPDATA||'','Unity','bin','unity.exe')
  const found=spawnSync(existsSync(localCli)?localCli:'unity',['editors','--installed','--format','json'],{encoding:'utf8',windowsHide:true})
  if(found.status===0){
    const item=JSON.parse(found.stdout).data.items.find(x=>x.version===version)
    const path=item?.executablePath??item?.path??item?.location
    if(path)for(const candidate of [path,join(path,'Editor','Unity.exe'),join(path,'Unity.exe')])
      if(/Unity\.exe$/i.test(candidate)&&existsSync(candidate))return candidate
  }
  throw Error(help)
}
function inUse(){
  // A failed batch import can leave a zero-byte lock behind. A live Windows
  // Editor denies a second read/write handle, even during script compilation.
  const file=join(project,'Temp/UnityLockfile')
  try{closeSync(openSync(file,'r+'));return false}
  catch(error){
    if(error.code==='ENOENT')return false
    if(error.code==='EBUSY')return true
    throw error
  }
}
function batch(){
  const exe=editor(),output=join(local,'windows.log')
  const build=()=>run(exe,['-batchmode','-quit','-projectPath',project,'-buildTarget','Win64',
    '-executeMethod','Windrest.Editor.WindowsRelease.Batch','-logFile',output])
  const start=Date.now()
  try{build()}
  catch(error){
    if(!existsSync(output)||statSync(output).mtimeMs<start||inUse())throw error
    const diagnostic=readFileSync(output,'utf8')
    if(!/EPERM: operation not permitted, rename .*Library[\\/]PackageCache[\\/]/.test(diagnostic))throw error
    const count=restorePackages({exe,project,local,diagnostic,inUse})
    if(inUse())throw error
    console.warn('Unity 依赖缓存重命名受阻，已核对并恢复 '+count+' 个编辑器自带包，将重试一次。')
    writeFileSync(join(local,'windows-first.log'),diagnostic)
    build()
  }
}
async function request(){
  const file=join(local,'request.txt'),response=join(local,'response.txt')
  const ticket=randomUUID()
  if(existsSync(file))throw Error('已有一次 Windows 构建在等待编辑器。')
  writeFileSync(file+'.new',ticket)
  renameSync(file+'.new',file)
  console.log('等待正在运行的 Unity 编辑器，请保存场景并退出播放模式。')
  const until=Date.now()+30*60*1000
  try{
    while(Date.now()<until){
      await delay(1500)
      if(existsSync(response)){
        const [id,status]=readFileSync(response,'utf8').trim().split(/\r?\n/)
        if(id===ticket&&status){
          if(status!=='ok')throw Error(status)
          return
        }
      }
      if(!inUse())throw Error('编辑器已关闭，构建请求尚未完成。请重新运行 Update.cmd。')
    }
    throw Error('等待构建超时，请检查 Unity 控制台。')
  }finally{
    if(existsSync(file)&&readFileSync(file,'utf8').trim()===ticket)rmSync(file)
  }
}
if(!existsSync(join(project,'ProjectSettings/ProjectVersion.txt')))throw Error('缺少 WindrestUnity 工程')
if(!only&&process.platform!=='win32')throw Error('自动构建 Windows 版请使用 Windows 设备。仅同步共享内容可添加 --shared。')
// Some URP importers still resolve package files through the Windows MAX_PATH
// limit. The longest affected shader in this editor adds 155 characters.
if(!only&&project.length+155>=260){
  console.warn('WindrestUnity 的完整路径有 '+project.length+' 个字符。部分 Unity 渲染包可能无法导入。建议把整个项目移到短目录，路径示例见 docs/DEPLOY.md。')
}
const marker=join(local,'syncing')
let owned=false
try{
  writeFileSync(marker,process.pid+'',{flag:'wx'});owned=true
  prepare()
  if(!only){
    if(inUse())await request()
    else batch()
    for(const path of ['releases/Windrest-Windows/Windrest.exe','releases/Windrest-Windows.zip','releases/Windrest-Windows.zip.sha256'])
      if(!existsSync(path))throw Error('构建未生成 '+path)
    run(process.execPath,['scripts/bundle.mjs'])
    console.log('已生成 Windows 版、网页版和源码迁移包。')
  }
}finally{
  if(owned)rmSync(marker,{force:true})
}
