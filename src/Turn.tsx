import {useState,useLayoutEffect,useRef} from 'react'
import {Button,IconButton,Dialog,DialogTitle,DialogContent,DialogActions,Checkbox,FormControlLabel} from '@mui/material'
import {TextField} from '@bysilvaart/sulbaran-ui'
import {type Bill,type Item,calculate,share,take,reserve,validMoney,pesos,money,pct,nextName} from './motor'
import {Amount,Pair,Receipt,Stepper} from './Setup'
import * as I from './icons'

export const who=(p:number)=>'Persona '+(p+1)
const numbers=(n:number)=>Array.from({length:n},(_,p)=>p)
type BreakdownProps={
 rate:number
 row:ReturnType<typeof calculate>['rows'][number]
}
export function Breakdown({row,rate}:BreakdownProps){
 return <div className="breakdown stack">
  <Pair label="Consumo" value={row.gross} style="bold"/>
  <Pair label={'Propina ('+pct(rate)+')'} value={row.tip}/>
  <Pair label="Total a pagar" value={row.pay} style="highlight"/>
 </div>
}
function Editor({item,p,bill,close,commit}:{item?:Item,p:number,bill:Bill,close:()=>void,commit:(it:Item)=>void}){
 const [value,set]=useState(item?money(item.cost).slice(1):'')
 const [name,rename]=useState(item?.name??'')
 const [parts,split]=useState(item?.parts??1)
 const [people,select]=useState(item?.people??[p])
 const [error,warn]=useState('')
 const cost=pesos(value)
 const max=calculate(bill).free+(item?.cost??0)
 const [revision,resetInput]=useState(0)
 const update=(n:number)=>{
  split(n)
  select(n===1?[p]:n===bill.count?[p,...numbers(n).filter(i=>i!==p)]:[p,...people.filter(i=>i!==p)].slice(0,n))
  warn('')
 }
 const next={name:name.trim()||item?.name||nextName(bill.items),cost,parts,people}
 const ownShare=share(next,people.indexOf(p))
 const pending=reserve(next)
 const covers=p===bill.count-1&&pending>0
 return <Dialog className="editDialog" open onClose={close} fullWidth maxWidth={false} aria-labelledby="editorTitle" scroll="paper">
   <DialogTitle id="editorTitle">{item?'Editar consumo':'Añadir consumo'}<IconButton aria-label="Cerrar" onClick={close}><I.Close/></IconButton></DialogTitle>
   <DialogContent dividers>
    <form id="edit" className="stack editor" onSubmit={e=>{
      e.preventDefault()
      if(!validMoney(cost)||cost>max||cost<parts){
       warn(!validMoney(cost)?'Ingresa un monto válido en pesos enteros.':cost>max?'Solo quedan '+money(max)+' disponibles.':'Asigna al menos $1 a cada persona.')
       document.getElementById('cost')?.focus();return
      }
      commit(next)
    }}>
     <div className="editorFields">
     <div><div className="label" aria-hidden="true">Monto total del consumo</div>
      <Amount id="cost" autoFocus={!item} value={value} set={s=>{set(s);warn('')}} error={error} label="Monto total del consumo"/>
      <small>Disponible {money(max)}</small></div>
     <TextField label="Descripción (opcional)" labelPlacement="above" fullWidth placeholder="Ej. Papas fritas" value={name} onChange={e=>rename(e.target.value)} slotProps={{htmlInput:{maxLength:54}}}/>
     </div>
     <div className="editorSplit">
     <div className="choices"><span className="label">¿Quiénes consumieron?</span>
     <div className="options">
      <Button aria-pressed={parts===1} onClick={()=>update(1)}>Solo yo</Button>
      <Button aria-pressed={parts>1} onClick={()=>{if(parts===1){
        update(2)
        requestAnimationFrame(()=>{
          const group=document.querySelector('.editorSplit')
          const scroller=group?.closest('.MuiDialogContent-root')
          if(group&&scroller&&group.getBoundingClientRect().bottom>scroller.getBoundingClientRect().bottom){
            group.scrollIntoView({block:'start',inline:'nearest'})
          }
        })
      }}}>Dividir gasto</Button>
     </div></div>
     {parts>1&&<>
      <div><div className="line"><strong>Dividir entre</strong><Button onClick={()=>{resetInput(r=>r+1);update(bill.count)}}>Todos ({bill.count})</Button></div>
      <Stepper key={revision} label="Personas que comparten" value={parts} min={2} max={bill.count} set={update}/></div>
      {validMoney(cost)&&cost>=parts&&<div className="tint" role="status">
       {covers?<>Por ahora cubrirás <b>{money(ownShare+pending)}</b> ({money(ownShare)} de tu parte y {money(pending)} en cuotas pendientes).</>
        :<>Tu parte es <b>{money(ownShare)}</b>{pending>0&&<>. Quedan {money(pending)} por asignar</>}</>}
      </div>}
      {(parts<bill.count||people.length<parts)&&<div><strong>Participantes ({people.length} de {parts})</strong>
       <div className="participants">{numbers(bill.count).map(i=><FormControlLabel key={i} control={<Checkbox checked={people.includes(i)} disabled={i===p||(!people.includes(i)&&people.length>=parts)} onChange={()=>select(people.includes(i)?people.filter(x=>x!==i):[...people,i])}/>} label={who(i)}/>)}</div>
      </div>}

      {item&&item.parts>1&&<small>Los cambios se aplican a todo el gasto compartido.</small>}
     </>}
     </div>
    </form>
   </DialogContent>
   <DialogActions><Button onClick={close}>Cancelar</Button><Button form="edit" type="submit" variant="contained">{item?'Guardar cambios':'Añadir consumo'}</Button></DialogActions>
 </Dialog>
}

