// Small random street networks, and slow but obvious ways to get the right answers.
export function rng(a) { return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 2 ** 32 } }
export function town(seed, n = 24) {
  const r = rng(seed * 7919), xy = Array.from({ length: n }, () => [r() * 300, r() * 300]), edges = [], have = new Set()
  const link = (a, b) => { const k = a < b ? a + ',' + b : b + ',' + a; if (a === b || have.has(k)) return; have.add(k); edges.push(a, b, 100 + Math.floor(r() * 400)) }
  for (let i = 1; i < n; i++) link(i, r() < .6 ? i - 1 : r() * i | 0)
  for (let i = 0; i < n / 5; i++) link(r() * n | 0, r() * n | 0)
  const seats = Array.from({ length: r() * 4 | 0 }, () => r() * n | 0)
  return { xy: xy.flat().map(Math.round), edges, seats, places: [['shop', r() * n | 0, '']], homes: Array.from({ length: n }, () => [r() * n | 0, 0, 0]) }
}
// Homes reached with these seats: grow the set of reached seats one at a time, measuring plain shortest distances between them.
export function slowReach(d, range, extra) {
  const n = d.xy.length / 2, R = range * 10, D = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => i === j ? 0 : Infinity))
  for (let i = 0; i < d.edges.length; i += 3) { const [a, b, l] = d.edges.slice(i, i + 3); D[a][b] = D[b][a] = Math.min(D[a][b], l) }
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (D[i][k] + D[k][j] < D[i][j]) D[i][j] = D[i][k] + D[k][j]
  return extra2 => { const seats = [...new Set([...d.seats, ...extra2])], ok = new Set(d.places.map(p => p[1])); for (let grew = true; grew;) { grew = false; for (const s of seats) if (!ok.has(s) && [...ok].some(o => D[o][s] <= R)) { ok.add(s); grew = true } } return i => [...ok].some(o => D[o][i] <= R) }
}
export function* combos(n, k, from = 0) { if (!k) { yield []; return } for (let i = from; i <= n - k; i++) for (const c of combos(n, k - 1, i + 1)) yield [i, ...c] }
