// Pass marks 1 and 2, on small networks where every answer can be tried. Writes results/checks.json.
import { writeFileSync } from 'node:fs'
import { load, reach, fewest, plan } from '../src/bench.js'
import { town, slowReach, combos } from '../test/small.js'
let networks = 0, points = 0, wrong = 0, most = 0
for (let seed = 1; seed <= 250; seed++) {
  const d = town(seed, 13), g = load(d), range = [50, 60, 80][seed % 3], { need } = fewest(reach(g, 'shop', range)), at = slowReach(d, range), truth = new Array(g.n).fill(-1)
  for (let k = 0; k <= 4; k++) for (const c of combos(g.n, k)) { const ok = at(c); for (let i = 0; i < g.n; i++) if (truth[i] < 0 && ok(i)) truth[i] = k }
  networks++; for (let i = 0; i < g.n; i++) { points++; const n = need[i] > 4 ? -1 : need[i]; most = Math.max(most, truth[i]); if (n !== truth[i]) wrong++ }
}
const ratios = []; let exact = 0
for (let seed = 1; seed <= 150; seed++) {
  const d = town(seed + 5000, 24), g = load(d), range = [50, 60, 80][seed % 3], budget = 1 + seed % 3, at = slowReach(d, range)
  const count = c => { const ok = at(c); return d.homes.filter(h => ok(h[0])).length }, base = count([]); let top = base
  for (const c of combos(g.n, budget)) top = Math.max(top, count(c))
  if (top === base) continue
  const p = plan(g, 'shop', range, budget); if (count(p.picks) !== p.total) throw Error('miscounted ' + seed)
  ratios.push((p.total - base) / (top - base)); exact += p.total === top
}
const out = { fewest: { networks, points, wrong, mostBenchesNeeded: most }, budget: { networks: ratios.length, averageShareOfBest: +(ratios.reduce((a, b) => a + b) / ratios.length).toFixed(4), worst: +Math.min(...ratios).toFixed(3), exactlyBest: exact } }
writeFileSync('results/checks.json', JSON.stringify(out, null, 1) + '\n'); console.log(out)
