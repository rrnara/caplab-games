# Capacity — Game Design Document

*Part of the "Cap" app family (CapLab, TimeCap, Capsule, ToolCap, Capital, Captain, Capture, Captive, Capable, Capybara, No Cap).*

*Note: like Capable and Capybara, Capacity is a standalone, solo, offline-first app with no backend requirement — a hand-designed level-based puzzle game, not a multiplayer title.*

## 1. Concept

Capacity is a pipe-and-valve puzzle game: route water through a tangle of twisting, crossing pipes, timing valves and diverters so that every bucket fills to its exact target line — without spilling, wasting, or bursting a pipe that's carrying more than it can hold. The name is literal on two levels: filling buckets to their *capacity*, and pipes that have their own *capacity* to exceed at your peril.

Early levels are calm and untimed — set your valve plan, press Go, watch it play out, adjust, retry. Later levels put water flowing from the moment the level starts, and the same systems now demand live, split-second reactions. The ramp from one to the other, not a hard mode switch, is the core of the game's difficulty curve.

## 2. Players

- Single-player only, no backend required. No accounts, no multiplayer.
- Fully offline-first — every level, the simulation engine, grading, and progression all run on-device.
- Hand-designed levels (not procedurally generated) — layout and color/pipe confusion *are* the puzzle here, in a way that benefits from deliberate design the way Capable's seeded-random puzzles don't need.

## 3. Core Loop

1. **Read the network** — a level opens showing the full pipe layout: sources, pipes (some visually crossing without connecting), valves, and buckets with their target lines.
2. **Plan** (early levels) — set each valve's behavior in advance: open/close timing, a trigger condition ("open once Bucket A reaches half"), or a diverter's route/ratio. No clock running yet.
3. **Run** — press Go. Water flows; watch it route through the network against your plan.
4. **React** (later levels) — once live-reflex levels unlock, water is already flowing at level start, and valves are tapped open/closed in real time instead of pre-planned — same mechanics, no planning window.
5. **Grade & retry** — see your star rating (Section 9) based on spill/waste/bursts; retry, tweak, or move on.

## 4. The Pipe Network

- Pipes visually twist and cross on screen without always being connected at every crossing — tracing which pipe actually continues where is itself part of reading a level, especially as networks get busier.
- **Pipe/bucket count scales with difficulty** — early levels might have one source, two pipes, and one bucket; later levels scale up to multiple sources, many interlocking pipes, and several buckets that all need to land on target simultaneously, raising both the routing complexity and the number of things to track at once.
- **Color-coding** marks pipes and buckets so players can match flow to destination — but color is also a deliberate source of difficulty: similar-but-distinct shades, multiple pipes sharing a color that only one bucket actually wants, or decoy-colored pipes that visually suggest a match that isn't real. This is a genuine difficulty lever (forces careful reading over pattern-matching on autopilot) and needs a parallel colorblind-safe mode (shape/pattern markers alongside color) so it doesn't become an accessibility wall rather than a fair challenge.

## 5. Buckets & Targets

- Each bucket has a precise target fill line — overfilling wastes/spills just as much as underfilling misses the goal, so precision (not just "get water in there eventually") is the scoring basis.
- Some buckets require a specific **color** of water (see Section 7 — Dye & Mixing), adding a routing-plus-matching layer on top of pure volume.
- Bucket count per level is a primary difficulty dial, alongside pipe/valve count and color confusion.

## 6. Valves & Flow Control

Introduced one at a time across early chapters, so each is taught before being combined with others:

- **Gate** — basic open/closed valve, the first mechanic taught.
- **Diverter/splitter** — routes flow to one of two or more outlets; later variants add a **ratio dial** (e.g. 70/30 split) rather than just picking a branch, turning routing into a precision-tuning puzzle.
- **One-way valve** — flow passes one direction only, useful for preventing backflow in multi-source levels.
- **Pressure valve** — only opens once flow reaches a minimum threshold, gating off a branch until enough pressure builds elsewhere.
- **Pump** — boosts pressure for a limited window or a limited number of uses, for levels where a bucket is just out of reach of normal flow.
- **Reservoir/holding tank** — stores overflow instead of wasting it, releasable later in the same run — turns "don't waste water" into an active resource-management decision, not just a thing to avoid.
- **Rotatable pipe tile** — a small number of pipe segments can be rotated before a run starts (plan phase only), adding a spatial-arrangement puzzle on top of valve timing.

## 7. Hazards & Obstacles

