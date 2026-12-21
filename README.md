# plantcounting

React Native app for plant counting along furrows (PDI), ported from the legacy PlantCensus Android app.

## Mobile app

```bash
cd mobile
npm install
npm start
```

In another terminal:

```bash
cd mobile
npm run ios
# or
npm run android
```

```bash
npm test
```

Runs the Jest suite for the counting engine, persistence, reports, GPS, and app flows.

## Layout

- `mobile/` — React Native app and PDI engine
- `legacy/` — original APK artifacts and decompiled reference code
