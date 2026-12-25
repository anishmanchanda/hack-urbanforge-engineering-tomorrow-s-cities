import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {load,reach} from '../src/bench.js'
import {route} from '../src/route.js'

test('exactly spaced rests including a proposed bench',()=>{
  const g=load({xy:[0,0,0,1,0,2,0,3], edges:[0,1,1000,1,2,1000,2,3,1000],
    seats:[1],places:[['shop',0]],homes:[[3]]})
  assert.equal(route(reach(g,'shop',100),'shop',3),null)
  assert.deepEqual(route(reach(g,'shop',100,[2]),'shop',3).stretches,
    [2,1,0].map(to=>({to,metres:100})))
})
for(const area of ['vienna','hamburg','edinburgh','bengaluru']) test(area+' walks',()=>{
  const g=load(JSON.parse(readFileSync('data/'+area+'.json')))
  for(const [kind,range] of [['pharmacy',100],['stop',50],['food',300]]){
    const s=reach(g,kind,range)
    for(let i=0;i<g.n;i+=31){
      if(!g.homes[i]) continue
      const walk=route(s,kind,i)
      if(s.left[i]<0){assert.equal(walk,null);continue}
      assert.ok(g.places.some(([k,u])=>k===kind && u===walk.nodes.at(-1)))
      let dist=0,j=0
      for(let k=1;k<walk.nodes.length;k++){
        const a=walk.nodes[k-1],b=walk.nodes[k]
        let step=Infinity
        for(let e=g.first[a];e<g.first[a+1];e++) if(g.to[e]===b) step=Math.min(step,g.len[e])
        dist+=step
        assert.ok(dist<=range*10)
        if(s.seat[b] || k===walk.nodes.length-1){
          assert.deepEqual(walk.stretches[j++],{to:b,metres:dist/10})
          dist=0
        }
      }
    }
  }
})

test('a rest can require walking back through the same junction',()=>{
  const g=load({xy:[0,0,1,0,1,1,2,0],edges:[0,1,800,1,2,200,1,3,800],
    seats:[2],places:[['shop',0]],homes:[[3]]})
  assert.deepEqual(route(reach(g,'shop',100),'shop',3),{
    nodes:[3,1,2,1,0], stretches:[{to:2,metres:100},{to:0,metres:100}]
  })
})
