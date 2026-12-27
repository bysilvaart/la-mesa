import {type Bill,valid,calculate} from './motor'
export type Session={bill:Bill,person:number,done:boolean,paid?:number[]}

// Un pago se confirma para el importe que se mostró en ese turno.
export function confirmedAmounts(bill:Bill,paid?:number[]){
 if(!Array.isArray(paid))return []
 return calculate(bill,true).rows.map((row,index)=>paid[index]===row.pay?row.pay:0)
}
const key='la-mesa.v1'
export function load():Session|null|'error'{
 try{
  const raw=localStorage.getItem(key)
  if(raw===null)return null
  const s=JSON.parse(raw)
  if(valid(s.bill)&&Number.isInteger(s.person)&&s.person>=0&&s.person<s.bill.count&&typeof s.done==='boolean'&&(!s.done||s.person===s.bill.count-1||calculate(s.bill).pending===0)){
   return {...s,paid:confirmedAmounts(s.bill,s.paid)}
  }
 }catch{}
 return 'error'
}
export function save(data:Session|null){
 try{
  if(data===null)localStorage.removeItem(key)
  else if(valid(data.bill))localStorage.setItem(key,JSON.stringify(data))
  else return false
  return true
 }catch{return false}
}
