import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Worker as Thread} from 'node:worker_threads'
import {JSDOM} from 'jsdom'
import {createCanvas,Path2D} from '@napi-rs/canvas'
import {load,reach} from '../src/bench.js'

// Exercise the actual page modules with a DOM, a CPU canvas and a real
// worker thread. Node adapters supply the browser APIs missing in jsdom.
const get = async path => process.env.LOCAL_DEMO_PORT
  ? (await fetchLocal('http://127.0.0.1:'+process.env.LOCAL_DEMO_PORT+'/'+path)).text()
  : readFile(path,'utf8')
const fetchLocal=globalThis.fetch
const wait = async predicate => {
  for(let n=0;n<600;n++){
    if(predicate())return
    await new Promise(resolve=>setTimeout(resolve,30))
  }
  assert.fail('Timed out waiting for '+predicate)
}
const threads=new Set()
class WebWorker {
  constructor(url){
    const thread=this.thread=new Thread(`
      const {parentPort}=require('node:worker_threads')
      globalThis.self=globalThis
      globalThis.postMessage=data=>parentPort.postMessage(data)
      import(${JSON.stringify(url.href)}).then(()=>{
        parentPort.on('message',data=>self.onmessage({data}))
      })
    `,{eval:true})
    threads.add(thread)
    thread.on('message',data=>this.onmessage({data}))
    thread.on('error',err=>{throw err})
  }
  postMessage(data){this.thread.postMessage(data)}
  terminate(){threads.delete(this.thread);this.thread.terminate()}
}

test('page renders map, inspects homes, plans, stress-tests, records findings and exports',async t=>{
  const {window}=new JSDOM(await get('index.html'),{pretendToBeVisual:true})
  const document=window.document, el=id=>document.getElementById(id)
  const surface=createCanvas(800,600)
  const canvas=document.querySelector('canvas')
  Object.defineProperties(canvas,{clientWidth:{value:800},clientHeight:{value:600}})
  canvas.getContext=()=>surface.getContext('2d')
  window.HTMLElement.prototype.scrollIntoView=()=>{}
  Object.assign(globalThis,{
    document,Option:window.Option,Event:window.Event,matchMedia:()=>({matches:true}),Path2D,devicePixelRatio:1,Worker:WebWorker,
    ResizeObserver:class {observe(){}},
    requestAnimationFrame:fn=>setImmediate(fn),
    fetch:async url=>({json:async()=>JSON.parse(await get(url)),text:async()=>get(url)})
  })
  t.after(()=>{for(const thread of threads)thread.terminate();window.close()})
  const change=(input,value,event='change')=>{
    input.value=value
    input.dispatchEvent(new window.Event(event,{bubbles:true}))
  }
  const data=JSON.parse(await get('data/vienna.json'))
  const graph=load(data,{sideSteps:false})
  const baseline=reach(graph,'pharmacy',100)
  const results=JSON.parse(await get('results/real.json'))
  const row=results.rows.find(r=>r.area==='vienna'&&r.range===100&&r.kind==='pharmacy')
  await import('../src/app.js')
  await wait(()=>!el('find').disabled && document.querySelector('tbody'))
  assert.match(el('summary').textContent,/473 of 1,404/)
  assert.equal(document.querySelectorAll('tbody tr').length,12)
  assert.equal(document.querySelector('tbody tr td:last-child').textContent,String(row.ifQuarterMoreSeatsExist))
  const image=()=>surface.toBuffer('image/png')
  const first=image()
  assert.ok(first.length>10000)
  change(el('home'),data.homes.findIndex(([u])=>baseline.left[u]<0))
  assert.match(el('walk').textContent,/needs at least|No connected/)
  change(el('home'),data.homes.findIndex(([u])=>baseline.left[u]>=0))
  assert.match(el('walk').textContent,/Home →|Already at/)
  change(el('home'),-1)
  change(el('range'),200,'input')
  await wait(()=>!el('speed').hidden)
  assert.match(el('speed').textContent,/200 m update .*ms to next frame/)
  assert.doesNotMatch(el('summary').textContent,/473 of/)
  change(el('range'),100,'input')
  el('links').click()
  assert.match(el('summary').textContent,/714 of/)
  await wait(()=>el('caption').textContent.includes('with inferred'))
  el('links').click()
  el('find').click()
  await wait(()=>!el('find').disabled)
  assert.equal(el('plan').hidden,false)
  assert.match(el('summary').textContent,new RegExp(row.tool+' more'))
  assert.match(el('sensitivity').textContent,new RegExp(row.ifQuarterMoreSeatsExist+' homes'))
  assert.notDeepEqual(image(),first)
  const sites=()=>[...document.querySelectorAll('ol a')].map(a=>a.href)
  const firstSites=sites()
  assert.equal(firstSites.length,row.picks.length)
  assert.match(firstSites[0],/^https:\/\/www.openstreetmap.org\/\?mlat=/)
  document.querySelector('ol button').click()
  assert.ok(document.querySelector('ol [aria-current]'))
  let downloaded
  window.HTMLAnchorElement.prototype.click=function(){downloaded=this.href}
  assert.match(document.querySelector('ol summary').textContent,/Outer line/)
  const fields=document.querySelectorAll('ol li:first-child input')
  ;['2','1.8','3'].forEach((value,i)=>change(fields[i],value,'input'))
  el('download').click()
  const csv=await (await fetchLocal(downloaded)).text()
  assert.match(csv,/clear pavement width.*slope/)
  assert.match(csv.split('\r\n')[1],/,1\.8,3,.*?,2$/)
  assert.equal(csv.split('\r\n').length,row.picks.length+1)
  change(document.querySelector('ol select'),'Too narrow')
  await wait(()=>!el('find').disabled)
  assert.ok(!sites().includes(firstSites[0]))
  assert.match(el('reviewText').textContent,/Too narrow/)
  const existing=sites()[0]
  change(document.querySelector('ol select'),'Existing seat')
  await wait(()=>!el('find').disabled)
  assert.ok(!sites().includes(existing))
  assert.match(el('reviewText').textContent,/Existing seat/)
  el('clear').click()
  change(el('budget'),2,'input') // cancel the running worker
  assert.ok(el('plan').hidden && el('review').hidden && !el('find').disabled)
  change(el('budget'),10,'input')
  const {tour}=await import('../src/tour.js')
  tour()
  await wait(()=>!el('play').disabled)
  const tick=n=>{
    el('voice').currentTime=n*9+.1
    el('voice').ontimeupdate()
  }
  tick(0)
  assert.match(el('line').textContent,/Imagine/)
  tick(1)
  assert.match(el('walk').textContent,/needs at least/)
  tick(2)
  assert.match(el('walk').textContent,/Home →/)
  tick(4)
  await wait(()=>!el('find').disabled)
  tick(5)
  assert.match(el('walk').textContent,/rest/)
  tick(9)
  assert.ok(document.querySelector('details').open)
  assert.match(el('line').textContent,/residents/)
  change(el('budget'),2,'input')
  change(el('area'),'hamburg')
  await wait(()=>!el('find').disabled)
  change(el('kind'),'food')
  assert.match(el('summary').textContent,/food shop/)
  el('find').click()
  await wait(()=>!el('find').disabled)
  assert.equal(sites().length,2)
  document.querySelector('#grid button:nth-child(2)').click()
  el('best').click()
  assert.match(el('score').textContent,/You opened/)
})
