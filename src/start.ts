import {soptMode} from './mode'
// esbuild includes both local modes in the same standalone HTML.
const entry=soptMode(location)?import('./soptDesk'):import('./game')
entry.catch(error=>{
 const loading=document.getElementById('loading')!
 loading.hidden=false
 loading.textContent='Ошибка запуска мастерской. '+String(error)
})
