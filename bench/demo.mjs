// Render captioned views from the same canvas code and datasets as the app.
import {createCanvas,Path2D} from '@napi-rs/canvas'
import {JSDOM} from 'jsdom'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
import {Worker as Thread} from 'node:worker_threads'
import {streetMap} from '../src/map.js'
import {load,reach,opened,inOrder} from '../src/bench.js'
import {route} from '../src/route.js'

const read=path=>JSON.parse(readFileSync(path))
const data=read('data/vienna.json')
const benchmark=read('results/real.json')
const cases=benchmark.rows.filter(r=>r.range===100)
const row=cases.find(r=>r.area==='vienna'&&r.kind==='pharmacy')
const inferred=read('results/inferred.json').rows.find(r=>r.range===100&&r.area===row.area&&r.kind===row.kind)
const totals=benchmark.totals.find(r=>r.range===row.range)
const g=load(data,{sideSteps:false})
const base=reach(g,row.kind,row.range)
const after=reach(g,row.kind,row.range,row.picks)
const rows=inOrder(g,row.kind,row.range,row.picks)
const model={data,base,state:base,kind:row.kind,glyph:'+',rows:[],highlight:-1,selected:-1}
const {window}=new JSDOM(readFileSync('index.html','utf8'))
const {document}=window
const canvas=document.querySelector('canvas')
const map=createCanvas(740,720)
const frames=[]
Object.defineProperties(canvas,{clientWidth:{get:()=>map.width},clientHeight:{get:()=>map.height}})
canvas.getContext=()=>map.getContext('2d')
Object.assign(globalThis,{document,devicePixelRatio:1,Path2D,ResizeObserver:class {observe(){}},requestAnimationFrame:fn=>frames.push(fn)})
const update=streetMap(canvas,()=>{})
const draw=(state,focus)=>{
  const ctx=map.getContext('2d')
  ctx.setLineDash([])
  ctx.fillStyle='#f3f2ea'
  ctx.fillRect(0,0,map.width,map.height)
  update(state,focus)
  while(frames.length)frames.shift()()
}
const coord=u=>data.xy.slice(2*u,2*u+2)
const screen=createCanvas(1280,720)
const ctx=screen.getContext('2d')
const ink='#15372f',green='#006e4b',orange='#ff994e',paper='#faf9f2'
const format=n=>n.toLocaleString('en-US')
let index=0
const temp='node_modules/.frames'
mkdirSync(temp,{recursive:true})
function write(str,x,y,size,color=ink,weight=500,maxWidth=460){
  ctx.fillStyle=color
  ctx.font=weight+' '+size+'px "Avenir Next", Arial, sans-serif'
  ctx.fillText(str,x,y,maxWidth)
}
function block(str,x,y,size,width=450){
  ctx.font='500 '+size+'px "Avenir Next", Arial, sans-serif'
  let line=''
  for(const word of str.split(' ')){
    if(ctx.measureText(line+' '+word).width>width){
      write(line,x,y,size)
      y+=size*1.35
      line=''
    }
    line+=(line?' ':'')+word
  }
  write(line,x,y,size)
  return y+size*1.35
}
function slide(title,metric,description,note,file,content){
  ctx.fillStyle=paper
  ctx.fillRect(0,0,1280,720)
  ctx.fillStyle=orange
  ctx.fillRect(42,43,50,9)
  ctx.fillRect(42,56,50,9)
  ctx.fillStyle=ink
  ctx.fillRect(46,65,5,10)
  ctx.fillRect(83,65,5,10)
  write('Next Bench',108,72,36,ink,700)
  write(title,42,165,26,green,700)
  write(metric,42,244,59,ink,700)
  block(description,42,314,29)
  ctx.fillStyle=orange
  ctx.fillRect(42,516,64,5)
  block(note,42,571,23)
  write('ACCESSIBILITY    /    URBANFORGE',42,683,16,green,700)
  if(content)content()
  else{
    ctx.drawImage(map,540,0)
    ctx.fillStyle=paper
    ctx.fillRect(979,685,301,35)
    write('© OpenStreetMap contributors',992,709,18,ink,500,280)
  }
  write(String(++index).padStart(2,'0'),466,684,20,ink,700)
  writeFileSync(temp+'/'+index+'.png',screen.toBuffer('image/png'))
  if(file)writeFileSync('docs/'+file+'.jpg',screen.toBuffer('image/jpeg',93))
}
const timings={}
for(const distance of [50,100,200,300]){
  const start=performance.now()
  const state=reach(g,row.kind,distance)
  draw({...model,base:state,state})
  timings[distance+' m']=+(performance.now()-start).toFixed(1)
}
writeFileSync('results/speed.json',JSON.stringify({
  note:'One sample per range, Vienna pharmacy on mapped paths. Milliseconds for reach plus CPU map drawing in bench/demo.mjs. Excludes DOM updates, comparison graph and browser painting. For an in-browser measurement, move the range slider in the app.',
  newDistance:timings
},null,2)+'\n')
draw(model)
slide('VIENNA   /   PHARMACIES',row.range+' m per stretch',
  'If you need a seat every '+row.range+' metres, which homes still have a walk to a pharmacy?',
  'Green squares can reach a pharmacy. Hollow squares are out of reach. Dark dots are mapped seats.')
