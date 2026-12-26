import {build} from 'esbuild'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
const license=name=>readFileSync((existsSync('node_modules/'+name)?'':'../')+'node_modules/'+name+'/LICENSE','utf8')
const js='/* '+license('three')+' */\n'+(await build({entryPoints:['src/start.ts'],bundle:true,minify:true,write:false,target:'es2020',legalComments:'inline'})).outputFiles[0].text
const styles=['station','wiring','meter','lobby','journal','inspection','sopt','motor','bays','sheets','relay','she'].map(name=>readFileSync('src/'+name+'.css','utf8')).join('\n')
const clip=readFileSync('src/break.mp4').toString('base64')
writeFileSync('Workshop.html',readFileSync('src/index.html','utf8').replace('/*CLIP*/',clip)
 .replace('/*STYLES*/',()=>styles).replace('/*BUNDLE*/',()=>js.replace(/<\/script/gi,'<\\/script')))
await build({entryPoints:['src/server.ts'],platform:'node',banner:{js:'/* '+license('ws')+' */'},bundle:true,outfile:'room.cjs',external:['bufferutil','utf-8-validate']})
