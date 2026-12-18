# Capital — Game Design Document

*Part of the "Cap" app family (CapLab, TimeCap, Capsule, ToolCap, Capture, Captain, NightCap).*

## 1. Concept

Capital is a single-player (with local pass-and-play support), offline, Monopoly-inspired board game. Instead of buying properties and trading with human opponents, players build a portfolio of companies, collect income, dodge taxes and lawsuits, and race to build net worth before the game ends — either after a fixed number of laps or by hitting a "Zillionaire" net-worth threshold early.

No backend is required. All game state, card decks, and RNG run on-device. This keeps it in line with the rest of the portfolio (free, ad-supported, mostly offline).

## 2. Players

- 1 human player vs. the board/market (primary mode).
- Optional: 2-4 players, local pass-and-play on one device.
- No live multiplayer in v1 — a daily-challenge mode (shared seed, compare scores) delivers the "compete with others" feeling without needing a server.

## 3. Board

- Round board, 20 squares (tunable 16–24).
- Each square is tagged with one of 4 colors: **Income**, **Tax/Fine**, **Crime**, **Startup Company**.
- Suggested distribution across 20 squares: 6 Startup, 6 Income, 5 Tax/Fine, 3 Crime — skewed toward building over punishing, with Crime deliberately rare so it stays a swingy, memorable event rather than background noise.
- One square is START/Lap marker, where lap-completion bonuses are resolved.
- **Board layouts:** four to choose from, or "Surprise me" for a random one. The Daily Challenge rotates the board by date. Squares of each type are spread evenly around the ring with no two alike side by side. Each board's Zillionaire target is tuned so about 1 game in 7 ends early.

  | Board | Squares (incl. START) | Mix (Startup / Income / Tax / Crime / Exchange) | Laps | Zillionaire at |
  |---|---|---|---|---|
  | Classic | 22 | 6 / 6 / 4 / 3 / 2 | 5 | $8,000 |
  | Express | 16 | 4 / 4 / 3 / 2 / 2 | 5 | $6,500 |
  | Wild Market | 24 | 6 / 5 / 3 / 5 / 4 | 5 | $6,500 |
  | Grand Tour | 30 | 8 / 8 / 6 / 4 / 3 | 4 | $7,000 |
- Movement: roll a single die (or two, if you want higher movement variance) and advance clockwise; passing/landing on START triggers the lap bonus.

## 4. Starting Conditions

- Each player starts with a fixed cash balance (e.g. 1,500 — tunable).
- Empty company portfolio.
- Difficulty/seed selection at game start: Standard (fully random) or Daily Challenge (fixed seed, same board/deck order for everyone that day).

## 5. The Four Decks

Each color has its own shuffled, closed deck. Landing on a square draws the top card from that color's deck; the deck reshuffles when exhausted.

### 5.1 Startup Company (buy-in squares)

Drawing a card reveals a company available for purchase, with three stats:

- **Growth** (low/med/high) — scales Income payouts for this company over time; a company held longer pays more.
- **Risk** (low/med/high) — scales upside variance on Income, and increases the odds this company is targeted by Tax/Fine or Crime draws.
- **Sector** (tech, retail, industrial, energy, etc.) — flavor + hook for Crime/Tax event text ("your riskiest tech holding is audited...").

