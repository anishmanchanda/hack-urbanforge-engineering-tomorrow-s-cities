# Next Bench

**For someone who must sit every 100 metres, a missing bench is a wall.**

Many people can only walk a short way before they need to rest. Britain's [guide to accessible streets](https://assets.publishing.service.gov.uk/media/61d32bb7d3bf7f1f72b5ffd2/inclusive-mobility-a-guide-to-best-practice-on-access-to-pedestrian-and-transport-infrastructure.pdf) reports that, of disabled people who could walk at all, about 30% could manage no more than 50 metres without stopping. It says seats should be no more than 50 metres apart in busy pedestrian areas.

Next Bench shows which homes can't reach a pharmacy, a food shop or a stop with a seat at least every so many metres. Then it works out where a few new benches would open up the most homes.

![Homes in Vienna that can and cannot reach a pharmacy, with ten suggested benches](docs/plan.jpg)

Demo: [[DEMO]] · Video: [[VIDEO]]

## Run it

You need Python 3 to serve the page, and Node 20 or newer for the tests. There is nothing to install.

```bash
PORT=8000 sh run.sh   # then open http://127.0.0.1:8000
sh test.sh
```

To add another place, give its name and the centre of the square:

```bash
python3 data/fetch.py london "London, Walworth" 51.4870 -0.0930
```

Then add it to the list of places in `src/app.js`.

## What we found

In Vienna's Josefstadt and Neubau, someone who must sit every 100 metres can reach a pharmacy from 34% of homes. **Ten well-placed benches would raise that to 61%.**

We tried 10 benches in four neighbourhoods, for three kinds of place, and added up the homes opened:

| Must sit every | Next Bench | Best single bench each time | A careful planner | Best simple rule |
|---|---|---|---|---|
| 50 m | 1,270 | 1,156 | 404 | 55 |
| 100 m | 3,557 | 3,380 | 1,804 | 170 |
| 150 m | 4,618 | 4,565 | 3,288 | 1,137 |
| 200 m | 4,341 | 4,241 | 2,179 | 1,299 |

- The **careful planner** can see which streets are already reachable. Each time, it puts a bench on the reachable spot with the most unreached homes nearby in a straight line. We added it after seeing how weak the simple rules were. Next Bench won 46 of 48 comparisons and tied two, where almost every home was already reachable.
- The **simple rules** are random spots, an even spread, the middle of the longest gaps, and the busiest walking routes.
- **Best single bench each time** is our own method without its cleverer steps. Most of the gain comes from counting exactly which homes a bench opens. Planning chains of benches adds 1% to 10% on top.

Results are in [`results/real.json`](results/real.json). A home may be counted once for each kind of place.

## How it works

**The map.** Streets and paths from OpenStreetMap become a network of points at most 10 metres apart. Seats, places and homes are attached to the nearest street.

**Who can get there.** Starting from every pharmacy, the program walks outwards and keeps track of how much walking is left. Reaching a seat fills it up again. Any point it can still reach is a point someone could walk from.

**The fewest benches a home needs.** For each point it keeps two numbers: new benches used, and walking left. Fewer benches always wins, because a person with one bench in hand can place it where they stand and start fresh. That makes one pass enough to get the exact answer for every point. This count lets a bench stand anywhere. With the places we rule out, a home may need one more.

**Spending a budget.** One bench may open nothing if a gap needs two. So at each step the program compares every single spot with short chains of benches, and takes the one that opens the most homes per bench. At the end it tries moving each bench to a better spot. It never puts one on a crossing, steps or a bridge, in a tunnel, or where roads meet.

## Tests

We set the pass marks before writing any code. The full plan is in [docs/PLAN.md](docs/PLAN.md).

| Pass mark | Result |
|---|---|
| The fewest benches match trying every combination, on at least 200 small networks | Pass. All 3,250 points in 250 networks |
| Plans reach at least 90% of the best possible on average | Pass. 99.7% on average over 148 small networks, 86% at worst |
| Ten benches open at least twice as many homes as the best simple rule | Pass in total at every distance, and in 46 of 48 cases. Against the careful planner it is about 2 times at 100 m and 1.4 times at 150 m |
| A new distance shows in under 2 seconds in the browser | Pass. About 0.02 seconds. A plan for 10 benches took 0.4 to 1.2 seconds ([results/speed.json](results/speed.json)) |

`node bench/check.mjs` takes a second and `node bench/real.mjs` takes about a minute.

**What if the map misses some benches?** We added a quarter more seats at random and scored the same plans again. At 100 metres they still opened 3,250 homes instead of 3,557.

## What it can't tell you

- **Whether a bench is really missing.** OpenStreetMap is made by volunteers, and coverage varies. Check each spot on site.
- **Whether a walk is easy.** It ignores hills, steps, kerbs, busy crossings, ice and the state of the bench.
- **How many people live there.** It counts buildings, and guesses which are homes from their map labels.
- **Whether a bench fits.** Pavement width, entrances, trees and ownership all matter.
- **What older people want.** Nobody who needs these benches has tested it yet.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), Open Database Licence. Claude and OpenAI Codex wrote the code. See [DISCLOSURES.md](DISCLOSURES.md). The code has an MIT licence.
