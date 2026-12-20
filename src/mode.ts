// Only our Node room accepts invitations. A static host must never attempt a socket.
export function gameMode({protocol,port,search,hash}:Pick<Location,'protocol'|'port'|'search'|'hash'>){
 const http=protocol==='http:'
 const vpn=http&&search.startsWith('?join=')
 const local=http&&port==='4190'&&!vpn
 const lab=!vpn&&hash.startsWith('#test')
 const practice=!vpn&&(lab||hash==='#wires'||hash==='#wires-room')
 const personal=!vpn&&(!local||practice||hash==='#solo')
 return {vpn,local,lab,practice,personal}
}
