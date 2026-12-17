# Capture — Game Design Document

*Part of the "Cap" app family (CapLab, TimeCap, Capsule, ToolCap, Capital, Captain, NightCap, No Cap).*

*Note: this design supersedes the earlier "card-and-terrain" concept for Capture (elemental cards, chain-recapture). This is now a territory-conquest strategy game, closer in spirit to Risk, with a card-based combat layer shared with Captain.*

## 1. Concept

Capture is a territory-conquest strategy game. Players roll dice to expand across a shared land grid, capturing empty and resource squares, collecting income, and building an arsenal of Weapon and Shield cards. The strategic core is **Garrisons** — hidden defensive investments on owned squares — and **Kingdom sieges**, where attacking a rival's capital is a high-stakes, semi-public gamble: weaken it too little and you may simply hand the finishing blow to another player.

This is the more complex of the multiplayer Cap games by design — it leans into deeper strategy, hidden information, and social/psychological tension (bluffing, kill-stealing, alliance-adjacent dynamics) rather than the more casual pace of Capital or the racing feel of Captain.

## 2. Players

- 3-6 players recommended (a "who takes the opening" dynamic and the kill-steal tension both benefit from more than 2 players; 2-player is supported but plays more like a straight duel).
- Async turn-based multiplayer over the shared Cap backend (same service layer as Captain/CapLab).
- Local pass-and-play supported as an offline fallback using identical rules.

## 3. Board & Setup

- A grid board (square or hex — hex recommended for cleaner equidistant starting positions with 3+ players, mirroring the fairness goal from the original concept).
- Each player starts on a **Kingdom square**, placed as close to equidistant from all other kingdoms as the board geometry allows.
- Square types, randomly seeded across the rest of the board at setup:
  - **Plain** — no output, easiest to capture, useful mainly as connective territory and expansion path.
  - **Farm** — produces Food/Gold income each turn once owned.
  - **Mine** — produces Ore/Gold income each turn once owned, typically higher value but rarer than Farms.
  - **Peril** — NPC-defended square (monster lair, bandit camp, hazard) with a fixed Defense value; must be defeated to claim, but pays a larger one-time plunder bonus on success.
  - **Kingdom** — one per player, the capital; see Section 8.

## 4. Turn Structure

Each player's turn:

