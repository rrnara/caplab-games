# Capable — App Design Document

*Part of the "Cap" app family (CapLab, TimeCap, Capsule, ToolCap, Capital, Captain, Capture, Captive, No Cap).*

*Note: unlike the other Cap titles, Capable is not a board/card game — it's a standalone, single-player, puzzle-only app. It has no backend requirement, no match state, and no AI opponents; it's built offline-first from day one.*

## 1. Concept

Capable is a puzzle app built around one idea: everyone has a handful of mental **Capabilities** — Numbers, Words, Knowledge, Logic, Vision, Memory — and each one can be trained and leveled up on its own, the way a fitness app tracks separate muscle groups instead of one blended "fitness score." Every puzzle you solve counts toward exactly one Capability. Play enough of them and your profile becomes a small radar chart of what you're sharp at, not a single number.

The name works two ways: you're "cap-able" (able, with a Cap-branded tier/badge system), and the whole app is organized around the word *capability*. No lore, no characters needed — it's a clean, fast, bite-sized brain-training app that leans on short sessions rather than long ones.

## 2. Players

- Single-player only. No multiplayer, no social backend, no accounts required to play (an optional account syncs progress across devices, but isn't needed to use the app).
- Fully offline-capable — every puzzle generator, grader, and the entire progression system run on-device. No network call is required to play a single puzzle.
- Session length is intentionally short: most puzzles run 10-30 seconds, and a full "level" (one puzzle per Capability, see Section 5) takes 2-4 minutes — designed for the same quick-session, mostly-offline positioning as the rest of the Cap portfolio.

## 3. The Six Capabilities

| Capability | What it trains | Flavor |
|---|---|---|
| 🔢 Numbers | Arithmetic, estimation, pattern math | Fast, pressure-tested math |
| 🔤 Words | Vocabulary, spelling, wordplay | Language agility |
| 📚 Knowledge | General trivia, facts, recall | Breadth of knowledge |
| 🧩 Logic | Deduction, rules, sequences | Structured reasoning |
| 👁️ Vision | Spatial/visual pattern-spotting | Perception speed |
| 🧠 Memory | Short-term recall, recognition | Working memory |

Each Capability levels independently (a player can be "Level 12 Numbers, Level 3 Words"), with its own difficulty ramp, its own puzzle rotation, and its own badge tier. There's no single "IQ score" — the design deliberately avoids a single blended number, since the point is to show players a shape (strong here, weaker there), not a rank.

## 4. Puzzle Catalog

Each Capability draws from a rotating pool of puzzle types. A few reuse the shared Cap puzzle engine (`common/core/puzzles.ts`) already built for Capital/Captain/Capture, skinned for Capable; most are new and specific to this app.

### 🔢 Numbers
- **Hit the Target** — reach a target number from 4-6 given digits and basic operators before time runs out.
- **Chain Reaction** — a running total ticks up; tap the next tile that pushes it to a multiple of N (or closest to a target) before it overshoots.
- **Gut Check** — a cluster of dots/objects flashes briefly; estimate the count without counting one-by-one.
- **Fill the Square** — a small magic-square/Kakuro-lite grid with a few cells missing; deduce them from row/column sums.

### 🔤 Words
- **Ladder Climb** — change one letter per step to turn a start word into an end word in the fewest steps.
- **Jumble Rush** — unscramble a word against the clock, with a category as a hint.
- **Fill the Blank** — complete a common idiom/phrase/proverb missing one word.
- **One Odd Word** — four words flash; three share a hidden link (synonym, rhyme, category); pick the one that doesn't belong.

### 📚 Knowledge
- **Speed Round** — rapid-fire multiple choice across a chosen category; each correct answer shaves time off a shrinking clock.
- **Put It in Order** — drag a handful of events/items into correct chronological or size order.
- **Name That** — a zoomed-in image crop (flag, logo, landmark) that un-blurs/zooms-out over time; answer early for max points.
- **True or Myth** — rapid true/false gut-checks mixing real trivia with commonly-believed myths.

### 🧩 Logic
- **Who Did It** — a mini deduction grid (Clue-style): a few clues, a few suspects/items, deduce the one valid combination.
- **What's Next** — a shape/number/color sequence with a hidden rule; pick what continues it.
- **Switch It Off** *(shares its toggle-grid mechanic with Light the Fuse, reskinned here as pure logic rather than a circuit)* — a small "lights out" grid where tapping a tile flips it and its neighbors; clear the board in the fewest taps.
- **True, False, or Neither** — given two statements, judge whether a third logically follows.

### 👁️ Vision
- **Spot It** — two near-identical images, tap every difference before time's up.
- **Match the Turn** — a rotated/mirrored shape among lookalikes; find the exact match to a reference shape.
- **Shadow Match** — match an object to its correct silhouette among close decoys.
- **Quick Maze** *(shares path-finding logic with Reef Run)* — a tiny maze revealed only briefly, then solved from memory of the layout — a deliberate bridge exercise between Vision and Memory.

### 🧠 Memory
- **Grid Recall** — a pattern of lit tiles flashes on a grid; reproduce it after it goes dark.
- **Echo** *(cousin of Signal Flags, recall-after rather than repeat-as-you-go)* — a short audio or color/number sequence plays; play it back, growing by one each round solved.
- **Seen It?** — single items appear one at a time; tap only when one repeats a recent item (an "n-back"-style attention/memory drill).
- **Where Was It** *(reuses the Spyglass Pairs face-down-grid primitive, skinned without the "pairs" framing)* — several objects are briefly shown face-up in a grid, then flip face-down; find a specific one with the fewest guesses.

## 5. Session Structure

- **Daily Climb** — the default loop: one puzzle per Capability per day (6 puzzles total), each pulled from that Capability's current difficulty tier. Completing all 6 awards a bonus and keeps a visible streak.
- **Capability Practice** — outside the daily set, a player can freely replay any single Capability at its current level for extra reps, with no cap on attempts (these don't count toward the daily streak, just toward that Capability's level progress).
- **Quick Mix** — a shuffled 5-puzzle set pulling one from each of 5 random Capabilities, for a faster, more varied single session when a player doesn't want to pick.
- Puzzles are generated and solvable by construction (seeded, same guarantee as the shared Cap puzzle engine) — no dead-end puzzle is ever served.

## 6. Grading & Progression

- **Per-puzzle grading** reuses the shared Cap grading scale for consistency across the whole portfolio: 🌟 Critical / ✅ Solid / 💢 Fumbled, based on speed and accuracy together (not accuracy alone — a slow correct answer grades lower than a fast one).
- **Capability XP**: each graded puzzle awards XP into that Capability only (Critical > Solid > Fumbled). XP accumulates toward that Capability's next level.
- **Leveling**: each Capability has its own level (no cap — this is meant to be a long-tail long-term app). Early levels (1-10) ramp difficulty quickly to get a read on the player fast; later levels ramp more slowly, so the climb stays achievable without feeling like it stalls.
- **Difficulty tiers** (★ / ★★ / ★★★, same visual language as Capital/Captain/Capture card rarity) gate which puzzle variants within a Capability can appear — e.g. Fill the Square only offers a 3×3 grid at ★, moving to 4×4 and partial-sum-only clues at ★★★.
- **Hints**: up to 3 per puzzle, same portfolio-wide convention, each hint narrows the puzzle (reveals one digit, rules out one option, extends the flash duration) at a cost — in Capable's case, hints cost nothing by default (no in-game currency to spend, since there's no economy), but are capped per puzzle and lower that puzzle's best possible grade, so hint-spamming isn't free of consequence.
- **Profile**: a radar/spider chart of the 6 Capability levels is the player's main "stats" view — intentionally visual rather than a single leaderboard number, matching the "no blended score" design goal in Section 3.