function RemoveDialog({bill,p,index,close,save}:{bill:Bill,p:number,index:number,close:()=>void,save:(items:Item[])=>void}){
 const [target,setTarget]=useState('')
 const item=bill.items[index]
 const last=p===bill.count-1
 const shared=item.parts>1
 const canLeave=item.people.length>1
 const choices=numbers(bill.count).filter(n=>!item.people.includes(n))
 const transfer=target!==''
 const people=transfer?item.people.map(n=>n===p?Number(target):n):item.people.filter(n=>n!==p)
 const changed=bill.items.map((it,i)=>i===index?{...it,people}:it)
 const after=shared&&last&&(canLeave||transfer)?calculate({...bill,items:changed},true).rows[p].pay:null
 return <Dialog open onClose={close} aria-labelledby="delTitle" aria-describedby="delInfo">
   <DialogTitle id="delTitle">¿Quitar consumo?</DialogTitle>
   <DialogContent>
    <b className="delName">{item.name}</b>
    <p id="delInfo">{!shared?(last?'El monto volverá a la diferencia que cubres en el último turno.':'El monto volverá a estar disponible.')
     :!last?(canLeave?'Puedes dejar tu cuota pendiente o eliminar el gasto para todo el grupo.':'Este gasto se eliminará para todo el grupo.')
     :canLeave?'Si dejas tu cuota pendiente, se te asignará automáticamente por ser la última persona.'
     :'Puedes reasignar tu cuota o eliminar el gasto para todos. Las cuotas pendientes seguirán a tu cargo.'}</p>
    {shared&&last&&choices.length>0&&<label className="transfer">¿Quién asumirá tu cuota?
     <select value={target} onChange={e=>setTarget(e.target.value)}>
      <option value="">{canLeave?'Dejar pendiente':'Elegir persona'}</option>
      {choices.map(n=><option key={n} value={n}>{who(n)}</option>)}
     </select>
    </label>}
    {after!==null&&<div className="tint transferTotal" role="status">Al {transfer?'reasignar':'dejar pendiente'} tu cuota, pagarás <b>{money(after)}</b> en total, con propina.</div>}
   </DialogContent>
   <DialogActions>
    <Button onClick={close}>Cancelar</Button>
    {(canLeave||transfer)&&<Button onClick={()=>save(changed)}>{transfer?'Reasignar cuota':'Quitar mi parte'}</Button>}
    <Button color="error" onClick={()=>save(bill.items.filter((_,i)=>i!==index))}>{shared?'Eliminar para todos':'Eliminar'}</Button>
   </DialogActions>
 </Dialog>
}

