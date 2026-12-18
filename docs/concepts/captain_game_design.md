# Captain — Game Design Document

*Part of the "Cap" app family (CapLab, TimeCap, Capsule, ToolCap, Capture, Capital, NightCap, No Cap).*

## 1. Concept

Captain is a trade-route racing and light naval-combat game. Players captain ships, sail between ports along sea routes, pick up and deliver cargo for gold, upgrade their ship, and can raid rival ships along the way. It's designed as a multiplayer-first game — real opponents create the tension of racing for the same cargo and deciding whether to risk a raid — built on top of a shared backend (the same service layer proposed for CapLab and other multiplayer Cap games).

## 2. Players

- 2-6 players (tunable), each captaining one ship.
- Async turn-based multiplayer over a shared backend: players take turns in sequence, notified when it's their move, matching the "no live real-time infra required" approach used for other multiplayer Cap games.
- Local pass-and-play as a fallback/offline mode using the same rules.

## 3. Map

- A graph-based map (not a full grid): **ports** as nodes, **sea routes** as edges connecting them, laid over a land-and-sea backdrop for visual flavor.
- Routes vary in length/risk: short direct routes, longer safer routes, and routes that pass near contested or resource-rich waters.
- Players start at different ports, chosen to be reasonably spread out for fairness (mirrors the "equally spaced starting kingdoms" fairness goal from Capture).
- Certain map cells/routes are marked as **Event Cells** — landing there or passing through triggers a card draw (challenge, prize, or free resources).
- **Charts:** four maps to choose from, or "Surprise me" for a random one. The Daily voyage rotates the chart by date.

  | Chart | Ports | Feel |
  |---|---|---|
  | Tidewell Hub | 8 | Ports around a busy central harbour; the original balance |
  | Ring of Isles | 6 | A ring with rough short cuts across: close quarters and the most raids. Admiral target raised to 1,300 gold to keep early wins rare |
  | Twin Gulfs | 9 | Two coasts joined by rough straits through a central market |
  | The Archipelago | 10 | Many routes and long voyages |

## 4. Starting Conditions

- Each player starts with a fixed amount of **gold** and a base **ship** with starting stats:
  - **Cargo Capacity** — how many/how large cargo loads the ship can carry.
  - **Speed** — affects movement range per turn (modifies dice roll or route cost).
  - **Combat Power** — used when raiding or defending against another ship.
- Starting port is home base — a light place to restock or repair, tunable to also offer a discount at the local store.

## 5. Movement

- Roll dice to determine movement range along connected routes each turn (Speed stat can add to the roll or reduce route cost).
- Moving along a route may cost turns proportional to route length — longer routes take multiple turns to complete, giving other players a window to react (e.g. intercept).

## 6. Cargo Cards

- On reaching a port (or via a dedicated draw action), draw a **Cargo Card** specifying:
  - The **goods** being offered (flavor-tagged by type — spices, textiles, ore, etc. — for variety and future sector-style flavor text).
  - The **destination port**.
  - The **gold reward** for successful delivery, scaled by distance/risk of the route.
- Players choose whether to accept the cargo (occupies cargo capacity until delivered) and which route to take to the destination — a short risky route through contested waters vs. a longer safer one.
- Delivering cargo pays out gold immediately at the destination port.
- Declining a card discards it; a new one can be drawn on a later visit.

## 7. Port Stores & Upgrades

- Each port has a **store** where players can spend gold to:
  - Buy/collect resources (used for repairs, combat, or crafting upgrades — exact resource model TBD).
  - Improve their ship: increase Cargo Capacity, Speed, or Hull, and buy/upgrade Weapon and Shield cards for the combat arsenal (see Section 8).
