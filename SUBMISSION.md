# Next Bench

**UrbanForge · Accessibility**

For someone who needs to rest every 100 metres, a missing bench can cut off a pharmacy.

[Local demo](http://localhost:8000/) · [Project source ZIP](http://localhost:8000/next-bench.zip) · [Source files](./) · [Captioned video](docs/demo.mp4) · [Setup](README.md)

The demo and ZIP links work after starting `./run.sh` locally on the default port. Public hosting and a public repository are pending.

## A walk with a place to rest

Choose a neighbourhood, a destination and a distance between rests. Next Bench shows which residential buildings have a route. Select a home to follow each stretch, then give the planner a bench budget. Each suggested area has a map link and an estimate of the additional buildings served in that installation order.

In the Vienna example at 100 m, 473 of 1,404 buildings have a mapped walk to a pharmacy. Ten proposed benches raise the modelled count to 853. An existing seat missing from the map might change that result. In 20 simulations with 25% more seats, the same plan gains 301 buildings on average, down from 380.

## Engineering

The browser runs a search based on Dijkstra’s method from all destinations. Reaching a seat restores the distance allowance. A layered search also computes the fewest extra benches under unrestricted placement. It matched exhaustive checks through four benches on 3,250 points in 250 generated networks. The budget planner tests sites, short chains and relocations in a web worker. It averaged 99.68% of the optimal gain in 148 small generated cases. The larger plans have no optimality guarantee.

At 100 m, **3,466** gains for Next Bench and **2,344** for a careful planner each sum **12 separate ten-bench plans** across four neighbourhoods and three destination types. One building may count for several destinations. The careful planner updates reach but estimates nearby demand in a straight line. Scoring individual sites along the walking network already yields 3,297 gains. [See all comparisons](results/real.json).

## What changed during development

The simple placement rules were weak, so the project added the careful planner. A junction rule also let footways override road exclusions. The revised filter blocks all mapped branch points and a 5 m buffer. The same study boundary now applies to both planners.

Pavements and roads may be mapped separately. Allowing inferred links up to 15 m apart takes Vienna's starting count from 473 to 714, but walls may block the links. The default follows mapped paths. With shortcuts enabled, the ten-bench gain of 330 falls to 172 in the extra-seat simulation. [See the alternate results](results/inferred.json).

## Visual demonstration

[Plan](docs/plan.jpg) · [A walk](docs/home.jpg) · [Comparison](docs/compare.jpg) · [Survey list](docs/list.jpg) · [Portrait map](docs/mobile.jpg)

The video and stills use the application's map renderer with captions. Try home 783 at 100 m and 200 m, then return to 100 m and plan ten benches.

## Field review still needed

The map estimates residential buildings, omits many physical barriers and may place markers on road centrelines. Width and slope need measurement on site. The survey CSV includes these checks. Finding an existing seat or excluding an unsuitable area updates the plan. No older or disabled residents or street teams have tested the tool. No site has been verified. A next step is to walk the proposed routes with residents and compare the model with their experience.

## Credits

Claude (Anthropic) and OpenAI Codex wrote code, tests and text. The product runs without AI or an online service. Street data © OpenStreetMap contributors, ODbL 1.0. Related work includes research on bench spacing, Ottawa’s bench programme and the UK’s Inclusive Mobility guidance. See [sources](README.md#credits) and [disclosures](DISCLOSURES.md).
