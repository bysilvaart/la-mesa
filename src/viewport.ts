import {useLayoutEffect} from 'react'

// Algunos teclados recortan solo la ventana visual. El zoom manual sigue a cargo del navegador.
export function useViewport(){
 useLayoutEffect(()=>{
  const view=window.visualViewport
  if(!view)return
  let frame=0
  const root=document.documentElement
  function refresh(){
   cancelAnimationFrame(frame)
   frame=requestAnimationFrame(()=>{
    const scaled=Math.abs(view!.scale-1)>.02
    const height=scaled?window.innerHeight:view!.height
    const top=scaled?0:view!.offsetTop
    root.style.setProperty('--visible-height',height+'px')
    root.style.setProperty('--visible-top',top+'px')
    const input=document.activeElement
    if(scaled||!(input instanceof HTMLInputElement))return
    const box=input.getBoundingClientRect()
    const area=input.closest('.MuiDialogContent-root')?.getBoundingClientRect()
    const upper=area?.top??top, lower=area?.bottom??top+height
    if(box.top<upper+3||box.bottom>lower-3){
     input.scrollIntoView({block:'center',inline:'nearest',behavior:'instant'})
    }
   })
  }
  function reposition(){
   root.style.setProperty('--visible-top',(Math.abs(view!.scale-1)>.02?0:view!.offsetTop)+'px')
  }
  refresh()
  view.addEventListener('resize',refresh)
  view.addEventListener('scroll',reposition)
  document.addEventListener('focusin',refresh)
  return ()=>{
   cancelAnimationFrame(frame)
   view.removeEventListener('resize',refresh)
   view.removeEventListener('scroll',reposition)
   document.removeEventListener('focusin',refresh)
  }
 },[])
}
