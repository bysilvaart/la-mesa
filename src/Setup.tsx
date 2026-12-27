import {useId,useState,type ChangeEvent,type ReactNode} from 'react'
import {Button,IconButton} from '@mui/material'
import {TextField} from '@bysilvaart/sulbaran-ui'
import * as I from './icons'
import {Friends} from './Art'
import {type Bill,calculate,money,pct,percent,pesos,sum,validMoney,validRate} from './motor'

export function Pair({label,value,style=''}:{label:ReactNode,value:number,style?:string}){
 return <div className={'pair '+style}><span>{label}</span><strong>{money(value)}</strong></div>
}
export function Stepper({value,min,max,set,label}:{value:number,min:number,max:number,set:(v:number)=>void,label:string}){
 const [draft,write]=useState<string|null>(null)
 const hint=useId()
 const valid=(s:string)=>/^\d+$/.test(s)&&+s>=min&&+s<=max
 const invalid=draft!==null&&!valid(draft)
 const message=min===max?'Ingresa '+min+' personas.':'Ingresa un número entero entre '+min+' y '+max+'.'
 const step=(delta:number)=>{write(null);set(value+delta)}
 return <>
  <div className="stepper">
   <IconButton aria-label={'Disminuir '+label} disabled={value<=min} onClick={()=>step(-1)}><I.Minus size={22}/></IconButton>
   <input type="number" aria-label={label} inputMode="numeric" value={draft??value} min={min} max={max} step={1} required
    aria-invalid={invalid} aria-describedby={invalid?hint:undefined}
    ref={node=>node?.setCustomValidity(invalid?message:'')}
    onInvalid={e=>{e.preventDefault();e.currentTarget.focus()}}
    onFocus={e=>e.target.select()} onBlur={()=>{if(!invalid)write(null)}}
    onChange={e=>{
      const s=e.target.value
      write(s)
      if(valid(s)&&+s!==value)set(+s)
    }}/>
   <IconButton aria-label={'Aumentar '+label} disabled={value>=max} onClick={()=>step(1)}><I.Add size={22}/></IconButton>
  </div>
  {invalid&&<small id={hint} role="alert" className="countError">{message}</small>}
 </>
}
export function Amount({id,label,value,set,error,big=false,autoFocus=false}:{id:string,label:string,value:string,set:(v:string)=>void,error?:string,big?:boolean,autoFocus?:boolean}){
 function changeAmount(event:ChangeEvent<HTMLInputElement|HTMLTextAreaElement>){
  const input=event.target
  const raw=input.value
  const edit=event.nativeEvent as InputEvent
  if(edit.isComposing||!raw){
   set(raw)
   return
  }

  const caret=input.selectionStart??raw.length
  const deleting=edit.inputType?.startsWith('delete')
  const editingDigits=deleting||/^\d+$/.test(edit.data??'')
  const regroup=editingDigits&&validMoney(pesos(value))&&/^[\d.]+$/.test(raw)
  let digits=regroup?raw.replaceAll('.',''):raw
  let left=raw.slice(0,caret).replace(/\D/g,'').length

  // Si se borra solo el separador, borrar la cifra contigua en la misma dirección.
  if(regroup&&deleting&&value[caret]==='.'&&raw===value.slice(0,caret)+value.slice(caret+1)){
   if(edit.inputType==='deleteContentBackward')left--
   digits=digits.slice(0,left)+digits.slice(left+1)
  }
  const amount=pesos(digits)
  if(!validMoney(amount)&&amount!==0){
   set(digits)
   return
  }

  const formatted=money(amount).slice(1)
  if(raw!==formatted){
   // La posición sigue a las cifras a la derecha, incluso al cambiar de grupo.
   const right=digits.replace(/\D/g,'').length-left
   let position=formatted.length
   for(let remaining=right;remaining>0&&position>0;){
    if(formatted[--position]!=='.')remaining--
   }
   if(formatted[position-1]==='.')position--
   input.value=formatted
   input.setSelectionRange(position,position)
  }
  set(formatted)
 }
 return <TextField id={id} labelPlacement="hidden" label={label} className={big?'amount big':'amount'} fullWidth placeholder="0"
  value={value} onChange={changeAmount} autoFocus={autoFocus}
  error={!!error} helperText={error}
  slotProps={{htmlInput:{inputMode:'numeric',maxLength:18,autoComplete:'off'},input:{startAdornment:<span className="peso">$</span>,endAdornment:big?<span className="currency">CLP</span>:undefined}}}/>
}
export function Receipt({bill,illustrate=false,edit,settled=false}:{bill:Bill,illustrate?:boolean,edit?:()=>void,settled?:boolean}){
 const c=calculate(bill,settled)
 return <aside className="receipt">
  {illustrate&&<Friends/>}
  <div className="line"><h2>Resumen de la cuenta</h2>{edit&&<IconButton aria-label="Editar cuenta" onClick={edit}><I.Pen2 size={20}/></IconButton>}</div>
  <div className="dashed"/>
  <div className="stack">
   <Pair label="Total sin propina" value={bill.total}/>
   <Pair label={'Propina ('+pct(bill.rate)+')'} value={c.tip}/>
  </div>
  <div className="dashed"/>
  <div aria-live="polite"><Pair style="grand" label="Total a pagar" value={c.total}/></div>
  {edit&&<>
    <div className="dashed"/>
    <div className="stack">
    <Pair label="Consumos asignados" value={bill.total-c.pending}/>
    {c.reserved>0&&<Pair label="Cuotas pendientes" value={c.reserved}/>}
    <Pair label="Disponible" value={c.free} style="highlight"/>
    </div>
    <progress aria-label="Consumos asignados" value={bill.total-c.pending} max={bill.total}/>
  </>}
 </aside>
}
export function Setup({initial,start}:{initial?:Bill,start:(b:Bill)=>void}){
 const [amount,setAmount]=useState(initial?money(initial.total).slice(1):'')
 const [tip,setTip]=useState(String(initial?.rate??10).replace('.',','))
 const [other,setOther]=useState(![0,5,10,15].includes(percent(tip)))
 const [count,setCount]=useState(initial?.count??4)
 const [warn,setWarn]=useState('')
 const items=initial?.items??[]
 const min=Math.max(2,...items.flatMap(i=>[i.parts,...i.people.map(p=>p+1)]))
 const spent=sum(items.map(i=>i.cost))
 const total=pesos(amount), rate=percent(tip)
 return <main className="layout setup">
  <form className="paper" onSubmit={e=>{
    e.preventDefault()
    if(!validMoney(total)||total<spent){setWarn('amount');document.getElementById('amount')?.focus();return}
    if(!validRate(rate)){setWarn('tip');document.getElementById('tip')?.focus();return}
    start({total,count,rate,items})
  }}>
   <h1 tabIndex={-1}>Divide la <span className="swash">cuenta<svg viewBox="0 0 140 12" aria-hidden="true"><path d="M4 9 Q60 -3 136 7" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round"/></svg></span></h1>
   <div><div className="label" aria-hidden="true"><I.BillList/>Total sin propina</div>
    <Amount id="amount" label="Total sin propina" value={amount} set={s=>{setAmount(s);setWarn('')}} big
     error={warn==='amount'?validMoney(total)&&total<spent?'Ya hay '+money(spent)+' en consumos.':'Ingresa entre $1 y $999.999.999 en pesos enteros.':undefined}/>
   </div>
   <div><div className="label" id="prop"><I.Percent/>Propina</div>
    <div className="options" role="group" aria-labelledby="prop">
     {[0,5,10,15].map(n=><Button key={n} aria-pressed={!other&&rate===n} onClick={()=>{setOther(false);setTip(String(n));setWarn('')}}>{n}%</Button>)}
     <Button aria-pressed={other} onClick={()=>{if(!other){setOther(true);setTip('')}}}>Otra</Button>
    </div>
    {other&&<TextField fullWidth label="Otra propina (%)" labelPlacement="hidden" id="tip" autoFocus placeholder="Porcentaje de propina" className="other" value={tip}
     onChange={e=>{setTip(e.target.value);setWarn('')}} error={warn==='tip'} helperText={warn==='tip'?'Usa de 0 a 100 con hasta dos decimales.':undefined}
     slotProps={{htmlInput:{inputMode:'decimal',maxLength:6},input:{endAdornment:'%'}}}/>}
   </div>
   <div><div className="label" aria-hidden="true"><I.UsersGroupRounded/>Cantidad de personas</div>
    <Stepper label="Cantidad de personas" value={count} set={setCount} min={min} max={100}/>
    {min>2&&<small>Los consumos registrados requieren al menos {min} personas.</small>}
   </div>
   {validMoney(total)&&validRate(rate)&&<div className="mobileTotal"><Pair label="Total con propina" style="bold" value={calculate({total,count,rate,items:[]}).total}/></div>}
   <Button type="submit" className="primary" variant="contained" endIcon={<I.ArrowRight/>}>{initial?'Continuar reparto':'Comenzar reparto'}</Button>
  </form>
  <Receipt bill={{total:validMoney(total)?total:0,count,rate:validRate(rate)?rate:0,items:[]}} illustrate/>
 </main>
}