const selected=data.homes.findIndex(([u])=>{
  if(base.left[u]>=0||after.left[u]<0)return false
  const walk=route(after,row.kind,u)
  return walk.stretches.length===3 && reach(g,row.kind,200).left[u]>=0
})
const [u,x,y]=data.homes[selected]
const walk=route(after,row.kind,u)
walk.gaps=[]
const focus=[[x,y],...walk.nodes.map(coord)]
draw({...model,selected},focus)
slide('HOME '+(selected+1)+'   /   '+row.range+' M','Out of reach',
  'This home has no qualifying walk along mapped paths. The gap between rests is too long.',
  format(row.before)+' of '+format(row.homes)+' residential buildings have a route. Building counts are a proxy for homes.')
const longer=reach(g,row.kind,200)
const longerWalk=route(longer,row.kind,u)
longerWalk.gaps=[]
draw({...model,base:longer,state:longer,selected,walk:longerWalk},[[x,y],...longerWalk.nodes.map(coord)])
slide('SAME HOME   /   200 M','A walk appears',
  'Change the range to 200 metres. The same streets and seats now connect this home to a pharmacy.',
  format(opened(longer))+' buildings have a route at this range. The dashed line connects the home to its street point.')
const alt=reach(load(data,{sideSteps:true}),row.kind,row.range)
document.querySelector('[aria-label="Reset map"]').click()
draw({...model,state:alt,base:alt})
slide('BACK TO '+row.range+' M   /   SHORTCUTS',row.before+' or '+inferred.before+'?',
  'Allowing gaps up to 15 metres between nearby paths raises the baseline from '+row.before+' to '+inferred.before+' buildings.',
  'Walls or railings may block these shortcuts. Switch them off for the rest of this example.')
const planned={...model,state:after,rows}
draw(planned)
slide('MAPPED PATHS   /   '+rows.length+' BENCHES','+'+row.tool+' homes',
  'The planner tests individual sites and chains of benches. Orange diamonds mark homes that gain a route.',
  'Modelled reach rises from '+row.beforePercent+'% to '+row.afterPercent+'%. Numbered circles mark areas to survey.','plan')
draw({...planned,walk,selected},focus)
slide('HOME '+(selected+1)+'   /   WITH THE PLAN','Rest by rest',
  'Follow the dark line. Each stretch is within the '+row.range+' metre limit. White circles show where to rest.',
  'Home → '+walk.stretches.map(s=>s.metres+' m').join(' → rest → ')+' → pharmacy.','home')
function panel(heading){
  ctx.fillStyle='#e2efe5'
  ctx.fillRect(540,0,740,720)
  write(heading,579,74,32,ink,700,650)
}
slide('SITE REVIEW','Check on foot',
  'Find a level space off the road. Measure the clear pavement width. Look for obstacles and existing seats.',
  'Record a finding to update the plan, or take the survey CSV into the field.','list',()=>{
    panel('Vienna   /   Street survey list')
    rows.forEach(({at,opens},i)=>{
      write((i+1)+'.',580,140+i*54,24,green,700)
      write(data.streets[data.street[at]]||'Unnamed street',628,140+i*54,23,ink,500,430)
      write('+'+opens+' homes',1080,140+i*54,23,green,700,160)
    })
    write('© OpenStreetMap contributors',978,700,17,ink)
  })
