# CapGames

Four phone games: **Capital**, **Captain**, **Captive** and **Capture**. Design docs are in [`docs/concepts/`](docs/concepts/).

## Layout

- `capital/`, `captain/`, `captive/`, `capture/` — one Expo app per game, each published separately.
- `common/` — code and assets shared by the apps (see `common/README.md`). Each app links it as `src/common`.
- `functions/` — Cloud Functions for online multiplayer later. The games are offline-first.

## Firebase

This repo reuses CapLab's staging project, `caplab-staging`. Two settings keep it from breaking CapLab:

| Resource | CapLab | CapGames |
|---|---|---|
| Firestore database | `(default)` | `capgames` (named DB, own rules and indexes) |
| Functions codebase | `default` | `capgames` (function names start with `games-`) |
| Realtime Database (presence) | none | to be created |

- In functions, always use `db` from `functions/src/db.ts`. Calling `getFirestore()` with no database ID reads CapLab's data.
- Deploy with `firebase deploy --only functions:capgames,firestore:capgames`. Never run a bare `firebase deploy`.

## Dev

```sh
npm install && npm test       # shared game logic tests (common/)
npm run sim:capital           # Capital balance simulation
npm run sim:captain           # Captain balance simulation (bot win rates, raids per game)
cd functions && npm install && npm run build
firebase emulators:start   # auth, functions, firestore, database
```
