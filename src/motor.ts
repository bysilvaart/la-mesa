export type Item = {name:string, cost:number, parts:number, people:number[]}
export type Bill = {total:number, rate:number, count:number, items:Item[]}
export const money=(n:number)=>'$'+n.toLocaleString('es-CL')
export const pct=(n:number)=>n.toLocaleString('es-CL',{maximumFractionDigits:2})+'%'
export const sum=(a:number[])=>a.reduce((x,y)=>x+y,0)
export function pesos(raw:string){
  const s=raw.trim().replace(/^\$\s*/,'')
  return /^(?:\d+|\d{1,3}(?:\.\d{3})+)$/.test(s)?Number(s.replaceAll('.','')):NaN
}
export function percent(raw:string){
  return /^\d{1,3}([.,]\d{1,2})?$/.test(raw)?Number(raw.replace(',','.')):NaN
}
export const validMoney=(n:number)=>Number.isInteger(n)&&n>=1&&n<=999999999
export const validRate=(r:number)=>Number.isFinite(r)&&r>=0&&r<=100&&Math.round(r*100)/100===r
export const validCount=(n:number)=>Number.isInteger(n)&&n>=2&&n<=100
export const valid=(b:Bill)=>validMoney(b.total)&&validRate(b.rate)&&validCount(b.count)&&Array.isArray(b.items)
  && b.items.every(i=>typeof i.name==='string'&&validMoney(i.cost)&&Number.isInteger(i.parts)&&i.parts>=1&&i.parts<=Math.min(i.cost,b.count)&&
  Array.isArray(i.people)&&i.people.length>0&&i.people.length<=i.parts&&new Set(i.people).size===i.people.length&&i.people.every(p=>Number.isInteger(p)&&p>=0&&p<b.count))
  &&sum(b.items.map(i=>i.cost))<=b.total

export function share(i:Item, position:number){
  return Math.floor(i.cost/i.parts)+Number(position<i.cost%i.parts)
}
export function take(i:Item,p:number){
  return i.people.includes(p)||i.people.length>=i.parts?i:{...i,people:[...i.people,p]}
}
export const reserve=(i:Item)=>i.cost-sum(i.people.map((_,j)=>share(i,j)))
export function nextName(items:Item[]){
  const used=new Set(items.map(i=>i.name))
  let n=items.length+1
  while(used.has('Consumo '+n))n++
  return 'Consumo '+n
}
// Distribuye primero los pesos enteros. Los mayores restos reciben los pesos de ajuste.
function prorate(weights:number[],factor:number,scale:number){
  const numerators=weights.map(w=>w*factor)
  const parts=numerators.map(n=>Math.floor(n/scale))
  const units=Math.round(sum(numerators)/scale)-sum(parts)
  const order=numerators.map((n,index)=>({index,r:n%scale})).sort((a,b)=>b.r-a.r)
  for(const {index} of order.slice(0,units)) parts[index]++
  return parts
}
type Line={index:number,name:string,amount:number,automatic:number,parts:number}
// El cierre es una vista del reparto. Nunca agregamos cargos automáticos al registro editable.
export function calculate(b:Bill,settle=false){
  const lines=Array.from({length:b.count},():Line[]=>[])
  const last=b.count-1
  const balance=b.total-sum(b.items.map(i=>i.cost))
  b.items.forEach((item,index)=>{
    const extra=settle?reserve(item):0
    const base={name:item.name,index,parts:item.parts}
    item.people.forEach((p,j)=>{
      const automatic=p===last?extra:0
      lines[p].push({...base,amount:share(item,j)+automatic,automatic})
    })
    if(extra&&!item.people.includes(last)){
      lines[last].push({...base,amount:extra,automatic:extra})
    }
  })
  if(settle&&balance>0){
    lines[last].push({index:-1,name:'Diferencia restante',amount:balance,automatic:balance,parts:1})
  }
  const costs=lines.map(entries=>sum(entries.map(e=>e.amount)))
  const free=settle?0:balance
  const pending=b.total-sum(costs)
  const weights=[...costs,pending]
  const tips=prorate(weights,Math.round(b.rate*100),10000)
  const tip=sum(tips)
  const rows=costs.map((gross,p)=>({gross,tip:tips[p],pay:gross+tips[p],lines:lines[p]}))
  return {rows,tip,total:b.total+tip,free,pending,reserved:pending-free,balance}
}
