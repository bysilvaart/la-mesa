import {pathToFileURL} from 'node:url'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
const url=pathToFileURL(process.env.MESA_HTML||'La Mesa.html').href
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
const errors=[]
const shots=process.env.MESA_SHOTS
if(shots)mkdirSync(shots,{recursive:true})
async function journey(width,dark=false,full=false){
 const page=await browser.newPage({viewport:{width,height:844},reducedMotion:'reduce',offline:true})
 page.setDefaultTimeout(4500)
 page.on('pageerror',e=>errors.push(e.message))
 const button=(name,root=page)=>root.getByRole('button',{name,exact:true})
 const click=(name,root)=>button(name,root).click()
 const dlg=page.getByRole('dialog')
 const amount=page.locator('#amount'),cost=page.locator('#cost')
 const heading=name=>page.getByRole('heading',{name,exact:true}).waitFor()
 const fit=async name=>{
  await page.waitForTimeout(180)
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&[...document.querySelectorAll('.MuiDialogContent-root,.paper,.receipt')].every(el=>el.scrollWidth<=el.clientWidth+1)),name+' '+width)
  if(shots&&[390,1366,320].includes(width))await page.screenshot({path:shots+'/'+width+'-'+name+'.png',fullPage:true})
 }
 const add=async(n,name,parts=1)=>{
  await click('Añadir consumo')
  await cost.fill(String(n))
  await dlg.getByPlaceholder('Ej. Papas fritas').fill(name)
  if(parts>1){
    await click('Dividir gasto',dlg)
    if(parts===4)await click('Todos (4)',dlg)
    if(parts===3)await click('Aumentar Personas que comparten',dlg)
    if(full&&parts===3)await fit('split')
  }
  await click('Añadir consumo',dlg)
  await dlg.waitFor({state:'hidden'})
 }
 try{
 await page.goto(url)
 if(dark)await click('Usar tema oscuro')
 await heading('Divide la cuenta')
 await fit('inicio')
 await click('Comenzar reparto')
 assert.equal(await amount.getAttribute('aria-invalid'),'true')
 await amount.fill('40.000')
 await click('Otra')
 await page.locator('#tip').fill('101')
 await click('Comenzar reparto')
 assert.equal(await amount.inputValue(),'40.000')
 await page.locator('#tip').fill('12,5')
 await page.locator('.receipt .grand strong').getByText('$45.000').waitFor()
 await click('10%')
 if(full){
  for(let i=0;i<2;i++){
    await button('Cómo funciona').hover()
    await click('Cómo funciona')
    await page.keyboard.press('Escape')
    await dlg.waitFor({state:'hidden'})
    await page.mouse.move(2,2)
    assert(await button('Cómo funciona').evaluate(el=>document.activeElement===el))
  }
  const count=page.getByRole('spinbutton')
  await count.focus();await count.pressSequentially('12');assert.equal(await count.inputValue(),'12')
  await count.fill('4')
 }
 await amount.press('Enter')
 await heading('Persona 1')
 await add(5000,'Comida')
 await add(10000,'Papas',3)
 await fit('turno')
 await click('Siguiente persona')
 await click('Sumar $3.333')
 assert.equal(await button('Sumar $3.333').count(),0)
 await page.reload();await heading('Persona 2')
 await click('Siguiente persona')
 await click('Siguiente persona')
 await heading('Persona 4')
 assert.equal(await page.locator('.pending').count(),0)
 assert.deepEqual(await page.locator('.autoCharge>b').allTextContents(),['$3.333','$25.000'])
 assert.equal(await page.locator('.breakdown .highlight strong').textContent(),'$31.166')
 assert(await button('Ver pagos').isEnabled())
 await fit('automatico')
 await click('Ver pagos')
 await heading('Pagos por persona')
 await page.locator('summary').last().click()
 await fit('pagos')
 const pays=await page.locator('summary strong').allTextContents()
 assert.equal(pays.map(x=>Number(x.replace(/\D/g,''))).reduce((a,b)=>a+b),44000)
 if(full){
  await click('Editar consumos')
  assert.equal(await page.locator('.autoCharge').count(),2)
  await click('Persona 1')
  await click('Editar Comida')
  await cost.fill('40000')
  await click('Guardar cambios',dlg)
  await dlg.getByText('Solo quedan $30.000 disponibles.').waitFor()
  await cost.fill('6000');await click('Guardar cambios',dlg)
  await dlg.waitFor({state:'hidden'})
  await add(4000,'Bebidas',4)
  await click('Persona 4')
  assert.deepEqual(await page.locator('.autoCharge>b').allTextContents(),['$3.333','$20.000'])
  await click('Persona 3')
  await page.getByText('Bebidas',{exact:false}).first().waitFor()
  await click('La Mesa, ir al inicio')
  await heading('Divide la cuenta')
  await amount.fill('1');await click('Continuar reparto')
  assert.equal(await amount.getAttribute('aria-invalid'),'true')
  await amount.fill('40000');await click('Continuar reparto')
  await click('Nueva cuenta')
  await click('Cancelar',dlg)
  await heading('Persona 3')
  await click('Nueva cuenta');await click('Empezar de nuevo',dlg)
  await heading('Divide la cuenta')
  assert.equal(await amount.inputValue(),'')
 }
 console.log(width,dark?'dark':'light',pays.join(' + '))
 }catch(e){
 if(shots)await page.screenshot({path:shots+'/'+width+'-error.png',fullPage:true})
 throw e
 }finally{await page.close()}
}
try{
 await journey(390,false,true)
 for(const w of [320,899,901,1366,1440])await journey(w,[320,901,1440].includes(w))
 const denied=await browser.newPage()
 await denied.addInitScript(()=>{Storage.prototype.setItem=()=>{throw Error('storage denied')}})
 await denied.goto(url)
 await denied.locator('#amount').fill('10000')
 await denied.locator('#amount').press('Enter')
 await denied.getByRole('alert').waitFor({timeout:3500})
 await denied.getByRole('heading',{name:'Persona 1'}).waitFor({timeout:3500})
 assert.deepEqual(errors,[])
 console.log('Sin red, recarga, errores y reparto verificados')
}finally{await browser.close()}