- Store offerings are drawn/randomized per visit (draw a card to see what's available and its price) so ports feel a little different each time rather than a static menu — keeps repeat visits interesting.
- Upgrades create a meaningful trade-off: a bigger cargo hold makes a ship a juicier raiding target; a heavily armed ship trades cargo space or gold for safety.

## 8. Ship Combat (Raiding)

- A player whose ship is on the same or an adjacent cell as a rival ship may declare a raid.
- Combat is resolved as a **card duel** rather than a single power+dice check, giving raids more depth and turning "Combat Power" from a flat stat into an **arsenal of weapon and shield cards** each captain equips and plays tactically.

### 8.1 Hull & Cards

- Each ship has a **Hull** stat (durability/HP) — combat damage is subtracted from Hull; a ship reaching 0 Hull loses the raid outright (cargo/gold seized, forced retreat to nearest port for repairs).
- Each captain holds a small hand of **Weapon Cards** and **Shield/Defense Cards**, acquired and upgraded at port stores (Section 7) — so combat strength becomes a deck you build over the game, not just a number that goes up.
- **Weapon Cards** carry a **Damage** value and sometimes a special effect, e.g.:
  - *Cannon Volley* — solid, reliable damage, no special effect.
  - *Ram* — high damage, but also risks a bit of self-damage (represents the recklessness of ramming).
  - *Boarding Party* — lower damage, but steals a small amount of gold/cargo on a hit regardless of whether it sinks the target.
  - *Fire Arrows* — moderate damage, plus a small extra "burning" damage tick next round.
- **Shield/Defense Cards** carry a **Shield** value that reduces incoming damage, and sometimes a special effect, e.g.:
  - *Reinforced Hull* — flat damage reduction.
  - *Evasive Maneuver* — chance to dodge the attack entirely (reduces damage to 0), but offers no reduction if it fails.
  - *Return Fire* — reduces incoming damage and reflects a small amount back at the attacker.

### 8.2 Resolving a Raid

- Both captains select one Weapon Card and one Shield Card from their hand simultaneously (or attacker picks Weapon, defender picks Shield, in sequence — simultaneous selection is preferable for tension in async multiplayer, revealed together).
- Damage dealt = attacker's Weapon Damage − defender's Shield value (plus any card special effects), applied to defender's Hull.
- Defender may also counter-attack in the same exchange if their card set allows it (e.g. Return Fire), making some shield choices double as a mild offense.
- A raid plays out over a few such exchanges (e.g. best of 3 rounds) rather than one roll, so a weaker ship has a chance to turn the tide with a good card and the outcome doesn't hinge on a single dice check.
- Winner (Hull remaining above 0, or the last ship standing after the round limit) may seize a portion of the loser's gold and/or cargo; loser suffers a Speed penalty until repaired at a port.
- Retreat option: a losing captain can forfeit some gold/cargo to withdraw early rather than risk losing the whole raid — keeps combat from feeling like an all-or-nothing trap.

### 8.3 Deck Building & Progression

- Weapon and Shield cards are bought/upgraded at port stores alongside the existing ship upgrades (Cargo Capacity, Speed) — so a captain's identity forms around both their ship stats and their card loadout (aggressive cannon-and-ram build vs. defensive evasion-and-reflect build).
- Card rarity tiers (common/rare/legendary) give a sense of progression and a reason to keep visiting stores beyond just cargo runs.
- Raiding stays optional and risky both ways — a losing attacker still loses a card-play turn and takes some damage, so it's not a free action, keeping aggression a real strategic choice rather than a dominant strategy.
- Consider a cooldown or exposure mechanic (e.g. a ship carrying cargo is flagged as a target) to keep raiding meaningful without making the game purely combat-focused.

### 8.4 Puzzle Duels

Every card played in a raid comes with a short puzzle. The card sets the base strength. The puzzle sets how well it is played.

| Puzzle result | Effect on the card |
|---|---|
| Critical: solved fast (or, for flags, with no mistakes) | ×1.3 |
| Solid: solved | ×1.0 |
| Fumbled: failed or out of time | ×0.5 |

- **Evasive Maneuver** works differently: a critical dodges everything, solid blocks its normal value, and a fumble blocks nothing.
- **Order of play:** each exchange, the attacker picks a weapon and solves its puzzle, then the defender picks a shield and solves its puzzle. Neither side sees the other's card until the exchange resolves.
- **Card use:** each owned card can be played once per raid. The basic Musket Shot and Brace are always available.
- **Difficulty follows rarity:** common cards use ★ puzzles, rare cards ★★, legendary cards ★★★. A legendary card hits harder but is easier to fumble.
- **Puzzle types:**

  | Puzzle | How it plays | Cards |
  |---|---|---|
  | Light the Fuse | Rotate rope tiles to connect the fuse to the powder keg | Cannon Volley, Heavy Broadside |
  | Reef Run | The ship slides until it hits a rock or the edge; reach the flag in the fewest moves | Ram, Evasive Maneuver |
  | Signal Flags | Watch a flag sequence, then repeat it | Boarding Party, Brace |
  | Gunner's Eye | Fire as a swinging sight crosses the target; three shots, graded by hits | Musket Shot, Fire Arrows, Return Fire |
  | Spyglass Pairs | Turn over cards two at a time to find every matching pair; graded by wrong guesses | Reinforced Hull, Iron Plating |

- **Puzzle list:** every puzzle, how it plays, how it's graded and its hint are in [docs/puzzles.md](../puzzles.md).
- **Hints:** a 💡 button on every puzzle, up to 3 per puzzle. Each costs 20 gold in a raid or sea challenge (paid even if the puzzle is then fumbled). Fuse highlights the next wrong tile on the route and how many taps it needs; Reef lights the best next move; Flags glows the next flag; Pairs flashes one unfound pair; Gunner slows the sight for the current shot. Computer captains don't buy hints.
- **Always solvable:** every board is built from a known solution (Fuse, Reef) or is a complete set by construction (Flags, Gunner, Pairs), and tests check this across many seeds.
- **Fairness:** puzzles are generated from the game seed, so a daily voyage gives every player the same boards. For online play, a solution can be checked by replaying the moves.
- **Computer captains:** they don't solve puzzles. They draw a result from odds set by difficulty and persona: careful, crafty personas crit more often and reckless ones fumble more.
- **Sea challenges:** some Event Cells (Section 9) are optional puzzles. A good result wins gold, and a fumble can cost hull.

## 9. Event Cells

- Landing on or passing through a marked Event Cell triggers a card draw:
  - **Prize** — free resources or gold.
  - **Challenge** — a mini decision similar in spirit to Capital's Crime challenge (risk it for a bigger reward, or play safe).
  - **Hazard** — storms or similar setbacks (lose a turn, minor cargo/gold loss) — the naval equivalent of Capital's Tax/Crime squares.

## 10. Win Condition

- Fixed round cap (tunable, e.g. 8-10 rounds given routes take multiple turns) — highest net worth (gold + cargo value + ship value) at the end wins.
- Optional alternate win: first to reach a target gold threshold, similar to Capital's Zillionaire early-win concept — worth testing which pacing feels better for this game's longer per-route turn cost.
- As built: 16 rounds, and the Admiral's gold target (1,100g on most charts) is the early win.

**Chosen goal.** Before a game, the player picks a goal (`common/core/goal.ts`, picker on the home screen). Daily always uses Classic · Standard, so scores compare.

- **Modes:**
  - 🏁 **Classic:** a round limit plus a rare early win.
  - 💰 **Race:** first to the target wins. The round limit is only a safety net, 3× the usual length.
  - ⏱️ **Fixed length:** richest fleet after the limit. No early win.
- **Lengths:** Short, Standard, Long, Epic scale the rounds by ×0.6, ×1, ×1.5, ×2.2.
- **Targets** are set per length from bot simulations (`npx tsx common/scripts/goal-bots.ts`), not scaled linearly, because wealth grows faster than linearly.
  - Classic targets are about the leader's 90th-percentile peak: an early win in roughly 2–8% of games.
  - Race targets are about the median peak, so a race lasts about as long as the matching length.
- **Computer players** in a race plan for the usual length, always looking a couple of rounds ahead.

## 11. Multiplayer & Backend Notes

- Async, turn-based — no real-time infrastructure needed, in line with the shared backend approach discussed for CapLab and other multiplayer Cap titles.
- Backend needs: match state storage, turn notifications, and cargo/event card draw resolution (server-authoritative to prevent client-side manipulation of gold/cargo outcomes).
- Good candidate to be the first multiplayer Cap game built on the shared backend, given raiding and cargo-racing both depend on real opponents to be fun — more so than Capital or the original Capture concept.

## 12. Monetization

- Interstitial ads between matches / at round milestones.
- Rewarded ad options at Event Cell challenges (better odds, bonus prize) — opt-in, situational.
- No pay-to-win ship upgrades with real money — keeps the "free and fair" positioning consistent with the rest of the Cap portfolio.

## 13. Open Questions / Next Steps

- Exact map size, number of ports, and route layout — needs playtesting for pacing.
- Resource model for upgrades — simple gold-only purchases, or a secondary resource (ore, timber) collected separately?
- Raid balance — cooldowns, exposure flagging, and damage penalties need tuning so raiding is tempting but not dominant.
- Weapon/Shield card set — Section 8 lists starter card samples, not a launch-ready set; needs a full card list, rarity tiers, and balancing pass (similar to the flavor-text pass needed for Capital).
- Hand size and card-acquisition pacing — how many cards a captain can hold/equip at once, and how fast new cards are earned, needs playtesting so combat stays fresh without overwhelming the UI.
- Whether Cargo Card goods types eventually get sector-style flavor text (similar to Capital's Section 9) for personality.
- Fixed round cap vs. gold-threshold win — needs playtesting to see which pacing suits a mobile session better.
- Naming overlap: this concept replaces the earlier "Captain as leadership/coaching utility app" idea — confirm this is the intended direction before dropping the utility concept.
