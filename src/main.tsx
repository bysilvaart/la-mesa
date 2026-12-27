import {useEffect,useState} from 'react'
import {createRoot} from 'react-dom/client'
import {ThemeProvider,CssBaseline,Button,IconButton,Dialog,DialogTitle,DialogContent,DialogActions,Alert,useColorScheme} from '@mui/material'
import {createSulbaranTheme} from '@bysilvaart/sulbaran-ui/theme'
import * as I from './icons'
import {Mark} from './Art'
import {type Bill,calculate,money,pct} from './motor'
import {load,save,confirmedAmounts,type Session} from './storage'
import {Setup,Receipt} from './Setup'
import {Turn,Breakdown,who} from './Turn'
import './style.css'
import {useViewport} from './viewport'

type ResultProps={bill:Bill,back:(p:number)=>void,home:()=>void,reset:()=>void,paid:number[]}
function Result({bill,back,home,reset,paid}:ResultProps){
 const [copy,set]=useState('')
 const calc=calculate(bill,true)
 const message=[
  'La Mesa',
  'Total '+money(calc.total)+' con '+pct(bill.rate)+' de propina',
  ...calc.rows.map((r,i)=>who(i)+' → '+money(r.pay)+' (consumo '+money(r.gross)+' + propina '+money(r.tip)+')')
 ].join('\n')
 async function copyAll(){
  try{await navigator.clipboard.writeText(message);set('ok')}catch{set('manual')}
 }
 return <main className="layout active"><section className="paper turn">
  <h1 tabIndex={-1}>Pagos por persona</h1>
  <div>{calc.rows.map((r,p)=><details key={p}>
   <summary><span>{who(p)}</span>{Boolean(paid[p])&&<span className="paidSummary" role="img" aria-label="Pagado"><I.CheckCircle size={20}/></span>}<strong>{money(r.pay)}</strong><I.AltArrowDown size={19}/></summary>
   {r.lines.map(i=><div className="item" key={i.index}><div>{i.name}{i.parts>1&&<small>Entre {i.parts} personas</small>}{i.automatic>0&&<small>{i.automatic===i.amount?'Asignado automáticamente':'Incluye '+money(i.automatic)+' de cuotas pendientes'}</small>}</div><b>{money(i.amount)}</b></div>)}
   <Breakdown rate={bill.rate} row={r}/><Button startIcon={<I.Pen2/>} onClick={()=>back(p)}>Editar consumos</Button>
  </details>)}</div>
  <Button className="primary" variant="contained" startIcon={<I.Copy/>} onClick={copyAll}>Copiar resumen</Button>
  {copy==='ok'&&<span role="status">Resumen copiado</span>}
  {copy==='manual'&&<textarea aria-label="Selecciona y copia el resumen" readOnly rows={5} onFocus={e=>e.target.select()} value={message}/>}
  <Button startIcon={<I.Restart/>} onClick={reset}>Nueva cuenta</Button>
 </section><Receipt bill={bill} edit={home} settled/></main>
}
function App(){
 useViewport()
 const [initial]=useState(load)
 const [data,set]=useState<Session|null>(initial==='error'?null:initial)
 const [setup,show]=useState(!data)
 const [dialog,open]=useState<'help'|'reset'|null>(null)
 const [failed,error]=useState(initial==='error')
 const [blocked,block]=useState(initial==='error')
 const {mode,systemMode,setMode}=useColorScheme()
 const dark=(mode==='system'?systemMode:mode)==='dark'
 const page=setup||!data?'setup':data.done?'result':'turn'+data.person
 const focus=()=>{window.scrollTo(0,0);document.querySelector('h1')?.focus({preventScroll:true})}
 useEffect(()=>{focus()},[page])
 function change(s:Session|null){
  set(s);show(!s)
  if(!blocked||!s){error(!save(s));if(!s)block(false)}
 }
 const paid=data?.paid??[]
 function go(bill:Bill,person:number){
  change({bill,person,done:false,paid:bill===data?.bill?paid:confirmedAmounts(bill,paid)})
 }
 function advance(nextPerson:number|null,amount:number){
  if(!data)return
  const payments=paid.slice()
  if(amount>0)payments[data.person]=amount
  change({bill:data.bill,person:nextPerson??data.person,done:nextPerson===null,paid:payments})
 }
 const home=()=>{show(true);if(setup)focus()}
 function retry(){
  if(blocked){
    const next=load()
    if(next==='error')return
    if(next&&data)return
    block(false)
    if(next){set(next);show(false);error(false);return}
  }
  error(!save(data))
 }
 return <>
  <header><button className="logo" aria-label="La Mesa, ir al inicio" onClick={home}><Mark/>La Mesa</button>
   <div className="tools">
    {data&&page!=='result'&&<IconButton aria-label="Nueva cuenta" title="Nueva cuenta" onClick={()=>open('reset')}><I.Restart size={22}/></IconButton>}
    <Button className="help" aria-label="Cómo funciona" onClick={()=>open('help')}><I.QuestionCircle size={22}/><span>Cómo funciona</span></Button>
    <IconButton className="mode" aria-label={dark?'Usar tema claro':'Usar tema oscuro'} onClick={()=>setMode(dark?'light':'dark')}>{dark?<I.Sun size={22}/>:<I.Moon size={21}/>}</IconButton>
   </div>
  </header>
  <div className="workspace">
  {failed&&<Alert severity="warning" action={<Button onClick={retry}>Reintentar</Button>}>No se pudo acceder a la cuenta guardada. Los cambios quedan solo en esta pestaña.</Alert>}
  {page==='setup'||!data?<Setup key={data?'edit':'new'} initial={data?.bill} start={b=>go(b,Math.min(data?.person??0,b.count-1))}/>:
   data.done?<Result bill={data.bill} back={p=>go(data.bill,p)} reset={()=>open('reset')} home={home} paid={paid}/>:
   <Turn bill={data.bill} p={data.person} go={go} home={home} paid={paid} advance={advance}/>}
  </div>
  <Dialog open={dialog==='help'} onClose={()=>open(null)} maxWidth="xs" fullWidth aria-labelledby="help">
   <DialogTitle id="help">Cómo funciona<IconButton aria-label="Cerrar ayuda" onClick={()=>open(null)}><I.Close/></IconButton></DialogTitle>
   <DialogContent>
    <p>Ingresa el <b>total de la boleta</b> sin propina.</p>
    <p>Para <b>compartir un gasto</b>, ingresa el precio completo y elige «Dividir gasto». Puedes asignar las cuotas ahora o en cada turno.</p>
    <p>La <b>última persona</b> cubre las cuotas pendientes y el saldo restante. Si editas un turno anterior, su pago se actualiza.</p>
    <p>Al pulsar <b>«Siguiente persona»</b> o <b>«Ver pagos»</b> registras el pago actual. Usa las pestañas para revisar otros turnos.</p>
    <small>La cuenta se guarda en este navegador. «Nueva cuenta» elimina el reparto actual.</small>
    <small>Solar Icons de <a href="https://www.figma.com/community/file/1166831539721848736" target="_blank" rel="noreferrer">480 Design</a> (<a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a>)</small>
   </DialogContent>
  </Dialog>
  <Dialog open={dialog==='reset'} onClose={()=>open(null)} aria-labelledby="reset">
   <DialogTitle id="reset">¿Empezar otra cuenta?</DialogTitle>
   <DialogContent>Se eliminarán los consumos y el reparto de esta cuenta.</DialogContent>
   <DialogActions><Button onClick={()=>open(null)}>Cancelar</Button><Button color="error" variant="contained" onClick={()=>{open(null);change(null);requestAnimationFrame(focus)}}>Empezar de nuevo</Button></DialogActions>
  </Dialog>
 </>
}
const theme=createSulbaranTheme({colorSchemes:{
 light:{palette:{primary:{main:'#643ee8'},background:{default:'#f7f6fb',paper:'#ffffff'},text:{primary:'#211d32',secondary:'#656176'}}},
 dark:{palette:{primary:{main:'#bfadff'},background:{default:'#171521',paper:'#232031'},text:{primary:'#f8f6ff',secondary:'#c1bcd2'}}}
}})
createRoot(document.getElementById('root')!).render(<ThemeProvider theme={theme} defaultMode="light" modeStorageKey="la-mesa-theme"><CssBaseline/><App/></ThemeProvider>)