type TurnProps={
 bill:Bill
 p:number
 paid:number[]
 go:(bill:Bill,person:number)=>void
 advance:(nextPerson:number|null,amount:number)=>void
 home:()=>void
}
export function Turn({bill,p,go,home,paid,advance}:TurnProps){
 const [editor,edit]=useState<number|null>(null)
 const [remove,ask]=useState<number|null>(null)
 const {items,count}=bill
 const last=p===count-1
 const c=calculate(bill,last)
 const payment=last?c.rows[p]:calculate(bill,true).rows[p]
 // Con saldo libre, cada turno aún puede añadir consumos. Una vez repartido,
 // se puede saltar directamente a la siguiente persona que tiene algo que pagar.
 const nextPerson=c.pending>0?p+1:c.rows.findIndex((row,n)=>n>p&&row.pay>0&&!paid[n])
 const showSummary=()=>advance(null,payment.pay)
 const update=(next:Item[])=>{go({...bill,items:next},p);edit(null);ask(null)}
 const replace=(k:number,item:Item)=>update(items.map((it,j)=>j===k?item:it))
 const pending=last?[]:items.filter(i=>reserve(i)>0)
 const own=c.rows[p].lines
 const jump=(n:number)=>go(bill,n)
 const tabs=useRef<HTMLDivElement>(null)
 useLayoutEffect(()=>{
   const list=tabs.current!
   const selected=list.querySelector<HTMLElement>('[aria-pressed="true"]')!
   const center=()=>{list.scrollLeft=selected.offsetLeft-(list.clientWidth-selected.offsetWidth)/2}
   center()
   const observer=new ResizeObserver(center)
   observer.observe(list)
   return ()=>observer.disconnect()
 },[p,count])
 return <main className="layout active">
  <section className="paper turn">
   <div className="line"><h1 tabIndex={-1}>{who(p)}</h1>{count>5&&<label className="jump">
    Ir a<I.AltArrowDown size={16}/>
    <select aria-label="Ir a persona" value={p} onChange={e=>jump(Number(e.target.value))}>
     {numbers(count).map(n=><option key={n} value={n}>{who(n)}{paid[n]?' (Pagado)':''}</option>)}
    </select>
   </label>}</div>
   <div className="tabs" role="group" ref={tabs} aria-label="Personas">
    {numbers(count).map(n=>{
     const active=n===p
     const confirmed=Boolean(paid[n])
     const status=confirmed?'Pagado':active?'Calculando pago':'Pendiente'
     return <Button key={n} aria-pressed={active} aria-label={who(n)}
      aria-description={status} aria-current={active?'step':undefined}
      title={who(n)+' ('+status+')'} data-paid={confirmed} onClick={()=>jump(n)}>
      <span aria-hidden="true" className="tabMark">
       {confirmed?<I.CheckCircle size={18}/>:active?<I.Pen2 size={16}/>:<span className="unpaidMark"/>}
      </span>
      {n+1}
     </Button>
    })}
   </div>
   {pending.length>0&&<div className="pending"><h2>Cuotas pendientes</h2>
    {pending.map(item=>{
     const k=items.indexOf(item), joined=item.people.includes(p)
     return <div className="item" key={k}><div><b>{item.name}</b><small>{money(reserve(item))} por asignar ({item.parts-item.people.length} de {item.parts} cuotas)</small></div>
     {joined?<Button onClick={()=>edit(k)}>Asignar</Button>:<Button variant="outlined" onClick={()=>replace(k,take(item,p))}>Sumar {money(share(item,item.people.length))}</Button>}</div>
    })}
   </div>}
   <div><h2>Mis consumos</h2>
    {own.length===0&&last&&<p className="muted">Sin saldo pendiente</p>}
    {own.map(({index:k,name,amount,parts,automatic:extra})=>{
      const editable=extra<amount
      return <div key={k} className={editable?'item charge':'item autoCharge'}>
       <div>{name}{parts>1&&<small>{money(items[k].cost)} entre {parts}</small>}
        {extra>0&&<small>{editable?'Incluye '+money(extra)+' de cuotas pendientes':'Asignado automáticamente'}</small>}</div>
       <b>{money(amount)}</b>
       {editable&&<>
        <IconButton aria-label={'Editar '+name} onClick={()=>edit(k)}><I.Pen2 size={19}/></IconButton>
        <IconButton aria-label={'Quitar '+name} onClick={()=>ask(k)}><I.TrashBinTrash size={19}/></IconButton>
       </>}
      </div>
    })}
    {c.balance>0&&<Button fullWidth className="addItem" variant="outlined" startIcon={<I.Add/>} onClick={()=>edit(-1)}>{last?'Detallar diferencia':'Añadir consumo'}</Button>}
   </div>
   <Breakdown rate={bill.rate} row={payment}/>
   <div className="line actions">
    {p>0&&<Button className="previous" variant="outlined" aria-label="Persona anterior" startIcon={<I.ArrowLeft/>} onClick={()=>jump(p-1)}>Anterior</Button>}
    {nextPerson<0?<Button className="primary" variant="contained" onClick={showSummary} endIcon={<I.ArrowRight/>}>Ver pagos</Button>:
     <Button className="primary" variant="contained" aria-label="Siguiente persona" onClick={()=>advance(nextPerson,payment.pay)} endIcon={<I.ArrowRight/>}><span>Siguiente<span className="personWord"> persona</span></span></Button>}
   </div>
   {c.pending===0&&nextPerson>=0&&<Button onClick={showSummary}>Ver pagos</Button>}
  </section>
  <Receipt bill={bill} edit={home} settled={last}/>
  {editor!==null&&<Editor bill={bill} p={p} item={items[editor]} close={()=>edit(null)} commit={it=>editor<0?update([...items,it]):replace(editor,it)}/>}
  {remove!==null&&<RemoveDialog bill={bill} p={p} index={remove} close={()=>ask(null)} save={update}/>}
 </main>
}

