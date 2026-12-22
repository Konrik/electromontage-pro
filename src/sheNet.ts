// ЭКРА.656453.162 Э3. Each row is one potential, never a connection
// across a device. The order of taps within a potential is a training route.
export const sheets=[
 'Токовые цепи','Цепи напряжения','01 · Оперативный ток','01 · Ключи и реле',
 '01 · Газовая защита','01 · Выходы','01 · Дискретные выходы',
 '02 · Оперативный ток','02 · Ключи и освещение','02 · Управление выключателем',
 '02 · Дискретные выходы','03 · Регулирование РПН','03 · Дискретные выходы',
 'Сигнализация','Связь TTL и RS-485','X · Правая, внутри','X · Левая, снаружи',
 'X и X0 · Левая, внутри','X0 и XL · Освещение'
]
export const range=(a:number,b:number)=>Array.from({length:b-a+1},(_,i)=>a+i)
export const nets:{page:number;ends:string[]}[]=[]
const rails:Record<string,string>={}
let page=1
function row(pins:string){
 const ends=pins.trim().split(/\s+/)
 nets.push({page,ends})
}
function bus(label:string,pins:string){
 const prev=rails[label]
 if(prev||pins.includes(' '))row(prev?prev+' '+pins:pins)
 rails[label]=pins.split(' ').at(-1)!
}
function ac(sg:number,x:number[],socket:string,pins:number[]){
 x.forEach((n,i)=>{
  row('X:'+n+' SG'+sg+'.'+(2*i+2))
  row('SG'+sg+'.'+(2*i+1)+' '+socket+pins[i])
 })
}
ac(1,[1,5,2,6,3,7],'A1.XA1:',[2,3,5,6,8,9])
ac(2,[58,62,59,63,60,64],'SG1.',[1,3,5,7,9,11])
ac(4,[17,21,18,22,19,23],'A1.XA1:',[20,21,23,24,26,27])
ac(9,[33,37,34,38,35,39],'A2.XA1:',range(1,6))
ac(13,[41,42,43,44],'A3.X1:',range(1,4))
page=2
ac(7,[68,69,70],'A2.XA1:',[15,16,18])
row('SG7.1 A1.XA2:28')
row('A2.XA1:17 A2.XA1:16')
row('SG7.3 A1.XA2:29 A1.XA2:30')
row('SG7.5 A1.XA2:31')
ac(15,[74,75,76,77],'A3.X1:',[11,12,9,10])

function supply(z:number,sa:number,a:number,plug:number,first:number,last?:number){
 const key='SA'+sa+'.',unit='A'+a+'.X'+plug+':'
 row('X:'+first+' Z'+z+'.X2:1 '+key+'31')
 row((last?'X:'+last+' ':'')+'Z'+z+'.X2:3 '+key+'32')
 bus('+'+(z===4?6:z),key+'41 '+unit+'2')
 bus('-'+(z===4?6:z),key+'42 '+unit+'4')
 row(unit+'6 PE.'+a)
}
function inputs(a:number,z:number,plug:number,start:number,from:(number|string)[]){
 from.forEach((source,i)=>{
  const pin='A'+a+'.X'+plug+':',n=start+i*2
  row((typeof source==='number'?'X:'+source:source)+' '+pin+n)
  bus('-'+z,pin+(n+1))
 })
}
page=3
supply(1,1,1,31,100)
inputs(1,1,1,1,[109])
inputs(1,1,1,7,[112,113,114,115])
inputs(1,1,4,11,[118])
inputs(1,1,4,15,[119])
inputs(1,1,5,1,[120,121])
inputs(1,1,5,7,[122])
inputs(1,1,5,13,[123])
bus('-1','X:130')
;[132,136,133,137].forEach((x,i)=>row('X:'+x+' A1.X4:'+(3+i)))
row('X0:39 SA18.1')
row('SA18.2 A1.X3:15')
row('X0:41 SA18.5')
row('SA18.6 A1.X3:16')

