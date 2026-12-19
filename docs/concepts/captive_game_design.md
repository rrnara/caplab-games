# Captive — Game Design Document

*Part of the "Cap" app family (CapLab, TimeCap, Capsule, ToolCap, Capital, Captain, Capture, No Cap).*

*Note: this concept was initially discussed under the working names "Captive" and "No Cap." It's kept distinct from No Cap (the couples/friends honesty Q&A game) since they're different genres — this doc uses Captive as the name going forward.*

## 1. Concept

Captive is a hidden-role social deduction game layered on Ludo-style board movement with Snakes-and-Ladders-style randomness. Each player is secretly protecting one character token (their "fugitive") from reaching a central Reveal square, while being forced to move tokens — any token, not just their own — every turn. The tension comes entirely from information asymmetry: every move is public, but the reasoning behind it isn't. Played over 5 scored rounds, with a twist that keeps caught players engaged: once your own fugitive is caught, you become a hunter for the rest of the round, trying to catch others — especially whoever's currently in the lead.

This is the most socially-driven of the Cap games — closer in spirit to Mafia/Werewolf or Coup than to Capital, Captain, or Capture's economic/strategic focus — and is designed for 4 players.

## 2. Players

- 4 players (core design target — the token ratio and social dynamics are tuned around this count).
- Async or live turn-based multiplayer over the shared Cap backend. Given the game's social/bluffing nature, a live session (all players active at once, quick turns) likely plays better than fully async, though async is supportable using the same architecture.
- Local pass-and-play supported as an offline fallback.

## 3. Board & Setup

- A Ludo-style board: multiple entry points feeding into a shared spiral path that converges on a central **Reveal** square.
- **6 character tokens** on the board — 50% more than the player count, so the token pool always includes tokens with no owner. Tokens start at distinct positions around the board, independent of the 4 player seats.
- **Shoot/Ladder tiles** scattered irregularly along the path: landing on one repositions the token — either forward (toward the Reveal, dangerous) or backward (away from it, safe) — unpredictably. This gives every move plausible deniability ("the ladder did it, not me") and keeps the game from being a fully solvable calculation.
- **Fugitive assignment**: at the start of each round, the server secretly and randomly assigns one of the 6 tokens to each of the 4 players as their fugitive (visible only in that player's own private state). The remaining 2 tokens are neutral decoys, unowned by anyone. Assignments reshuffle fresh each round — no token identity carries over round to round.

## 4. Turn Structure

On your turn:

1. Roll the dice.
2. Choose **any one of the 6 tokens** to move forward by the roll amount — not necessarily your own fugitive. This is the core guile mechanic: advance a token you suspect is a rival's fugitive (misdirection or genuine pressure), advance a neutral decoy to look productive without risk, or advance your own fugitive when you judge it's safe.
3. Resolve any Shoot/Ladder the token lands on.
4. If the token lands on or passes the Reveal square, resolve a **Catch** (Section 5).

Every move (which token, how far) is public information; the reasoning behind the choice is not.

## 5. Catching & Reveals

- A token reaching the Reveal square flips face-up, showing whether it was a **fugitive** (and whose) or a **neutral decoy**.
- **Fugitive caught**: that player's fugitive is out for the rest of the round. The player is not eliminated from play — they immediately shift into **Hunter** mode (Section 5.1). The reveal is public: everyone now knows that player is caught, narrowing the field of remaining hidden targets for the rest of the round.
- **Neutral decoy caught**: no elimination. Minor informational value only (one fewer unknown token on the board) — no direct scoring reward, since finding it already cost the mover a turn.

### 5.1 The Hunter Role

- Once your own fugitive is caught, you keep playing for the rest of the round as a **Hunter** — your turns continue normally (roll, move any token), but you no longer have a fugitive of your own to protect. Your incentive shifts entirely to catching *other* players' fugitives, since doing so still scores points (Section 6).
- This is the design's answer to the "eliminated early, stuck watching" problem that showed up in earlier Cap game designs (see Capture's kingdom rules) — being caught changes your objective, it doesn't end your turn participation.
- Hunters have a natural incentive to target whoever is currently leading the cumulative standings (Section 6.2) — the highest-value remaining target on the board — which creates an emergent "gang up on the leader" dynamic without any scripted rubber-banding.

