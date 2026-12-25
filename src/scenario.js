// Conditional stress test, not a prediction of actual missing seats.
import {reach, opened} from './bench.js'

export const trials = 20
export function* draws({pools,local}){
  let seed=7
  const random=n=>{
    seed=(Math.imul(1664525,seed)+1013904223)>>>0
    return Math.floor(seed/4294967296*n)
  }
  const count=Math.min(new Set(pools.flat()).size,Math.round(local/4))
  for(let draw=0;draw<trials;draw++){
    const seats=new Set(),remaining=pools.slice()
    while(seats.size<count){
      const index=random(remaining.length)
      const available=remaining[index].filter(u=>!seats.has(u))
      if(available.length)seats.add(available[random(available.length)])
      else remaining.splice(index,1)
    }
    yield [...seats]
  }
}

export function extraSeats(g, kind, range, picks) {
  let sum=0,count=0
  for(const seats of draws(g.clusters)){
    count=seats.length
    sum+=opened(reach(g,kind,range,seats.concat(picks)))-opened(reach(g,kind,range,seats))
  }
  return {gain:Math.round(sum/trials), count, trials,local:g.clusters.local}
}
