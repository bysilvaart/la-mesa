import {defineConfig} from 'vite'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
const target=resolve(process.env.MESA_OUTPUT||'.')
const dist=resolve(target,'dist')
export default defineConfig({
 base:'./',
 build:{outDir:dist,assetsInlineLimit:100000,cssCodeSplit:false,modulePreload:false,chunkSizeWarningLimit:1100},
 plugins:[{name:'portable',apply:'build',closeBundle(){
  const file=resolve(dist,'index.html')
  const result=readFileSync(file,'utf8')
    .replace(/<link rel="stylesheet"[^>]*href="([^"]+)"[^>]*>/g,(_,path)=>'<style>'+readFileSync(resolve(dist,path),'utf8')+'</style>')
    .replace(/<script type="module"[^>]*src="([^"]+)"><\/script>/g,(_,path)=>'<script type="module">'+readFileSync(resolve(dist,path),'utf8').replace(/<\/script/gi,'<\\/script')+'</script>')
  if(/<(?:link|script) [^>]*(?:href|src)="/.test(result))throw Error('Falta integrar un recurso')
  writeFileSync(resolve(target,'La Mesa.html'),result)
 }}]
})