## 6. Rounds & Scoring

### 6.1 Round Structure

- The game is played over **5 rounds**. Each round resets the board and reshuffles fugitive assignments.
- A round ends when either all 4 fugitives have been caught, or a turn cap is reached (tunable) — whichever comes first, so a round can't stall out indefinitely if everyone plays too cautiously.
- Note: no in-game information about token identity carries over between rounds. What *does* carry over is purely human — the behavioral reads players build on each other's tendencies over the course of a match (e.g. "Player 2 always plays cautiously early when it's actually their token") — an emergent metagame layer that deepens with repeat play, without needing any extra system to support it.

### 6.2 Scoring (cumulative across all 5 rounds)

- **Survive uncaught to round end** — the largest reward for that round, earned by your own fugitive making it through untouched.
- **Catch any player's fugitive** — a smaller but real reward, earned by whoever lands the catch, regardless of whether that player is already caught themselves. This is what keeps Hunters meaningfully engaged rather than just waiting out the round.
- **Catch a neutral decoy** — little to no reward; it cost a turn to find out and mainly serves as public information for the table.
- **Being caught** costs you the survival bonus for that round only — no compounding penalty, so one bad round doesn't spiral your standing for the rest of the match.
- Running standings should be shown clearly between rounds, since the leader-hunting dynamic depends on players actually having that information to act on.

### 6.3 Win Condition

- Highest cumulative score after 5 rounds wins.

## 7. Fit With Shared Architecture

- Uses the same Firestore public/private split established for Capital, Captain, and Capture: `games/{gameId}` holds public board/token positions and round scores; `games/{gameId}/players/{userId}` holds each player's private fugitive assignment for the current round. No server-only doc is needed here (no shared deck), which makes Captive the simplest of the four games from a backend standpoint.
- Move resolution (dice roll, Shoot/Ladder application, Reveal/Catch resolution) runs through Cloud Functions exactly as in the other games — the server is the sole source of truth for fugitive assignment, which is what keeps the hidden-role mechanic trustworthy.
- Fits the 9-animal AI bot roster directly: **Guile** governs how well a bot disguises protective moves toward its own fugitive vs. tips its hand; **Opportunism** governs how aggressively a bot pushes a token it suspects is a rival's fugitive, especially the current leader's; **Risk Tolerance** governs how boldly a bot commits to advancing a suspected fugitive versus playing it vague and safe.

## 8. Monetization

- Interstitial ads between rounds or at match end.
- No pay-to-win elements — deduction games in particular depend on a level playing field to stay fun, so this is a hard line for Captive specifically.

## 9. Open Questions / Next Steps

- Board size and exact Shoot/Ladder placement/density — needs playtesting to balance "enough randomness for deniability" against "not so much that skill doesn't matter."
- Turn cap per round — needs tuning so rounds resolve at a satisfying pace without rushing the deduction/social element.
- Whether an explicit accusation/"call it" action (publicly guess who owns a token, for a bonus or penalty) gets added in v1 or is deferred — it would sharpen the social-deduction feel considerably but adds real scope; v1 can ship with movement-only tension and add this later if it needs more teeth.
- Whether live (all-players-active) sessions are required for the social read to land, or async play (with some kind of "last seen" or move history replay) preserves enough of the tension — worth prototyping both.
- Exact point values for survive/catch/decoy — needs simulation or playtesting to make sure the Hunter role feels genuinely worth playing for, not just a consolation prize.
- Whether neutral decoys should scale with player count if Captive is ever extended beyond 4 players, or if 4 stays the fixed, tuned target.

## 10. As Built (v1)

