import {networkInterfaces} from 'node:os'
import {execFileSync} from 'node:child_process'
import {isIPv4} from 'node:net'

export function validAddress(s:string){
 return isIPv4(s)&&!/^0\.|^127\.|^169\.254\./.test(s)&&Number(s.split('.')[0])<224
}
export function fromAdapters(adapters:ReturnType<typeof networkInterfaces>){
 return Object.entries(adapters).flatMap(([name,list])=>/^Radmin VPN(?: #?\d+)?$/i.test(name)
  ? (list||[]).filter(n=>n.family==='IPv4'&&!n.internal&&validAddress(n.address)).map(n=>n.address):[])
}
export function vpnAddress(){
 const adapters=networkInterfaces()
 let ips=fromAdapters(adapters)
 // A renamed Windows connection can still be identified by the VPN driver.
 if(!ips.length&&process.platform==='win32'){
  try{
   const query="Get-NetAdapter | Where-Object { $_.Status -eq 'Up' -and $_.InterfaceDescription -like '*Radmin VPN*' } | ForEach-Object { Get-NetIPAddress -AddressFamily IPv4 -InterfaceIndex $_.ifIndex | Select-Object -ExpandProperty IPAddress }"
   const found=execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',query],{encoding:'utf8',timeout:10000,windowsHide:true,stdio:['ignore','pipe','ignore']})
   ips=found.trim().split(/\s+/).filter(ip=>validAddress(ip)&&Object.values(adapters).some(list=>list?.some(n=>n.address===ip&&!n.internal)))
  }catch{}
 }
 if(ips.length!==1){
  console.error('Не найден однозначный IPv4-адрес Radmin VPN. Включите Radmin VPN, войдите в сеть и повторите запуск.')
  process.exit(1)
 }
 return ips[0]
}
