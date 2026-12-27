import test from 'node:test'
import assert from 'node:assert/strict'
import {calculate,share,reserve,take,sum,valid,pesos,percent,validRate} from './src/motor.ts'
const food=(cost,parts,...people)=>({name:'Plato',cost,parts,people})
const bill={total:35700,count:4,rate:10,items:[food(11900,1,0),food(5950,2,0,1),food(17850,2,2,3)]}
test('CLP, consumo, tasas y límites',()=>{
 assert.equal(pesos('$ 11.900'),11900)
 for(const s of ['-10','3.2','1,9','1e4'])assert.ok(isNaN(pesos(s)))
 assert.equal(percent('12,75'),12.75)
 assert.ok(!validRate(101))
 assert.equal(calculate({...bill,rate:0}).tip,0)
 assert.equal(calculate(bill).total,39270)
 assert.equal(sum(calculate(bill).rows.map(x=>x.gross)),bill.total)
 assert.ok(valid(bill))
 for(const item of [food(35701,1,0),food(5,3,1,1),food(1,2,1),food(2,1,4),food(1,1,2,3)])assert.ok(!valid({...bill,items:[item]}))
})
test('cuotas reservadas, duplicados y diferencia',()=>{
 const item=food(10000,3,1),next=take(item,2),done=take(next,3)
 assert.equal(take(next,2),next)
 assert.equal(take(done,0),done)
 assert.equal(reserve(item),6666)
 assert.equal(reserve(next),3333)
 assert.equal(reserve(done),0)
 assert.deepEqual([0,1,2].map(n=>share(item,n)),[3334,3333,3333])
 const c=calculate({...bill,items:[item]})
 assert.equal(c.free,25700)
 assert.equal(c.pending,32366)
})
test('conciliación de 5000 cuentas, completas y parciales',()=>{
 for(let n=1;n<=5000;n++){
  const count=2+n%25,total=100+n*2301,rate=(n*73%10001)/100
  const ids=Array.from({length:count},(_,k)=>k)
  const cost=total-n
  const it=food(cost,count,...ids.slice(0,1+n%count))
  const b={total,count,rate,items:[it]}
  const c=calculate(b)
  const auto=calculate(b,true)
  assert.equal(auto.pending,0)
  assert.equal(auto.free,0)
  assert.equal(auto.rows.at(-1).gross,c.rows.at(-1).gross+c.pending)
  assert.equal(sum(auto.rows.map(r=>r.pay)),auto.total)
  assert.equal(c.free,n)
  assert.equal(c.reserved,reserve(it))
  assert.equal(sum(c.rows.map(x=>x.gross))+c.pending,total)
  const finished=calculate({...b,items:[food(cost,count,...ids),food(n,1,count-1)]})
  assert.equal(finished.pending,0)
  assert.equal(finished.tip,Math.round(total*Math.round(rate*100)/10000))
  assert.equal(sum(finished.rows.map(x=>x.pay)),total+finished.tip)
  assert.equal(sum(finished.rows.map(x=>x.gross)),total)
  for(const r of finished.rows)assert.equal(r.gross+r.tip,r.pay)
 }
})
test('último turno con dos consumos compartidos y sin saldo libre',()=>{
 const b={total:20000,rate:10,count:3,items:[food(15000,2,0),food(5000,2,1)]}
 const before=structuredClone(b)
 const c=calculate(b,true)
 assert.deepEqual(c.rows[2].lines.map(l=>l.amount),[7500,2500])
 assert.deepEqual(c.rows.map(r=>r.pay),[8250,2750,11000])
 assert.equal(c.rows[2].gross,10000)
 assert.equal(c.rows[2].tip,1000)
 assert.deepEqual(calculate(b,true),c)
 assert.deepEqual(b,before)
 assert.equal(calculate(b).reserved,10000)
})
test('varias cuotas de un mismo plato, parte explícita y corrección posterior',()=>{
 const b={total:13001,rate:0,count:5,items:[food(10001,4,0,4)]}
 const c=calculate(b,true)
 assert.deepEqual(c.rows[4].lines.map(l=>[l.amount,l.automatic]),[[7500,5000],[3000,3000]])
 b.items[0]=take(b.items[0],1)
 assert.equal(calculate(b,true).rows[4].pay,8000)
 b.items.push(food(3000,1,2))
 assert.equal(calculate(b,true).rows[4].pay,5000)
 assert.equal(calculate({...b,items:[]},true).rows[4].pay,b.total)
 assert.equal(calculate({...b,items:[food(b.total,1,0)]},true).rows[4].pay,0)
})
