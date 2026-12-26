export function motorMountMode({search,hash}:Pick<Location,'search'|'hash'>){
 return !search.startsWith('?join=')&&(hash==='#motor-mount'||hash==='#motor-mount-room')
}
export function motorMode({search,hash}:Pick<Location,'search'|'hash'>){
 return !search.startsWith('?join=')&&(hash==='#motor'||hash==='#motor-room')
}
export function manualSoptMode({search,hash}:Pick<Location,'search'|'hash'>){
 return !search.startsWith('?join=')&&(hash==='#sopt-mount'||hash==='#sopt-mount-room')
}
export function soptMode({search,hash}:Pick<Location,'search'|'hash'>){
 return !search.startsWith('?join=')&&(hash==='#sopt'||hash==='#sopt-room')
}
// The static site starts offline. Cloud rooms are an explicit opt-in.
export function gameMode({protocol,port,search,hash}:Pick<Location,'protocol'|'port'|'search'|'hash'>){
 const http=protocol==='http:'
 const vpn=http&&search.startsWith('?join=')
 const local=http&&port==='4190'&&!vpn
 const lab=!vpn&&(hash.startsWith('#test')||hash==='#lighting'||hash==='#lighting-room')
 const practice=!vpn&&(lab||hash==='#wires'||hash==='#wires-room')
 const personal=!vpn&&(!local||practice||hash==='#solo'||hash==='#404')
 return {vpn,local,lab,practice,personal}
}
