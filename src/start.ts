import {manualSoptMode,motorMode,motorMountMode,soptMode} from './mode'
import {openMount} from './mountDesk'
// esbuild includes all local modes in the same standalone HTML.
const entry=motorMountMode(location)?import('./motorMountDesk').then(m=>openMount(m.motorWorkshop)):
 motorMode(location)?import('./motorDesk'):
 manualSoptMode(location)?import('./soptMountDesk').then(m=>openMount(m.dcWorkshop)):
 soptMode(location)?import('./soptDesk'):import('./game')
entry.catch(error=>{
 const loading=document.getElementById('loading')!
 loading.hidden=false
 loading.textContent='Ошибка запуска мастерской. '+String(error)
})