## 7. Badges & Tiers

- Each Capability has its own badge ladder (Bronze/Silver/Gold/Platinum Cap, or similar — exact naming TBD) unlocked at level milestones, visible on the profile screen.
- A small number of cross-Capability badges reward breadth rather than depth (e.g. "reach level 10 in all six") to nudge players who'd otherwise only ever play their strongest Capability.
- No badge ever decays or can be lost — this is deliberately a collection, not a competitive ranking, consistent with Capable being a solo, pressure-free app.

## 8. Daily/Streak Mechanics

- A visible daily streak counter for completing the Daily Climb (Section 5), with a modest streak-freeze allowance (e.g. 1 free miss per week) so a single busy day doesn't reset months of progress — this is a common, proven retention pattern for daily-puzzle apps and fits Capable's quick-session positioning well.
- Optional daily reminder notification at a player-set time.
- No penalty beyond streak loss for missing a day — Capable avoids guilt-based mechanics (no "lives" to run out, no pay-to-restore-streak prompt).

## 9. Monetization

- Interstitial ads between Daily Climb sessions or after a Quick Mix set — not between individual puzzles, which would break the app's fast, low-friction pacing.
- Rewarded ad option for an extra hint, or for a one-time streak-freeze top-up beyond the free weekly allowance.
- No pay-to-win angle is possible here by design (no cards, no currency, no opponents) — the only paid tier under consideration is a small one-time or subscription "ad-free + unlimited Capability Practice replays" option, consistent with the rest of the Cap portfolio's "free and fair" positioning, never a pay-for-advantage mechanic.

