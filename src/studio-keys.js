import './studio-keys.css'

const directions = {
  w:['track',-1,'previous track'], a:['step',-1,'previous step'], s:['track',1,'next track'], d:['step',1,'next step'],
  i:['movement',-1,'previous movement'], j:['bar',-1,'previous bar'], k:['movement',1,'next movement'], l:['bar',1,'next bar']
}

function install() {
  const desk = document.getElementById('desk')
  if (!desk) return
  let lastIndex = 0
  const padSelector = '.pads button[data-step]'
  const inDialog = () => !!document.querySelector('dialog[open],[aria-modal="true"]:not([hidden])')
  function move(key, source) {
    const grid = desk.querySelector('.pads')
    if (!matchMedia('(hover: hover) and (pointer: fine)').matches || !grid || !grid.getClientRects().length || desk.closest('[inert],[hidden],[aria-busy="true"]') || inDialog()) return false
    const pads = [...grid.querySelectorAll('button[data-step]')]
    if (!pads.length || pads.every(button=>button.disabled)) return false
    const index = source?.matches(padSelector) ? pads.indexOf(source) : Math.min(lastIndex,pads.length-1)
    const [kind,delta] = directions[key]
    const clamp=(n,max)=>Math.max(0,Math.min(n,max))
    let step=index
    if(kind==='step') step=clamp(index+delta,pads.length-1)
    else if(kind==='movement') {
      const choices=[...desk.querySelectorAll('aside button[data-action="section"],aside button[id^="section-"]')]
      const current=choices.findIndex(b=>b.getAttribute('aria-pressed')==='true')
      if(current<0) return false
      choices[clamp(current+delta,choices.length-1)].click()
    } else {
      const select=desk.querySelector('#'+kind)
      if(!select || select.disabled) return false
      select.selectedIndex=clamp(select.selectedIndex+delta,select.options.length-1)
      select.dispatchEvent(new Event('change',{bubbles:true}))
    }
    desk.querySelector('#pad-'+step)?.focus()
    return true
  }
  desk.addEventListener('focusin', event => {
    if (event.target.matches(padSelector)) lastIndex = Number(event.target.dataset.step)
  })
  desk.addEventListener('keydown', event => {
    if (event.target !== document.activeElement || !event.target.matches(padSelector)) return
    if (event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.target.closest('input,select,textarea,[contenteditable]:not([contenteditable=false]),[role=textbox],form')) return
    const key=event.key.toLowerCase()
    if (Object.hasOwn(directions,key) && move(key,event.target)) event.preventDefault()
  })
  function mount() {
    const grid=desk.querySelector('.pads')
    if (!grid || desk.querySelector('#studio-keys') || !grid.querySelector('button:not(:disabled)')) return
    const strip=document.createElement('section')
    strip.id='studio-keys'
    strip.setAttribute('aria-label','Beat pad keyboard navigation')
    const text=document.createElement('p')
    text.innerHTML='<strong>Pad keys</strong><span>W/S track · A/D step · I/K movement · J/L bar. Space toggles the focused pad.</span>'
    strip.append(text)
    for(const keys of [['w','a','s','d'],['i','j','k','l']]) {
      const group=document.createElement('div')
      group.className='studio-keyset'
      for (const [index,key] of keys.entries()) {
        const button=document.createElement('button')
        button.type='button'; button.dataset.studioKey=key
        button.textContent=key.toUpperCase()
        button.setAttribute('aria-label',key.toUpperCase()+': '+directions[key][2])
        button.title=directions[key][2]
        if (index===0) button.className='key-top'
        button.addEventListener('click',()=>move(key,null))
        group.append(button)
      }
      strip.append(group)
    }
    grid.after(strip)
  }
  mount()
  new MutationObserver(mount).observe(desk,{childList:true})
}
if (document.readyState==='loading') document.addEventListener('DOMContentLoaded',install,{once:true})
else queueMicrotask(install)
