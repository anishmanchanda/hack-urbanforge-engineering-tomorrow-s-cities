// Who can reach a place when they must sit down every `range` metres, and where new benches help most.
// Lengths inside are whole decimetres, so results never depend on rounding.

import {sidePaths,localPools} from './sites.js'

export function load(data, {sideSteps = false, excluded = []} = {}) {
  const n = data.xy.length / 2, count = new Int32Array(n + 1), edges = sideSteps && data.links ? data.edges.concat(data.links) : data.edges
  for (let i = 0; i < edges.length; i += 3) { count[edges[i] + 1]++; count[edges[i + 1] + 1]++ }
  for (let i = 0; i < n; i++) count[i + 1] += count[i]
  const at = count.slice(), to = new Int32Array(count[n]), len = new Int32Array(count[n])
  for (let i = 0; i < edges.length; i += 3) for (const [a, b] of [[edges[i], edges[i + 1]], [edges[i + 1], edges[i]]]) { to[at[a]] = b; len[at[a]++] = edges[i + 2] }
  const homes = new Int32Array(n)
  for (const [node] of data.homes) homes[node]++
  // Where a bench may stand, and for every other point the nearest place where it may.
  const spot = new Int32Array(n).fill(-1), bad = new Set(data.banned || []), queue = []
  // Use the same study square as the comparison planners. Outlying
  // streets remain walkable. Field exclusions cover a 15 m radius.
  // Tagged imports carry the builder's whitelist. Never infer extra
  // permission from geometry when that evidence is available.
  const evidence=data.siteWays ? new Map(Object.entries(data.siteWays).map(([u,t])=>[+u,t]))
    : data.streets && data.street ? sidePaths(data) : null
  const edge = (data.half ?? Infinity) * 10
  for (let u = 0; u < n; u++) {
    const x = data.xy[2*u], y = data.xy[2*u+1]
    if ((evidence && !evidence.has(u)) || Math.max(Math.abs(x), Math.abs(y)) > edge ||
        excluded.some(v => Math.hypot(x-data.xy[2*v], y-data.xy[2*v+1]) <= 150)) bad.add(u)
  }
  for (let u = 0; u < n; u++) if (!bad.has(u)) { spot[u] = u; queue.push(u) }
  for (const u of queue) for (let e = count[u]; e < count[u + 1]; e++) if (spot[to[e]] < 0) { spot[to[e]] = spot[u]; queue.push(to[e]) }
  const clusters = evidence ? localPools(data,spot) : null
  return { n, spot, evidence, clusters, first: count, to, len, homes, total: data.homes.length, seats: data.seats, places: data.places }
}

// Highest value first. Entries are [value, node]; stale ones are skipped by the caller.
class Heap {
  constructor() { this.v = []; this.k = [] }
  push(v, k) { const { v: V, k: K } = this; let i = V.length; for (; i;) { const p = i - 1 >> 1; if (V[p] >= v) break; V[i] = V[p]; K[i] = K[p]; i = p } V[i] = v; K[i] = k }
  pop() { const { v: V, k: K } = this, top = [V[0], K[0]], v = V.pop(), k = K.pop(), n = V.length; if (n) { let i = 0; for (let c; (c = 2 * i + 1) < n; i = c) { if (c + 1 < n && V[c + 1] > V[c]) c++; if (V[c] <= v) break; V[i] = V[c]; K[i] = K[c] } V[i] = v; K[i] = k } return top }
  get size() { return this.v.length }
}

// The walk is traced from the places outwards. left[u] = metres (x10) still walkable on reaching u, or -1.
export function reach(g, kind, range, extra = []) {
  const R = Math.round(range * 10), left = new Int32Array(g.n).fill(-1), seat = new Uint8Array(g.n)
  for (const u of g.seats) seat[u] = 1
  for (const u of extra) seat[u] = 1
  const s = { g, R, left, seat }
  spread(s, g.places.filter(p => p[0] === kind).map(p => p[1]))
  return s
}
// Continue a walk from fresh starting points. Returns the homes gained; `undo` collects [node, old value].
function spread({ g, R, left, seat }, starts, undo) {
  const heap = new Heap(); let gain = 0
  const set = (u, r) => { if (seat[u]) r = R; if (r <= left[u]) return; if (left[u] < 0) gain += g.homes[u]; undo?.push(u, left[u]); left[u] = r; heap.push(r, u) }
  for (const u of starts) set(u, R)
  while (heap.size) { const [r, u] = heap.pop(); if (r < left[u]) continue; for (let e = g.first[u]; e < g.first[u + 1]; e++) if (g.len[e] <= r) set(g.to[e], r - g.len[e]) }
  return gain
}
export const opened = s => { let n = 0; for (let u = 0; u < s.g.n; u++) if (s.left[u] >= 0) n += s.g.homes[u]; return n }

