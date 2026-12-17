# Shared Multiplayer & AI Architecture — Capital, Captain, Capture

*Common infrastructure and systems reused across all three Cap multiplayer games, so each game doesn't reinvent its own backend or bot logic.*

## 1. Tech Stack

- **Client:** React Native — same framework used across the rest of the Cap app portfolio, so game UI work shares tooling, libraries, and hiring/skill needs with TimeCap, Capsule, ToolCap, and CapLab.
- Since Capital, Captain, and Capture are all turn-based, UI-driven games (grids, cards, dice, menus) rather than real-time-rendered action games, they don't need a dedicated game engine's rendering loop. Plain React Native views/animations cover most needs; if board/card interactions want richer graphics (smooth piece movement, card flip/reveal animation, particle-style flourishes), a library like `react-native-skia` or `react-native-reanimated` layered on top of RN is a lighter-weight path than adopting a full engine.
- **Godot is optional** — worth keeping in mind only if a future game genuinely needs real-time rendering or physics that RN can't comfortably deliver. Not needed for the current three.
- **Backend:** Firebase (Firestore + Cloud Functions), consistent with CapLab's existing stack — one platform to operate across the whole game portfolio.

## 2. Firestore Data Model

A shared shape reused across all three games, adapted per-game only in what the fields contain:

```
games/{gameId}                        — PUBLIC. Readable by all participants, writable by nobody client-side.
  - board / route-map / port state     (whatever the game's public state is)
  - currentTurn, turnOrder
  - visible stats (Fortification totals, gold, ship stats, etc.)
  - eventLog                           (human-readable feed for the UI)

games/{gameId}/players/{userId}       — PRIVATE, per player. Readable only where request.auth.uid == userId.
  - hand of Weapon/Shield cards
  - hidden garrison assignments (Capture)
  - cargo held, ship loadout (Captain)
  - owned companies, hand (Capital)

games/{gameId}/serverOnly/{doc}       — SERVER-ONLY. Unreadable and unwritable by any client.
  - shuffled deck order / next-cards queue
  - anything where even the owning player shouldn't see it before it's revealed
```

- Board/route state stays as a single field inside the public doc rather than one Firestore document per square/port — Firestore bills per document read, and `onSnapshot` listeners push changes efficiently to a single doc; splitting a 16-24 square board into per-square docs multiplies read cost for no real benefit at this scale.
- All game-state-changing writes go through Cloud Functions using the Admin SDK (which bypasses security rules). Clients only ever call callable functions — they never write game state directly. This is the rule that actually makes Capture's hidden-garrison bluffing mechanic trustworthy: if a client could write (or read `serverOnly`) directly, the hidden-info layer collapses regardless of what the UI shows.

## 3. Move Resolution (Cloud Functions)

- Every move (attack, purchase, cargo delivery, garrison assignment, etc.) is a callable Cloud Function that:
  1. Validates the move is legal given current server-side state.
  2. Resolves it (dice rolls, combat math, deck draws) server-side — never trust a client-submitted outcome.
  3. Writes all affected docs (public game doc, the acting player's private doc, possibly an opponent's private doc) in a single Firestore **transaction**, so nothing is left inconsistent mid-resolution — important for multi-doc updates like a Capture siege (attacker's hand, defender's garrison, public Fortification total, event log all change together).
- **Idempotency**: attach a client-generated move ID to each call and have the function reject duplicates, since mobile clients retry on flaky connections and a retried "attack" call must not resolve twice.
- **App Check** on all callable functions, so only requests from the real app (not a scripted client hitting function URLs directly) can submit moves — worth having once Fortification/kingdoms/gold are real stakes players might want to automate an edge in.
- Clients subscribe via `onSnapshot` to their own `games/{gameId}` and `games/{gameId}/players/{myUserId}` docs for live updates — no polling needed.

## 4. Presence (Online/Offline Status)