Purchase price scales with Growth and Risk (high-growth/high-risk = expensive but potentially lucrative). Player may decline to buy; card is discarded either way (doesn't return to the deck) so the market keeps evolving.

### 5.2 Income

- Draw a card that either (a) selects one of the player's owned companies at random — biased slightly toward lower-risk companies, since stable holdings are more likely to be the ones paying out — and pays out cash scaled by that company's Growth/Risk, or (b) if the player owns no companies, pays a small flat base income from "the bank."

### 5.3 Tax/Fine

- Mirror of Income: randomly selects an owned company — biased slightly toward higher-risk companies, since risky holdings are more likely to draw scrutiny — and charges a fine scaled by that company's stats. No companies owned = small flat fine (everyone pays some baseline tax).

### 5.4 Crime

- Selects a random owned company (weighted toward higher Risk) and triggers a challenge/response event:
  - **Pay a fine now** (safe, guaranteed cost).
  - **Gamble to escape charges** — odds are driven by that company's own profile rather than a flat coin-flip:
    - **Risk is the primary driver, and it's inverse** — a high-risk company got flagged because it's been cutting corners, so it has worse odds of talking its way out. Suggested baseline: ~70% escape chance for Low Risk, ~50% for Medium, ~30% for High (tunable via playtesting/difficulty).
    - **Growth is a secondary modifier** — a bigger, faster-growing company can plausibly afford better lawyers, so apply a small flat bonus (e.g. +10%) to escape odds when Growth is High, regardless of Risk tier ("too big to easily prosecute").
    - **Sector stays flavor-only in v1** — it drives the event's narrative text (e.g. "tech company accused of data misuse," "industrial company cited for safety violations") rather than a numeric modifier, to avoid stacking a third axis onto the odds math before playtesting shows it's needed.
    - Net effect: failure costs more than the safe "pay now" option (bigger fine), so the gamble is a real risk/reward choice — most attractive on your safe, low-risk holdings (best odds) and worst on your high-risk, high-growth stars (which are also your best Income earners), reinforcing Risk as a trade-off that matters everywhere in the game, not just at purchase time.
  - **Forfeit the company** back to the open market (removed from your portfolio, re-enters the Startup deck for anyone — including you later — to potentially buy again).
  - Optional monetization hook: "watch a rewarded ad for better odds / reduced fine" — opt-in, situational, not required to progress.
- No companies owned = Crime square has no effect (or a minor flavor-only event) — keeps early game low-stakes.

## 6. Lap Bonus ("Revolution")

- Each time a player completes a full lap (passes/lands on START), they receive a **Tax Rebate / Base Income** bonus scaled by:
  - Number of companies owned, and
  - Combined Growth of the portfolio.
- This is the primary "compounding" mechanic — the more you've built, the more each lap is worth, which rewards early investment and gives the mid-game a rising sense of momentum.

## 7. Win / Loss Conditions

**Primary win — Lap Cap:** Game ends after 5 laps (tunable). Final score = net worth (cash + current value of held companies, discounted by aggregate risk). Highest net worth wins / sets the score for leaderboard and daily-challenge comparison.

**Early win — Zillionaire:** If a player's net worth crosses a threshold (suggested: roughly the top 5–10% outcome achievable in ~5 laps of average play, tuned via playtesting rather than a flat multiple — so it stays a genuine "beat the odds" moment instead of the expected outcome) the game ends immediately with a distinct celebration screen and a tracked stat ("Zillionaire in 3 laps!").

**Chosen goal.** Before a game, the player picks a goal (`common/core/goal.ts`, picker on the home screen). Daily and the rival ladder always uses Classic · Standard, so scores compare.

- **Modes:**
  - 🏁 **Classic:** a lap limit plus a rare early win.
  - 💰 **Race:** first to the target wins. The lap limit is only a safety net, 3× the usual length.
  - ⏱️ **Fixed length:** highest net worth after the limit. No early win.
- **Lengths:** Short, Standard, Long, Epic scale the laps by ×0.6, ×1, ×1.5, ×2.2.
- **Targets** are set per length from bot simulations (`npx tsx common/scripts/goal-bots.ts`), not scaled linearly, because wealth grows faster than linearly.
  - Classic targets are about the leader's 90th-percentile peak: an early win in roughly 15–20% of games.
  - Race targets are about the median peak, so a race lasts about as long as the matching length.
- **Computer players** in a race plan for the usual length, always looking a couple of laps ahead.

**Loss — Bankruptcy:** If cash goes negative and there are no companies left to liquidate, the game ends early with a "Bankrupt" screen showing final net worth (which will be low/negative) — gives poor decisions real stakes instead of just coasting to lap 5 regardless of play quality.

## 8. Scoring & Replay Hooks

- Final net worth is the universal score, used for: end-of-run summary, daily-challenge leaderboard (same seed, compare across players), and personal-best tracking ("fastest Zillionaire run," "highest net worth ever").
- Daily Challenge mode reuses the standard rules with a fixed daily seed — no server needed beyond distributing the day's seed (could even be computed from the date itself, fully offline).

## 9. Flavor Content & Sector-Aware Events

This is the layer that makes the game feel alive rather than a spreadsheet with dice. Every Income, Tax/Fine, and Crime card pulls its display text from a pool tagged by the target company's **Sector**, so the same mechanical event ("+$X income") reads differently depending on which company it hit — "{Company}'s ad revenue is skyrocketing!! 📈" feels completely different from "{Company} lands a massive government contract," even though both are just an Income payout under the hood. A generic fallback pool covers any sector not yet written, so the system degrades gracefully as more sectors get added post-launch.

### 9.1 Suggested Sectors & Company Personas

- **Tech** — apps, SaaS, social platforms. High Growth, High Risk archetype. Sample names: *PixelPulse, ByteHive, LoopStream.*
- **Retail** — stores, e-commerce. Medium Growth, Low-Medium Risk. Sample names: *CartWave, UrbanRack, FreshFold.*
- **Energy** — oil, solar, utilities. Medium Growth, High Risk (regulatory/environmental exposure). Sample names: *VoltCore, SunGrid, DeepWell Co.*
- **Industrial** — manufacturing, logistics. Low-Medium Growth, Medium Risk. Sample names: *IronForge, CraneWorks, SteelPath.*
- **Healthcare** — clinics, pharma, biotech. Medium-High Growth, Medium-High Risk. Sample names: *VitaCure, BioNext, PulseCare.*
- **Media** — streaming, publishing, games. High Growth, Medium Risk. Sample names: *ReelBuzz, InkWave, StreamForge.*

### 9.2 Income — Sample Flavor Text

- Tech: "Customer growth is exploding! 🚀" · "{Company} went viral overnight." · "Subscription renewals hit an all-time high."
- Retail: "Holiday season sales are surging!" · "A new flagship store opens to huge crowds."
- Energy: "Prices spike in {Company}'s favor." · "A new long-term supply contract lands."
- Industrial: "{Company} lands a major manufacturing contract."
- Healthcare: "{Company}'s new treatment gets fast-tracked approval."
- Media: "Ad revenue is skyrocketing!! 📈" · "{Company}'s new release becomes a runaway hit."
- Generic fallback: "Business is booming for {Company}." · "The market smiles on {Company} this quarter."

### 9.3 Tax/Fine — Sample Flavor Text

- Tech: "International data privacy tax" · "Server energy consumption tax"
- Retail: "Import tariff hike hits {Company}"
- Energy: "Carbon emissions tax" · "Environmental compliance surcharge"
- Industrial: "Equipment depreciation surcharge"
- Healthcare: "Regulatory compliance fee"
- Media: "Content licensing tax"
- Generic fallback: "{Company} owes back taxes." · "A routine audit finds a shortfall."

### 9.4 Crime — Sample Flavor Text

- Tech: "Data breach lawsuit" · "Antitrust investigation opens"
- Retail: "Customer lawsuit — defective product" · "Labor law violation uncovered"
- Energy: "Environmental danger — spill detected!" · "Illegal dumping investigation"
- Industrial: "Workplace safety violation cited"
- Healthcare: "Malpractice lawsuit filed" · "Clinical trial data scandal"
- Media: "Copyright infringement lawsuit" · "Defamation suit filed"
- Generic fallback: "{Company} is under investigation."

### 9.5 UX Notes

- Pair each flavor line with a matching icon/emoji and a short punchy tone (mobile-casual, not corporate-dry) — this is a big part of what makes the same underlying math feel fresh draw after draw.
- Store flavor text as a tagged pool per sector + event type, with `{Company}` as a template token, so writers can add new lines post-launch without touching game logic.
- Consider rotating in rarer "big moment" lines (e.g. a jackpot-tier Income event, or a headline-grabbing Crime event) at low probability, to create memorable outlier moments worth sharing.

## 9.6 Deal Puzzles: Hostile Takeovers & Negotiation

Capital borrows Captain's puzzles for its most contested deals. The company's sector picks the puzzle, its risk sets the difficulty, and each result is graded critical, solid or fumbled. Hints cost $50 each.

- **Hostile takeover:** an owner who refuses a buyout bid can be raided. Both players solve the same kind of puzzle, raider first.
  - Raider two grades ahead: they buy the company at plain value.
  - One grade ahead: a 25% stake.
  - A tie: the raider pays 5% in legal fees.
  - Owner ahead: the raider pays them a 10% break fee.
  - A company that survives a raid is safe from bids until the next quarter.
- **Negotiation:** in a funding round, the buyer can haggle instead of paying the asking price. Critical: 25% off. Solid: 10% off. Fumbled: the founders walk away.

Full rules and the puzzle list: [Puzzles](../puzzles.md). Crime fines and lawsuits stay as dice rolls for now.

## 10. Monetization

- Interstitial ad between games / at lap milestones.
- Rewarded ad options at Crime events (better plea odds / reduced fine) — opt-in, not required.
- No pay-to-win company purchases with real money — keeps the "free and fair" positioning consistent with the rest of the Cap portfolio.

## 11. Open Questions / Next Steps

- Exact board size and color-square distribution — needs playtesting to balance pacing.
- Zillionaire threshold tuning — needs simulation/playtesting against average play to land in the "rare but reachable" zone.
- Crime gamble odds (Risk/Growth-based baseline above) — needs playtesting to confirm the risk/reward balance feels fair rather than punishing.
- Whether 2–4 player local pass-and-play ships in v1 or is a fast-follow.
- Difficulty settings (does Crime gamble odds / Zillionaire threshold scale with a difficulty selector?).
- Visual identity for the 4 card-deck colors and company sector icons.
- Full flavor-text pool per sector/event type (Section 9 lists starter samples, not a launch-ready set) — likely needs a larger writer's pass before launch.
