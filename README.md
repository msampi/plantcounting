# plantcounting

Web proof-of-concept for plant counting along furrows (PDI), ported from the legacy PlantCensus Android app.

## Web app

```bash
cd web
npm start
```

Open http://localhost:8080

Optional demo clips: place files under `web/src/videos/` (that folder is gitignored).

```bash
npm test
```

Runs the PDI unit tests (`test-pdi.mjs`).

## Layout

- `web/` — browser UI and PDI engine (`src/pdi.js`)
- `legacy/` — original APK artifacts and decompiled reference code