page=4
bus('+1','SA2.13 SA3.3 SB1.31 E2.8 SA4.3 E3.8 SA5.3 SA6.3 SA8.3 SG1.14 SG2.14 SA10.12 SA17.12')
row('X:110 SA10.10')
row('X:111 SA17.10')
row('X:117 SA17.14')
inputs(1,1,1,3,['SA17.9 SA10.9','SA2.14'])
inputs(1,1,1,15,['SA3.4'])
inputs(1,1,2,1,['SB1.41','E2.9 SA4.4'])
inputs(1,1,2,11,['E3.9 SA5.4','SA6.4','SA17.13 X:116'])
inputs(1,1,3,3,['SA8.4'])
inputs(1,1,3,7,['SG1.13','SG2.13','SA17.11','SA10.11'])
bus('+1','A1.X101:1 A1.X101:7 A1.X101:9 A1.X101:15 A1.X101:17 A1.X102:2')
row('A1.X101:2 K1.13')
row('A1.X101:8 K2.13')
row('A1.X101:10 K3.13')
row('A1.X101:16 A1.X101:18 K4.13')
row('A1.X102:3 K5.13 K8.13')
bus('-1','K1.14 K2.14 K3.14 K4.14 K5.14 K8.14')

function gas(i:number,x:number,pin:string,z:number,pe:number){
 const e='E'+i+'.',r='R'+i+'.'
 row('X:'+x+' '+e+'3 '+pin)
 row(e+'4 '+r+'1')
 bus('-'+z,r+'2')
 row(e+'1 '+e+'2')
 row(e+'5 XPE'+pe+':1')
}
page=5
bus('+2','X:142 Z2.X2:1 A1.X5:11')
bus('-2','X:147 Z2.X2:3 A1.X5:12 A1.X2:6 A1.X2:8 A1.X2:10')
for(let i=1;i<=3;i++){
 gas(i,142+i,'A1.X2:'+(3+2*i),2,i)
 bus('+1','E'+i+'.6')
 bus('-1','E'+i+'.7')
 row('E'+i+'.11 X0:'+(16+i))
}
row('X0:16 E1.10 E2.10 E3.10')

page=6
function contacts(k:string,sa:number,start:number,out:number,count:number,first=0){
 for(let i=0;i<count;i++){
  const j=first+i
  row('X:'+(start+i)+' '+k+'.'+(9+j))
  row(k+'.'+(5+j)+' SA'+sa+'.'+[1,4,5,8][j])
  row('SA'+sa+'.'+[2,3,6,7][j]+' X:'+(out+i))
 }
}
row('X:151 K2.9')
row('K2.5 SA2.2')
row('SA2.1 X:162')
row('X:152 K2.10')
row('K2.6 SA2.3')
row('SA2.4 X:163')
row('X:160 K5.12')
row('K5.8 X:172')
row('X:161 K1.9')
row('K1.1 X:173')
for(const [x,k,s,t,out] of [[232,9,1,2,242],[250,10,4,3,255],[0,11,8,7,210]]){
 if(x)row('X:'+x+' K5.'+k)
 row('K5.'+(k-4)+' SA10.'+s)
 row('SA10.'+t+' X:'+out)
}
bus('+3','K4.9 K5.11')
row('K4.5 SA10.5')
row('SA10.6 X:212')
row('X:174 K3.9')
row('K3.5 SA14.2')
row('SA14.1 X:176')
row('X:175 K3.10')
row('K3.6 SA14.4')
row('SA14.3 X:177')
;[9,10,12,11].forEach((p,i)=>{
 const k=i===2?'K4.':'K8.'
 row('X0:'+(44+i)+' '+k+p)
 row(k+(p-4)+' SA17.'+[1,4,5,8][i])
 row('SA17.'+[2,3,6,7][i]+' X0:'+(48+i))
})
page=7
bus('+6','A1.X101:5')
row('A1.X101:6 K14.5')
row('A1.X101:3 X:153')
row('A1.X101:4 SA11.2')
row('SA11.1 X:164')
row('X:155 A1.X101:11 A1.X101:13')
row('A1.X101:12 SA12.2')
row('SA12.1 X:166')
row('A1.X101:14 SA12.3')
row('SA12.4 X:167')
function outputs(a:number,plug:number,pairs:number[][]){
 for(const [pin,x] of pairs)row('A'+a+'.X'+plug+':'+pin+' X:'+x)
}
outputs(1,102,[[10,154],[11,165],[18,156],[17,168]])
outputs(1,103,[[3,157],[4,169],[5,158],[6,170],[11,159],[12,171]])

