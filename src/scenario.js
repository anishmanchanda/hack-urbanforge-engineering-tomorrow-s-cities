// A repeatable stress test, not a prediction of where unmapped seats are.
import {reach, opened} from './bench.js'

export const trials = 20
export function extraSeats(g, kind, range, picks) {
  let seed = 7
  const random = () => {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    return seed / 4294967296
  }
  const occupied = new Set(g.seats)
  const pool = []
  for (let u=0; u<g.n; u++)
    if (!occupied.has(u)) pool.push(u)
  const count = Math.min(pool.length, Math.round(occupied.size / 4))
  let sum = 0
  for (let draw=0; draw<trials; draw++) {
    // Sample distinct points without replacement. Keep the plan fixed.
    for (let i=0; i<count; i++) {
      const j = i + Math.floor(random() * (pool.length-i))
      const temp = pool[j]
      pool[j] = pool[i]
      pool[i] = temp
    }
    const seats = pool.slice(0,count)
    sum += opened(reach(g,kind,range,seats.concat(picks))) - opened(reach(g,kind,range,seats))
  }
  return {gain:Math.round(sum/trials), count, trials}
}
