# Submission text

## Project title
Next Bench

## Tagline
For someone who must sit every 100 metres, a missing bench is a wall.

## Track
Accessibility

## Links
- Project link: [[DEMO]]
- Code: [[REPO]]
- Video: [[VIDEO]]

## Project description

**Problem.** Many people can only walk a short way before they need to rest. A UK government guide reports that, of disabled people who could walk at all, about 30% could manage no more than 50 metres without stopping. For them, one long stretch without a seat cuts off the pharmacy, the shops or the bus. Step-free maps don't show it.

**Solution.** Next Bench shows which homes can't reach a pharmacy, food shop or stop with a seat at least every so many metres. Give it a number of new benches and it finds where they open up the most homes, then lists them in order with a map link for each.

**Impact.** In part of Vienna, someone who must sit every 100 metres can reach a pharmacy from 51% of homes. Ten well-placed benches would raise that to 74%. Cities already do this by hand: Ottawa mapped likely spots, checked them with older residents and installed 34 benches.

## Technical explanation
- **Map:** OpenStreetMap streets become a network of points at most 10 metres apart, with seats, places and homes attached.
- **Reach:** a search spreads out from every pharmacy, keeping track of the walking left. A seat fills it up again.
- **Fewest benches for each home:** each point keeps two numbers, new benches used and walking left. Fewer benches always wins, because a person with a bench in hand can place it where they stand. So one pass gives the exact answer when a bench can stand anywhere. It matched trying every combination on all 3,250 points of 250 small networks.
- **Spending a budget:** each step compares every single spot with short chains of benches and takes the most homes per bench. On small networks with up to 3 benches, the plans averaged 99.7% of the best possible.
- **Page:** plain JavaScript with no packages. Planning runs in a web worker.

Over 12 real cases at 100 metres, ten benches from Next Bench opened 3,884 homes. A careful planner who extends the reachable streets step by step opened 2,760. Counting exactly which homes each bench opens gives most of that gain. Planning chains and moving benches at the end add 3%.

**AI tools:** Claude (Anthropic) and OpenAI Codex wrote the code, tests and text. The product itself uses no AI. **Earlier work:** Ptak-Wojciechowska et al. (2025) built an application that analyses bench spacing. We add which homes each bench opens. **Data:** © OpenStreetMap contributors, ODbL.

## Visual demonstration
- docs/plan.jpg: ten suggested benches in Vienna
- docs/home.jpg: one home's walk, seat by seat
- docs/compare.jpg: against a careful planner
- docs/list.jpg: the list for a street team
- docs/mobile.jpg: on a phone

## Development process

**Challenges.** A single bench often opens nothing, because the gap needs two or three. So the program also considers short chains. Our first version also put a bench in the middle of a junction, so we now rule out crossings, steps, bridges and tunnels.

**Accomplishments.** We set pass marks before writing code. The first result looked too good: about 20 times better than the best simple rule. We didn't trust it and built a much tougher rival. Then we found that our rival got stuck, and that our map treated the two sides of a pavement as separate streets. After fixing both, the honest answer is 1.4 times.

**Lessons learned.** In our tests, spreading benches evenly helped very few people. What matters is joining up the gaps.

**Future improvements.** Hills and crossings, better counts of people instead of buildings, and testing with older residents and a city's street team.

**Limits.** The map may miss benches, so each spot needs checking on site.

## Video script (about 90 seconds)
1. **0:00** Show the Vienna map. Say: "Imagine you have to sit down every 100 metres. This is where you can still get to a pharmacy: 51% of homes."
2. **0:14** Click a hollow home. Say: "This home can't get there. There aren't enough places to rest on the way."
3. **0:26** Move the walking slider to 200 metres and back to 100. Say: "The streets don't change. The seats decide."
4. **0:38** Press **Find the best spots**. Say: "Ten new benches would open 330 more homes, and take it to 74%."
5. **0:52** Scroll to the list. Say: "Each one has a street, the homes it opens, and a map link to check it."
6. **1:02** Scroll to the chart. Say: "We compared it with a careful planner. With the same ten benches, Next Bench opened about 40% more homes."
7. **1:14** Try the puzzle. Say: "Try to beat it yourself."
8. **1:22** Say: "The map can miss benches, so check on site. But the next bench can go where it opens the most doors."