// Homes gained by a chain of benches, each reachable once the ones before it exist. Leaves the state unchanged unless `keep`.
function tryChain(s, chain, keep) {
  const undo = []; let gain = 0
  for (const u of chain) { if (s.left[u] < 0) { gain = 0; break } if (!s.seat[u]) { s.seat[u] = 1; gain += spread(s, [u], undo) } }
  if (!keep) { for (let i = undo.length - 2; i >= 0; i -= 2) s.left[undo[i]] = undo[i + 1]; for (const u of chain) s.seat[u] = s.fixed[u] }
  return gain
}

// Fewest new benches for every point, exactly. A label is (benches, range left); fewer benches always wins, because someone with
// c benches can put one more right here and have full range with c + 1. Each label also carries the benches it used.
export function fewest(s, most = Infinity) {
  const { g, R, seat } = s, need = new Int32Array(g.n).fill(-1), last = new Array(g.n).fill(null), left = Int32Array.from(s.left)
  let layer = []
  for (let u = 0; u < g.n; u++) if (left[u] >= 0) { need[u] = 0; layer.push(u) }
  for (let c = 1; layer.length && c <= most; c++) {
    const heap = new Heap(), next = []
    const set = (u, r, bench) => {
      if (need[u] >= 0 && need[u] < c) return
      if (seat[u]) r = R
      if (need[u] === c && r <= left[u]) return
      if (need[u] < 0) { need[u] = c; next.push(u) }
      left[u] = r; last[u] = bench; heap.push(r, u)
    }
    for (const u of layer) { const bench = { at: u, before: last[u], size: c }; for (let e = g.first[u]; e < g.first[u + 1]; e++) if (need[g.to[e]] < 0 || need[g.to[e]] === c) set(g.to[e], R - g.len[e], bench) }
    while (heap.size) { const [r, u] = heap.pop(); if (r < left[u]) continue; for (let e = g.first[u]; e < g.first[u + 1]; e++) if (g.len[e] <= r) set(g.to[e], r - g.len[e], last[u]) }
    layer = next
  }
  return { need, last }
}
const benches = b => { const out = []; for (; b; b = b.before) out.push(b.at); return out.reverse() }

// Spend a budget: again and again take the bench, or the short chain of benches, that opens the most homes per bench.
export function plan(g, kind, range, budget, onStep = () => {}, simple = false) { // simple: single benches only, no second look
  const s = reach(g, kind, range); s.fixed = Uint8Array.from(s.seat)
  const start = opened(s), picks = []
  const best = (room, skip) => {
    let top = { gain: 0, chain: [] }
    const look = chain => { if (chain.some(u => u < 0 || s.fixed[u]) || new Set(chain).size !== chain.length) return; const gain = tryChain(s, chain); if (gain * (top.chain.length || 1) > top.gain * chain.length) top = { gain, chain } }
    for (let u = 0; u < g.n; u++) if (s.left[u] >= 0 && s.left[u] < s.R && g.spot[u] === u) look([u])
    if (room > 1 && !simple) { const { last } = fewest(s, Math.min(room, 4)), seen = new Set(); for (let u = 0; u < g.n; u++) if (g.homes[u] && last[u] && last[u].size > 1 && !seen.has(last[u])) { seen.add(last[u]); look(benches(last[u]).map(v => g.spot[v])) } }
    return top
  }
  while (picks.length < budget) {
    const { gain, chain } = best(budget - picks.length)
    if (!gain) break
    tryChain(s, chain, true); for (const u of chain) { s.fixed[u] = 1; picks.push(u) }
    onStep(picks.length)
  }
  // Second look: take each bench away in turn and see whether another spot is better.
  let total = opened(s)
  for (let round = 0, better = true; better && !simple && round < 3; round++) {
    better = false
    for (let i = 0; i < picks.length; i++) {
      const rest = picks.filter((_, j) => j !== i), t = reach(g, kind, range, rest), without = opened(t)
      t.fixed = Uint8Array.from(t.seat); let top = total - without, spot = picks[i]
      for (let u = 0; u < g.n; u++) if (t.left[u] >= 0 && t.left[u] < t.R && g.spot[u] === u) { const gain = tryChain(t, [u]); if (gain > top) { top = gain; spot = u } }
      if (spot !== picks[i]) { picks[i] = spot; total = without + top; better = true }
    }
    onStep(picks.length)
  }
  return { start, picks, total, homes: g.total }
}
// Order benches so that each one opens as many homes as possible given those before it, and say how many.
export function inOrder(g, kind, range, picks) {
  const out = [], left = [...picks]; let now = opened(reach(g, kind, range))
  while (left.length) {
    let top = -1, k = 0
    left.forEach((u, i) => { const n = opened(reach(g, kind, range, [...out.map(o => o.at), u])); if (n > top) { top = n; k = i } })
    out.push({ at: left.splice(k, 1)[0], opens: top - now }); now = top
  }
  return out
}
