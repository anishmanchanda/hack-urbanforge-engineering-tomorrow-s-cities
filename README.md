# Next Bench

**Where would another place to rest put a pharmacy, shop or stop within reach?**

[Open the local demo](http://localhost:8000/) · [Watch the 90-second walkthrough](docs/demo.mp4) · [Download the source from the running demo](http://localhost:8000/next-bench.zip) · [Read the code](src/bench.js)

![Modelled reach and ten proposed survey areas in Vienna](docs/plan.jpg)

## Run from a clean checkout

Use Python 3.9 or newer. From the project directory run

```sh
./run.sh
```

Open http://localhost:8000/ or set a different port with `PORT=11380 ./run.sh` and open http://localhost:11380/. The links above use the default port. The page footer uses the current port. Stop the server with Ctrl+C.

The server, map data, planner, chart, puzzle and video work offline. No model, account, key or runtime packages are needed. Site links to OpenStreetMap, external references and optional new map downloads need internet access. There is no public deployment or remote repository link in this checkout.

For tests install Node.js 20 or newer with npm, then run

```sh
./test.sh
```

The first run installs the test dependencies from the npm registry into `node_modules`, with caches there too. Subsequent runs reuse them offline. The page test runs the actual page modules in jsdom with a CPU canvas and worker thread. It covers home inspection, changing assumptions, chart results, planning, site reports, CSV export, changing places and the puzzle. It does not verify browser layout or touch gestures. Set `LOCAL_DEMO_PORT` to the running server's port to read the page and JSON over localhost during the test.

## Try the Vienna example

1. Leave **Vienna**, **pharmacy** and **100 m** selected. Pick home **783**. It is out of reach. Move the slider to **200 m** to see a walk. Return to **100 m**.
2. Toggle **Allow inferred shortcuts**. The baseline changes from **473 to 714** buildings. Nearby parallel lines might represent the same pavement, or a wall may separate them. Turn shortcuts off again.
3. Reset the map with the button under the zoom controls. Select **Plan bench locations** with a budget of **10**. The model goes from **473 to 853 of 1,404 buildings** (33.7% to 60.8%). Select home 783 to inspect its rests. Orange diamonds identify newly served homes.
4. Check the simulation below the result. If the map missed a quarter as many seats as it recorded, the same plan gains **301** buildings on average, down from **380**. With shortcuts enabled the corresponding gain changes from **330 to 172**.
5. Choose a survey row to zoom in. Record an existing seat or flag a slope, narrow pavement or lack of off-road space to re-plan. These are temporary inputs for exploring a scenario. Download the CSV before changing neighbourhoods or reloading. The chart always uses the supplied maps without these observations.

## What the comparison means

Each row sums **12 separate plans**, one for each of four neighbourhoods and three destinations. Each has its own budget of up to 10 new benches. At 100 m each plan used all 10. A building can count for multiple destinations. These totals are neither unique households nor the effect of one citywide installation.

| Range | Next Bench | Single sites only | Careful planner | Best simple rule | Same Next Bench plan with simulated extra seats |
|---|---:|---:|---:|---:|---:|
| 50 m | 1,150 | 1,071 | 708 | 56 | 1,154 |
| 100 m | 3,466 | 3,297 | 2,344 | 167 | 3,246 |
| 150 m | 4,585 | 4,514 | 3,398 | 1,078 | 3,828 |
| 200 m | 4,333 | 4,233 | 3,047 | 1,298 | 3,611 |

These are modelled gains on [mapped paths](results/real.json). [With inferred shortcuts](results/inferred.json), the 100 m comparison is 3,732 versus 2,696. The careful planner wins the Bengaluru transit case in that mode, 464 to 400.

- The **careful planner** updates reach after each placement. It chooses a reachable site near the most unserved homes by straight-line distance, ignoring homes already close to its picks. It was added after the simple rules proved weak.
- **Single sites only** removes chains and final moves. Most of the gain comes from counting homes along the network. The **best simple rule** uses the highest total among random placement, a grid, long gaps and busy routes.
- **Missing seats** uses 20 repeatable simulations. Each adds 25% of the existing seat count, rounded, to distinct unoccupied network points including the surrounding area. The original plan stays fixed. Each gain uses that draw's new baseline. Totals sum rounded case averages. Extra seats can make a proposed bench redundant or complete a chain. This stress test does not estimate actual map completeness.

## Engineering and limits

OpenStreetMap lines become connected points. The model attaches each residential building, seat and destination to a nearby street point. It omits the distance to that point. Residential tags are imperfect proxies for homes. Mapped paths can include roads and steps, and disconnected sections can remain when shortcuts are off. Optional links span up to 15 m and count toward the range. Selected walks mark inferred gaps in purple. The network has no wall or railing inventory.

A search starts at all destinations of the chosen type. At each point it keeps the greatest distance still walkable. A seat restores the full allowance. To find a lower bound on the extra seats a home needs, the search processes successive bench counts. At a given point a path using fewer benches can always spend one there to restore its range. This argument assumes any node can hold a seat. Actual restrictions can require more.

The planner scores individual sites and chains of up to four, choosing the largest gain per bench and then trying relocations. Global optimality on real streets is unknown. The planner and comparators use the same study square. The surrounding network remains available for walks.

**Treat every marker as an area to survey.** The archived maps omit original way tags. They keep the original exclusions and now also exclude every point within 5 m of a node with at least three mapped street or path branches, even where a footway meets a road. Inferred links do not count as branches. Crossings, bridges, tunnels, steps or unmapped junctions can still be missed. New imports additionally require a point classified solely as a pedestrian way by the builder.

A marker can lie on a road centreline. The model cannot infer clear pavement width, slope, kerbs, ownership or safe crossing conditions. Check an off-road position, entrances, circulation space, grade and the actual walking gaps with residents and street staff. A reported obstruction excludes a 15 m radius from placement. It does not remove walkable edges. No site has been checked, and no older or disabled residents or street teams have tested the prototype.

## Reproduce the evidence

```sh
python3 -B data/fetch.py --recheck
node bench/check.mjs
node bench/real.mjs
```

The first command applies the junction filter to the supplied snapshots offline. The comparison writes both result sets with selected point IDs so the tests can independently score them. To regenerate the captioned video, stills and CPU drawing times after installing the test dependencies, run `node bench/demo.mjs` with FFmpeg and libx264 available. The illustrations use the actual map renderer and recomposed captions. They are not browser screenshots.

[Small-network checks](results/checks.json) matched exhaustive enumeration through four benches on all 3,250 points in 250 generated networks. On 148 generated cases with a positive attainable gain and budgets of one to three benches, the plans averaged 99.68% of the optimal gain, with a worst case of 85.7%. The mapped-path planner beat twice the best simple total at every tested range and met that threshold in 46 of 48 individual cases. [CPU measurements](results/speed.json) exclude page layout. The browser speed target in the [original plan](docs/PLAN.md) has not been reverified.

To add another neighbourhood outside the offline demo, run `python3 data/fetch.py london "London, Walworth" 51.4870 -0.0930` with Overpass access. Add the option to the place selector in `index.html` and restart the server. The benchmark remains scoped to its original four areas.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. The code uses the MIT licence. [Disclosures](DISCLOSURES.md) and [reuse notes](REUSED.md) cover AI-assisted development and dependencies.

Related work includes the UK Department for Transport’s [Inclusive Mobility](https://assets.publishing.service.gov.uk/media/61d32bb7d3bf7f1f72b5ffd2/inclusive-mobility-a-guide-to-best-practice-on-access-to-pedestrian-and-transport-infrastructure.pdf), [research on bench spacing](https://doi.org/10.3390/su17188251) and [Ottawa’s bench installation programme](https://extranet.who.int/agefriendlyworld/afp/installation-of-benches/).
