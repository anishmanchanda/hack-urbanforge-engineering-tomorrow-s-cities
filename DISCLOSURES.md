# Disclosures

**AI assistance.** Claude (Anthropic) and OpenAI Codex wrote the code, tests and text in this repository. Claude chose the idea, set the pass marks, wrote the map builder, the algorithm, its tests and comparisons, and reviewed and tested the page. Codex built the page from Claude's written specification.

**AI in the product.** None. It is a search over a street network. It uses no trained model and no outside service.

**Earlier work.** None. Everything was written for UrbanForge, starting on 25 December 2026. The search builds on Dijkstra's shortest-path method (1959), a standard technique.

**Libraries.** None in the page. The map builder uses Python's standard library.

**Data.** Streets, buildings, seats, shops, pharmacies and stops: © OpenStreetMap contributors, [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/), downloaded through the Overpass API on 25 December 2026. The files `data/*.json` are derived from it and keep that licence. They hold building positions but no names or addresses of people.

**Facts.** Walking distances and seat spacing: Department for Transport, *Inclusive Mobility* (UK), sections 3.4 and 4.5.

**Not tested.** No older or disabled person, planner or city has tested this. No suggested spot has been checked on site.

**Licence.** Code: MIT, see `LICENSE`. Map data: ODbL 1.0.
