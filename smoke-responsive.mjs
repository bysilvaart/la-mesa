import {chromium} from 'playwright'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:process.env.CHANNEL||'chrome'})
try{
 const page=await browser.newPage({viewport:{width:390,height:844},offline:true,isMobile:true,hasTouch:true,deviceScaleFactor:2})
 const bill={total:30000,rate:10,count:6,items:[{name:'Papas',cost:6000,parts:2,people:[0]}]}
 const saved=JSON.stringify({bill,person:5,done:false})
 const url=pathToFileURL(process.env.MESA_HTML||'La Mesa.html').href
 page.setDefaultTimeout(8000)
 await page.goto(url)
 await page.evaluate(saved=>localStorage.setItem('la-mesa.v1',saved),saved)
 await page.reload()
 await page.getByLabel('Ir a persona').waitFor()
 assert.equal(await page.getByLabel('Ir a persona').inputValue(),'5')
 assert.equal(await page.evaluate(()=>localStorage.getItem('la-mesa.v1')),saved)
 const tap=async(name)=>page.getByRole('button',{name,exact:true}).tap()
 assert.deepEqual(await page.locator('.autoCharge>b').allTextContents(),['$3.000','$24.000'])
 assert.equal(await page.locator('.breakdown .highlight strong').textContent(),'$29.700')
 await page.setViewportSize({width:844,height:390})
 await page.addStyleTag({content:':root{--safe-l:47px;--safe-r:47px;--safe-b:21px}'})
 await tap('Detallar diferencia')
 await page.locator('#cost').fill('5000')
 await tap('Dividir gasto')
 await page.waitForTimeout(350)
 const box=await page.getByRole('dialog').boundingBox()
 assert(box.x>=46&&box.x+box.width<=798&&box.y+box.height<=370,JSON.stringify(box))
 await tap('Cancelar')
 await page.getByRole('dialog').waitFor({state:'hidden'})
 assert.equal(await page.locator('.pending').count(),0)
 await tap('Ver pagos')
 await page.setViewportSize({width:768,height:1024})
 await page.reload()
 await page.locator('summary').last().tap()
 assert.equal(await page.locator('summary strong').last().textContent(),'$29.700')
 assert.equal(await page.locator('.grand strong').textContent(),'$33.000')
 console.log('HTML local, sesión v1, DPR 2, rotación, márgenes seguros simulados y cierre en $33.000 verificados.')
}finally{await browser.close()}
