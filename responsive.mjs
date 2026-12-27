import {chromium} from 'playwright'
import {mkdirSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const url=pathToFileURL(process.env.MESA_HTML||'La Mesa.html').href
const shots=process.env.MESA_SHOTS
if(shots)mkdirSync(shots,{recursive:true})
const states=['inicio','turno','editor','quitar','pagos']
const sizes=[[280,653],[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[480,800],
 [520,760],[521,780],[540,720],[568,320],[600,960],[640,360],[667,375],[700,920],[714,940],[715,940],
 [720,1024],[744,1133],[768,1024],[800,1280],[801,1100],[820,1180],[844,390],[853,393],[896,414],[915,412],[932,430],
 [960,600],[1024,768],[1133,744],[1180,820],[1280,720],[1366,768],[1440,900],[1920,1080],[2560,1440],[3440,1440]]
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[],bad=[]
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1,hasTouch:true,isMobile:true,offline:true,reducedMotion:'reduce'})
page.on('pageerror',e=>errors.push(e.message))
page.setDefaultTimeout(7000)
const dialog=page.getByRole('dialog')
const btn=(name,context=page)=>context.getByRole('button',{name,exact:true})
const tap=(name,context)=>btn(name,context).tap()
const count=page.getByRole('spinbutton')
const resize=async(width,height)=>{
 await page.setViewportSize({width,height})
 await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve())))))
}
const name='PapasCompartidasConBebidasEnUnaMesaDeMuchosAmigos2026'
async function snap(id){
 if(shots)await page.screenshot({path:shots+'/'+id+'.png',animations:'disabled'})
}
async function measure(state,w,h){
 await resize(w,h)
 const issues=await page.evaluate(([state,w,h])=>{
  const bad=[]
  const root=document.documentElement
  if(Math.abs(innerWidth-w)>1||root.scrollWidth>w+1)bad.push('ancho '+innerWidth+'/'+root.scrollWidth)
  const dlg=document.querySelector('[role=dialog]')
  const box=el=>el.getBoundingClientRect()
  const scope=dlg||document
  for(const el of scope.querySelectorAll('.MuiDialogContent-root,.editor,.paper,.layout,.receipt,.participants,.options,.MuiDialogTitle-root,.MuiDialogActions-root,.charge,.item,header,summary,button,.jump,.breakdown')){
   if(el.clientWidth&&el.scrollWidth>el.clientWidth+2)bad.push(el.tagName+'.'+el.className.toString().slice(0,25)+' '+el.scrollWidth+'/'+el.clientWidth)
  }
  for(const el of scope.querySelectorAll('button,summary,.jump,.participants label')){
    const b=box(el)
    if(!b.width||el.closest('.tabs')&&!el.matches('[aria-pressed=true]'))continue
    if(b.width<43.9||b.height<43.9)bad.push('tamaño '+el.textContent+' '+Math.round(b.width)+'x'+Math.round(b.height))
    if(b.left<-.5||b.right>w+1)bad.push('fuera '+el.textContent)
  }
  const selected=document.querySelector('.tabs button[aria-pressed=true]')
  if(!dlg&&selected){
   const bar=box(selected.parentNode),tab=box(selected)
   if(tab.left<bar.left||tab.right>bar.right)bad.push('persona oculta')
  }
  if(dlg){
   const area=dlg.querySelector('.MuiDialogContent-root')
   const actions=dlg.querySelector('.MuiDialogActions-root')
   if(box(dlg).top<-.5||box(dlg).bottom>h+1)bad.push('alto diálogo')
   if(box(area).height<47)bad.push('sin espacio para el contenido')
   if(actions&&h>=310&&(box(actions).bottom>h+1||box(actions).top<0))bad.push('acciones ocultas')
   if(actions&&box(actions).top<box(area).bottom-1)bad.push('pie sobre contenido')
  }
  return [...new Set(bad)]
 },[state,w,h])
 if(issues.length){
  bad.push([state,w,h,issues])
  if(bad.length<5)await snap('error-'+state+'-'+w)
 }
}
async function matrix(state){
 for(const [w,h] of sizes)await measure(state,w,h)
 console.log(state,sizes.length,'incidencias acumuladas',bad.length)
 await resize(390,844)
}
try{
 await page.goto(url)
 await page.locator('#amount').fill('999999999')
 await count.fill('100')
 await tap('Otra')
 await page.locator('#tip').fill('99,99')
 await matrix('inicio')
 await tap('Comenzar reparto')
 await tap('Añadir consumo')
 await page.locator('#cost').fill('300000000')
 await dialog.getByPlaceholder('Ej. Papas fritas').fill(name)
 await tap('Dividir gasto',dialog)
 await tap('Aumentar Personas que comparten',dialog)
 await dialog.getByText('Persona 100',{exact:true}).tap()
 await matrix('editor')
 await dialog.locator('#cost').tap()
 for(const [w,h] of [[320,250],[390,365],[568,210],[844,230],[1024,330],[390,844]]){
   await measure('teclado',w,h)
   const visible=await page.locator('#cost').evaluate(el=>{
    const area=el.closest('.MuiDialogContent-root').getBoundingClientRect(),r=el.getBoundingClientRect()
    return r.top>=area.top-1&&r.bottom<=area.bottom+1
   })
   if(!visible)bad.push(['campo con teclado',w,h])
 }
 await tap('Añadir consumo',dialog)
 await dialog.waitFor({state:'hidden'})
 await page.getByLabel('Ir a persona').selectOption('99')
 await page.getByRole('heading',{name:'Persona 100',exact:true}).waitFor()
 await matrix('turno')
 await tap('Quitar '+name)
 await matrix('quitar')
 await tap('Cancelar',dialog)
 await dialog.waitFor({state:'hidden'})
 await page.getByLabel('Ir a persona').selectOption('50')
 await tap('Sumar $100.000.000')
 await page.getByLabel('Ir a persona').selectOption('99')
 assert.equal(await page.locator('.autoCharge>b').textContent(),'$699.999.999')
 assert.equal(await page.locator('.pending').count(),0)
 await tap('Ver pagos')
 await page.locator('summary').last().tap()
 await matrix('pagos')
 const formatted=await page.locator('summary strong').allTextContents()
 assert.equal(formatted.length,100)
 assert.equal(formatted.reduce((s,t)=>s+Number(t.replace(/\D/g,'')),0),999999999+Math.round(999999999*9999/10000))
 await page.reload()
 await page.getByRole('heading',{name:'Pagos por persona'}).waitFor()
 await tap('Cómo funciona')
 await resize(844,390);await tap('Cerrar ayuda',dialog)
 await dialog.waitFor({state:'hidden'})
 await tap('Nueva cuenta')
 await resize(320,568);await tap('Cancelar',dialog)
 await dialog.waitFor({state:'hidden'})
 assert.deepEqual(errors,[])
 console.log('Resultados de '+(states.length*sizes.length+6)+' verificaciones de diseño. '+bad.length+' con incidencias.')
 if(bad.length)console.log(JSON.stringify(bad.slice(0,20)))
 assert.equal(bad.length,0)
} catch(e){
 await snap('fallo')
 console.error('Muestra de problemas',JSON.stringify(bad.slice(0,6)))
 throw e
}finally{await browser.close()}
