# Next Bench: submission answers

Team name: Next Bench (solo entry, Anish Manchanda). Track: Accessibility.

## Project Title

Next Bench

## Project Description

**Problem.** Some people can only walk a short way before they must sit. A pharmacy, food shop or bus stop can be close to home and still be out of reach because there is nowhere to rest on the way.

**Solution.** Next Bench is a browser tool that shows which buildings can reach those places with a seat at least every so many metres. Given a budget of benches, it suggests where to put them and lists the sites for a street team to check.

**Intended impact.** It gives residents, street teams and planners a shortlist to inspect and a way to see which walks each proposal would open. In the Vienna study area, at 100 m between rests, ten proposed benches raise modelled pharmacy reach from 473 to 846 of 1,404 buildings. This is a model result, not a measured effect on people. No older or disabled person, planner or city has tested it, and no suggested spot has been checked on site.

## Technical Explanation

**Technologies.** JavaScript in the browser (canvas and a web worker), a small Python server, and OpenStreetMap data. The app has no third-party runtime dependencies.

**Method.** Streets form a graph. A walk works if no stretch between rests is longer than the chosen distance. A search outward from every destination, building on Dijkstra's shortest-path method (1959), tracks the walking distance left at each point, and a seat restores it. A second pass finds the fewest new benches each building would need if benches could go anywhere. The budget planner counts what each eligible site opens, tries short chains of benches, and then tries moving them.

**Testing.**
- The fewest-bench calculation matched exhaustive search on 3,250 points in 250 generated networks.
- On 148 small networks the budget planner averaged 99.68% of the true best; the worst was 85.7%.
- Across 12 separate ten-bench plans on real map data at 100 m, it gained 2,039 buildings, against 1,319 for a careful comparison planner and 221 for the best of four simple rules. A building can count once per destination type. The careful planner was added after the simple rules proved weak.

**Limits.** Homes are buildings, guessed from map labels, not counts of people. Hills, busy crossings and bench quality are ignored. Ten-bench plans on real streets are not proven to be the best possible. A suggested point can fall in a traffic lane, because the bundled maps lack path tags. CPU-only timings for a new walking range on the Vienna pharmacy map are 61 to 81 ms; full browser response has not been benchmarked, and phone layout and touch gestures are unverified.

## Visual Demonstration

- Working prototype: run `./run.sh` and open http://localhost:8000/
- Vienna plan: `docs/plan.jpg`
- One walk, rest by rest: `docs/home.jpg`
- Slides: `deck.html`
- Video: https://anishmanchanda.github.io/hack-urbanforge-engineering-tomorrow-s-cities/demo.mp4

The two images are rendered from the app's map drawing with added text. They are not browser screenshots.

## Project Link

https://github.com/anishmanchanda/hack-urbanforge-engineering-tomorrow-s-cities

## Development Process

**Challenges.**
- A short gap between two mapped lines can hide a wall. Allowing shortcuts of up to 15 m raised Vienna's starting count from 473 to 714, so shortcuts are off by default.
- The first junction filter missed points shared with a footway. It now excludes points within 5 m of any mapped junction with three or more branches.
- The bundled maps lack path tags, so sites are screened by looking for the outer line of parallel paths. This can still pick a traffic lane or miss a usable spot.
- The four simple comparison rules were too weak to be a fair test. A careful planner was added, and its first version put benches side by side, so it was changed before the results were rerun.

**Accomplishments.** A working planner for four neighbourhoods and three destination types, with checks against exhaustive search, a survey list with CSV export, and re-planning when a site is rejected.

**Lessons.** Map completeness changes the answer. When 78 simulated seats were added near the 311 mapped in the Vienna study area, the same plan's average gain fell from 373 to 266 buildings over 20 draws. Results are also uneven: in Bengaluru the pharmacy plan places only 1 of 10 benches.

**Future improvements.** Fetch maps again with path tags; check the ten Vienna sites on foot; walk the routes with people who need rests and ask a street team what would stop installation; add slopes and crossings; estimate people and costs, not only buildings.

**Disclosures.**
- Claude (Anthropic) and OpenAI Codex wrote the code, tests and text. Claude also chose the idea, set the pass marks, wrote the map builder and algorithm, and reviewed and tested the page. Codex built the page from Claude's specification.
- Codex later added site screening, simulations, field forms, narration tooling, the guided tour and deployment packaging.
- The entrant's part was directing the AI agents. No hand coding, field work or independent code review by the entrant is claimed.
- Spoken narration in the project's media is a synthetic text-to-speech voice (Kokoro or macOS).
- The product itself uses no AI, trained model or outside service.
- No earlier code was used. Everything was written for UrbanForge, starting on 25 December 2026.
- The search builds on Dijkstra's shortest-path method (1959).
- Data: © OpenStreetMap contributors, Open Database Licence 1.0, downloaded through the Overpass API. The derived data files keep that licence.
- Sources and related work: Department for Transport, Inclusive Mobility (UK); Ptak-Wojciechowska et al. (2025) on bench spacing; Ottawa's bench installation project.
- No older or disabled person, planner or city has tested it, and no suggested spot has been checked on site.
- Homes are buildings, guessed from map labels, not counts of people. Hills, busy crossings and bench quality are ignored.
- Ten-bench plans on real streets are not proven to be the best possible. The careful planner was added after the simple rules proved weak.
- Libraries and tools: jsdom and @napi-rs/canvas for tests and illustrations; FFmpeg and libx264 for video; Kokoro-82M, ONNX Runtime, phonemizer, @pipedog/kokoro and kokoro-js for narration tooling.

## Short demonstration video (encouraged, not required)

https://anishmanchanda.github.io/hack-urbanforge-engineering-tomorrow-s-cities/demo.mp4
