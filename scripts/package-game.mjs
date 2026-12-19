// Make a file://-friendly game from the same build as the deployable web version.
import {readFileSync as read, writeFileSync as write} from 'node:fs'
const text=f=>read('dist/'+f,'utf8')
const b64=f=>read('dist/'+f).toString('base64')
const models=JSON.parse(read('config/models.json','utf8'))
const packed=Object.entries(models).map(([name,{file}])=>
  '<script type="application/octet-stream" id="model-'+name+'">'+b64(file)+'</script>'
).join('\n')
const license=read('node_modules/three/LICENSE','utf8')
const rapier=read('node_modules/@dimforge/rapier3d-compat/LICENSE','utf8')
write('dist/RAPIER-LICENSE.txt',rapier)
write('dist/THREE-LICENSE.txt',license)
const html=text('index.html')
  .replaceAll('./mark.svg','data:image/svg+xml;base64,'+b64('mark.svg'))
  .replace(/<link rel="stylesheet"[^>]+href="\.\/([^"]+)">/,(_,file)=>'<style>'+text(file)+'</style>')
  .replace(/<script type="module"[^>]+src="\.\/([^"]+)"><\/script>/,(_,file)=>
    '<!--\n'+license+'\nRapier 3D / Dimforge\n'+rapier+'\n-->\n'+packed+'\n<script type="module">'+text(file).replace(/<\/script/gi,'<\\/script')+'</script>')
if(/(?:src|href)="\.\//.test(html)||Object.keys(models).some(k=>!html.includes('id="model-'+k+'"'))) throw Error('Check Vite build layout')
write('dist/Windrest.html',html)
console.log('Offline game ready in dist/Windrest.html')
