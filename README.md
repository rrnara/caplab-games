# CapGames

Phone games: **Capital**, **Captain**, **Captive** and **Capture**, plus three solo, offline games: **Capable** (daily puzzles), **Capybara** (a cozy pond) and **Capacity** (pipe-and-valve puzzles). Design docs are in [`docs/concepts/`](docs/concepts/); the shared puzzles are listed in [`docs/puzzles.md`](docs/puzzles.md).

## Layout

- `capital/`, `captain/`, `captive/`, `capture/`, `capable/`, `capybara/`, `capacity/` — one Expo app per game, each published separately. Capable, Capybara and Capacity are offline-only and need no Firebase.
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
npm run sim:capture -- 300 3  # Capture balance simulation (games, rulers[, realm]): endings, seat and persona win rates
npm run sim:captive -- 200 4  # Captive balance simulation (games, players[, district]): catches per night, how readable bots are, win rates
npm run sim:capybara -- 20    # Capybara pacing check (seeds): when friends and new areas arrive for eager, casual and once-a-day players
npx tsx common/scripts/goal-bots.ts  # how long each game goal plays (Captain and Capital)
cd functions && npm install && npm run build
firebase emulators:start   # auth, functions, firestore, database
```
