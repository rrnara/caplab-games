# Capybara — App Design Document

*Part of the "Cap" app family (CapLab, TimeCap, Capsule, ToolCap, Capital, Captain, Capture, Captive, Capable, No Cap).*

*Note: like Capable, Capybara is not a competitive game — it's a solo, offline-first, relaxing life-sim. There is no opponent, no win state, and (unlike Capable) no leveling/score system either; progress is purely additive and visual.*

## 1. Concept

Capybara is a cozy, solo pond life-sim built around what capybaras actually do: swim, graze, and let the whole animal kingdom hang out on them. You tend a single pond that slowly grows — in space, in residents, and in little stories — over however long you keep opening the app. There's no losing, no combat, no economy to manage under pressure, and no score. The only real "content" is life itself: good days are more common than bad ones, but both happen, the same way the design brief put it — *like life, but kept more positive.*

Where Capable is about sharpening yourself, Capybara is about doing nothing much at all, pleasantly.

## 2. Players

- Single-player only, no backend required to play. No accounts, no multiplayer, no visiting other players' ponds (explicitly dropped from the original brainstorm — this ships solo-only).
- Fully offline-first: every system below runs entirely on-device.
- Designed for short, frequent check-ins rather than long sessions — open it, see what happened, do a couple of small things, close it.

## 3. Core Loops

Three light activities, matching real capybara behavior, that a player dips into whenever they open the app:

- **Swim** — explore and slowly expand the pond itself. Paddling into new water unlocks new areas and the resources/animals that come with them.
- **Graze** — tend plant patches (wild foraging plus a small dedicated vegetable patch) that feed the herd and unlock new plant varieties. Nothing wilts or dies if ignored — patches simply wait for you.
- **Socialize** — the emotional core of the app. New animals turn up and, if conditions are right, join your herd; existing animals deepen their bond with you and with each other over time.

None of the three has a fail state. They exist to give the player small, satisfying things to do, not goals to hit.

## 4. The Pond & Habitat

- The pond expands over time as the herd grows and time passes — new biomes unlock in sequence: open water → reed marsh → bamboo grove → hot spring → waterfall, each one visually distinct and bringing its own plants/animals.
- **Weather and day/night** are ambient only — rain, fog, the occasional rainbow, a starry night sky — mood, not mechanics.
- **Seasons** redecorate the pond (snow, cherry blossoms, autumn leaves) and bring season-only migratory visitors, so a returning player sees a pond that's visibly moved on without them.
- **Decoration** is free-form and cosmetic: lanterns, floating platforms, a little dock, no cost pressure or placement puzzle to solve.
- **Just Watch mode** — a no-input mode where the camera drifts on its own and the herd goes about its day; works as a living screensaver / wind-down moment.

## 5. The Herd

- Residents include capybaras and the guest species that realistically share their habitat — ducks, turtles, birds, rabbits, and similar.
- Each animal has a small, fixed **personality** (sleepy, curious, foodie, zen, etc.) expressed entirely through idle animation and behavior, never through stats.
- **The signature payoff**: other animals perch, float, and nap on your capybaras, exactly like the real-world meme — this should be one of the first things a new player sees happen unprompted.
- **Bonds**: small interactions (a favorite treat, a brush, just time spent) deepen a bond with each animal, unlocking new idle behaviors and animations rather than a number going up.
- **Babies**: capybara babies arrive occasionally once the herd is settled — a pure delight moment, no breeding mechanic to actually manage.
- **Visitors vs. residents**: most new animals ask to join and stay; some are seasonal or occasional visitors who pass through and leave, keeping a "full" pond from ever feeling static.
- Animals can be nicknamed; each has a simple journal page (an "about them" summary plus a lightweight family tree for capybaras specifically).

## 6. Mutualisms — animals helping each other

Real capybaras practice **cleaning mutualism**: a kind of symbiosis where two different species both benefit (as distinct from commensalism, where only one side benefits, or parasitism, where one side is harmed) — birds like cattle egrets or caracaras pick ticks and insects off a capybara, the capybara tolerates/enables it, both come out ahead. Capybara (the app) builds this in as its own small system:

