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
