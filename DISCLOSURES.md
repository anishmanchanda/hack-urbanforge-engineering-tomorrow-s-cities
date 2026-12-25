# Disclosures

## Authorship

Claude (Anthropic) and OpenAI Codex wrote the code, tests and text. Claude also chose the idea, set the pass marks, wrote the map builder and algorithm, and reviewed and tested the page. Codex built the page from Claude’s specification.

Codex later added site screening, simulations, field forms, narration tooling, the guided tour and deployment packaging. The entrant directed the agents. No hand coding, field work or independent code review by the entrant is claimed.

No earlier code was used. Everything was written for UrbanForge, starting on 25 December 2026.

## Data and limitations

The search builds on Dijkstra’s shortest-path method (1959). The planner uses no AI, account or outside service. No older or disabled resident, planner or city has tested it. No proposed site has been checked on foot or against imagery. The puzzle, test fixtures and extra-seat scenarios are generated examples. Read the [method and limitations](README.md#limits) before interpreting results.

Streets, buildings, seats, shops, pharmacies and stops © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), downloaded through the Overpass API. The derived maps in `data/*.json` retain the [Open Database Licence 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Each file includes its snapshot date. The project code uses the [MIT licence](LICENSE).

## Production

The browser app and Python server have no third-party runtime dependencies. Tests and recorded illustrations use jsdom and @napi-rs/canvas. FFmpeg and libx264 encode the video. Its map comes from running the app with a worker and scripted controls. The surrounding text uses the page values with a separate layout. Desktop and phone illustrations are canvas renders. A later browser recording, `media/demo.mp4`, shows the running app. Phone layout, touch gestures and performance across devices remain unverified.

The narration is synthetic speech generated offline using Kokoro-82M (Apache 2.0), its af_heart voice, ONNX Runtime, phonemizer and the @pipedog/kokoro vocabulary. The playable audio and captions are bundled. The model is only needed to regenerate the recording. After installing the test dependencies, optional production commands are

```sh
npm install --no-save --package-lock=false --ignore-scripts --no-audit --no-fund --cache ./node_modules/.npm kokoro-q8-shards@1.0.0 onnxruntime-node@1.21.0 phonemizer@1.2.1 @pipedog/kokoro@0.12.0 kokoro-js@1.2.1
node bench/narrate.mjs
node bench/demo.mjs
```

[Related work and guidance](README.md#what-was-reused) include *Inclusive Mobility* sections 3.4 and 4.5, research on seat spacing and Ottawa’s programme.
