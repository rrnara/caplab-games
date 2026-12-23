# Puzzles

Captain, Capital, Capture and Capable share seven short puzzles.

- **Captain:** every card played in a raid comes with a puzzle, and some sea events offer one as an optional challenge.
- **Capital:** puzzles decide hostile takeovers and funding-round negotiations (see [In Capital](#in-capital)).
- **Capture:** puzzles decide every attack on a garrisoned square or a Kingdom, via traps the defender sets in advance (see [In Capture](#in-capture)).
- **Capable:** the seven appear alongside ten puzzles of Capable's own (see [In Capable](#in-capable)).

This page lists every puzzle: how it plays, how it is graded, how difficulty scales, and what its hint does. The sections below use Captain's names and rules; Capital, Capture and Capable play the same boards in their own skins.

The code is shared:

- **Logic:** generators, grading, hints and computer-player odds are in `common/core/puzzles.ts`.
- **Views:** in `common/ui/puzzles/`. Each game supplies a `PuzzleSkin` (names, emoji, colours, price format) through `PuzzleSkinProvider`: `captain/src/game/puzzleSkin.ts`, `capital/src/game/puzzleSkin.ts`, and `capture/src/game/puzzleSkin.ts`.

Captain's numbers come from `common/core/captain/config.ts`, Capital's from `common/core/capital/config.ts`, Capture's from `common/core/capture` (see [In Capture](#in-capture)). If they change there, update this page.

## How every puzzle works

- **Result:** each puzzle ends in one of three grades, which scale the card that was played.

  | Grade | Card strength |
  |---|---|
  | 🌟 Critical | ×1.3 |
  | ✅ Solid | ×1 |
  | 💢 Fumbled | ×0.5 |

  Evasive Maneuver is the exception: a critical dodges the whole attack, solid blocks normally, and a fumble blocks nothing.
- **Difficulty follows card rarity:** basic and common cards are ★, rare cards ★★, legendary cards ★★★. Sea challenges are ★★.
- **Timer:** every puzzle has a time limit. Running out is a fumble.
- **Hints:** a 💡 button, up to 3 per puzzle, 20 gold each. Gold is paid when the puzzle ends, even if it is fumbled. The button greys out when the captain can't afford another hint.
- **Fairness:** a puzzle is generated from the game seed, so both sides of a duel and every player of a Daily voyage face the same boards.
- **Computer captains** don't solve puzzles or buy hints. They draw a grade from odds set by difficulty and persona (careful, crafty personas crit more often).
- **Always solvable:** Fuse and Reef boards are built from a known solution and checked; Flags, Gunner, Pairs and Spot it are solvable by construction. Tests confirm this across many seeds at every difficulty.

## At a glance

| Puzzle | Skill | Cards | Sea challenge |
|---|---|---|---|
| 🧨 Light the Fuse | Spatial logic | Cannon Volley, Heavy Broadside | Blast the wreck |
| 🪸 Reef Run | Planning | Ram, Evasive Maneuver | Narrow strait |
| 🚩 Signal Flags | Sequence memory | Boarding Party, Brace | Merchant signals |
| 🎯 Gunner's Eye | Timing | Musket Shot, Fire Arrows | Sea serpent |
| 🔭 Spyglass Pairs | Spatial memory | Reinforced Hull, Iron Plating | Scattered flotsam |
| 🔍 Lookout | Visual search | Return Fire | Smugglers' convoy |
| 🧮 Cargo Tally | Quick counting | (none) | Harbour tally |

## 🧨 Light the Fuse

**How it plays:** a grid of rope tiles, straight pieces and corners. Tap a tile to turn it a quarter turn clockwise. Connect the spark on the left edge to the powder keg on the right edge. The lit part of the fuse glows as you build it. Many tiles are decoys that aren't needed.

| Difficulty | Grid | Shortest route | Time limit | Critical if under |
|---|---|---|---|---|
| ★ | 4×4 | 6+ tiles | 45s | 20s |
| ★★ | 5×5 | 9+ tiles | 60s | 28s |
| ★★★ | 6×6 | 13+ tiles | 80s | 40s |

- **Grading:** connected within the time limit is solid; under the critical time is a critical.
- **Hint:** highlights the next tile along the intended route that is turned wrong, with a badge showing how many taps it needs (for example ↻2). The highlight stays until that tile is fixed.
- **Tip for players:** work backwards from the keg. The tiles next to it often leave only one way in.

## 🪸 Reef Run

**How it plays:** swipe (or use the arrow pad) to sail the ship. It slides until it hits a rock or the edge, or until it passes over the flag. Reach the 🚩. Restart puts the ship back at the start but keeps the move count.

| Difficulty | Grid | Fewest moves | Time limit | Critical if under |
|---|---|---|---|---|
| ★ | 6×6 | 2–3 | 25s | 12s |
| ★★ | 7×7 | 3–5 | 35s | 16s |
| ★★★ | 8×8 | 5–7 | 45s | 24s |

- **Grading:** reaching the flag in time is solid. A critical needs both the fewest possible moves and a time under the critical mark.
- **Hint:** lights the arrow for the best next move from where the ship is now, and shows the same arrow on the ship. Following hints always reaches the flag in the fewest moves.

## 🚩 Signal Flags

**How it plays:** the lookout shows a sequence of flags one at a time. Then repeat it by tapping the flags in order.

| Difficulty | Flags in play | Sequence length | Time limit (after the sequence) |
|---|---|---|---|
| ★ | 4 | 4 | 20s |
| ★★ | 6 | 5 | 25s |
| ★★★ | 6 | 7 | 30s |

- **Grading:** no mistakes is a critical, one mistake is solid, and a second mistake (or running out of time) is a fumble. The same flag never appears twice in a row.
- **Hint:** outlines the next flag to tap.

## 🎯 Gunner's Eye

**How it plays:** a red sight sweeps back and forth across a gauge with a target band around a ship. Tap FIRE while the sight is inside the band. Three shots, each with its own target position and speed.

| Difficulty | Target band width | One sweep takes |
|---|---|---|
| ★ | 18% of the gauge | 1.3–1.5s |
| ★★ | 14% | 1.0–1.2s |
| ★★★ | 11% | 0.78–0.92s |

- **Grading:** 3 hits is a critical, 2 is solid, 0–1 is a fumble. The 25s limit only stops a stalled duel.
- **Hint:** "Steady aim" halves the sight's speed for the current shot.

## 🔭 Spyglass Pairs

**How it plays:** cards lie face down. Turn over two at a time; a match stays up, a miss flips back. Find every pair.

| Difficulty | Cards | Pairs | Critical with at most | Time limit |
|---|---|---|---|---|
| ★ | 4×3 | 6 | 4 wrong guesses | 45s |
| ★★ | 4×4 | 8 | 6 wrong guesses | 60s |
| ★★★ | 4×5 | 10 | 8 wrong guesses | 80s |

- **Grading:** finishing in time is solid; finishing within the wrong-guess allowance is a critical. Not finishing is a fumble.
- **Hint:** turns one unfound pair face up for about 1.5 seconds.

## 🔍 Lookout (Spot it)

**How it plays:**
- A honeycomb of hex tiles, each an emoji on a coloured background. You're shown one tile to find: this emoji on this colour. Exactly one tile matches both.
- The board is full of look-alikes: the same emoji on another colour, or another emoji on the same colour.
- There are three rounds, each with its own short clock. A wrong tap or running out of time loses that round, shows where the tile was, and moves on to the next round.

| Difficulty | Board | Emoji / colours in play | Look-alikes | Per round | Time limit |
|---|---|---|---|---|---|
| ★ | 19 hexes | 6 / 4 | 4 | 7s | 26s |
| ★★ | 37 hexes | 8 / 5 | 8 | 6s | 23s |
| ★★★ | 37 hexes | 10 / 6 | 12 | 5s | 20s |

- **Grading:** all three found is a critical, two is solid, one or none is a fumble.
- **Hint:** dims the half of the board the tile isn't in, for the current round.
- **Skins:** each game supplies 12 emoji (`spot` in its `PuzzleSkin`). Every game uses the same 6 tile colours (`SPOT_PALETTE` in `common/ui/puzzles/skin.tsx`), chosen to stay distinct at a glance.

## 🧮 Cargo Tally (Count)

**How it plays:**
- The same kind of hex board as Lookout. A question sits on top: "How many 🦪?", "How many red crates?" or, at ★★★, "How many 🦪 on red?"
- Pick the answer from four numbers before the round's clock runs out.
- There are three rounds. Each game has one emoji question and one colour question; the third is either one, or the emoji-on-colour question at ★★★, where tiles matching only the emoji or only the colour are mixed in as decoys.
- After each answer, every matching tile is outlined and the rest fade, so you see the true count.

| Difficulty | Board | Emoji / colours in play | Usual answer | Choices | Per round | Time limit |
|---|---|---|---|---|---|---|
| ★ | 19 hexes | 4 / 4 | 3–7 | two apart (e.g. 4, 6, 8, 10) | 9s | 31s |
| ★★ | 37 hexes | 5 / 5 | 5–10 | one apart | 10s | 34s |
| ★★★ | 37 hexes | 6 / 6 | 5–11 (3–7 for emoji on colour) | one apart | 9s | 31s |

- **Grading:** three right is a critical, two is solid, one or none is a fumble.
- **Hint:** crosses out the two wrong choices furthest from the answer, for the current round.
- **Skins:** uses the Lookout emoji and colours, plus a plural noun for the tiles (`count.noun`: crates, files, banners, tiles) for colour questions.

## In Capital

The same seven puzzles, renamed and restyled:

| Captain | Capital | Sectors that use it |
|---|---|---|
| 🧨 Light the Fuse | 🔌 Wire the Deal (connect 💵 to 🏢) | 💻 Tech |
| 🪸 Reef Run | 🧭 Merger Maze (slide 💼 past 🚧 to 🤝) | 🩺 Healthcare |
| 🚩 Signal Flags | 📟 Ticker Tape (stock tickers instead of flags) | 🎬 Media |
| 🎯 Gunner's Eye | 📈 Time the Market (BUY as the price crosses the zone) | ⚡ Energy |
| 🔭 Spyglass Pairs | 📂 Due Diligence (match the files) | 🛍️ Retail |
| 🔍 Lookout | 🔎 Audit Sweep (find the flagged file) | 🏭 Industrial |
| 🧮 Cargo Tally | 🧮 Stock Take (count the files) | 🛍️ Retail |

- **Which puzzle:** the company's sector (`SECTOR_PUZZLE` in `common/core/capital/config.ts`). Retail has two: each retail company always uses the same one of Due Diligence or Stock Take (`companyPuzzle`).
- **Difficulty:** the company's risk (1–3 stars).
- **Hints:** $50 each, up to 3 per puzzle, paid from cash.
- **Computer investors:** like Captain's computer captains, they draw a grade from the same difficulty and persona odds (`botOdds`).

### Hostile takeover

At the Exchange, a player bids for a rival's company. If the owner refuses, the bidder can walk away for free or go hostile. Each side then solves their own board of the same kind and difficulty, raider first. The gap between the two grades decides the outcome:

| Raider vs owner | Outcome |
|---|---|
| 2 grades better (🌟 vs 💢) | 🏴 **Takeover:** the raider buys the company at plain value (no bid premium). |
| 1 grade better | 📈 **Stake:** the raider buys a 25% stake at value, capped by the room left for investors. If under 5% would be left, it counts as defended. |
| Same grade | 🛡️ **Defended:** the raider pays 5% of the company's value in legal fees, to the bank. |
| Owner better | 💥 **Backfire:** the raider pays the owner a 10% break fee. |

A company that survives can't be bid on again until the next quarter.

### Negotiation

In a funding round, the buyer can haggle instead of paying the asking price:

| Grade | Price |
|---|---|
| 🌟 Critical | −25% |
| ✅ Solid | −10% |
| 💢 Fumbled | The founders walk away: no deal. |

The tuning for both is in `TUNING.hostile` and `TUNING.negotiate`.

## In Capture

The same seven puzzles, dressed for a medieval kingdom:

| Captain | Capture | Look |
|---|---|---|
| 🧨 Light the Fuse | 🧨 Sapper's Fuse | Lay powder from the 🔥 torch to the 🧱 wall |
| 🪸 Reef Run | 🏔️ Mountain Pass | Slide the 🐎 scout past 🪨 boulders to the 🚩 banner |
| 🚩 Signal Flags | 🛡️ Heraldry | Watch the house banners, repeat the order |
| 🎯 Gunner's Eye | 🏹 Archer's Eye | Loose as the 🐺 target crosses the band |
| 🔭 Spyglass Pairs | 🗝️ Armory | Match the weapons and shields |
| 🔍 Lookout | 🕵️ Spot the Spy | Find the one banner with this crest on this colour |
| 🧮 Cargo Tally | 📜 Muster Roll | Count the banners of this crest or colour |

Capture's garrisons are placed in advance, so their owner usually isn't there when they're attacked. The exception: when a computer ruler attacks a person's garrison in an offline game, that person defends live, solving their Shield's own puzzle (Palisade Armory ★, Stone Wall Heraldry ★, Spiked Pit Archer's Eye ★★, Shield Wall Mountain Pass ★★, Iron Gate Sapper's Fuse ★★★). The grade scales the Shield (×1.3 / ×1 / ×0.5). The trap still applies to the attacker. Between people (pass-and-play, and later online), the trap does all the defending:

- **Garrisoned squares set a trap, not a live defense.** When placing or reinforcing a garrison, the owner picks the puzzle kind and difficulty (★ free, ★★ 25g, ★★★ 50g) that any attacker of that square must solve. The owner never solves anything themselves; their skill is choosing a trap that suits what they know about likely attackers, from each player's public puzzle-grade history.
- **Unguarded squares and Peril squares** use the Weapon card's own puzzle (or a fixed puzzle per Peril type — see below), at the card's or Peril's own difficulty, same as Captain.
- **Kingdom sieges:** each hit on the Fortification pool is its own solve against the Kingdom's trap.
- **Grading:** the same multipliers as Captain (🌟 Critical ×1.3 / ✅ Solid ×1 / 💢 Fumbled ×0.5), applied to the attacker's Weapon card.
- **Traps go public once sprung** — the trap used in a resolved attack becomes visible to everyone, so an owner who wants to stay unpredictable re-sets it afterward (at the trap's normal price).
- **Deduction stays clean:** a square's total Defense is still just base defense + the hidden Shield's value, exactly as in Captain and Capital's arsenal system. The trap only changes how well the attacker plays it — it never adds a second hidden term to Defense.
- **Hints:** 💡 up to 3 per puzzle, paid in Gold, same as Captain.
- **Computer players:** attackers draw a grade from `botOdds` at the trap's difficulty, adjusted for persona. Defenders (bots) pick the trap kind where the likeliest attacker's public history is weakest; thrifty personas pick cheaper difficulties, cunning ones spend on ★★★ for their best squares.

Full design rationale, and the other options considered before landing on traps, are in [capture_game_design.md](concepts/capture_game_design.md#63-puzzles--traps).

### Peril puzzles

| Peril | Puzzle | Defense | Treasure |
|---|---|---|---|
| 🐉 Dragon (starts in the centre, moves each round) | Sapper's Fuse ★★★ | 9 | 150g + a legendary card |
| 🏔️ Avalanche pass | Mountain Pass ★★ | 5 | 90g |
| ⛺ Bandit camp | Archer's Eye ★ | 4 | 60g |
| 🏚️ Haunted ruin | Armory ★★ | 6 | 40g + a rare card |

## In Capable

Capable is a solo puzzle app (see [Capable](concepts/capable_game_design.md)). It uses the seven shared puzzles under its own names, and adds fourteen of its own, defined in `common/core/capable/puzzles.ts` and `rangoli.ts`, and shown with `capable/src/components/puzzles/`.

| Capability | Puzzles |
|---|---|
| 🔢 Numbers | 🎯 Hit the Target, 🫧 Gut Check, 🔢 Quick Count *(Cargo Tally)* |
| 🔤 Words | 🔀 Jumble Rush, 🙃 One Odd Word |
| 📚 Knowledge | ⚡ Speed Round, 📶 Put It in Order |
| 🧩 Logic | 🔮 What's Next, 💡 Switch It Off, 🔌 Connect the Path *(Light the Fuse)*, 🧊 Slide Home *(Reef Run)*, ➰ One-Line Kolam, 🌸 Petal Colours |
| 👁️ Vision | 🔄 Match the Turn, ⏱️ Perfect Timing *(Gunner's Eye)*, 👁️ Spot It *(Lookout)*, 🪞 Mirror Rangoli, 🔍 Find the Flaw |
| 🧠 Memory | 🔳 Grid Recall, 🔁 Echo *(Signal Flags, as colour tiles)*, 🃏 Twin Tiles *(Spyglass Pairs)* |

- **Hints** are free (up to 3), but any hint caps the puzzle at ✅ Solid.
- **Grading:**
  - Capable's own puzzles give 🌟 for no mistakes under the critical time.
  - ✅ allows one mistake; Grid Recall, Put It in Order, Jumble Rush, Mirror Rangoli and Petal Colours allow two.
- **Difficulty** follows the Capability's level: ★ to level 2, ★★ to level 6, ★★★ after.
- **Rangoli puzzles** (`rangoli.ts`):
  - 🪞 Mirror Rangoli: fill the blanks of a symmetric pattern (mirrored left to right, then also top to bottom, then also across both diagonals).
  - 🔍 Find the Flaw: one slice of a radial pattern differs; three rounds, and hints narrow it down.
  - ➰ One-Line Kolam: trace every line in one stroke. Getting stuck with lines left is a mistake.
  - 🌸 Petal Colours: four colours, no two touching petals alike, with exactly one answer.
- **Content:** Words and Knowledge draw on `common/core/capable/content.ts`: a word bank, quiz questions and ordered sets. Keep new facts stable and well established.

## Adding a puzzle

1. Add the kind to `PuzzleKind` and `PUZZLE_KINDS` in `common/core/puzzles.ts`. Also add there: a seeded generator, grading, a hint helper if it needs game logic, and an entry in `PUZZLE_TIMES`.
2. A view in `common/ui/puzzles/`, wired into `PuzzleHost.tsx` for rendering, grading and the `hints` prop. Take every emoji and colour from `useSkin()`, and add the new fields to `PuzzleSkin` in `skin.tsx`.
3. Every skin: `captain/src/game/puzzleSkin.ts`, `capital/src/game/puzzleSkin.ts`, `capture/src/game/puzzleSkin.ts` and `capable/src/game/puzzles.ts` (Capture also names it in `PUZZLE_NAMES` in `common/core/capture/config.ts`; Capable lists it in `SHARED` and `CAPABILITY_KINDS`).
4. Captain: its name, emoji and how-to line in `PUZZLE_NAMES` (`common/core/captain/config.ts`), and assign it to cards (and optionally a sea challenge in `SEA_EVENTS`).
5. Capital: give it a sector in `SECTOR_PUZZLE` (a sector can list two), if it should be used there.
6. Tests in `common/core/puzzles.test.ts`: seeded, solvable, graded correctly.
7. Add it to this page.
