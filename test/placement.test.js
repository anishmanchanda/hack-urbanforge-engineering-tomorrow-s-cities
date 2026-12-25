import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {load,reach,opened,plan} from '../src/bench.js'
import {extraSeats} from '../src/scenario.js'

const read=path=>JSON.parse(readFileSync(path))
const runs=['real','inferred'].map(name=>read('results/'+name+'.json'))

for(const area of ['vienna','hamburg','edinburgh','bengaluru']){
  const data=read('data/'+area+'.json')
  test(area+' excludes mapped branches and points within 5 m, including adjacent paths',()=>{
    // Count street and path edges only. Side steps create artificial branches.
    const degree=new Int32Array(data.xy.length/2),bad=new Set(data.banned)
    for(let i=0;i<data.edges.length;i+=3){
      degree[data.edges[i]]++
      degree[data.edges[i+1]]++
    }
    const junctions=Array.from(degree.keys()).filter(u=>degree[u]>=3)
    assert.ok(junctions.length>0)
    for(const v of junctions){
      assert.ok(bad.has(v),'junction '+v)
      const x=data.xy[2*v],y=data.xy[2*v+1]
      for(let i=0;i<degree.length;i++){
        const dx=data.xy[2*i]-x
        if(Math.abs(dx)>50)continue
        const dy=data.xy[2*i+1]-y
        if(dx*dx+dy*dy<=2500)assert.ok(bad.has(i),'near junction '+v)
      }
    }
  })
  for(const run of runs)test(area+' reproduces gains, sensitivity and legal sites with side steps '+run.sideSteps,()=>{
    const g=run.sideSteps?load(data,{sideSteps:true}):load(data)
    const rows=run.rows.filter(r=>r.area===area)
    assert.equal(rows.length,12)
    for(const r of rows){
      for(const picks of [r.picks,r.carefulPicks]){
        assert.ok(picks.length<=run.budget)
        assert.equal(new Set(picks).size,picks.length)
        for(const u of picks)assert.ok(g.spot[u]===u&&!g.seats.includes(u))
      }
      assert.equal(opened(reach(g,r.kind,r.range)),r.before)
      assert.equal(opened(reach(g,r.kind,r.range,r.picks)),r.after)
      assert.equal(r.after-r.before,r.tool)
      assert.equal(opened(reach(g,r.kind,r.range,r.carefulPicks))-r.before,r.careful)
      if(r.range===100)assert.equal(extraSeats(g,r.kind,r.range,r.picks).gain,r.ifQuarterMoreSeatsExist)
    }
  })
}

test('field exclusion radius covers neighbouring points and cannot leak into a chain',()=>{
  const d={xy:[0,0,100,0,200,0,300,0,400,0],edges:[0,1,100,1,2,100,2,3,100,3,4,100],
    seats:[],places:[['food',0]],homes:[[4]]}
  const g=load(d,{excluded:[2]})
  assert.ok(g.spot[0]===0&&g.spot[4]===4)
  for(const u of [1,2,3])assert.notEqual(g.spot[u],u)
  assert.deepEqual(plan(g,'food',10,3).picks,[])
  assert.deepEqual(plan(load({...d,banned:[0,1,2,3,4]}),'food',10,3).picks,[])
})

import {sidePaths,survey} from '../src/sites.js'
import {draws,trials} from '../src/scenario.js'
import {execFileSync} from 'node:child_process'

test('parallel street geometry admits outer paths but never the middle line or isolated pairs',()=>{
  const data={xy:[],edges:[],street:[],streets:['A'],half:600}
  for(const y of [-60,0,60]){
    const u=data.street.length
    data.xy.push(-100,y,0,y,100,y)
    data.street.push(0,0,0)
    data.edges.push(u,u+1,100,u+1,u+2,100)
  }
  assert.deepEqual([...sidePaths(data)],[[1,[6,12]],[7,[6,12]]])
  data.edges.splice(12)
  assert.equal(sidePaths(data).size,0)
  data.edges.push(6,7,100,7,8,100)
  const g=load({...data,siteWays:{7:[123]},homes:[],seats:[],places:[]})
  assert.deepEqual([...g.spot.keys()].filter(u=>g.spot[u]===u),[7])
})

test('a generated offline Overpass fixture retains placement tags and rejects roads, crossings and grades',()=>{
  execFileSync('python3',['-B','-c',`
import os, tempfile, json
from data import fetch
def way(i, **tags):
    return dict(id=i,type='way',tags=tags,geometry=[dict(lat=0,lon=x*.001) for x in (i-1,i)])
ways=[way(1,highway='residential'),way(2,highway='footway',footway='sidewalk',width='3'),
      way(3,highway='footway',incline='4%'),way(4,highway='footway',footway='crossing'),
      way(5,highway='living_street')]
with tempfile.TemporaryDirectory(dir='.') as folder:
    origin=os.getcwd()
    try:
        os.chdir(folder)
        os.makedirs('data/raw')
        with open('data/raw/fixture.json','w') as out:
            json.dump({'osm3s':{'timestamp_osm_base':'sample'},'elements':ways},out)
        fetch.build('fixture','Generated example',0,0)
        d=json.load(open('data/fixture.json'))
        assert d['wayTags']['2']['width']=='3'
        assert d['siteWays'] and all(ids==[2] for ids in d['siteWays'].values())
        assert all(1113<d['xy'][int(u)*2]<2226 for u in d['siteWays'])
    finally:
        os.chdir(origin)
`])
})

test('extra seats cluster around local seats only and never land on an occupied or excluded point',()=>{
  for(const area of ['vienna','hamburg','edinburgh','bengaluru']){
    const d=read('data/'+area+'.json'),g=load(d)
    const inside=v=>Math.max(Math.abs(d.xy[2*v]),Math.abs(d.xy[2*v+1]))<=10*d.half
    const anchors=d.seats.filter(inside)
    const samples=[...draws(g.clusters)]
    assert.equal(samples.length,trials)
    assert.deepEqual(samples,[...draws(g.clusters)])
    for(const seats of samples){
      assert.equal(new Set(seats).size,Math.round(anchors.length/4))
      for(const u of seats){
        assert.ok(inside(u)&&g.spot[u]===u&&!d.seats.includes(u))
        assert.ok(anchors.some(v=>Math.hypot(d.xy[2*u]-d.xy[2*v],d.xy[2*u+1]-d.xy[2*v+1])<=1000))
      }
    }
  }
})

test('Vienna survey pins and their mapped seat counts match the plan',()=>{
  const data=read('data/vienna.json'),g=load(data),row=runs[0].rows.find(r=>r.area==='vienna'&&r.range===100&&r.kind==='pharmacy')
  const sheet=readFileSync('docs/survey.md','utf8')
  assert.deepEqual(plan(g,row.kind,row.range,10).picks,row.picks)
  for(const u of row.picks){
    const {basis,nearest,local}=survey(data,g,u)
    assert.ok(sheet.includes('| '+basis+' | '+nearest+' | '+local+' | Unchecked'))
  }
})
