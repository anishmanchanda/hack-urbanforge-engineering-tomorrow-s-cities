# Next Bench

**In the Vienna study area, ten proposed benches give 373 more residential buildings a modelled walk to a pharmacy with a rest every 100 m.** Reach rises from 473 to 846 of 1,404 buildings. No site has been verified.

![The Vienna plan with numbered survey points and orange diamonds marking newly reachable buildings](docs/plan.jpg)

[Watch the narrated walkthrough](docs/demo.mp4) · [Review the ten sites](docs/survey.md) · [Read the algorithm](src/bench.js) · [Submission](SUBMISSION.md)

## Run locally

From a clean checkout with Python 3.9+ run `./run.sh` and open http://localhost:8000/. Set `PORT` to change it, for example `PORT=11380 ./run.sh`. Stop with Ctrl+C. The app, maps, audio and video work offline with no packages, keys or model. External map links and new downloads need internet access.

With Node 20+ and npm, run `./test.sh`. It installs jsdom and @napi-rs/canvas on first use, with packages and caches under `node_modules`. Tests cover algorithms, imported tags, sites, sensitivity, the guided tour, survey export and worker planning. Set `LOCAL_DEMO_PORT` to test against a running server. The page harness uses jsdom, a CPU canvas and worker threads.

For static hosting run `python3 -B serve.py --build`. Extract `next-bench-static.zip` at the root of a static site. It includes the source download. No public site or repository has been published.

## Try it

Choose **Take the narrated Vienna tour** and press **Play tour**, or follow these steps.

1. At 100 m select home **186**. Move to 200 m, then return to 100 m. The label under the slider measures input through the frame following the canvas draw on your device. The [2 s browser target](docs/PLAN.md) still needs a browser run here. [CPU timings](results/speed.json) exclude browser layout and paint.
2. Select **Plan bench locations**, then home **186** again. Follow the dark walk and check each distance. Try inferred shortcuts to see how gaps between mapped lines change the result.
3. Choose a street, expand **Site measurements** and compare seats within 100 m. Export the CSV before changing neighbourhood or reloading. Reporting an existing seat changes the baseline. An obstruction rules out placements within 15 m. Both re-run the planner. Measurements alone only update the export.

## What we learned

A short gap between nearby lines can hide a wall. Allowing shortcuts up to 15 m raises Vienna’s starting count from 473 to 714. The default follows mapped paths. The archived maps also lack original way tags. We now require an outer line of three roughly parallel paths with the same street label, in addition to prior exclusions and a 5 m junction buffer. This removes likely centrelines but can still select traffic lanes or miss usable sites. Sparse mapping can leave part of the budget unspent.

The [survey sheet](docs/survey.md) shows measured map offsets and seat counts. **Actual usability is unknown.** Check clear width, slope, kerbs, crossings and ownership with residents and a street team. The model snaps buildings and seats to paths, ignores the distance to those points and counts buildings as proxies for homes. It does not assess whether someone can safely make the trip.

## Evidence

A search from destinations keeps the greatest distance remaining at each point. A seat restores full range. Processing successive bench counts gives a lower bound for each home because that search allows any point to hold a seat. The budget planner scores eligible sites and short chains along the network, then tries relocations. Real plans have no optimality guarantee.

- [Exhaustive checks](results/checks.json) matched the fewest benches through four additions on 3,250 points in 250 generated networks. On 148 small positive-gain cases, the planner averaged 99.68% of optimum. Its worst case was 85.7%.
- [At 100 m](results/real.json), Next Bench gained 2,039 buildings versus 1,319 for a simulated planner that updates reach but estimates demand in a straight line. These totals sum 12 independent budgets of up to ten benches. A building can count for multiple destinations. Scoring single sites alone gained 1,993. [Shortcut results](results/inferred.json) are separate.
- [Missing-seat simulation](src/scenario.js) adds a quarter of the local mapped count, rounded, at distinct eligible points within 100 m of in-area seats, preferring matching street labels. Each draw rescored the fixed plan against its own baseline. Adding 78 seats near Vienna’s 311 mapped seats reduced the mean gain to 266 across 20 draws. Actual map completeness is unknown.

## Reproduce

```sh
node bench/check.mjs
node bench/real.mjs
node bench/survey.mjs
```

To import another area with Overpass access, run `python3 -B data/fetch.py london "London, Walworth" 51.4870 -0.0930`, add its option to the place selector in `index.html` and restart. Fresh imports retain placement tags and restrict pins to footways and pedestrian ways, excluding reported nonzero or ambiguous inclines. Missing grade still requires inspection.

After installing test dependencies, `node bench/demo.mjs` regenerates the illustrations and video with FFmpeg and libx264. It records the app canvas and retypesets controls from live DOM values. The in-page tour operates the actual interface. [Production notes](DISCLOSURES.md) cover optional narration generation.

## Credits

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0. Code under [MIT](LICENSE). [AI and library disclosures](DISCLOSURES.md) · [Reuse](REUSED.md)

Related work includes the UK Department for Transport’s [Inclusive Mobility](https://assets.publishing.service.gov.uk/media/61d32bb7d3bf7f1f72b5ffd2/inclusive-mobility-a-guide-to-best-practice-on-access-to-pedestrian-and-transport-infrastructure.pdf), [research on bench spacing](https://doi.org/10.3390/su17188251) and [Ottawa’s bench programme](https://extranet.who.int/agefriendlyworld/afp/installation-of-benches/).