The first, offline version (`captive/`, engine in `common/core/captive/`). No puzzles yet: those wait until the game has been played (see the ideas kept for later).

- **Table:** 4 players, the empty seats filled by computer players; pass & play for 2–4 people, with a hand-over screen that hides each person's secret. A daily match uses the same streets, deals and dice for everyone.
- **Board:** a 7×7 square spiral, 48 street squares winding in to the **Lamp** in the middle (the Reveal). Each square shows how many steps it is from the Lamp, and squares glow warmer the more danger they're in.
- **Tokens:** six characters (Baron 🎩, Duchess 👒, Fiddler 🎻, Chemist 🧪, Locksmith 🗝️, Mime 🎭). In Old Town they start on squares 9–24 (24 to 39 steps from the Lamp), and they swap starting spots at random every night, so no character is always the nearest. Four are dealt in secret as fugitives, two are decoys.
- **Special squares** (11 per board, placed by the match seed, never side by side or on a start), resolved once when a token stops there:
  - 🚋 **Tram:** +3 to +6 squares, toward the Lamp.
  - 🏚️ **Hideout:** back 3 to 6 squares.
  - 🌫️ **Fog:** ±3, a coin flip nobody can predict. This is the deniability the design asked for.
- **Bump:** stopping on another token knocks it back 3 squares, so a player can "rescue" a token without touching it.
- **The Lamp:** reaching or passing it catches the token, which is shown face up in the "Caught tonight" row. A caught player plays on as a hunter.
- **Scoring:** a rival's fugitive caught is +3 to the mover; a decoy or your own is +0. Every fugitive free at dawn is +5 to its owner.
- **A night** ends after 12 turns each in Old Town, or as soon as all four fugitives are caught. At dawn every owner is revealed with that night's points and the standings.
- **Match length:** 3, 5 (default) or 7 nights. Most points wins; ties are broken by catches, then nights survived.
- **Move preview:** after rolling, each token's row shows where it would land, including trams, hideouts, fog's two outcomes, bumps and a catch, and the board lights up the route.
- **Reading the table:** tap a token to see who has pushed it tonight and how far, and your hunch.
  - The hunch comes from the same model the bots use (`deduce`). Each move is scored by how likely it is under each "their fugitive is token *t*" hypothesis: players push others' tokens into danger and keep their own safe. The posterior is exact over every possible deal (at most 360).
- **Bots** see only public moves and their own fugitive, through the persona traits:
  - **Risk tolerance:** how much they fear for their own token.
  - **Aggression:** pressure on suspected rival tokens.
  - **Opportunism:** extra weight on the leader's token.
  - **Guile:** when moving their own token is cheap, they avoid moves that would give it away, judged by the same model an observer would use.
- **Balance** (`npm run sim:captive`, 4 bots):
  - About 2.2–2.6 of 4 fugitives are caught per night, 5–15% of nights end with all four caught, and a bystander's read on a surviving fugitive is about 0.4 (random is 0.17).
  - Points split roughly half and half between escaping and catching, and about 30% of catches are made by hunters.
  - Seats are even, and personas win between about 19% and 31% of matches.

- **Districts** (picked on the home screen; 🎲 Surprise me is the default, and the daily match rotates through them by date):
  - 🏮 **Old Town:** the board above.
  - 🌫️ **Foggy Quarter:** 8 fog squares, so every push could be an accident.
  - 🚋 **Tramlines:** 7 trams of up to +7 and 10 turns a night; fast and dangerous.
  - 🧺 **Market Square:** a small 5×5 board with 7 turns a night; quick and close.
  - Each district is tuned so that about 2.4–2.5 of 4 fugitives are caught a night.
- **Reasoning:** tap a hunch's % to see the moves behind it (`explainHunch`), each marked as making it more or less likely to be that player's, plus what's known for sure.

**Not in v1:** the "call it" accusation, live online play (Firestore), and puzzle conflict (the ideas are kept: a Lineup at the Reveal, Hunter tracking, steering a tram).