- Once the right two animals are both present in the pond, a **Mutualism** can be discovered — a specific paired behavior that triggers automatically and repeatedly once unlocked (a bird grooming a capybara, a turtle basking on a capybara's back, a fish keeping algae off a platform in exchange for shelter).
- Discovering one adds an entry to the almanac (Section 7): *"Discovered: Capybara + Egret — cleaning mutualism,"* with a short, true, friendly explanation of the real biology behind it. This keeps the system educational and collection-flavored rather than another buff/stat layer.
- Mutualisms have a small, cosmetic visual payoff (the paired animals look a little happier/shinier when near each other, a little heart or sparkle on trigger) but confer no mechanical bonus — they're a discovery and a "did you know," not a min-max lever, consistent with the app's no-stats philosophy.
- No separate UI needed to "activate" one — it happens automatically whenever the pair is present; the almanac is simply where you look back on which ones you've seen.

## 7. Collection & Memory

Since there's no score, "progress" in Capybara is shown entirely through things the player has collected and witnessed:

- **Almanac** — a field-guide the player fills in as they meet animals and plants, including the Mutualisms discovered (Section 6) and real, true capybara facts sprinkled throughout, in the same gentle "did you know" tone.
- **Scrapbook** — the app auto-saves little moments as they happen (your first visitor, a nap-pile photo, a baby's arrival) as a running memory book rather than a checklist.
- **Milestones** — gentle, memory-framed markers rather than achievements: "100 days of pond life," "First winter visitor," "First mutualism discovered." No points, no leaderboard, nothing comparative.

## 8. Life Events

A light "like life, but positive" layer of things that just happen as time passes, surfaced as short pop-in vignettes when the app is opened (never an urgent alert):

- **Good events, the large majority (~80%)**: a new animal wanders in and asks to join, a rare plant sprouts, an existing animal gains a new quirky trait or accessory, a lucky day boosts foraging, a sunny afternoon where the whole herd piles up for a nap (a pure vignette/photo moment).
- **Bad events, the rest, always gentle**: a storm knocks over a decoration (rebuild it, nothing is lost), a shy visitor leaves because the pond's too crowded and may return later, a dry spell slows plant growth for a day, an animal gets a little grumpy and needs a small gesture to cheer up.
- **The hard rule**: a bad event is always a short delay or a small, low-effort task — it never deletes or reduces something the player already has or earned.

## 9. Small Activities

Short, animated, timer-free things to actually do during a visit:

- Feeding animals their favorite treats (no wrong-answer penalty, just less delight than their favorite).
- Soaking in the hot spring, grooming/brushing, a bonfire night, stargazing.
- Tending the small dedicated vegetable patch, separate from ambient wild foraging, for a slower, more deliberate "tending" feeling.
- Finding small items washed up in the water (driftwood, a shell, a lost button), each with a one-line bit of flavor text or backstory.

## 10. Pacing & Accessibility

- No timers, no stamina/energy system, nothing that can go permanently wrong.
- Time still passes a little while the app is closed, so there's always something small and new on return — capped, so a player never feels they "fell behind" by not checking in.
- Event frequency (Section 8) is adjustable, for players who'd rather have fewer pop-ins.
- No "optimal" way to play — every system is additive-only and designed to reward returning in a week exactly as warmly as returning daily.

## 11. Monetization

- Rewarded ads for a bonus treat or a better chance at a new visitor; interstitials placed at natural pauses (closing the app) rather than mid-activity.
- Optional cosmetic purchases (hats/scarves for capybaras, decorations) and/or an ad-free tier.
- Nothing paid ever changes what's eventually available for free — purchases affect pace and looks only, consistent with the rest of the Cap portfolio's "free and fair" stance, doubly important here since the whole app is meant to feel unpressured.

## 12. Technical Notes

- Fully offline-first: no Firebase/Cloud Functions dependency, no account requirement to play (unlike the multiplayer Cap titles, and even unlike Capable's optional cloud sync — Capybara has no reason to touch a backend at all in v1 given there's no cross-device score to preserve beyond the player's own device state, though a backup/restore option is worth considering later).
- React Native, consistent with the rest of the Cap portfolio.
- Content-heavy app relative to its code complexity: the ongoing cost center is authoring animals, personalities, mutualism pairs, life events, and almanac facts, not building new systems.

## 13. Open Questions / Next Steps

- Exact pacing numbers: how often life events fire, how fast the pond/herd grows, how much time-while-closed is simulated and its cap — all need a first pass then tuning against "does this feel generous, not demanding."
- Full roster of guest species and their personalities, and the first batch of mutualism pairs to build (prioritize the most visually charming ones first, since that's the app's core hook).
- Whether nicknaming/family-tree depth for capybaras specifically is worth the UI investment in v1, or a later addition.
- Whether a backup/restore (optional lightweight cloud sync) is in v1 or a fast-follow — the one place this app might eventually touch a backend.
- Home-screen widget (a live snapshot of the pond) and a shareable photo mode — both flagged as strong nice-to-haves, not v1-critical.
- Optional once-a-day gentle notification — needs a decision on default-on vs. opt-in, leaning opt-in given the "never demanding" tone.
- Visual/art style direction — likely the single biggest determinant of whether this app's tone lands, worth an early art-exploration pass before building systems out.

## 14. As Built (v1)

The v1 app (`capybara/`, logic in `common/core/capybara/`) keeps the doc's promise of **no score, no winning, nothing lost**, and turns the passive sim into a gentle community game with real things to do.

**Core loop**
- **Garden** (graze): 3 to 6 beds. Crops ripen in 1 to 20 real minutes and never wilt. Ten crops arrive as areas open (sweet grass, carrot, watermelon, then water lily, corn, bamboo shoot, sweet potato, yuzu, pumpkin, wild berries).
- **Visitors** (socialize): one at a time at the pond's edge. Each species has a hidden favourite treat and a couple of liked ones. The favourite wins them over at once; three liked treats also work. A miss gives a gentle hint, and every try is remembered in the Almanac. Visitors who aren't won over wander off after 6 hours and come back later.
- **Build**: 12 cosmetic decorations paid for with crops. Several are what draws a species (sunny log → turtle, lily pads → frog, stone bridge → koi, rope swing → capuchin, clover → rabbit, flower bed → butterfly, straw mat → cat, lookout post → caracara, branch → kingfisher), with clues in the Almanac.
- **The pond grows with the community** (swim): open water → reed marsh (2 friends) → bamboo grove (4) → hot spring (6) → waterfall (8). Nothing is bought; each area appears in the scene and adds beds, crops, species and decorations.
- **Wishes**: residents wish for a treat, a brush, a decoration or a new neighbour. Granting one brings them closer and they leave a gift (crops or a washed-up find).
- **Bonds**: shown only as stages (New friend → Friend → Close friend → Best friend), never as numbers. They grow from brushing (2-hour rest), favourite treats (30-minute rest) and wishes.
- **Small activities**: paddle around for finds (15 min), hot-spring soak once it opens (4 h), stargaze at night (8 h).
- **Everything plays out on screen**: treats arc over and get munched before the reaction shows, a brush strokes the animal with sparkles, a paddling capybara swims across the pond with a duckling in tow before the find is revealed, and soaks and stargazing get their own full-screen scenes (steam and floating yuzu; shooting stars and a capybara constellation that draws itself in).

**Animals and mutualisms**
- 13 species, all drawn as animated vectors: capybara, duckling, turtle, frog, egret, koi, capuchin, rabbit, butterfly, snow monkey, cat, yellow-headed caracara and kingfisher.
- Perching species ride on the capybaras by themselves (ducklings three abreast, a turtle basking, an egret pecking, a kingfisher on a head).
- 12 real pairings are discovered automatically when both species live at the pond. Each is labelled mutualism, commensalism or companionship and comes with a true fact.

**Life while away**
- Time away is simulated up to 3 days back, with at most 3 life events queued.
- About 80% of events are good: wild crop patches, washed-up finds, facts, rainbows, nap piles, accessories, babies, friendships.
- About 20% are gentle: a storm knocks a decoration over (set it back up), a resident is grumpy (a brush fixes it), or a dry spell slows new plantings for an hour.
- Nothing is ever removed, and a test checks this.
- Capybara babies arrive once the marsh opens, if there's room in the herd. They remember their parents and grow up after a day.

**Memory**
- Almanac: animals, pairings, finds and facts.
- Memories: a scrapbook grouped by day.
- Milestones are framed as memories (first friend, first pairing, first baby, 7/30/100/365 days of pond life).

**World**
- Seasons follow the real calendar (snow, blossom petals, autumn leaves) and the time of day follows the real clock (day, dusk, night with stars, fireflies and glowing lanterns).
- Just Watch mode (👁️) hides the interface.
- Event frequency can be set to fewer, normal or lots.

**Pacing** (`npm run sim:capybara`): an eager first session meets its first friend in about a minute and opens the marsh in about 8 minutes. A three-visits-a-day player opens every area in about 3.5 days, and a once-a-day player in about 10 days.

**Not in v1**: ads and purchases, the home-screen widget, photo mode, notifications, backup, and deeper family trees.
