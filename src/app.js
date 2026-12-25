import {load,reach,opened,fewest,plan} from './bench.js'
import {survey} from './sites.js'
import {trials} from './scenario.js'
import {route} from './route.js'
import {streetMap} from './map.js'

const $=id=>document.getElementById(id)
const area=$('area'),kind=$('kind'),range=$('range'),budget=$('budget'),find=$('find'),home=$('home')
const initial=+range.defaultValue
const types={pharmacy:['Pharmacy','✚'],food:['Food shop','F'],stop:['Stop','S']}
const number=n=>n.toLocaleString('en-US')
const homes=n=>number(n)+' home'+(n===1?'':'s')
const benches=n=>n===1?'bench':'benches'
const json=async url=>(await fetch(url)).json()
const updateMap=streetMap(document.querySelector('canvas'),inspect)
let data,g,model,worker,request=0,needs,networks,linkPairs
const shortcuts=$('links'), observations=new Map(), measurements=new Map()
function rebuild(){
  const excluded=[], seats=[...data.seats]
  for(const [u,reason] of observations){
    if(reason==='Existing seat')seats.push(u)
    else excluded.push(u)
  }
  const snapshot={...data,seats}
  networks=[false,true].map(sideSteps=>load(snapshot,{sideSteps,excluded}))
  $('review').hidden=!observations.size
  $('reviewText').textContent=Array.from(observations,([u,reason])=>street(u)+' — '+reason).join(' · ')
}
$('clear').onclick=()=>{
  observations.clear()
  rebuild()
  refresh()
  find.click()
}
shortcuts.onchange=()=>{
  refresh()
  comparison()
}
const street=u=>data.streets[data.street[u]]||'Unnamed street'
const xy=u=>data.xy.slice(u*2,u*2+2)
$('defaultRange').textContent=initial
for(const slider of [range,budget]){
  const unit=slider===range?' m':''
  slider.nextElementSibling.innerHTML='<span>'+slider.min+unit+'</span><span>'+slider.max+unit+'</span>'
  slider.oninput=()=>{
    const start=performance.now()
    refresh()
    const id=renderID
    // Map draw is queued in refresh. Wait one more frame for a paint opportunity.
    if(data&&slider===range)requestAnimationFrame(()=>requestAnimationFrame(()=>{
      if(id!==renderID||document.hidden)return
      const ms=Math.ceil(performance.now()-start)
      $('speed').textContent=range.value+' m update · '+ms+' ms to next frame after drawing · '+(ms<2000?'under':'at or above')+' 2 s target'
      $('speed').hidden=false
    }))
  }
}
let renderID=0
function cancel(){
  renderID++
  $('speed').hidden=true
  $('download').hidden=true
  worker?.terminate()
  worker=null
  find.textContent='Plan bench locations'
  find.disabled=!data
  $('plan').hidden=true
  $('sensitivity').hidden=true
}
async function loadArea(){
  const id=++request
  observations.clear()
  measurements.clear()
  $('review').hidden=true
  $('contrast').textContent=''
  data=model=null
  cancel()
  home.disabled=true
  home.replaceChildren()
  $('walk').textContent=''
  $('summary').textContent='Loading streets…'
  document.querySelector('canvas').style.visibility='hidden'
  try{
    const result=await json('data/'+area.value+'.json')
    if(id!==request)return
    data=result
    rebuild()
    linkPairs=new Set()
    for(let i=0;i<(data.links?.length||0);i+=3){
      const a=data.links[i],b=data.links[i+1]
      linkPairs.add(Math.min(a,b)*networks[0].n+Math.max(a,b))
    }
    home.add(new Option('Choose a home',-1))
    data.homes.forEach(([u],i)=>home.add(new Option((i+1)+' · '+street(u),i)))
    home.disabled=false
    document.querySelector('canvas').style.visibility=''
    refresh()
  }catch(error){
    if(id===request)$('summary').textContent='Could not load this area. Reload to try again.'
    console.error(error)
  }
}
function refresh(rows=null, sensitivity){
  if(!Array.isArray(rows))rows=null
  cancel()
  $('distance').value=range.value+' m'
  $('count').value=budget.value
  range.setAttribute('aria-valuetext',range.value+' metres')
  if(!data)return
  const k=kind.value, states=networks.map(graph=>reach(graph,k,+range.value))
  const base=states[Number(shortcuts.checked)]
  g=base.g
  $('contrast').textContent=number(opened(states[0]))+' homes on mapped paths · '+number(opened(states[1]))+' with shortcuts'
  const state=rows?reach(g,k,+range.value,rows.map(r=>r.at)):base
  const before=opened(base),after=opened(state),pct=n=>Math.round(n*100/g.total)+'%'
  const [title,glyph]=types[k]
  $('symbol').textContent=title
  document.querySelector('.place').textContent=glyph
  $('added').hidden=!rows?.length
  $('summary').innerHTML=rows?
    rows.length+' new '+benches(rows.length)+' would open <strong>'+number(after-before)+' more homes</strong>: '+pct(before)+' → '+pct(after)+'.':
    '<strong>'+number(before)+'</strong> of '+homes(g.total)+' can reach '+kind.selectedOptions[0].text+' <strong>('+pct(before)+')</strong>.'
  model={data,base,state,kind:k,glyph,rows:rows||[],highlight:-1}
  needs=null
  inspect(rows?-1:+home.value,false)
  if(rows)document.querySelector('[aria-label="Reset map"]').click()
  if(rows){
    list(rows)
    $('sensitivity').hidden=false
    $('sensitivity').textContent=rows.length?
      'Missing seats simulation · Add '+number(sensitivity.count)+' seats near the '+number(sensitivity.local)+' mapped in the study area. The same plan opens '+homes(sensitivity.gain)+' on average across '+sensitivity.trials+' simulations.':
      'No additional homes found. Try a different budget or walking range.'
  }
}
function inspect(index,focus=true){
  if(!model)return
  const {state,kind:k}=model
  home.value=index
  const walk=$('walk')
  walk.textContent=''
  Object.assign(model,{selected:index,walk:null,highlight:-1})
  document.querySelector('[aria-current]')?.removeAttribute('aria-current')
  if(index<0)return updateMap(model)
  const [u,x,y]=data.homes[index],path=route(state,k,u)
  model.walk=path
  if(path){
    const end=path.nodes.at(-1)
    const name=g.places.find(([type,v])=>type===k&&v===end)[2]||types[k][0]
    walk.textContent='Home → '+path.stretches.map(({metres},i)=>Math.round(metres)+' m → '+(i===path.stretches.length-1?name:'rest')).join(' → ')
    if(!path.stretches.length)walk.textContent='Already at '+name+'.'
    path.gaps=[]
    if(shortcuts.checked)for(let i=1;i<path.nodes.length;i++){
      const a=path.nodes[i-1],b=path.nodes[i]
      if(linkPairs.has(Math.min(a,b)*g.n+Math.max(a,b)))path.gaps.push([a,b])
    }
    if(path.gaps.length)walk.textContent+=' · Verify '+path.gaps.length+' inferred shortcut'+(path.gaps.length===1?'':'s')+' (purple dashes).'
  }else{
    needs??=fewest(state).need
    const n=needs[u]
    walk.textContent=n<0?'No connected walk to this destination.':'This home needs at least '+n+' more '+benches(n)+'.'
  }
  updateMap(model,(focus||path)?[[x,y],...(path?.nodes||[u]).map(xy)]:null)
}
home.onchange=()=>inspect(+home.value)
kind.onchange=()=>refresh()
area.onchange=loadArea
find.onclick=()=>{
  cancel()
  find.disabled=true
  const task=worker=new Worker(new URL('./worker.js',import.meta.url),{type:'module'})
  find.textContent='Planning…'
  task.onmessage=({data:message})=>{
    if(worker!==task)return
    if(message.rows)refresh(message.rows,message.sensitivity)
    else find.textContent='Planning '+message.progress+' / '+budget.value
  }
  task.onerror=()=>{cancel();find.textContent='Try planning again'}
  task.postMessage({g,kind:kind.value,range:+range.value,budget:+budget.value})
}
function list(rows){
  const ol=document.querySelector('ol')
  ol.replaceChildren()
  $('plan').hidden=!rows.length
  $('placement').textContent=data.siteWays?'These pins follow tagged pedestrian ways.':'Pins follow outer lines of parallel streets. A line could still be a traffic lane. The offsets below do not measure pavement width.'
  $('download').hidden=!rows.length&&!observations.size&&!measurements.size
  const header='number,street,latitude,longitude,homes opened,clear pavement width (m),slope (%),off road,obstructions,existing seat,review status,destination,range (m),inferred links,map evidence,nearest mapped seat (m),same street mapped seats within 100 m,same street observed seats within 100 m'
  let csv
  const csvRow=(at,index,opens,status)=>{
    const [x,y]=xy(at)
    const lat=(data.lat+y/10/110574).toFixed(7)
    const lon=(data.lon+x/10/(111320*Math.cos(data.lat*Math.PI/180))).toFixed(7)
    const safeName=street(at).replace(/^[=+@-]/,"'$&").replaceAll('"','""')
    const {basis,local,nearest}=survey(data,g,at)
    const {width='',slope='',count=''}=measurements.get(at)||{}
    if(csv)csv.push([index,'"'+safeName+'"',lat,lon,opens,width,slope,'','',status==='Existing seat'?'yes':'',status,kind.value,range.value,shortcuts.checked,'"'+basis.replaceAll('"','""')+'"',nearest,local,count].join(','))
    return {lat,lon,basis,local,nearest}
  }
  rows.forEach(({at,opens},i)=>{
    const [x,y]=xy(at)
    const {lat,lon,basis,local,nearest}=csvRow(at,i+1,opens,'Needs site check')
    const li=document.createElement('li'),button=document.createElement('button'),a=document.createElement('a')
    const next=rows.findIndex((r,j)=>j>i&&r.opens)
    button.textContent=(i+1)+'. '+street(at)+', '+(opens||next<0?'opens '+homes(opens):'needed for bench '+(next+1))
    button.onclick=()=>{
      inspect(-1)
      button.setAttribute('aria-current','true')
      model.highlight=i
      updateMap(model,[[x,y]])
      document.querySelector('canvas').scrollIntoView({block:'center'})
    }
    a.href='https://www.openstreetmap.org/?mlat='+lat+'&mlon='+lon+'#map=19/'+lat+'/'+lon
    a.target='_blank'
    a.rel='noopener'
    a.textContent='Check on the map'
    const review=document.createElement('select')
    review.setAttribute('aria-label','Record finding for survey area '+(i+1)+' and re-plan')
    review.add(new Option('Record finding…',''))
    for(const reason of ['Existing seat','Too narrow','Steep slope','No space off road','Blocked access','Other exclusion'])
      review.add(new Option(reason,reason))
    review.onchange=()=>{
      if(!review.value)return
      observations.set(at,review.value)
      rebuild()
      refresh()
      find.click()
    }
    const detail=document.createElement('details'),summary=document.createElement('summary')
    summary.textContent=basis+' · Site measurements'
    const note=document.createElement('p')
    note.textContent='Nearest mapped seat · '+nearest+' m. Same street label within a 100 m radius · '+local+' mapped. Count both sides on foot.'
    const fields=document.createElement('div')
    fields.className='measure'
    for(const [key,title] of [['count','Seats counted'],['width','Clear width (m)'],['slope','Slope (%)']]){
      const label=document.createElement('label'),input=document.createElement('input')
      label.textContent=title
      input.type='number'
      input.min='0'
      input.step=key==='count'?'1':'any'
      input.value=measurements.get(at)?.[key]||''
      input.oninput=()=>{
        const values=measurements.get(at)||{}
        values[key]=input.validity.valid?input.value:''
        measurements.set(at,values)
        if(!input.validity.valid)input.reportValidity()
      }
      label.append(input)
      fields.append(label)
    }
    detail.append(summary,note,fields)
    li.append(button,a,review,detail)
    ol.append(li)
  })
  $('download').onclick=()=>{
    csv=[header]
    rows.forEach(({at,opens},i)=>csvRow(at,i+1,opens,'Needs site check'))
    for(const [u,reason] of observations)csvRow(u,'','',reason)
    for(const u of measurements.keys())if(!observations.has(u)&&!rows.some(r=>r.at===u))csvRow(u,'','','Previous survey point')
    const a=document.createElement('a')
    a.download=area.value+'-benches.csv'
    a.href=URL.createObjectURL(new Blob([csv.join('\r\n')],{type:'text/csv;charset=utf-8'}))
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
}
async function comparison(){
  const inferred=shortcuts.checked
  const {budget,totals,rows}=await json(inferred?'results/inferred.json':'results/real.json')
  if(inferred!==shortcuts.checked)return
  const cases=rows.filter(r=>r.range===initial)
  $('caption').textContent='Benchmark '+(inferred?'with inferred shortcuts':'on mapped paths only')+'. Each distance adds up '+cases.length+' separate plans with a budget of '+budget+' benches each. A building may count for multiple destinations. The benchmark ignores local observations. Best simple is the highest total for random, evenly spaced, longest gap or busiest street placement.'
  const max=Math.max(...totals.map(r=>r.tool))
  const chart=document.createElement('div')
  for(const r of totals){
    const bars=[['Next Bench',r.tool],['Careful',r.careful],['Best simple',Math.max(r.random,r.even,r.longestGap,r.busiest)]]
    chart.innerHTML+='<b>'+r.range+' m</b><div class="group">'+bars.map(([title,n])=>'<div class="bar">'+title+'<div style="width:'+100*n/max+'%"></div>'+number(n)+'</div>').join('')+'</div>'
  }
  const table=document.createElement('table')
  table.innerHTML='<thead><tr><th>At '+initial+' m</th><th>Before</th><th>After</th><th>Gain</th><th>Gain with<br>extra seats</th></tr></thead><tbody>'+cases.map(r=>'<tr><td>'+area.querySelector('[value='+r.area+']').text+' · '+types[r.kind][0]+'</td><td>'+r.beforePercent+'%</td><td>'+r.afterPercent+'%</td><td>'+number(r.tool)+'</td><td>'+number(r.ifQuarterMoreSeatsExist)+'</td></tr>').join('')+'</tbody>'
  table.setAttribute('aria-label','Gain in homes with mapped seats and with extra local seats over '+trials+' simulations')
  $('results').replaceChildren(chart,table)
}
function puzzle(){
  const side=5,limit=3,block=initial/2,grid=$('grid')
  const town={xy:[],edges:[],places:[['food',0]],seats:[],homes:[]}
  let picks=[],comparison=''
  for(let i=0;i<side*side;i++){
    town.xy.push(i%side,Math.floor(i/side))
    if(i)town.homes.push([i])
    if(i%side)town.edges.push(i-1,i,block*10)
    if(i>=side)town.edges.push(i-side,i,block*10)
    const button=document.createElement('button')
    button.disabled=!i
    button.onclick=()=>{
      if(comparison){picks=[];comparison=''}
      if(picks.includes(i))picks=picks.filter(u=>u!==i)
      else if(picks.length<limit)picks.push(i)
      render()
    }
    grid.append(button)
  }
  const graph=load(town),start=opened(reach(graph,'food',initial))
  $('rules').textContent='Sample grid. Place '+limit+' benches to help more homes reach the shop. Each block is '+block+' m. Walk up to '+initial+' m between rests. Filled squares can reach the shop. Select a bench again to remove it.'
  function render(){
    const state=reach(graph,'food',initial,picks)
    Array.from(grid.children).forEach((b,i)=>{
      const seat=picks.includes(i),open=state.left[i]>=0
      b.textContent=!i?'Shop':seat?'B':open?'■':'□'
      b.className=open?'open':''
      b.setAttribute('aria-pressed',seat)
      b.setAttribute('aria-label',i?'Home '+i+(open?', reachable':', out of reach')+(seat?', bench':''):'Shop')
    })
    $('score').textContent=comparison||picks.length+' of '+limit+' benches placed. '+homes(opened(state)-start)+' opened.'
    $('best').disabled=!!comparison
  }
  $('best').onclick=()=>{
    const result=plan(graph,'food',initial,limit)
    comparison='You opened '+homes(opened(reach(graph,'food',initial,picks))-start)+'. Next Bench opens '+homes(result.total-start)+' with the layout shown.'
    picks=result.picks
    render()
  }
  $('reset').onclick=()=>{comparison='';picks=[];render()}
  render()
}
refresh()
loadArea().then(async()=>{
  if(data&&document.location?.search==='?tour=1'){
    const {tour}=await import('./tour.js')
    tour()
  }
})
comparison()
puzzle()