- **Pressure bursts** — pipes (and buckets) have their own capacity; push too much flow through at once — e.g. two sources merging into one undersized pipe with no valve throttling it — and it bursts, spraying water and costing stars. This is the mechanic that most directly earns the game's name.
- **Leaky pipes** — a segment leaks continuously, requiring either rerouting around it or routing extra supply to compensate.
- **Clogs** — a pipe blocks mid-run and needs a tap to clear, a small reflex/attention check that breaks up pure pre-planned timing.

## 8. Dye & Mixing (color puzzle layer)

- Some sources output colored water; some buckets require a specific color, and some require a **mixed** color only achievable by routing two differently-colored flows into a shared mixing junction in the right proportion.
- This is the richest and most scope-sensitive addition — it meaningfully deepens the puzzle (matching, not just volume/timing) but also most directly creates the "confusing" color difficulty the player asked for: similar shades, wrong-but-plausible color pairings, and mixing math (is this ratio actually going to produce the right shade?).
- Needs the same colorblind-safe treatment as Section 4 — pattern/texture or shape coding alongside color, not color alone, especially once mixing math depends on reading color accurately.

## 9. Grading & Scoring

- **Stars per level** (the standard mobile-puzzle convention: Flow Free/Cut the Rope-style), based on precision — 0 spill/waste/bursts earns 3 stars, with thresholds below that for 2 and 1.
- A burst is scored as a harder penalty than ordinary spill/waste, since it represents a more avoidable mistake (routing past a known capacity limit) rather than just imprecise timing.
- No separate numeric score beyond stars — keeps the focus on "did I solve this cleanly," consistent with how precision-based puzzle games are usually graded, and distinct from the shared Cap grading scale (Critical/Solid/Fumbled) used in the multiplayer titles, which doesn't fit a whole-level precision puzzle well.

## 10. Tools

- **Rewind/scrub** after a run (successful or failed) — step back through the simulation to see exactly where and when something went wrong, rather than only "retry from scratch." Especially important once live-reflex levels and bursts are both in play.
- **Simulation speed control** — not just an on-demand slow-mo, but an overall speed setting, so reflex-heavy later levels stay accessible to players who want more reaction time without changing the puzzle itself.
- **Undo** during the plan phase (pre-Go), for pure planning mistakes.
- **Hints**, capped per level (same portfolio-wide convention as the other Cap titles): reveals one valve's correct setting/timing, at the cost of one star.

## 11. Meta & Progression

- **Chapters** introduce one new mechanic at a time (Section 6/7/8 each likely anchor their own chapter or sub-chapter) and are themed to match: kitchen sink → garden irrigation → city waterworks/reservoir → factory pipework → a late zero-gravity space-station twist, each a visual reskin over the same underlying systems.
- **Star-gated unlocks** — a chapter opens once enough stars have been earned from previous ones, the standard structure for this genre.
- **Daily challenge** — one hand-designed level shared by all players each day, personal-best stars only; no server/leaderboard needed, fits the offline-first design.
- **Zen/sandbox mode** — once a level's been 3-starred, it can be replayed with no scoring, just to fiddle with the network.
- **Small hidden collectibles** tucked into some levels, cosmetic only, for completionists.

## 12. Monetization

- Interstitial ads between levels/chapters.
- Rewarded ad for an extra hint, or to retry a failed run without losing a star.
- No pay-to-win purchases — consistent with the rest of the Cap portfolio's "free and fair" positioning; nothing paid makes a level easier to solve, only softens the cost of retrying.

## 13. Technical Notes

- Fully offline-first, no Firebase/Cloud Functions dependency — same category as Capable and Capybara, not the multiplayer titles.
- React Native, consistent with the rest of the Cap portfolio.
- The flow/pressure simulation itself (pipes, pressure thresholds, bursts, mixing ratios) is a self-contained deterministic engine — worth writing once as its own module (`common/core/capacity` or app-local, TBD) so level design, grading, and the rewind/scrub tool can all run off the same simulation state rather than three separate implementations.
- Hand-authored level data (pipe layout, valve placement, target lines, colors) — needs a level-design/authoring tool more than the other Cap puzzle content does, since there's no seeded-random generator doing the layout work.

## 14. Open Questions / Next Steps