slide('COMPARISON   /   '+row.range+' M',totals.timesCareful+'× the gain',
  'The careful planner places each bench near unserved homes in a straight line. Next Bench counts gains along paths.',
  'Each total sums '+cases.length+' separate '+benchmark.budget+'-bench plans. A building can count again for another destination.','compare',()=>{
    panel('Additional reachable buildings')
    ;[['Next Bench',totals.tool,green],['Single benches only',totals.oneAtATime,'#558675'],['Careful planner',totals.careful,'#c35a18']].forEach(([name,value,color],i)=>{
      write(name,584,185+155*i,27,ink,700)
      write(format(value),1110,185+155*i,30,ink,700)
      ctx.fillStyle=color
      ctx.fillRect(584,212+155*i,625*value/totals.tool,42)
    })
    write('Mapped paths only   /   '+cases.length+' scenarios',584,650,23,green,600)
  })
draw(planned)
slide('SIMULATED MISSING SEATS','+'+row.ifQuarterMoreSeatsExist+' homes',
  'Suppose there are 25% more seats than mapped. The same plan gains '+row.ifQuarterMoreSeatsExist+' homes on average instead of '+row.tool+'.',
  'This check adds seats near mapped seats in the study area. The actual number of missing seats is unknown.')
draw({...planned,highlight:0},[coord(rows[0].at)])
slide('NEXT STEP','Walk the route',
  'Start with a suggested area. Take the route with residents and a street team before deciding where to install a seat.',
  'No site has been verified. The tool has yet to be tested with older or disabled residents.')
map.width=390
map.height=540
document.querySelector('[aria-label="Reset map"]').click()
draw(planned)
const portrait=createCanvas(map.width,map.height+140)
const phone=portrait.getContext('2d')
phone.fillStyle=paper
phone.fillRect(0,0,portrait.width,portrait.height)
phone.fillStyle=ink
phone.font='bold 25px Arial'
phone.fillText('Next Bench   /   Vienna',16,38)
phone.font='17px Arial'
phone.fillText('Pharmacy · '+row.range+' m · Mapped paths',16,70)
phone.fillText(rows.length+' benches open '+row.tool+' more homes',16,98)
phone.drawImage(map,0,112)
phone.font='15px Arial'
phone.fillText('© OpenStreetMap contributors',16,672)
writeFileSync('docs/mobile.jpg',portrait.toBuffer('image/jpeg',94))
// Record the live application canvas and DOM values during the tour.
// jsdom has no page compositor, so the controls are typeset alongside the canvas.
map.width=740
map.height=720
const flight=[]
const controls=new JSDOM(readFileSync('index.html','utf8'),{pretendToBeVisual:true}).window
const page=controls.document, get=id=>page.getElementById(id)
const live=page.querySelector('canvas')
Object.defineProperties(live,{clientWidth:{value:740},clientHeight:{value:720}})
live.getContext=()=>map.getContext('2d')
controls.HTMLElement.prototype.scrollIntoView=()=>{}
class Worker{
  constructor(url){
    const thread=this.thread=new Thread(`
      const {parentPort}=require('node:worker_threads')
      globalThis.self=globalThis
      globalThis.postMessage=data=>parentPort.postMessage(data)
      import(${JSON.stringify(url.href)}).then(()=>{
        parentPort.on('message',data=>self.onmessage({data}))
      })
    `,{eval:true})
    thread.on('message',data=>this.onmessage({data}))
  }
  postMessage(data){this.thread.postMessage(data)}
  terminate(){this.thread.terminate()}
}
Object.assign(globalThis,{document:page,Worker,Option:controls.Option,Event:controls.Event,
  matchMedia:()=>({matches:true}),fetch:async path=>({json:async()=>read(path),text:async()=>readFileSync(path,'utf8')})})