page=8
supply(3,20,2,31,200,230)
inputs(2,3,1,1,[210])
inputs(2,3,2,9,[213,214,215,216])
gas(4,218,'A2.X3:1',3,5)
gas(5,219,'A2.X3:3',3,6)
bus('-3','A2.X3:2 A2.X3:4')
inputs(2,3,3,5,[217,220,221,222,223,224])
inputs(2,3,4,5,[226,227,228])
page=9
bus('+3','SA21.13 SA22.3 SA23.3 E4.8 SA4.11 E5.8 SA5.11 SA25.4 SA26.3 SB1.32')
inputs(2,3,1,3,['SA21.14','SA22.4','SA23.4','E4.9 SA4.12','E5.9 SA5.12','SA25.3 SA25.2','SA26.4'])
inputs(2,3,2,1,['SB1.42'])
row('X:211 SA24.2')
row('X:212 SA24.1 SA25.1')
bus('+3','A2.X101:11 A2.X101:13 A2.X102:4 A2.X102:6 A2.X102:18 A2.X102:3 E4.6 E5.6')
row('A2.X101:12 K9.13')
row('A2.X101:14 K10.13')
row('A2.X102:5 K11.13')
row('A2.X102:7 K12.13')
row('A2.X102:17 KCC1.13')
row('A2.X102:2 KQC1.13')
bus('-3','K9.14 K10.14 K11.14 K12.14 KCC1.14 KQC1.14 E4.7 E5.7')
row('XL:2 SQ1.21')
row('SQ1.22 U1.L')
row('XL:5 U1.N')
row('U1.+ EL1.1')
row('U1.- EL1.2')

page=10
bus('+4','X:233 KQC1.9 KCT1.10 KCT2.10 A2.X102:15')
row('KQC1.5 KQ1.13')
row('KCT1.6 KCT2.6 A2.X102:14 KQ1.15')
bus('-4','KQ1.14 KQ1.16')
bus('+3','SAC1.2 SAC1.3 KCT1.9 KCT2.11 E6.X2:1 E6.X2:3 E6.X2:5 E6.X1:11')
row('SAC1.4 X0:53')
row('SAC1.1 SA36.4')
inputs(2,3,4,1,['SA36.3 X:225','KCT1.5 KCT2.7'])
inputs(2,3,4,11,['E6.X2:4','E6.X2:2','E6.X2:6'])
bus('-3','E6.X1:12')
bus('+4','R6.1 R7.1 KCT1.12 X:234 A2.X101:10 A2.X101:8 A2.X2:5')
row('R6.2 X:237 A2.X2:4')
row('A2.X2:3 X:235')
row('X:238 A2.X101:9 E6.X1:2')
row('R7.2 KCT1.8 X:243 A2.X101:7 A2.X2:6 E6.X1:5')
bus('+5','X:251 A2.X2:7 A2.X102:11 KCT2.9 R8.1')
row('X:256 R8.2 KCT2.5 A2.X102:10 A2.X2:8 E6.X1:8')
row('E6.X1:1 X:239')
row('E6.X1:4 X:245')
row('E6.X1:7 X:258')
row('E6.X1:10 XPE4:1')
bus('+4','SAC1.6 SAC1.7')
bus('+5','SAC1.11 SAC1.10')
row('SAC1.8 X0:54')
row('SAC1.12 X0:55')
row('SAC1.5 SA36.2')
row('SAC1.9 SA36.6')
row('SA36.1 X:236 R9.1 KCT1.13')
row('SA36.5 X:252 R10.1 KCT2.13')
bus('-4','KCT1.14 R9.2 X:247')
row('KCT2.14 R10.2 X:260')
page=11
outputs(2,101,[[1,261],[2,281],[3,262],[4,282],[5,263],[6,283],[15,264],[17,265]])
row('A2.X101:16 SA27.1')
row('SA27.2 X:284')
row('A2.X101:18 SA27.5')
row('SA27.6 X:285')
row('A2.X102:8 X:266')
row('A2.X102:9 SA28.2')
row('SA28.1 X:286')
contacts('K9',29,267,287,3)
contacts('K10',21,270,290,2)
contacts('K12',30,274,294,4)
for(const [x,k,a,b] of [[272,'K11',9,1],[273,'K11',12,4],[278,'KCC1',11,7],[279,'KQC1',10,6],[280,'KQC1',11,3]]){
 row('X:'+x+' '+k+'.'+a)
 row(k+'.'+b+' X:'+(Number(x)+20))
}
row('X0:20 E4.10 E5.10')
row('E4.11 X0:21')
row('E5.11 X0:22')

