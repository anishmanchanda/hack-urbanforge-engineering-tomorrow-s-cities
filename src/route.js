// A newly reached seat can improve the range at its own predecessor.
// Keep immutable paths so such improvements cannot create parent cycles.
export function route({g, left, seat, R}, kind, home) {
  if (left[home] < 0) return null
  const best = new Int32Array(g.n).fill(-1), queue = []
  function add(u, remaining, parent, length) {
    if (seat[u]) remaining = R
    if (remaining <= best[u]) return
    best[u] = remaining
    queue.push({u, remaining, parent, length})
  }
  for (const [type,u] of g.places) if (type === kind) add(u,R)
  for (const step of queue) {
    const {u,remaining} = step
    if (u === home) {
      const nodes = [home], stretches = []
      let distance = 0
      for (let p = step; p.parent; p = p.parent) {
        const to = p.parent.u
        nodes.push(to)
        distance += p.length
        if (seat[to] || !p.parent.parent) {
          stretches.push({to, metres:distance/10})
          distance = 0
        }
      }
      return {nodes, stretches}
    }
    if (remaining < best[u]) continue
    for (let e = g.first[u]; e < g.first[u+1]; e++) {
      if (remaining >= g.len[e]) add(g.to[e],remaining-g.len[e],step,g.len[e])
    }
  }
  return null
}
