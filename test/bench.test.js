import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { load, reach, opened, fewest, plan, inOrder } from '../src/bench.js'
import { town, slowReach, combos } from './small.js'
// A straight street: shop at 0, points every 10 m, homes at the far end
const street = (m, seats = []) => ({ xy: Array.from({ length: m / 10 + 1 }, (_, i) => [i * 100, 0]).flat(), edges: Array.from({ length: m / 10 }, (_, i) => [i, i + 1, 100]).flat(), seats, places: [['shop', 0, '']], homes: [[m / 10, 0, 0], [m / 10, 0, 0]] })

test('a seat makes the difference', () => {
  assert.equal(opened(reach(load(street(100)), 'shop', 100)), 2); assert.equal(opened(reach(load(street(110)), 'shop', 100)), 0)
  assert.equal(opened(reach(load(street(200, [10])), 'shop', 100)), 2); assert.equal(opened(reach(load(street(200, [9])), 'shop', 100)), 0)
})
test('a gap that needs three benches gets all three or none', () => {
  const g = load(street(400)), p = plan(g, 'shop', 100, 3)
  assert.equal(fewest(reach(g, 'shop', 100)).need[40], 3); assert.equal(p.total, 2); assert.equal(p.picks.length, 3); assert.equal(plan(g, 'shop', 100, 2).picks.length, 0)
  assert.deepEqual(inOrder(g, 'shop', 100, p.picks).map(o => o.opens), [0, 0, 2])
})
test('fewest benches matches trying everything', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const d = town(seed, 11), g = load(d), { need } = fewest(reach(g, 'shop', 60)), at = slowReach(d, 60), truth = new Array(g.n).fill(-1)
    for (let k = 0; k <= 4; k++) for (const c of combos(g.n, k)) { const ok = at(c); for (let i = 0; i < g.n; i++) if (truth[i] < 0 && ok(i)) truth[i] = k }
    for (let i = 0; i < g.n; i++) assert.equal(need[i] > 4 ? -1 : need[i], truth[i], `town ${seed}, point ${i}`)
  }
})
test('plans count their homes correctly and never exceed the budget', () => {
  for (let seed = 1; seed <= 60; seed++) { const d = town(seed), g = load(d), p = plan(g, 'shop', 60, 3), ok = slowReach(d, 60)(p.picks); assert.ok(p.picks.length <= 3); assert.equal(p.total, d.homes.filter(h => ok(h[0])).length) }
})
test('benches never stand where they may not', () => {
  const g = load({ ...street(200), banned: [10] }), p = plan(g, 'shop', 110, 1)
  assert.equal(p.total, 2); assert.ok(p.picks[0] !== 10)
  const d = JSON.parse(readFileSync(new URL('../data/vienna.json', import.meta.url))), bad = new Set(d.banned), v = load(d)
  assert.ok(bad.size > 100); for (const u of plan(v, 'pharmacy', 100, 10).picks) assert.ok(!bad.has(u))
})
test('real areas are sound', () => {
  for (const a of ['vienna', 'hamburg', 'edinburgh', 'bengaluru']) {
    const d = JSON.parse(readFileSync(new URL(`../data/${a}.json`, import.meta.url))), g = load(d)
    assert.ok(g.total > 1000 && d.seats.length > 100); for (let i = 2; i < d.edges.length; i += 3) assert.ok(d.edges[i] >= 1 && d.edges[i] <= 151)
    let last = 0; for (const r of [50, 100, 200, 400]) { const n = opened(reach(g, 'food', r)); assert.ok(n >= last); last = n }
    // Only the augmented network is a single connected component.
    assert.equal(opened(reach(load(d, {sideSteps:true}), 'food', 5000)), g.total)
  }
})
test('saved results meet the pass marks', () => {
  const c = JSON.parse(readFileSync(new URL('../results/checks.json', import.meta.url))), r = JSON.parse(readFileSync(new URL('../results/real.json', import.meta.url)))
  assert.equal(c.fewest.wrong, 0); assert.ok(c.budget.averageShareOfBest >= .9); for (const t of r.totals) assert.ok(t.timesBestSimple >= 2)
})