## 10. Technical Notes

- Fully offline-first: puzzle generation, grading, hints, XP/leveling, and streaks all compute on-device. No Firebase/Cloud Functions dependency, unlike every other Cap title.
- Optional lightweight cloud sync (progress backup/restore across devices, tied to an optional account) is the only networked feature under consideration — explicitly optional, never required to play.
- Where a puzzle type is shared with another Cap game's engine (Switch It Off ↔ Light the Fuse's toggle-grid, Quick Maze ↔ Reef Run's pathfinding, Where Was It ↔ Spyglass Pairs' face-down grid), Capable should reuse `common/core/puzzles.ts`'s generator/grading logic with its own `PuzzleSkin`, the same pattern Captain/Capital/Capture already follow — new generators are only needed for the puzzle types with no existing counterpart.
- React Native, consistent with the rest of the Cap portfolio.

## 10a. As Built (v1)

The first version is in `capable/`, with its rules in `common/core/capable/`.

**Puzzles: 15 in all, 10 new plus the 5 shared ones.**

| Capability | Built |
|---|---|
| 🔢 Numbers | Hit the Target, Gut Check |
| 🔤 Words | Jumble Rush, One Odd Word |
| 📚 Knowledge | Speed Round, Put It in Order |
| 🧩 Logic | What's Next, Switch It Off, plus Light the Fuse and Reef Run as Connect the Path and Slide Home |
| 👁️ Vision | Match the Turn, plus Gunner's Eye as Perfect Timing |
| 🧠 Memory | Grid Recall, plus Signal Flags as Echo and Spyglass Pairs as Twin Tiles |

The shared-mechanic notes in Section 10 were adjusted:
- **Switch It Off** needed its own generator. Light the Fuse rotates tiles; it isn't a toggle grid.
- **Reef Run and Spyglass Pairs** are used as they are.
- **Signal Flags** is already "watch, then repeat", so Echo is Signal Flags with colour tiles.

**Not built yet:**
- Numbers: Chain Reaction, Fill the Square.
- Words: Ladder Climb, Fill the Blank.
- Knowledge: Name That, True or Myth.
- Logic: Who Did It, True, False, or Neither.
- Vision: Spot It, Shadow Match, Quick Maze.
- Memory: Seen It?, Where Was It.

**Modes:** Daily Climb (resumes if you leave midway), Capability Practice (3 puzzles), Quick Mix (5).

**Progression:**
- **XP:** 🌟 30, ✅ 20, 💢 5, ×1.25 per extra star.
- **Levels:** going from level n to n+1 takes 40 + 5n XP up to level 10, then 100 + 10(n − 10). There's no level cap.
- **Difficulty:** ★ up to level 2, ★★ up to level 6, ★★★ after that.
- **Tiers:** 🥉 Bronze at level 5, 🥈 Silver at 10, 🥇 Gold at 20, 💎 Platinum at 35.
- **Cross-Capability badges:** First Climb, All-Rounder, Polymath, On a Roll, Unstoppable, Sharp.

**Streak:** one missed day per week is forgiven automatically.

**Content:** a 12-category word bank drives both Words puzzles. Knowledge has about 70 questions and 12 ordered sets, all kept to stable facts.

**Not yet:** notifications, an untimed accessibility mode, cloud sync and ads.

## 11. Open Questions / Next Steps

- Exact XP curve per Capability level, and whether all six Capabilities share one curve or are tuned individually (Knowledge and Memory likely plateau differently than Numbers/Logic).
- Full badge-tier naming and visual design.
- Whether puzzle variety within a Capability is served round-robin, weighted toward a player's weaker variants, or player-selectable.
- Whether Quick Mix and Capability Practice modes also feed the Daily streak in some reduced way, or stay fully separate as designed above.
- Cloud sync scope — profile/progress only, or also a player's puzzle history (useful if Capable ever cross-promotes with the other Cap games' puzzle-grade-history displays).
- Content pipeline for Knowledge's trivia pool and Words' idiom/vocabulary pool — likely the single biggest ongoing content-authoring cost in the app, needs a plan for periodic content refreshes.
- Accessibility: several puzzle types (Gut Check, Name That, timed rounds generally) depend on vision and quick reaction; needs an untimed or reduced-motion mode pass before launch.
