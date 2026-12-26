import {icon} from './icons'
import {names,count,type Item} from '../game/store'
import {type Container,type Drop} from '../game/pack'

export function grid(pack:Container,selected?:Item,chest=false){
  const title=pack.id==='bag'?'随身物资':pack.id==='home'?'家庭储物':'营地储物'
  return `<div class="subline cargo-label">${title}<b>${count(pack.bag)} / ${pack.cap} 件</b></div>
    <div class="cargo ${chest?'compact':''}">${pack.slots.map((cell,i)=>{
      const attrs=`data-cell="${i}" data-grid="${pack.id}"`
      if(!cell)return `<span class="pocket" ${attrs}><small>${i+1}</small></span>`
      const {item,n}=cell
      const op=chest?(pack.id==='bag'?'give-':'take-'):'select-'
      return `<button class="pocket tile ${item===selected?'picked':''}" ${attrs}
        aria-label="${names[item]} × ${n}" title="${names[item]} × ${n}" data-op="${op+item}">
        ${icon(item,chest?34:42)}<span>${names[item]}</span><b>${n}</b></button>`
    }).join('')}</div>`
}
export function instructions(chest=false){
  return `<div class="cargo-tools"><span>拖动交换或合并 · ${chest?'轻点转移 1 件':'按住 Shift 拆分'}</span>
    <button data-half aria-pressed="false">拆半</button><button data-op="tidy">整理</button></div>`
}
export function bindGrid(panel:HTMLDialogElement,move:(d:Drop)=>void){
  let drag:{id:number,x:number,y:number,slot:HTMLElement,ghost?:HTMLElement,over?:HTMLElement,half:boolean}|undefined
  let swallow=false
  panel.addEventListener('click',e=>{
    if(swallow){e.stopImmediatePropagation();e.preventDefault();swallow=false;return}
    const toggle=(e.target as Element).closest('[data-half]')
    if(toggle)toggle.setAttribute('aria-pressed',String(toggle.getAttribute('aria-pressed')!=='true'))
  },true)
  const cell=(e:PointerEvent)=>document.elementFromPoint(e.clientX,e.clientY)?.closest<HTMLElement>('[data-cell]')??undefined
  panel.addEventListener('pointerdown',e=>{
    swallow=false
    if(drag||e.button!==0)return
    const slot=cell(e)
    if(!slot?.matches('button'))return
    drag={id:e.pointerId,slot,x:e.clientX,y:e.clientY,half:e.shiftKey||!!panel.querySelector('[data-half][aria-pressed=true]')}
    slot.setPointerCapture(e.pointerId)
  })
  panel.addEventListener('pointermove',e=>{
    if(!drag||drag.id!==e.pointerId)return
    if(!drag.ghost){
      if(Math.hypot(drag.x-e.clientX,drag.y-e.clientY)<6)return
      const ghost=drag.ghost=drag.slot.cloneNode(true) as HTMLElement
      ghost.classList.add('lifted');ghost.removeAttribute('data-cell')
      if(drag.half){
        const n=ghost.querySelector('b')!
        n.textContent=String(Math.ceil(Number(n.textContent)/2))
      }
      panel.appendChild(ghost)
      drag.slot.classList.add('origin')
    }
    drag.ghost.style.transform='translate('+(e.clientX-34)+'px,'+(e.clientY-35)+'px) rotate(5deg)'
    drag.over?.classList.remove('drop-target')
    drag.over=cell(e)
    drag.over?.classList.add('drop-target')
  })
  function end(e?:PointerEvent){
    if(!drag||e&&e.pointerId!==drag.id)return
    const {slot,over,ghost,half}=drag
    drag=undefined
    slot.classList.remove('origin')
    over?.classList.remove('drop-target')
    if(!ghost)return
    ghost.remove()
    swallow=true
    window.setTimeout(()=>{swallow=false},0)
    const target=e?.type==='pointerup'?cell(e):undefined
    if(target&&target!==slot)move({src:slot.dataset.grid!,dst:target.dataset.grid!,
      from:Number(slot.dataset.cell),to:Number(target.dataset.cell),half})
  }
  for(const ev of ['pointerup','pointercancel','lostpointercapture'] as const)panel.addEventListener(ev,end)
  panel.addEventListener('close',()=>end())
  window.addEventListener('blur',()=>end())
}
