// Render captioned views from the same canvas code and datasets as the app.
import {createCanvas,Path2D} from '@napi-rs/canvas'
import {JSDOM} from 'jsdom'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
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
  note:'One sample per range, Vienna pharmacy on mapped paths. Milliseconds for reach plus CPU map drawing in bench/demo.mjs. Excludes DOM updates, comparison graph and browser painting. Browser speed remains unverified.',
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
  'This sensitivity check uses 20 random draws. The actual number of missing seats is unknown.')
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
execFileSync('ffmpeg',['-loglevel','error','-y','-framerate','1/9','-start_number','1','-i',temp+'/%d.png','-vf','fps=10','-c:v','libx264','-threads','2','-pix_fmt','yuv420p','-crf','17','-movflags','+faststart','docs/demo.mp4'])
