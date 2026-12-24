# Plan: Next Bench (UrbanForge, track: Accessibility)

**Problem.** Some people can walk only 50 to 200 metres before they must sit down. Every stretch without a seat longer than that is a wall. Step-free maps don't show it.

**Tool.** Pick a neighbourhood and a walking range. The map shows which homes can reach a pharmacy, a food shop or a public transport stop with a seat at least every so many metres. Give a budget, such as 10 benches, and it says where to put them and how many homes each one opens.

**Engineering.**
- Streets as a graph from OpenStreetMap. A walk works if no stretch between seats, or between a seat and either end, is longer than the range R.
- **Fewest benches per home, exactly.** For each point keep one label: (new benches used, range left). Fewer benches always wins, because a walker with c new benches can place one more here and have full range with c + 1. So one pass of Dijkstra's method gives the exact minimum for every home.
- **Spending a budget.** One bench alone may open nothing when a gap needs two. So choose chains: the group of new benches with the most homes opened per bench, then work everything out again.

## Pass marks, set 25 Dec 2026 before writing code
1. Fewest benches per home matches a brute-force search on at least 200 small random street networks, every time.
2. Budget plans reach at least 90% of the true best (every combination tried) on average over at least 100 small networks, and the worst case is reported.
3. On real neighbourhoods, 10 benches placed by the tool open at least twice as many homes as 10 placed by the best simple rule (random, evenly spread, longest seatless stretch, busiest streets). If not, say so.
4. The answer for a new range appears in under 2 seconds in the browser.

**Honest limits.** Benches missing from the map look like benches missing from the street, so every suggestion says "check on site". No slopes, crossings, snow or bench quality. Homes are buildings, not people.

## Added after the first results
- The careful planner, because the four simple rules were too weak to be a fair test.
- "Best single bench each time", to show what the cleverer steps add.
- No benches on crossings, steps, bridges, in tunnels or where roads meet, after a first plan put one in a junction. All results were rerun.
- The careful planner first got stuck putting benches side by side. New rule, fixed before rerunning: it ignores homes already within range, in a straight line, of a bench it has placed.
- Side steps between lines up to 15 m apart. Pavements and roadways are drawn as separate lines, and a seat joined only one of them, which made streets look worse than they are. All results were rerun.
