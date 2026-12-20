import {build} from 'esbuild'
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
const license=name=>readFileSync((existsSync('node_modules/'+name)?'':'../')+'node_modules/'+name+'/LICENSE','utf8')
const js='/* '+license('three')+' */\n'+(await build({entryPoints:['src/game.ts'],bundle:true,minify:true,write:false,target:'es2020',legalComments:'inline'})).outputFiles[0].text
writeFileSync('Workshop.html',readFileSync('src/index.html','utf8').replace('/*STYLES*/',readFileSync('src/station.css','utf8')+readFileSync('src/wiring.css','utf8')+readFileSync('src/meter.css','utf8')+readFileSync('src/lobby.css','utf8')+readFileSync('src/journal.css','utf8')).replace('/*BUNDLE*/',()=>js.replace(/<\/script/gi,'<\\/script')))
await build({entryPoints:['src/server.ts'],platform:'node',banner:{js:'/* '+license('ws')+' */'},bundle:true,outfile:'room.cjs',external:['bufferutil','utf-8-validate']})
