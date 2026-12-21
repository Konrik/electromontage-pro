import {manualSoptMode,motorMode,motorMountMode,soptMode} from './mode'
// esbuild includes all local modes in the same standalone HTML.
const entry=motorMountMode(location)?import('./motorMountDesk'):
 motorMode(location)?import('./motorDesk'):
 manualSoptMode(location)?import('./soptMountDesk'):
 soptMode(location)?import('./soptDesk'):import('./game')
entry.catch(error=>{
 const loading=document.getElementById('loading')!
 loading.hidden=false
 loading.textContent='Ошибка запуска мастерской. '+String(error)
})
