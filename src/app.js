import {load,reach,opened,fewest,plan} from './bench.js'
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
let data,g,model,worker,request=0,needs
const street=u=>data.streets[data.street[u]]||'Unnamed street'
const xy=u=>data.xy.slice(u*2,u*2+2)
$('defaultRange').textContent=initial
for(const slider of [range,budget]){
  const unit=slider===range?' m':''
  slider.nextElementSibling.innerHTML='<span>'+slider.min+unit+'</span><span>'+slider.max+unit+'</span>'
  slider.oninput=refresh
}
function cancel(){
  worker?.terminate()
  worker=null
  find.textContent='Find the best spots'
  find.disabled=!data
  $('plan').hidden=true
}
async function loadArea(){
  const id=++request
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
    g=load(data)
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
function refresh(rows=null){
  if(!Array.isArray(rows))rows=null
  cancel()
  $('distance').value=range.value+' m'
  $('count').value=budget.value
  range.setAttribute('aria-valuetext',range.value+' metres')
  if(!data)return
  const k=kind.value,base=reach(g,k,+range.value)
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
  inspect(rows?+home.value:-1,false)
  if(rows)list(rows)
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
    if(message.rows)refresh(message.rows)
    else find.textContent='Planning '+message.progress+' / '+budget.value
  }
  task.onerror=()=>{cancel();find.textContent='Try planning again'}
  task.postMessage({g,kind:kind.value,range:+range.value,budget:+budget.value})
}
function list(rows){
  const ol=document.querySelector('ol')
  ol.replaceChildren()
  $('plan').hidden=!rows.length
  const csv=['number,street,latitude,longitude,homes opened']
  rows.forEach(({at,opens},i)=>{
    const [x,y]=xy(at)
    const lat=(data.lat+y/10/110574).toFixed(7)
    const lon=(data.lon+x/10/(111320*Math.cos(data.lat*Math.PI/180))).toFixed(7)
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
    li.append(button,a)
    ol.append(li)
    csv.push([i+1,'"'+street(at).replaceAll('"','""')+'"',lat,lon,opens].join(','))
  })
  $('download').onclick=()=>{
    const a=document.createElement('a')
    a.download=area.value+'-benches.csv'
    a.href=URL.createObjectURL(new Blob([csv.join('\r\n')],{type:'text/csv;charset=utf-8'}))
    a.click()
    setTimeout(()=>URL.revokeObjectURL(a.href),1000)
  }
}
async function comparison(){
  const {budget,totals,rows}=await json('results/real.json')
  const cases=rows.filter(r=>r.range===initial)
  $('caption').textContent='Homes opened by '+budget+' benches across '+cases.length+' cases. The best simple rule is the highest total among random, evenly spaced, longest gap and busiest street placements.'
  const max=Math.max(...totals.map(r=>r.tool))
  const chart=document.createElement('div')
  for(const r of totals){
    const bars=[['Next Bench',r.tool],['Careful',r.careful],['Best simple',Math.max(r.random,r.even,r.longestGap,r.busiest)]]
    chart.innerHTML+='<b>'+r.range+' m</b><div class="group">'+bars.map(([title,n])=>'<div class="bar">'+title+'<div style="width:'+100*n/max+'%"></div>'+number(n)+'</div>').join('')+'</div>'
  }
  const table=document.createElement('table')
  table.innerHTML='<thead><tr><th>At '+initial+' m</th><th>Before</th><th>After</th></tr></thead><tbody>'+cases.map(r=>'<tr><td>'+area.querySelector('[value='+r.area+']').text+' · '+types[r.kind][0]+'</td><td>'+r.beforePercent+'%</td><td>'+r.afterPercent+'%</td></tr>').join('')+'</tbody>'
  $('results').append(chart,table)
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
  $('rules').textContent='Place '+limit+' benches to help more homes reach the shop. Each block is '+block+' m. Walk up to '+initial+' m between rests. Filled squares can reach the shop. Select a bench again to remove it.'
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
loadArea()
comparison()
puzzle()