1. **Move** — roll dice, move across the grid toward a target square.
2. **Resolve the landed square**:
   - Unclaimed Plain/Farm/Mine → automatically captured.
   - Peril → NPC combat (Weapon vs. the square's fixed Defense).
   - Opponent-owned square → choose **Raid** or **Conquer** (Section 7).
   - Opponent's Kingdom → **Siege** (Section 8).
3. **Collect income** from all owned Farm/Mine squares (Food/Gold, Ore/Gold).
4. **Market phase (optional)** — spend resources at the Market to buy/upgrade Weapon or Shield cards, or reinforce a Garrison (Section 6).

Landing-only capture is the default (passing through a square doesn't auto-claim it) to keep expansion paced with dice rolls rather than allowing one big roll to sprawl a kingdom instantly.

## 5. Resources & Market

- **Food** (from Farms) and **Ore** (from Mines) are collected passively each turn from owned squares, alongside a shared **Gold** currency Farms/Mines may also produce (exact split TBD — simplest v1 is everything converts to Gold, with Food/Ore as flavor labels; a resource-differentiated model can be a v2 refinement).
- The Market lets players spend resources to:
  - Buy new Weapon or Shield cards (see Section 6 — shared system with Captain).
  - Upgrade existing cards to higher rarity/power tiers.
  - Reinforce a Garrison on an owned square (Section 6.2) or add Fortification to their Kingdom (Section 8.1).

## 6. The Arsenal System (shared with Captain)

Capture reuses the same Weapon/Shield card combat system designed for Captain, so both games share one underlying combat module.

- **Weapon Cards** carry a Damage value and sometimes a special effect (e.g. a high-damage-but-risky option, a lower-damage option that also steals resources on a hit, a damage-over-time option).
- **Shield Cards** carry a Shield value and sometimes a special effect (flat reduction, chance-based full block, or partial reflect back at the attacker).
- Card rarity tiers (common/rare/legendary) create a sense of progression and a reason to keep visiting the Market beyond pure expansion.

### 6.1 Garrisons — hidden defense

- A player may assign one of their Shield cards to garrison a specific owned square. The garrison is placed **face-down** — opponents can see that a square is garrisoned, but not which card or value defends it.
- A square's total Defense = base defense from its square type (Peril highest, Mine/Farm moderate, Plain weakest) + the garrisoned Shield's value (if any).
- **Deduction layer**: Shield cards are drawn from each player's own finite, visibly-tracked inventory (total cards purchased/upgraded is public information, even though placement is hidden). A sharp attacker can narrow down what's likely garrisoned on a given square by tracking what that player has already deployed elsewhere and what they're known to have bought at the Market.
- **Scouting**: a player may spend resources (or a turn) to peek at a specific garrison's card before attacking it — a costed counter-play to pure bluffing, so combat isn't purely a blind gamble for players willing to invest in intel.
- Attacking a garrisoned square means committing a Weapon card blind; both the (already-placed) Shield and the newly-played Weapon resolve simultaneously. A failed attack (Weapon damage < square Defense) costs the attacker the card play and a turn, with no ownership change — bluffing has real teeth in both directions.

### 6.2 Garrison Reinforcement

- Garrisons can be upgraded over the game by spending resources to replace the hidden Shield with a higher-tier one, or (on Kingdoms specifically) by adding to a Fortification pool — see Section 8.

## 7. Combat vs. Opponent-Owned Squares (non-Kingdom)

Two distinct actions, matching the "fight or steal" instinct from the original concept:

- **Raid** — lower risk, lower reward. Play a Weapon card against the square's Defense; success steals a portion of the square's stored/pending resource output without changing ownership; failure costs the attacker the card play, no ownership change.
- **Conquer** — full assault. Weapon damage vs. total Defense (base + garrison); success flips the square to the attacker's kingdom, possibly with a plunder bonus; failure bounces the attacker back with a larger cost than a failed Raid (e.g. loses the Weapon card entirely, not just its use this turn).

## 8. Kingdoms & Sieges

Kingdoms are the strategic and emotional core of the game.

### 8.1 Kingdom Defense

- Each Kingdom starts with a **fixed base Fortification** value, higher than any regular square's possible Defense — representing an established capital, not just another tile.
- Owners can invest resources over the game to add to their Kingdom's Fortification pool and/or garrison additional hidden Shield cards on it, stacking defense as the game progresses.
- Fortification is tracked as a **visible points pool** (a health-bar-style indicator every player can see), separate from the hidden garrison composition underneath it — so the *amount* of remaining defense is public, but *what's defending it* stays partially hidden via the garrison mechanic.

### 8.2 Siege Resolution

- Attacking a Kingdom is **not** a single pass/fail duel — it's a siege against the Fortification pool. A Weapon play against a Kingdon deals damage to the pool; only a hit that brings Fortification to 0 actually captures it.
- This creates the exact dynamic you want: an attacker who chips a Kingdom down but doesn't finish it off leaves it visibly weakened for **any other player** to swoop in and land the capturing blow — a real kill-steal risk that makes committing to a siege a genuine gamble. Players must decide whether to commit fully (multiple turns, best cards) to guarantee the kill, or take a cheap shot and risk feeding a rival the win.
- **Fortification regenerates slightly each turn a Kingdom isn't attacked**, representing repairs. This keeps weakened Kingdoms from staying perpetually vulnerable — the kill-steal window is real but time-limited, adding urgency once a siege has begun.
- A captured Kingdom converts to a normal owned square under the attacker's control (loses its Kingdom status/defense bonus going forward) — it becomes a strong asset, but not a second capital in the mechanical sense (see win condition below for how "controlling 2 kingdoms" is actually counted).

### 8.3 Losing Your Kingdom

- A player whose Kingdom is captured is **not eliminated from the match.** They keep whatever other squares they hold and continue playing normally — they simply no longer hold a Kingdom-type square themselves, which raises the bar for their own path to victory (see Section 9). This avoids the "knocked out early, stuck watching everyone else play" problem common to conquest games.

## 9. Win Condition

- **Primary win**: the moment a player controls **any 2 Kingdom-type squares simultaneously** (their own, if still held, plus one captured — or 2 captured, if they've lost their own), the game ends and they win outright.
- **Fallback**: a round cap (tunable, e.g. 15-20 rounds given the slower pace of siege/garrison play) — if nobody reaches 2 Kingdoms by the cap, the player with the most total squares (weighted so Mines/Farms count for more than Plain) wins as a tiebreaker.

## 10. Multiplayer & Backend Notes

- Async, turn-based, server-authoritative — same shared backend approach as Captain, reusing match state storage, turn notifications, and (critically here) server-side resolution of hidden garrison values so no client ever has access to information it shouldn't (this matters more for Capture than Captain, since the entire hidden-garrison/bluffing layer depends on the server being the sole source of truth for what's actually garrisoned where).
- Good candidate to share the Weapon/Shield card combat module with Captain at the engineering level, reducing duplicate work across the two games.

## 11. Monetization

- Interstitial ads between matches / at major milestones (a Kingdom captured, game end).
- Rewarded ad options for a free Scout action (peek at a garrison) — opt-in, situational, ties naturally into the existing Scout mechanic rather than feeling bolted on.
- No pay-to-win card purchases with real money — consistent with the rest of the Cap portfolio's "free and fair" positioning.

## 12. Open Questions / Next Steps

- Board geometry (hex vs. square) and size — needs prototyping to nail the equidistant-kingdom-start fairness goal cleanly for 3-6 players.
- Whether passing-through squares should ever auto-capture, or landing-only stays the rule for v1.
- Resource model — single shared Gold currency vs. differentiated Food/Ore with separate uses; simplest v1 is likely shared Gold with flavor labels.
- Full Weapon/Shield card list and rarity tiers — needs a dedicated balancing pass shared with Captain's card design.
- Exact Fortification numbers: starting Kingdom pool size, regen rate per turn, and how those numbers interact with typical Weapon damage — needs simulation/playtesting so sieges feel tense rather than either trivial or impossibly slow.
- Deduction/counting UX — how much visibility into "total cards purchased" per player is shown, and how, so the deduction layer is discoverable without needing a spreadsheet in your head.
- Player count sweet spot — the kill-steal Kingdom dynamic likely needs 3+ players to sing; confirm whether 2-player mode needs a different ruleset or is just accepted as a lesser experience.
- Session length — with sieges, regen, and hidden-info deduction all in play, a full match may run longer than Capital or Captain; worth deciding if that's the intended positioning (Capture as the "deep strategy" title in the family) or if pacing needs tightening for mobile session lengths.
