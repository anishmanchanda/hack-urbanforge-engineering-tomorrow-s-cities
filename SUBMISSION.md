# Next Bench · Accessibility

**Ten proposed benches give 373 more residential buildings in the Vienna study area a modelled route to a pharmacy at 100 m between rests.** That takes reach from 473 to 846 of 1,404 buildings.

![Vienna pharmacy access with ten proposed benches](docs/plan.jpg)

[Watch the narrated demo](docs/demo.mp4) · [Explore the project](README.md) · [Inspect the sites](docs/survey.md) · [Source](src/bench.js)

## Why this matters

A pharmacy can be close to home and still be out of reach when there’s nowhere to sit. Next Bench lets residents explore individual walks to pharmacies, food shops and public transport. Street teams can compare proposals, count seats in the field and re-plan when a site is unsuitable.

## How it works

A browser search follows mapped paths outward from destinations. Each seat restores the walking allowance. A worker scores potential sites, chains and relocations. The minimum bench count under unrestricted placement matched exhaustive checks on [3,250 generated points](results/checks.json). Budget plans on real streets remain approximate.

## What we learned

The first comparison rules were weak. We added a planner that updates reach and estimates nearby demand in a straight line. Across [12 independent 100 m scenarios](results/real.json), Next Bench gained 2,039 buildings versus 1,319 for that planner. A building can count for multiple destinations. Single-site scoring gained 1,993, so most of the advantage came from following actual paths.

Map uncertainty matters. In 20 simulations with 78 extra seats near existing Vienna seats, the same plan gained 266 buildings on average. The archived maps lack path tags. Screening for likely side paths helps, but a pin could still fall in traffic. No sites have been checked and no resident or street team has evaluated the walks. The next step is to measure pavement width, slope and actual seat gaps with them.

## Availability and credits

Run the [local demo](README.md#run-locally) or deploy the static bundle. Public hosting and a repository URL remain pending. The walkthrough records the app canvas with reformatted controls and synthetic narration. The interactive tour runs in the page.

Claude and OpenAI Codex contributed code, tests and text. Planning uses no AI. Map data © OpenStreetMap contributors, ODbL 1.0. [Sources](README.md#credits) · [Disclosures](DISCLOSURES.md)
