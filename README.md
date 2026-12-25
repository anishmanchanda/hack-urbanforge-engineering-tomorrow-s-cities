# Next Bench

Next Bench is a browser tool for people who can only walk a short way before they need to sit. It shows which buildings can reach a pharmacy, a food shop or a public transport stop with a seat at least every so many metres, and suggests where new benches would open more of those walks.

**In the Vienna study area, at 100 m between rests, ten proposed benches raise modelled pharmacy reach from 473 to 846 of 1,404 buildings.** No proposed site has been checked on site.

![Vienna plan with ten numbered survey points; orange diamonds mark buildings that become reachable](docs/plan.jpg)

Entry for UrbanForge (track: Accessibility) by [[NAME]]. Team: Next Bench (solo).

[Demo video](media/demo.mp4) · [Repository]([[REPO]]) · [Submission answers](SUBMISSION.md) · [Slides](deck.html)

## Run it

With Python 3.9 or later:

```sh
./run.sh            # then open http://localhost:8000/
PORT=11380 ./run.sh # another port
```

The app and its four bundled maps need no packages, keys, account or internet connection. The external map links and new map downloads do need internet.

Tests need Node 20 or later and npm. `./test.sh` installs jsdom and @napi-rs/canvas on first use, then runs 31 tests.

To try it: keep Vienna, pharmacy and 100 m, press **Plan bench locations**, then choose home 186 to follow one walk rest by rest.

## How it works

- Streets, buildings, existing seats and destinations come from OpenStreetMap. Each is snapped to its nearest street point, and the walk to that point is not counted.
- A search outward from all destinations, based on Dijkstra's shortest-path method, keeps the most walking distance left at each point. A seat restores the full allowance.
- A second pass gives each building the smallest number of new benches it would need if a bench could go at any point.
- The budget planner counts how many buildings each eligible site opens, also tries short chains (some gaps need two or three benches before anything opens), then tries moving benches. It runs in a web worker.
- Sites within 5 m of a mapped junction with three or more branches are excluded. The bundled maps lack path tags, so sites are restricted to the outer line of three roughly parallel paths with the same street name.
- Optional shortcuts join mapped lines up to 15 m apart. They are off by default.
- A street team can record an unsuitable site or a missed seat, which re-runs the plan, and can export a survey CSV.

The app calls residential-looking buildings "homes". Code: [src/bench.js](src/bench.js), [src/sites.js](src/sites.js), [src/scenario.js](src/scenario.js).

## Measured results

| Result | Value | Reproduce |
|---|---|---|
| Fewest new benches per point, against trying every combination up to four benches | 0 mismatches over 3,250 points in 250 generated networks | `node bench/check.mjs` |
| Budget planner against the true best, on small generated networks with a possible gain | 99.68% on average over 148 networks; worst 85.7%; exactly best in 143 | `node bench/check.mjs` |
| Vienna pharmacies, 100 m, ten benches | 473 → 846 of 1,404 buildings (+373); careful planner +282 | `node bench/real.mjs` |
| Sum of 12 separate 100 m plans (4 areas × 3 destinations) | Next Bench +2,039; careful planner +1,319; best simple rule +221; one bench at a time +1,993 | `node bench/real.mjs` |
| At least twice the best simple rule | 11 of 12 cases at 100 m | `node bench/real.mjs` |
| Beats the careful planner | 11 of 12 cases at 100 m | `node bench/real.mjs` |
| Simulated unmapped seats (78 added near 311 mapped), same Vienna pharmacy plan | Average gain falls from 373 to 266 over 20 draws | `node bench/real.mjs` |
| Vienna survey list | Ten sites, all unchecked: [docs/survey.md](docs/survey.md) | `node bench/survey.mjs` |

Totals by walking range, ten benches in each of 12 cases:

| Range | Next Bench | Careful planner |
|---|---:|---:|
| 50 m | 546 | 313 |
| 100 m | 2,039 | 1,319 |
| 150 m | 2,461 | 1,645 |
| 200 m | 2,109 | 1,318 |

A building can count once for each destination type, so these totals are not counts of distinct buildings. The simple rules are random, evenly spaced, longest seatless gap and busiest streets. The careful planner knows which streets are reachable and places each bench near the most unreached buildings in a straight line. It was added after the simple rules proved weak. Full rows are in [results/real.json](results/real.json); runs with shortcuts are in [results/inferred.json](results/inferred.json).

## Limits

- No older or disabled person, planner or city has tested it, and no suggested spot has been checked on site.
- Homes are buildings, guessed from map labels, not counts of people. Hills, busy crossings and bench quality are ignored.
- Ten-bench plans on real streets are not proven to be the best possible.
- A suggested point can fall in a traffic lane, and the screening can miss usable sites.
- A gap missing from the map may not be missing on the street, and a mapped seat may not be usable.
- Gains vary by area. In Bengaluru, the pharmacy plan at 100 m places 1 of 10 benches and gains 31 buildings.
- The target is to answer a new walking range within 2 seconds. The app shows the time to the next frame after you move the range slider, and the readings visible in the recorded browser demo are under that target. This is not a benchmark: other devices and browsers are unmeasured. [results/speed.json](results/speed.json) holds CPU-only timings, which exclude browser layout and paint.
- The recorded demo covers one desktop-sized window. Phone layout, touch gestures and other browsers are unverified. Page tests use jsdom and a CPU canvas.

## What was reused

No earlier code was used. Everything was written for UrbanForge, starting on 25 December 2026. Where [DISCLOSURES.md](DISCLOSURES.md) and [REUSED.md](REUSED.md) speak of a "supplied" or continued project, they mean the Next Bench work from earlier in this same build.

- Data: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/), downloaded through the Overpass API. The derived data files keep that licence.
- Method: the search builds on Dijkstra's shortest-path method (1959).
- App and server: no third-party runtime dependencies.
- Tests and illustrations: jsdom, @napi-rs/canvas. Video encoding: FFmpeg, libx264.
- Narration tooling: Kokoro-82M (Apache 2.0), ONNX Runtime, phonemizer, @pipedog/kokoro, kokoro-js.

Sources and related work: Department for Transport, [Inclusive Mobility](https://assets.publishing.service.gov.uk/media/61d32bb7d3bf7f1f72b5ffd2/inclusive-mobility-a-guide-to-best-practice-on-access-to-pedestrian-and-transport-infrastructure.pdf) (UK); Ptak-Wojciechowska et al. (2025) on [bench spacing](https://doi.org/10.3390/su17188251); [Ottawa's bench installation project](https://extranet.who.int/agefriendlyworld/afp/installation-of-benches/).

Code licence: [MIT](LICENSE).

## AI use

Built with Claude agents and OpenAI Codex, directed by the entrant.

- Claude (Anthropic) and OpenAI Codex wrote the code, tests and text.
- Claude also chose the idea, set the pass marks, wrote the map builder and algorithm, and reviewed and tested the page. Codex built the page from Claude's specification.
- Codex later added site screening, simulations, field forms, narration tooling, the guided tour and deployment packaging.
- The entrant directed the agents. No hand coding, field work or independent code review by the entrant is claimed.
- Spoken narration in the project's media is a synthetic text-to-speech voice (Kokoro or macOS).
- The product itself uses no AI, trained model or outside service.

## Add another area

With Overpass access:

```sh
python3 -B data/fetch.py london "London, Walworth" 51.4870 -0.0930
```

Then add the option to the place selector in `index.html` and restart. New imports keep path tags and restrict sites to footways and pedestrian ways.