await import('../src/app.js')
const {tour}=await import('../src/tour.js')
tour()
const wait=async check=>{
  for(let i=0;i<1000;i++){
    if(check())return
    await new Promise(resolve=>setTimeout(resolve,20))
  }
  throw Error('Timed out waiting for '+check)
}
await wait(()=>!get('find').disabled&&!get('play').disabled)
function capture(duration,scene){
  const surface=map.getContext('2d')
  surface.fillStyle='#f3f2ea'
  surface.fillRect(0,0,map.width,map.height)
  while(frames.length)frames.shift()()
  ctx.fillStyle=paper
  ctx.fillRect(0,0,1280,720)
  ctx.drawImage(map,540,0)
  ctx.fillStyle=paper
  ctx.fillRect(979,685,301,35)
  write('© OpenStreetMap contributors',992,709,18,ink,500,280)
  write('Next Bench',36,61,39,green,700)
  write('VIENNA   /   PHARMACIES',36,107,21,green,700)
  const caption=get('line').textContent
  block(caption,36,159,26,454)
  const slider=get('range')
  write('Distance between rests',36,330,22,ink,600)
  write(get('distance').value,392,330,24,green,700)
  ctx.fillStyle='#cdded5'
  ctx.fillRect(36,360,447,9)
  const progress=447*(+slider.value-slider.min)/(slider.max-slider.min)
  ctx.fillStyle=green
  ctx.fillRect(36,360,progress,9)
  ctx.beginPath()
  ctx.arc(36+progress,364,13,0,Math.PI*2)
  ctx.fill()
  block(get('summary').textContent,36,418,26,450)
  const detail=scene===8?get('sensitivity').textContent:
    scene===7?page.querySelector('#plan details p').textContent:
    get('walk').textContent||get('count').value+' new benches   ·   '+get('find').textContent
  block(detail,36,522,22,452)
  write('APP CANVAS   /   REFORMATTED CONTROLS',36,687,15,green,700)
  if(scene===6){
    panel(page.querySelector('#plan h2').textContent)
    page.querySelectorAll('#plan li button').forEach((b,i)=>write(b.textContent,580,137+53*i,23,ink,600,640))
    write('© OpenStreetMap contributors',966,691,17,ink)
  }
  if(scene===7){
    ctx.fillStyle=paper
    ctx.fillRect(561,25,695,115)
    block(page.querySelector('#plan summary').textContent,580,71,22,640)
  }
  const file='live-'+flight.length+'.png'
  writeFileSync(temp+'/'+file,screen.toBuffer('image/png'))
  flight.push('file '+file+'\nduration '+duration)
}
for(let i=0;i<10;i++){
  if(i===2||i===3){
    get('line').textContent=readFileSync('docs/tour.vtt','utf8').split('\n\n')[i+1].split('\n')[1]
    for(let j=1;j<=9;j++){
      get('range').value=i===2?100+j*10:200-j*10
      get('range').dispatchEvent(new controls.Event('input'))
      capture(.12,i)
    }
  }
  get('voice').currentTime=i*9+.02
  get('voice').ontimeupdate()
  if(i===4){
    page.querySelector('[aria-label="Reset map"]').click()
    capture(.64,i)
    await wait(()=>!get('find').disabled)
    if(!get('summary').textContent.includes(row.tool+' more'))throw Error('Walkthrough plan changed')
  }
  if(i===5&&!get('walk').textContent.includes('rest'))throw Error('Walkthrough route changed')
  if(i===7)page.querySelector('#plan li button').click()
  if(i===8)page.querySelector('[aria-label="Reset map"]').click()
  if(i===9)page.querySelectorAll('#plan li button')[1].click()
  // Ensure a fresh canvas even on steps that only scroll.
  live.onkeydown({key:'+',preventDefault(){}})
  live.onkeydown({key:'-',preventDefault(){}})
  capture(i===4?8.36:i===2||i===3?7.92:9,i)
}
controls.close()
writeFileSync(temp+'/frames.txt',flight.join('\n')+'\n'+flight.at(-1).split('\n')[0]+'\n')
execFileSync('ffmpeg',['-loglevel','error','-y','-f','concat','-safe','0','-i',temp+'/frames.txt',
  '-i','docs/tour.m4a','-i','docs/tour.vtt','-map','0:v','-map','1:a','-map','2:s','-vf','fps=25',
  '-t','90','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-crf','18','-c:a','copy','-c:s','mov_text',
  '-movflags','+faststart','docs/demo.mp4'])
