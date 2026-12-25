// Pass mark 3: ten benches from the tool against ten from simple rules, in four real neighbourhoods. Writes results/real.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { load, reach, opened, plan, inOrder } from '../src/bench.js'
import { extraSeats } from '../src/scenario.js'
import { rng } from '../test/small.js'
const AREAS = ['vienna', 'hamburg', 'edinburgh', 'bengaluru'], KINDS = ['pharmacy', 'food', 'stop'], BUDGET = 10, rows = []
const pct = (a, b) => +(100 * a / b).toFixed(1)
// Plain walking distance from a set of points, in decimetres, with the way back
function walk(g, starts) {
  const d = new Float64Array(g.n).fill(Infinity), back = new Int32Array(g.n).fill(-1), q = [[], []]
  const heap = [], push = (v, u) => { let i = heap.push([v, u]) - 1; for (; i;) { const p = i - 1 >> 1; if (heap[p][0] <= heap[i][0]) break;[heap[p], heap[i]] = [heap[i], heap[p]]; i = p } }
  const pop = () => { const top = heap[0], x = heap.pop(); if (heap.length) { heap[0] = x; for (let i = 0, c; (c = 2 * i + 1) < heap.length; i = c) { if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break;[heap[i], heap[c]] = [heap[c], heap[i]] } } return top }
  for (const u of starts) if (d[u]) { d[u] = 0; push(0, u) }
  while (heap.length) { const [v, u] = pop(); if (v > d[u]) continue; for (let e = g.first[u]; e < g.first[u + 1]; e++) { const w = v + g.len[e]; if (w < d[g.to[e]]) { d[g.to[e]] = w; back[g.to[e]] = u; push(w, g.to[e]) } } }
  return { d, back }
}
for (const sideSteps of [false, true]) {
rows.length = 0
for (const area of AREAS) {
  const data = JSON.parse(readFileSync(`data/${area}.json`)), g = load(data,{sideSteps}), inside = [], edge = data.half * 10
  for (let u = 0; u < g.n; u++) if (Math.abs(data.xy[2 * u]) <= edge && Math.abs(data.xy[2 * u + 1]) <= edge && g.spot[u] === u && !g.seats.includes(u)) inside.push(u)
  const far = starts => { const { d } = walk(g, starts); return inside.reduce((a, u) => d[u] !== Infinity && (!Number.isFinite(d[a]) || d[u] > d[a]) ? u : a, inside[0]) }
  // farthest from any seat, then farthest from those too
  const gaps = []; for (let i = 0; i < BUDGET; i++) gaps.push(far([...g.seats, ...gaps]))
  for (const kind of KINDS) for (const range of [50, 100, 150, 200]) {
    const starts = g.places.filter(p => p[0] === kind).map(p => p[1]), base = opened(reach(g, kind, range)), gain = c => opened(reach(g, kind, range, c)) - base
    const p = plan(g, kind, range, BUDGET), r = rng(7), seat = new Set(g.seats)
    function sample(){
      const sites=inside.slice()
      return Array.from({length:Math.min(BUDGET,sites.length)},()=>sites.splice(Math.floor(r()*sites.length),1)[0])
    }
    const random = Array.from({ length: 40 }, () => gain(sample())).reduce((a, b) => a + b) / 40
    // busiest: seatless points passed by the most homes on their shortest walk, at least 100 m apart
    const { d, back } = walk(g, starts), use = Int32Array.from(g.homes); for (const u of Array.from(d.keys()).filter(u => d[u] < Infinity).sort((a, b) => d[b] - d[a])) if (back[u] >= 0) use[back[u]] += use[u]
    const busy = [], ok = u => !seat.has(u) && busy.every(b => Math.hypot(data.xy[2 * u] - data.xy[2 * b], data.xy[2 * u + 1] - data.xy[2 * b + 1]) > 1000)
    for (const u of inside.toSorted((a, b) => use[b] - use[a])) if (busy.length < BUDGET && ok(u)) busy.push(u)
    // spread evenly: a grid over the square, moved to the nearest street
    const even = [], grid = Array.from({ length: BUDGET }, (_, i) => [(i % 5 - 2) * edge / 2.5, (i < 5 ? -.5 : .5) * edge])
    for(const [x,y] of grid)even.push(inside.filter(u=>!even.includes(u)).reduce((a, u) => Math.hypot(data.xy[2 * u] - x, data.xy[2 * u + 1] - y) < Math.hypot(data.xy[2 * a] - x, data.xy[2 * a + 1] - y) ? u : a))
    // A careful planner, added after seeing how weak the rules above are: sees which streets can already be reached, and each time puts a
    // bench on the reachable point with the most unreached homes within the range in a straight line, not counting homes near a bench already placed.
    const careful = []
    for (let i = 0; i < BUDGET; i++) {
      const { left } = reach(g, kind, range, careful), cell = range * 10, box = new Map()
      const served = (x, y) => careful.some(u => Math.hypot(data.xy[2 * u] - x, data.xy[2 * u + 1] - y) <= cell)
      for (const [node] of data.homes) if (left[node] < 0 && !served(data.xy[2 * node], data.xy[2 * node + 1])) { const x = data.xy[2 * node], y = data.xy[2 * node + 1], k = Math.floor(x / cell) + ',' + Math.floor(y / cell); (box.get(k) || box.set(k, []).get(k)).push(x, y) }
      let top = -1, spot = -1
      for (const u of inside) if (left[u] >= 0 && !seat.has(u) && !careful.includes(u)) {
        const x = data.xy[2 * u], y = data.xy[2 * u + 1], cx = Math.floor(x / cell), cy = Math.floor(y / cell); let n = 0
        for (let a = cx - 1; a <= cx + 1; a++) for (let b = cy - 1; b <= cy + 1; b++) { const l = box.get(a + ',' + b); if (l) for (let j = 0; j < l.length; j += 2) if (Math.hypot(l[j] - x, l[j + 1] - y) <= cell) n++ }
        if (n > top) { top = n; spot = u }
      }
      if (spot < 0) break
      careful.push(spot)
    }
    const simple = { random: Math.round(random), even: gain(even), longestGap: gain(gaps), busiest: gain(busy), careful: gain(careful), oneAtATime: gain(plan(g, kind, range, BUDGET, () => {}, true).picks) }
    // What if the map misses benches? Add seats in clusters near mapped local seats and score the same plan.
    const missing = extraSeats(g,kind,range,p.picks)
    if (p.picks.some(u => !inside.includes(u)) || p.total !== base + gain(p.picks)) throw Error('Invalid plan')
    rows.push({ area, kind, range, homes: g.total, before: base, after: p.total, beforePercent: pct(base, g.total), afterPercent: pct(p.total, g.total), tool: p.total - base, ...simple, localSeats: missing.local, extraSeats: missing.count, ifQuarterMoreSeatsExist: missing.gain, picks: p.picks, carefulPicks: careful })
  }
}
const sum = (list, k) => list.reduce((a, r) => a + r[k], 0), names = ['random', 'even', 'longestGap', 'busiest']
const totals = [50, 100, 150, 200].map(range => { const l = rows.filter(r => r.range === range), best = Math.max(...names.map(k => sum(l, k))); return { range, tool: sum(l, 'tool'), ...Object.fromEntries(names.map(k => [k, sum(l, k)])), timesBestSimple: +(sum(l, 'tool') / best).toFixed(2), careful: sum(l, 'careful'), oneAtATime: sum(l, 'oneAtATime'), timesCareful: +(sum(l, 'tool') / sum(l, 'careful')).toFixed(2), beatsCarefulIn: l.filter(r => r.tool > r.careful).length + ' of ' + l.length, atLeastTwiceIn: l.filter(r => r.tool >= 2 * Math.max(...names.map(k => r[k]))).length + ' of ' + l.length, ifQuarterMoreSeatsExist: sum(l, 'ifQuarterMoreSeatsExist') } })
writeFileSync(sideSteps ? 'results/inferred.json' : 'results/real.json', JSON.stringify({ sideSteps, budget: BUDGET, totals, rows }, null, 1) + '\n')
console.table(rows.filter(r => r.range === 100).map(({picks,carefulPicks,...rest})=>rest)); console.table(totals)
}