- Exact difficulty curve: how many levels before each new mechanic (diverters, reservoirs, dye, bursts, live-reflex) is introduced, and how they combine — needs a full level-progression outline before content production starts.
- Colorblind-safe mode design — shape/pattern coding alongside color for both plain pipe-matching and dye-mixing, needs a concrete visual spec, not just a policy statement.
- Exact star thresholds for spill/waste/burst penalties, and whether bursts can ever be fully unrecoverable within a run (ends the attempt) versus always just a star penalty.
- Mixing math — whether dye ratios need to be precise (skill-testing) or forgiving (close enough counts), which materially changes how hard those levels feel.
- Level-authoring tooling — likely the single biggest production dependency, given levels are hand-designed rather than generated.
- Whether a simple level editor / level sharing is ever in scope (flagged as a later nice-to-have, not v1).
- Visual art direction per chapter theme — needs an early art pass, similar to Capybara, since tone/readability (especially with the deliberately confusing color scheme) depends heavily on it.

## 15. As Built (v1)

**Scope:** three chapters of eight hand-made levels (24), plus a daily puzzle. Colour mixing, pressure valves, pumps, rotatable pipes, the factory and space-station chapters, sandbox mode, collectibles and ads are left for later.

**Simulation** (`common/core/capacity/engine.ts`)
- Deterministic and tick-based: 20 ticks a second. Water moves instantly along open pipes each tick; only the run's clock gives it timing.
- A route that ends at a closed valve holds its water back, so nothing is lost.
- A diverter or splitter with one blocked branch sends that branch's share down the other, if that passage is open at all.
- Thin pipes burst when more than their capacity a second goes through. A burst pipe sprays everything it gets from then on.
- Leaks lose their share as water passes. Tanks store what flows in and let out their own rate while their outlet is open.
- Buckets spill past their capacity. Drains waste everything.
- Clogs shut a pipe at a set time until the player taps them.
- Levels without anything to tap end when the water stops. Live levels end when every drop is used, when the player presses Done, or by themselves once every bucket is on its line and the water has stopped.

**Levels** (`common/core/capacity/levels.ts`)
- **Kitchen Sink (1-1 to 1-8):** valves, diverters, splitters (quarter steps), crossing pipes, picking the right taps, a thin pipe that bursts, cascaded splitters.
- **Garden (2-1 to 2-8):** leaks, a rain barrel that throttles flow into thin drip lines, then the first live levels (stop at the line, switch beds, clear a clog). Mixed levels have splitters set before Go and valves stopped live.
- **Waterworks (3-1 to 3-8):** reservoirs released live through thin mains, a big plan network, sharing one thin main between two supplies, holding tanks, leaky old pipes, clogs everywhere, three fast lines at once, and a finale combining all of it.
- **Unlocks:** chapter 2 opens at 14 stars, chapter 3 at 32. Within a chapter, a level opens once the one before has a star.
- Every level carries a written three-star solution: settings before Go, plus taps triggered by bucket or tank levels or by time. Tests play each one. Plan levels are also brute-forced to confirm exactly one setup earns three stars and the starting setup doesn't.

**Grading**
- A level is solved when every bucket is within its tolerance of the line (±½ in plan levels, ±1 or ±¾ in live ones).
- Stars come from waste, measured against the written solution's own waste, so unavoidable leaks don't cost stars. Three stars is within ½ of it. Two stars allows a further 15% of the supply (at least 3).
- Any burst caps the run at one star. Each hint costs a star, but a solved run keeps at least one.

**Tools**
- Undo and Reset while planning.
- Hints: in planning, the next control that's set wrong; during a live run, the next tap from the solution (for example "Close A when Lettuce reaches 8").
- Speed: ½×, 1× or 2×, remembered between levels.
- Long-press a pipe to highlight it and see where it goes, plus its capacity, leak and clog risk.
- Rewind: after a run, drag through it. The run is replayed from its settings and recorded taps.

**Daily puzzle** (`common/core/capacity/daily.ts`)
- Picks one of the plan levels and gives its sources new supplies, from a seed for the date.
- Sets the controls at random, then takes the targets from what that run fills. It's always solvable.
- Rejected if anything bursts, a bucket would get under 2, the starting setup already wins, or more than two setups earn three stars.

**App** (`capacity/`)
- Screens: home (daily puzzle, continue, chapters with level tiles), play, and how to play (shown on first launch).
- The board is drawn with Skia. Pipes have outlines, so crossings read as over and under, and flowing water is shown as moving dashes.
- Each pipe carries a badge: its splitter share, its capacity if thin, or its leak.
- Buckets show the target line and a tolerance band.
- Live controls wear a dashed ring. Hints pulse a gold ring on the control they mean.
- Progress is saved on the device (AsyncStorage `capacity:progress`).
