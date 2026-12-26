// Unity 6000.7 on Windows can finish extracting a package but fail to rename
// its directory. Recover only exact copies supplied by this editor, and only
// after the batch process has exited. Never edit a manifest or a global cache.
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {cpSync,existsSync,lstatSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,renameSync,rmSync,writeFileSync} from 'node:fs'
import {basename,dirname,join,resolve} from 'node:path'

const read=path=>readFileSync(path,'utf8').replace(/^\uFEFF/,'')
const plainDir=path=>lstatSync(path).isDirectory()
function sameFiles(source,target){
  const files=readdirSync(source,{withFileTypes:true})
  if(!plainDir(target)||files.length!==readdirSync(target).length)return false
  return files.every(entry=>{
    const a=join(source,entry.name),b=join(target,entry.name)
    if(!existsSync(b))return false
    if(entry.isDirectory())return sameFiles(a,b)
    return entry.isFile()&&lstatSync(b).isFile()&&readFileSync(a).equals(readFileSync(b))
  })
}
function officialContent(pm,work,name,dep,short){
  if(!/^\d+\.\d+\.\d+$/.test(dep.version))return
  const builtin=join(pm,'BuiltInPackages',name)
  if(dep.source==='builtin'&&existsSync(builtin+'.sha1')){
    const fingerprint=read(builtin+'.sha1').trim()
    if(/^[a-f0-9]{40}$/.test(fingerprint)&&fingerprint.startsWith(short))
      return {source:builtin,fingerprint}
  }
  // No downloads or arbitrary tar archives. Only the matching editor's copy.
  const archive=join(pm,'Editor',name+'-'+dep.version+'.tgz')
  if(dep.source!=='registry'||!existsSync(archive)||!lstatSync(archive).isFile())return
  const fingerprint=createHash('sha1').update(readFileSync(archive)).digest('hex')
  if(!fingerprint.startsWith(short))return
  const source=join(work,name)
  mkdirSync(source)
  const tar=join(process.env.SystemRoot,'System32','tar.exe')
  const result=spawnSync(tar,['-xf',archive,'-C',source,'--strip-components','1'],{windowsHide:true})
  if(result.status===0)return {source,fingerprint}
}

export function restorePackages({exe,project,local,diagnostic,inUse}){
  const version=read(join(project,'ProjectSettings/ProjectVersion.txt'))
  if(process.platform!=='win32'||!version.includes('6000.7.1f1 (d6f3d73be958)')||
    !diagnostic.includes('Initialize engine version: 6000.7.1f1 (d6f3d73be958)')||inUse())return 0
  const dependencies=JSON.parse(read(join(project,'Packages/packages-lock.json'))).dependencies
  const pm=join(dirname(exe),'Data/Resources/PackageManager')
  const library=join(project,'Library'),cache=join(library,'PackageCache')
  const db=join(library,'PackageManager/install.db')
  if(!existsSync(db)||!lstatSync(db).isFile()||![library,cache,dirname(db)].every(plainDir))return 0
  const original=readFileSync(db),index=JSON.parse(original.toString('utf8'))
  if(index.schemaVersion!==1||!index.packages)return 0
  const work=mkdtempSync(join(local,'restore-'))
  let count=0
  try{
    const errors=/^\s*(com\.unity\.[a-z0-9.-]+): EPERM: operation not permitted, rename '([^'\r\n]+)' -> '([^'\r\n]+)'/gm
    for(const [,name,from,to] of diagnostic.matchAll(errors)){
      const dep=dependencies[name]
      if(!dep||index.packages[name]?.fingerprint||inUse())continue
      const path=[from,to].find(p=>resolve(dirname(p))===resolve(cache)&&basename(p).startsWith(name+'@'))
      if(!path)continue
      const short=basename(path).slice(name.length+1)
      if(!/^[a-f0-9]{12}$/.test(short))continue
      const dest=join(cache,name+'@'+short)
      const content=officialContent(pm,work,name,dep,short)
      if(!content||!plainDir(content.source))continue
      const pkg=JSON.parse(read(join(content.source,'package.json')))
      if(pkg.name!==name||pkg.version!==dep.version)continue
      if(!existsSync(dest))cpSync(content.source,dest,{recursive:true,force:false,errorOnExist:true})
      // Existing or partially copied folders are never overwritten.
      if(!sameFiles(content.source,dest))continue
      index.packages[name]={fingerprint:content.fingerprint}
      count++
    }
    if(!count||inUse()||!readFileSync(db).equals(original))return 0
    writeFileSync(join(local,'before-restore-'+Date.now()+'.db'),original,{flag:'wx'})
    const next=join(work,'install.db')
    writeFileSync(next,JSON.stringify(index))
    renameSync(next,db)
    return count
  }finally{
    if(dirname(resolve(work))===resolve(local)&&basename(work).startsWith('restore-')&&plainDir(work))
      rmSync(work,{force:true,recursive:true})
  }
}