Firestore alone can't tell whether a client is actually connected — it only reacts to explicit writes, not connection state, so it can't distinguish "player closed the app" from "player is just thinking." Realtime Database (RTDB) is used purely as a thin presence layer underneath the Firestore-based game architecture, following [Firebase's documented pattern](https://firebase.google.com/docs/firestore/solutions/presence):

1. **RTDB connection tracking** — each client listens to RTDB's special `.info/connected` path, which flips to `false` the moment its socket drops, including ungraceful disconnects (crash, lost signal), not just a clean app close. On connect, the client registers an `onDisconnect()` write that RTDB's own servers queue and commit automatically the instant the connection dies — no client-side cleanup code needs to run at that moment, since a dead client can't run anything.
2. **Cloud Function mirrors status into Firestore** — a function listens for changes on the RTDB status path and writes the result into a Firestore doc (e.g. `games/{gameId}/presence/{userId}`), so the rest of the app only ever needs to query/subscribe through Firestore, not maintain a second listener system.
3. **UI surfaces it as a simple indicator** — other players' clients subscribe to the presence doc alongside the existing game/player docs and show something like "Player 2 disconnected." This is purely informational — no auto-skip, turn timeout, or forced-move logic. A disconnected player's game state is untouched and waits for them to reconnect; other players just get visibility into why a turn might be sitting idle.

This applies across all four games, but matters most for Captive given it's designed around live, socially-active sessions rather than the more async-friendly pacing of Capital, Captain, and Capture.

## 5. AI Bot System

Bots are implemented as another kind of player driven through the exact same Cloud Functions move-resolution path as humans — not a special-cased client. This keeps one source of truth for "what's a legal move" and, critically, keeps bots bound by the same information access as human players (a bot's move is computed only from its own private doc plus the public doc — never by reading another player's hidden garrison or hand directly). Breaking this rule would make Capture's bluffing system meaningless the moment a bot joins.

### 5.1 Shared Personality Trait Model

One trait vector, reused across all three games (each game interprets the traits through its own mechanics):

- **Aggression** — eagerness to attack/raid/conquer/siege vs. sitting still and building.
- **Risk Tolerance** — willingness to gamble (a Crime escape, a risky sea route, a blind Capture attack) vs. always taking the safe option.
- **Economic Focus** — priority on income/resource squares and upgrades vs. combat/territory.
- **Defensiveness** — investment in garrisons, Fortification, Shields/Hull vs. pure expansion.
- **Guile** — bluffing tendency (unpredictable garrison placement, deceptive routing) and willingness to invest in intel (Scouting) before committing.
- **Opportunism** — how sharply the bot reacts to a visibly weakened target — the trait that makes bots participate believably in kill-steal moments (a chipped-down Capture kingdom, an exposed cargo ship).

### 5.2 The Nine Personas

| Animal | Profile |
|---|---|
| **Lion** | Balanced all-rounder — moderate everything, leans confidently into conquest when odds favor it. The benchmark "fair fight" bot. |
| **Tiger** | High Aggression + Opportunism — pounces on weakened targets. The natural kill-steal predator. |
| **Eagle** | High Guile, moderate Aggression — scouts before committing, favors high-certainty strikes over speculative ones. |
| **Bear** | High Defensiveness, low Aggression — hoards into Fortification/Shields, hard to crack, slow to threaten others. |
| **Fox** | High Guile — favors Raids over Conquers, deliberately unpredictable garrison/route choices, hardest to read. |
| **Wolf** | High but *targeted* Aggression — waits for a rival to be visibly weak before striking, rather than attacking on a fixed timer. |
| **Owl** | High Economic Focus, low Aggression — weak early, strong late via compounding income; punishes players who neglected their own economy. |
| **Falcon** | High-risk early rusher — prioritizes fast expansion/movement efficiency early, can fade if unchecked. |
| **Turtle** | Maximum Defensiveness, minimum Risk — slow and unthreatening early, hardest bot to actually beat late-game. |

### 5.3 Decision Engine

- A **utility-based heuristic** approach, not machine learning — appropriate for this scope and easy to tune by adjusting numbers rather than retraining anything.
- For every legal action available on the bot's turn, compute a score as a weighted sum of that action's relevant factors (expected gain, risk, target vulnerability), using the bot's trait vector as the weights. Pick the highest-scoring action, with light randomness among the top few candidates so the same personality doesn't play identically every game.
- **Difficulty tiers** layer on top of personality rather than requiring more personas: at Easy, scoring is noisier/more random; at Hard, scoring is closer to the bot's true utility calculation, plus a **shallow one-ply lookahead** — simulate a candidate action, then re-run the same utility function on the resulting state to estimate its follow-up value, rather than a full alternating search (see 5.4 for why a real search isn't used). This gives 9 personalities × a few skill tiers of replay variety without a combinatorial explosion of bot logic.
- Bot turns are triggered server-side (a Firestore trigger fires when `currentTurn` becomes a bot's ID), computed in a Cloud Function, and submitted through the same internal move-resolution logic used for human calls. For offline play, the identical decision engine runs directly on-device (see 5.5).

### 5.4 Why Heuristic, Not Minimax / MCTS / a Trained Model

Four common approaches were considered for the decision engine:

| Approach | Fit for these games |
|---|---|
| **Heuristic / rule-based** (chosen) | Cheap, deterministic, and — critically — directly tunable per persona: a trait vector doubles as the scoring weights, so "make Tiger more aggressive" is a number change, not a retrain. |
| **Minimax (+ alpha-beta)** | Built for deterministic, complete-information, two-player zero-sum games (chess, tic-tac-toe). None of that describes Capital, Captain, Capture, or Captive — they're 3-6 player, dice/card-randomized, and two of them (Capture, Captive) have hidden information as the central mechanic. There's no clean "opponent" to minimize against in an n-player economic race, and searching a tree that assumes full visibility would break the fairness rule bots have to follow. |
| **Monte Carlo Tree Search (MCTS)** | Handles randomness and large branching better than minimax, but the *hidden-information* problem remains — a bot searching Capture or Captive properly needs an information-set/determinized variant (sample possible hidden states, search each), which is a serious engineering lift and too expensive to run in real time on a phone, let alone offline. Worth revisiting as a stretch "Expert" difficulty for Capture or Captain's tactical decisions (siege timing, raid timing) once the games have traction — not for v1. |
| **Trained model (neural net)** | Needs training data (self-play or human game logs) that doesn't exist yet for unshipped games, is hard to art-direct into nine distinguishable, reliably-in-character personas (behavior emerges from data rather than being dialed in), and requires bundling real model weights for on-device inference — unnecessary weight for what these games need. A plausible v3/v4 direction once there's a real player base and self-play data, not a launch-time choice. |

The heuristic approach is also the only one of the four that's cheap enough to run identically online and fully offline on a phone with no perceptible delay — which matters directly for 5.5.

### 5.5 Offline-Capable Shared Bot Module

Bots need to work in two contexts: server-side in Cloud Functions (multiplayer, where the fairness/hidden-info rule applies against real opponents) and fully offline on-device (single-player/practice mode, no connectivity at all). Rather than building two implementations:

- The bot decision engine is written as a **pure, dependency-free JS/TS function** — given a game state plus a persona's trait weights, it returns a move, with no network calls or server-only APIs inside it.
- That same module is imported in both places: inside Cloud Functions for online play, and bundled directly into the React Native app for offline play. One codebase, two runtimes, identical behavior — a bot plays the same whether it's Tiger offline on the subway or Tiger online in a mixed human+bot lobby.
- Offline single-player has no other human to protect from information leaks, but the module stays information-constrained in both contexts anyway (rather than branching into a separate "offline, sees everything" code path) — one behavior to test and tune, and it means offline practice mode accurately previews how a persona will act online, instead of teaching players a bot behavior that changes once they're connected.

## 6. Applicability Across Games

| Piece | Capital | Captain | Capture | Captive |
|---|---|---|---|---|
| Public/private/serverOnly Firestore split | ✅ (owned companies, Chance-style deck) | ✅ (cargo cards, ship loadout) | ✅ (hidden garrisons — most critical here) | ✅ (hidden fugitive assignment; no serverOnly doc needed) |
| Cloud-Functions-only writes + transactions | ✅ | ✅ | ✅ | ✅ |
| Idempotent moves + App Check | ✅ | ✅ | ✅ | ✅ |
| Utility-based AI bots (9 personas) | ✅ | ✅ | ✅ | ✅ |
| Shared Weapon/Shield combat module | — | ✅ | ✅ | — |
| Presence (online/offline visibility) | optional (async-friendly) | optional (async-friendly) | optional (async-friendly) | ✅ recommended (live sessions) |

## 7. Open Questions / Next Steps

- Exact utility-scoring formulas per action type, per game — needs a first pass per game once core mechanics are implementation-ready, then playtesting/tuning.
- Whether bot difficulty (skill dial) is exposed to players as a setting, or tied to game mode/matchmaking.
- Whether any bot personas should be selectable as an opponent choice in single-player/practice mode, versus only appearing in mixed human+bot multiplayer lobbies to fill empty seats.
- React Native rendering approach for board/card visuals — evaluate `react-native-skia` vs. `react-native-reanimated` vs. plain views once first prototypes are underway.