page=12
supply(4,31,3,6,301,323)
// The filtered feed of Z4 is marked В6 on the drawings.
bus('+6','SB1.33 SA32.1 SA32.4 SA32.5 SA33.3 SA34.1 SA34.5 K14.9 K15.9')
bus('-6','A3.X2:5 A3.X2:10 A3.X2:12 A3.X2:14 A3.X2:16 A3.X2:18 A3.X3:5 A3.X3:10 A3.X3:12 A3.X3:14 A3.X3:16 A3.X3:18')
outputs(3,2,[[1,307],[2,308],[3,306],[9,309],[11,310],[13,311],[15,312]])
row('SB1.43 A3.X2:4')
row('SA32.2 A3.X2:6')
row('SA32.3 A3.X2:7')
row('SA32.6 A3.X2:8')
row('SA33.4 A3.X2:17')
outputs(3,3,[[1,313],[3,315],[4,316],[17,318]])
row('SA34.2 A3.X3:6')
row('X:314 SA34.6 A3.X3:7')
row('X:317 SA34.13 SA34.12 SA34.9 SA34.4 K16.9')
row('SA34.3 SA34.11 SA34.14')
row('SA34.10 SA35.2 SA35.3')
row('SA35.4 A3.X3:8')
row('SA35.1 A3.X3:9')
row('K14.5 A3.X3:11')
row('K15.5 A3.X3:13')
row('K16.5 A3.X3:15')
row('X:319 K14.13')
row('X:320 K15.13')
row('X:321 K16.13')
row('K14.14 K15.14 K16.14 X:325')
row('X:324 K17.13')
row('K17.14 X:326')
;[9,1,2,3,10].forEach((p,i)=>row('PQ1.X1:'+p+' X:'+(348+i)))
page=13
outputs(3,5,[[5,327],[6,340],[9,328],[10,342],[14,334],[15,344]])
outputs(3,6,[[15,335],[16,345]])
row('SA34.14 A3.X5:1 A3.X5:3')
row('SA35.3 SA35.6 SA35.7')
row('SA35.8 A3.X5:2 K18.13')
row('SA35.5 A3.X5:4 K19.13')
row('X:323 K19.14 K18.14')
row('X:329 K18.9 K19.9')
row('K18.5 X:336')
row('K19.5 X:337')
row('X:338 K14.10')
row('K14.2 X:346')
row('X:339 K15.10')
row('K15.2 X:347')

page=14
row('A1.X31:8 A2.X31:8 K20.13')
row('A1.X31:10 A1.X31:16 A2.X31:10 A2.X31:16 A3.X5:8 A3.X6:14 A3.X6:18 E6.X2:8 K21.13')
row('X0:2 A1.X31:9 A1.X31:13 A1.X31:15 A2.X31:9 A2.X31:15 A3.X5:7 A3.X6:13 A3.X6:17 E6.X2:7 SB2.3')
row('X0:14 K20.14 K21.14 HL1.X2 HL2.X2 HL3.X2 HL4.X2 HL5.X2 HLR1.X2 HLG1.X2')
outputs(1,31,[[11,353],[12,354]])
outputs(2,31,[[11,355],[12,356]])
outputs(3,6,[[9,357],[10,358]])
row('X0:1 KQ1.10 KCC1.9')
row('KQ1.12 KCC1.5 KQ1.8 X0:11')
row('X0:4 KCC1.10')
row('KCC1.2 KQ1.6')
row('X0:57 HLR1.X1')
row('X0:58 HLG1.X1')
bus('eh','X0:3 KQ1.2 K20.9 K21.9 K17.9')
row('KQ1.4 R11.1')
row('R11.2 X0:10')
row('K20.5 E7.8')
row('K21.5 E7.5')
row('K17.1 E7.13')
row('SB2.4 E7.16 E8.2 E8.3 E8.8')
row('X0:12 E8.7')
row('E7.7 X0:5')
row('E7.4 E7.9 X0:7')
row('E7.6 X0:8')
row('E7.1 R12.1')
row('R12.2 X0:9')
bus('withdrawn','E7.11 HL1.X1')
row('A1.X31:14 E7.2 E7.12 HL2.X1')
row('E7.3 E7.15 HL3.X1')
row('E7.14 E8.1 HL4.X1')
row('E8.4 HL5.X1 SA4.16 SA5.16')
bus('eh','SA4.15 SA5.15')
for(const n of [2,3,6,8,21,22,23,25,26,33]){
 const pin=n===2||n===21?15:7
 bus('eh','SA'+n+'.'+pin)
 bus('withdrawn','SA'+n+'.'+(pin+1))
}
row('X0:23 K20.10 K21.10')
row('K20.6 X0:25')
row('K21.6 X0:26')
bus('covers','X0:24')
;[9,4,7,13,15].forEach((n,i)=>{
 bus('covers','SG'+n+'.'+(i<2?14:10))
 row('SG'+n+'.'+(i<2?13:9)+' X0:'+(27+i))
})
page=15
// The converters plug straight into TTL. No external data lines are shown.
for(let n=1;n<=6;n++)row('UE'+n+'.5 PE.'+(n+3))
