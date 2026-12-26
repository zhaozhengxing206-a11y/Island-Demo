// Vite evaluates exactly the same TypeScript geometry and validation as the browser.
// The Windows player has no JS, browser, npm, Blender or network dependency.
import {runnerImport} from 'vite'
import {createCanvas} from '@napi-rs/canvas'
import {existsSync} from 'node:fs'
import {resolve} from 'node:path'
if (!existsSync('WindrestUnity/ProjectSettings/ProjectVersion.txt'))
  throw Error('WindrestUnity 工程缺失')
globalThis.document={createElement(tag){
  if(tag!=='canvas')throw Error('Unexpected DOM element '+tag)
  return createCanvas(1,1)
}}
const {module:{bake}}=await runnerImport(resolve('scripts/island-source.mjs'),{configFile:false})
await bake('WindrestUnity')
