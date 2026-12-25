// The tour operates the actual page, including its worker and canvas.
export function tour(){
  const el=id=>document.getElementById(id)
  const voice=el('voice'),play=el('play'),guide=el('guide')
  const show=(target,focus=target)=>{
    document.querySelector('.guided')?.classList.remove('guided')
    focus.classList.add('guided')
    target.scrollIntoView({block:'center',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  const change=(id,value,event='change')=>{
    const input=el(id)
    input.value=value
    input.dispatchEvent(new Event(event,{bubbles:true}))
  }
  const map=document.querySelector('canvas')
  const home=()=>{change('home',185);show(map,el('home'))}
  const steps=[
    ()=>show(map,el('summary')),
    home,
    ()=>{change('range',200,'input');show(map,el('range'))},
    ()=>{change('range',100,'input');change('home',-1);document.querySelector('[aria-label="Reset map"]').click();show(map,el('range'))},
    ()=>{el('find').click();show(map,el('find'))},
    home,
    ()=>show(el('plan').querySelector('li')),
    ()=>{const details=document.querySelector('#plan details');details.open=true;show(details)},
    ()=>show(el('sensitivity')),
    ()=>show(el('plan').querySelector('li'),el('plan').querySelector('select'))
  ]
  let index=-1
  guide.hidden=false
  el('tour').hidden=true
  el('line').textContent='Follow one walk in Vienna. The tour changes the map and runs the planner.'
  const stop=()=>{
    voice.pause()
    guide.hidden=true
    el('tour').hidden=false
    document.querySelector('.guided')?.classList.remove('guided')
    voice.ontimeupdate=null
    history.replaceState(null,'',location.pathname)
  }
  el('stop').onclick=stop
  voice.onended=stop
  voice.onpause=()=>play.textContent='Resume'
  voice.onplay=()=>play.textContent='Pause'
  play.disabled=true
  play.onclick=()=>voice.paused?voice.play().catch(()=>{el('line').textContent='Audio unavailable. Exit the tour to use the map.'}):voice.pause()
  // Stop before manual changes so a recorded example never describes another place.
  for(const event of ['input','click','pointerdown'])document.querySelector('main').addEventListener(event,e=>{
    if(!guide.hidden&&e.isTrusted)stop()
  })
  fetch('docs/tour.vtt').then(r=>r.text()).then(text=>{
    const captions=text.trim().split('\n\n').slice(1).map(c=>c.split('\n')[1])
    play.disabled=false
    voice.ontimeupdate=()=>{
      const next=Math.min(steps.length-1,Math.floor(voice.currentTime/9))
      if(next<=index)return
      if(next>=5&&el('plan').hidden){
        voice.pause()
        el('line').textContent='Wait for the plan, then resume.'
        return
      }
      while(index<next)steps[++index]()
      el('line').textContent=captions[index]
    }
  }).catch(()=>el('line').textContent='Tour unavailable. Exit to use the map.')
}
