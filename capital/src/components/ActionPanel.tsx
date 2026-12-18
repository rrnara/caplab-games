import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn } from 'react-native-reanimated'
import {
  actingPlayer,
  bidTargets,
  buyoutPrice,
  companyValue,
  currentPlayer,
  dealPuzzle,
  findOwner,
  hostileStakePct,
  hits,
  ipoCandidates,
  ipoFloatFor,
  setBonus,
  holdingValue,
  salePrice,
  lapBonus,
  ownerShare,
  PERSONAS,
  playerById,
  SECTORS,
  lawsuitDamages,
  stakesOf,
  suitTargets,
  tipoffTargets,
  TUNING,
  type Action,
  type Company,
  type GameState,
  type Player,
} from 'src/common/core/capital'
import { NegotiateButton, swingText } from './PitchScreen'
import { CAPITAL_SKIN } from 'src/game/puzzleSkin'
import { colorOf, colors, displayName, money, ownerColor, pct } from 'src/theme'
import { Button, Card, Pips } from './ui'

interface Props {
  game: GameState
  busy: boolean
  dispatch: (a: Action) => void
  /** Reopen the full-screen pitch for a buy or stake offer. */
  onOpenPitch: () => void
  /** Loans and insurance, before rolling. */
  onOpenBank: () => void
}

export function ActionPanel({ game, busy, dispatch, onOpenPitch, onOpenBank }: Props) {
  const p = actingPlayer(game)
  const phase = game.phase
  if (phase.kind === 'gameOver') return null
  if (p.persona) return <BotTurn game={game} />

  const multi = game.players.filter((x) => !x.persona).length > 1
  // In pass & play, say whose decision it is when it isn't the player whose turn it is.
  const handoff = multi && p.id !== currentPlayer(game).id ? <HandOff game={game} player={p} /> : null

  switch (phase.kind) {
    case 'awaitRoll':
      return (
        <View style={styles.row}>
          <Button
            big
            style={{ flex: 3 }}
            label={busy ? 'Rolling…' : multi ? `${displayName(p)}, roll 🎲` : 'Roll 🎲'}
            color={multi ? colorOf(game, p.id) : colors.gold}
            disabled={busy}
            onPress={() => dispatch({ type: 'roll' })}
          />
          <Button
            big
            style={{ flex: 1 }}
            label="🏦"
            sub={p.debt ? `owe ${money(p.debt)}` : 'Bank'}
            color={colors.panelHi}
            disabled={busy}
            onPress={onOpenBank}
          />
        </View>
      )

    case 'buyDecision': {
      const c = game.companies[phase.companyId]
      const canAfford = p.cash >= c.price
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          <CompanyCard game={game} company={c} title="Startup for sale" />
          <Button label="Hear the pitch 🎤" color={colors.panelHi} onPress={onOpenPitch} />
          <View style={styles.row}>
            <Button
              style={styles.flex}
              label={`Buy ${money(c.price)}`}
              sub={canAfford ? undefined : 'Not enough cash'}
              color={colors.good}
              disabled={!canAfford || busy}
              onPress={() => dispatch({ type: 'buy' })}
            />
            <Button style={styles.flex} label="Pass" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'decline' })} />
          </View>
        </Animated.View>
      )
    }

    case 'stakeOffer': {
      const c = game.companies[phase.companyId]
      const owner = playerById(game, phase.ownerId)
      const share = pct(phase.pct)
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          <CompanyCard game={game} company={c} title={`📣 Funding round · ${displayName(owner)}'s company`} />
          <Button label="Hear the pitch 🎤" color={colors.panelHi} onPress={onOpenPitch} />
          <View style={styles.row}>
            <Button
              style={styles.flex}
              label={`Buy ${share} — ${money(phase.price)}`}
              color={colors.good}
              disabled={busy}
              onPress={() => dispatch({ type: 'buyStake' })}
            />
            <Button style={styles.flex} label="Pass" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'pass' })} />
          </View>
          <NegotiateButton game={game} price={phase.price} cash={p.cash} busy={busy} dispatch={dispatch} flush />
        </Animated.View>
      )
    }

    case 'hostileChoice': {
      const c = game.companies[phase.companyId]
      const owner = playerById(game, phase.ownerId)
      const h = owner.holdings.find((x) => x.companyId === c.id)!
      const { puzzle, difficulty } = dealPuzzle(game, c.id)
      const pz = CAPITAL_SKIN.names[puzzle]
      const stake = hostileStakePct(h)
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          {handoff}
          <CompanyCard game={game} company={c} title={`🚫 ${displayName(owner)} refused your bid`} />
          <Card style={{ borderColor: colors.bad }}>
            <Text style={styles.cardTitle}>⚔️ Go hostile?</Text>
            <Text style={styles.hint}>
              Fight for the shareholders' votes: you both solve {pz.emoji} {pz.name} {'★'.repeat(difficulty)}, you first. Out-solve{' '}
              {owner.name} by two grades to buy {c.name} at its value ({money(Math.round(h.value * ownerShare(h)))}, no premium)
              {stake >= 0.05 ? `; by one grade for a ${pct(stake)} stake (${money(Math.round(h.value * stake))})` : ''}. A tie costs you{' '}
              {money(Math.round(h.value * TUNING.hostile.fee))} in fees; if they beat you, you pay them a{' '}
              {money(Math.round(h.value * TUNING.hostile.breakFee))} break fee.
            </Text>
          </Card>
          <View style={styles.row}>
            <Button style={styles.flex} label="Go hostile ⚔️" color={colors.bad} disabled={busy} onPress={() => dispatch({ type: 'goHostile' })} />
            <Button style={styles.flex} label="Walk away" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'pass' })} />
          </View>
        </Animated.View>
      )
    }

    case 'negotiation':
    case 'takeover':
    case 'takeoverOver':
      // Played full screen in the DealScreen.
      return (
        <Card>
          <Text style={styles.cardTitle}>{phase.kind === 'negotiation' ? '🤝 Negotiating…' : '⚔️ Takeover battle under way…'}</Text>
        </Card>
      )

    case 'exchange': {
      const targets = bidTargets(game, p)
      const stakes = stakesOf(game, p)
      const ipos = ipoCandidates(p)
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          <Card style={{ borderColor: '#C99BFF' }}>
            <Text style={styles.cardTitle}>🏛️ The Exchange</Text>
            <Text style={styles.hint}>
              Sell to the market at {pct(TUNING.saleRate)} of value, or bid {pct(TUNING.buyoutPremium - 1)} over value for a rival's
              company (they can say no). Held a company a quarter? Take it public.{phase.traded ? '' : ' Leave without a deal and take a contract.'}
            </Text>
          </Card>
          {p.holdings.length || stakes.length ? <Text style={styles.section}>Sell</Text> : null}
          {p.holdings.map((h) => {
            const c = game.companies[h.companyId]
            return (
              <CompanyRow key={c.id} game={game} company={c} note={`yours · ${trend(h.history)}`}>
                <Button label={`Sell ${money(salePrice(game, h) * ownerShare(h))}`} color={colors.warn} disabled={busy} onPress={() => dispatch({ type: 'sell', companyId: c.id })} />
              </CompanyRow>
            )
          })}
          {stakes.map((o) => {
            const c = game.companies[o.holding.companyId]
            return (
              <CompanyRow key={c.id} game={game} company={c} note={`your ${pct(o.pct)} stake · ${trend(o.holding.history)}`}>
                <Button label={`Sell ${money(salePrice(game, o.holding, o.pct))}`} color={colors.warn} disabled={busy} onPress={() => dispatch({ type: 'sell', companyId: c.id })} />
              </CompanyRow>
            )
          })}
          {ipos.length ? <Text style={styles.section}>Go public 🔔</Text> : null}
          {ipos.length ? (
            <Text style={styles.hint}>
              The market reprices the company, then you sell a slice to the public at that price. Calm companies list
              steadily; risky ones can soar or flop. Public companies swing harder every quarter.
            </Text>
          ) : null}
          {ipos.map((h) => {
            const c = game.companies[h.companyId]
            const float = ipoFloatFor(h)
            const lo = TUNING.ipoMean[c.risk] - 2 * TUNING.ipoSpread[c.risk]
            const hi = TUNING.ipoMean[c.risk] + 2 * TUNING.ipoSpread[c.risk]
            const sign = (x: number) => `${x >= 0 ? '+' : '−'}${Math.round(Math.abs(x) * 100)}%`
            return (
              <CompanyRow key={`ipo-${c.id}`} game={game} company={c} note={`price ${sign(lo)} to ${sign(hi)} · sell ${pct(float)} ≈ ${money(h.value * float)}`} showRisk>
                <Button label="IPO" color={colors.gold} disabled={busy} onPress={() => dispatch({ type: 'ipo', companyId: c.id })} />
              </CompanyRow>
            )
          })}
          {targets.length ? <Text style={styles.section}>Take over</Text> : null}
          {targets.map(({ owner, holding }) => {
            const c = game.companies[holding.companyId]
            return (
              <CompanyRow key={c.id} game={game} company={c} note={`${displayName(owner)} · ${trend(holding.history)}`}>
                <Button label={`Bid ${money(buyoutPrice(game, holding))}`} color={colors.good} disabled={busy} onPress={() => dispatch({ type: 'bid', companyId: c.id })} />
              </CompanyRow>
            )
          })}
          {phase.traded ? (
            <Button label="Done" color={colors.gold} disabled={busy} onPress={() => dispatch({ type: 'pass' })} />
          ) : (
            <Button label="Walk away 📜" sub="Take a contract instead" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'pass' })} />
          )}
        </Animated.View>
      )
    }

    case 'buyoutResponse': {
      const c = game.companies[phase.companyId]
      const bidder = playerById(game, phase.bidderId)
      const h = p.holdings.find((x) => x.companyId === c.id)!
      const yours = Math.round(holdingValue(game, h) * ownerShare(h))
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          {handoff}
          <CompanyCard game={game} company={c} title={`🏛️ ${displayName(bidder)} wants to buy`} />
          <Text style={styles.hint}>
            They offer {money(phase.price)} for your {ownerShare(h) < 1 ? `${pct(ownerShare(h))} ` : ''}share. It counts for{' '}
            {money(yours)} in your net worth now, but it would keep growing and paying out. Refuse, and they may try a hostile
            takeover: a puzzle duel where you could lose it at plain value, or win a break fee.
          </Text>
          <View style={styles.row}>
            <Button style={styles.flex} label={`Sell ${money(phase.price)}`} color={colors.good} disabled={busy} onPress={() => dispatch({ type: 'acceptBid' })} />
            <Button style={styles.flex} label="Refuse" color={colors.bad} disabled={busy} onPress={() => dispatch({ type: 'rejectBid' })} />
          </View>
        </Animated.View>
      )
    }

    case 'tipoff': {
      const targets = tipoffTargets(game, p)
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          <Card style={{ borderColor: colors.bad }}>
            <Text style={styles.cardTitle}>🕵️ You heard something…</Text>
            <Text style={styles.hint}>
              Report a rival's company to the authorities. If they pay a fine, you collect {pct(TUNING.tipoffReward)} of it.
            </Text>
          </Card>
          {targets.map(({ owner, holding }) => {
            const c = game.companies[holding.companyId]
            return (
              <CompanyRow key={c.id} game={game} company={c} note={displayName(owner)} showRisk>
                <Button label="Report" color={colors.bad} disabled={busy} onPress={() => dispatch({ type: 'tipoff', companyId: c.id })} />
              </CompanyRow>
            )
          })}
          <Button label="Keep quiet 🤐" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'pass' })} />
        </Animated.View>
      )
    }

    case 'lawsuit': {
      const targets = suitTargets(game, p)
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          <Card style={{ borderColor: colors.warn }}>
            <Text style={styles.cardTitle}>⚖️ Your lawyers found something</Text>
            <Text style={styles.hint}>
              A competitor may be infringing your patents. Sue them: they settle for {pct(TUNING.lawsuitDamages)} of their company's
              value, or fight in court and pay double if they lose. If they win, you pay their legal fees.
            </Text>
          </Card>
          {targets.map(({ owner, holding }) => {
            const c = game.companies[holding.companyId]
            return (
              <CompanyRow key={c.id} game={game} company={c} note={`${displayName(owner)} · settles for ${money(lawsuitDamages(holding))}`}>
                <Button label="Sue" color={colors.warn} disabled={busy} onPress={() => dispatch({ type: 'sue', companyId: c.id })} />
              </CompanyRow>
            )
          })}
          <Button label="Let it go 🕊️" color={colors.muted} disabled={busy} onPress={() => dispatch({ type: 'pass' })} />
        </Animated.View>
      )
    }

    case 'lawsuitDefense': {
      const c = game.companies[phase.companyId]
      const plaintiff = playerById(game, phase.plaintiffId)
      const fees = Math.round(phase.damages * TUNING.lawsuitFees)
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          {handoff}
          <Card style={{ borderColor: colors.warn }}>
            <Text style={styles.cardTitle}>⚖️ {displayName(plaintiff)} is suing {c.name}!</Text>
            <Text style={styles.hint}>They claim it infringes their patents. Insurance doesn't cover lawsuits.</Text>
          </Card>
          <Button label={`Settle — pay ${money(phase.damages)}`} color={colors.warn} disabled={busy} onPress={() => dispatch({ type: 'settle' })} />
          <Button
            label={`Fight in court — ${Math.round(phase.winChance * 100)}% to win`}
            sub={`Win: they pay you ${money(fees)} · Lose: you pay ${money(phase.damages * TUNING.lawsuitLossMult)}`}
            color={colors.bad}
            disabled={busy}
            onPress={() => dispatch({ type: 'fightSuit' })}
          />
        </Animated.View>
      )
    }

    case 'crimeDecision': {
      const c = game.companies[phase.companyId]
      const h = p.holdings.find((x) => x.companyId === c.id)!
      const share = ownerShare(h)
      const yours = (n: number) => money(Math.round(n * share))
      const tipster = phase.tipsterId ? playerById(game, phase.tipsterId) : null
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          {handoff}
          <Card style={{ borderColor: colors.bad }}>
            <Text style={styles.cardTitle}>
              🚨 {tipster ? `${displayName(tipster)} reported ${c.name}!` : `${c.name} is in trouble`}
            </Text>
            <Text style={styles.hint}>
              How do you respond?{share < 1 ? ` Investors cover ${pct(1 - share)} of any fine.` : ''}
              {tipster ? ` ${tipster.name} collects a reward if you pay.` : ''}
            </Text>
          </Card>
          <Button
            label={h.insured ? 'Pay the fine — 🛡️ insurance covers it' : `Pay the fine — ${yours(phase.fine)}`}
            color={h.insured ? colors.good : colors.warn}
            onPress={() => dispatch({ type: 'crimePay' })}
          />
          <Button
            label={`Fight it — ${Math.round(phase.escapeChance * 100)}% to walk free`}
            sub={h.insured ? `Lose and insurance pays ${money(phase.failFine)}` : `Lose and pay ${yours(phase.failFine)}`}
            color={colors.bad}
            onPress={() => dispatch({ type: 'crimeGamble' })}
          />
          <Button
            label={`Forfeit ${c.name}`}
            sub={`Give up a company worth ${yours(holdingValue(game, h))}${share < 1 ? ' (investors lose theirs too)' : ''}`}
            color={colors.muted}
            onPress={() => dispatch({ type: 'crimeForfeit' })}
          />
        </Animated.View>
      )
    }

    case 'liquidate':
      return (
        <Animated.View entering={FadeIn} style={styles.gap}>
          {handoff}
          <Card style={{ borderColor: colors.bad }}>
            <Text style={styles.cardTitle}>💸 You're {money(-p.cash)} short</Text>
            <Text style={styles.hint}>Sell companies or stakes (at {pct(TUNING.saleRate)} of value) until your cash is back above zero.</Text>
          </Card>
          {p.holdings.map((h) => {
            const c = game.companies[h.companyId]
            return (
              <Button
                key={h.companyId}
                label={`Sell ${c.name} — ${money(salePrice(game, h) * ownerShare(h))}`}
                color={colors.warn}
                onPress={() => dispatch({ type: 'sell', companyId: h.companyId })}
              />
            )
          })}
          {stakesOf(game, p).map((o) => {
            const c = game.companies[o.holding.companyId]
            return (
              <Button
                key={c.id}
                label={`Sell ${pct(o.pct)} of ${c.name} — ${money(salePrice(game, o.holding, o.pct))}`}
                color={colors.warn}
                onPress={() => dispatch({ type: 'sell', companyId: c.id })}
              />
            )
          })}
        </Animated.View>
      )
  }
}

function HandOff({ game, player }: { game: GameState; player: Player }) {
  return (
    <View style={[styles.handoff, { borderColor: colorOf(game, player.id) }]}>
      <Text style={styles.cardTitle}>📱 Pass the phone to {player.name}</Text>
    </View>
  )
}

/** Shown while a computer player decides, so you can follow along. */
function BotTurn({ game }: { game: GameState }) {
  const p = actingPlayer(game)
  const persona = PERSONAS[p.persona!]
  const phase = game.phase
  let doing = 'is selling to cover a debt…'
  let detail = null
  switch (phase.kind) {
    case 'awaitRoll':
      doing = 'is rolling…'
      break
    case 'buyDecision':
      doing = 'is thinking about buying…'
      detail = <CompanyCard game={game} company={game.companies[phase.companyId]} title="Startup for sale" />
      break
    case 'stakeOffer':
      doing = 'is weighing a stake…'
      detail = (
        <CompanyCard
          game={game}
          company={game.companies[phase.companyId]}
          title={`📣 Funding round · ${pct(phase.pct)} for ${money(phase.price)}`}
        />
      )
      break
    case 'exchange':
      doing = phase.traded ? 'is trading on the Exchange…' : 'is browsing the Exchange…'
      break
    case 'buyoutResponse':
      doing = `is considering ${playerById(game, phase.bidderId).persona ? 'the' : 'your'} ${money(phase.price)} offer…`
      detail = <CompanyCard game={game} company={game.companies[phase.companyId]} title="🏛️ Takeover bid" />
      break
    case 'hostileChoice':
      doing = `was refused. Will they go hostile on ${game.companies[phase.companyId].name}?`
      break
    case 'takeover':
      doing = phase.raider ? 'is defending against a hostile takeover…' : `is launching a hostile takeover of ${game.companies[phase.companyId].name}…`
      break
    case 'takeoverOver':
      doing = 'is counting the votes…'
      break
    case 'negotiation':
      doing = `is haggling over ${game.companies[phase.companyId].name}…`
      break
    case 'tipoff':
      doing = 'heard a rumour… will they report someone?'
      break
    case 'lawsuit':
      doing = 'is talking to their lawyers…'
      break
    case 'lawsuitDefense':
      doing = `is deciding whether to settle with ${displayName(playerById(game, phase.plaintiffId))}…`
      detail = <CompanyCard game={game} company={game.companies[phase.companyId]} title={`⚖️ Being sued for ${money(phase.damages)}`} />
      break
    case 'crimeDecision':
      doing = 'is deciding how to respond…'
      detail = (
        <Card style={{ borderColor: colors.bad }}>
          <Text style={styles.cardTitle}>🚨 {game.companies[phase.companyId].name} is in trouble</Text>
          {phase.tipsterId ? <Text style={styles.hint}>Reported by {displayName(playerById(game, phase.tipsterId))}</Text> : null}
        </Card>
      )
      break
  }
  return (
    <Animated.View entering={FadeIn} style={styles.gap}>
      {detail}
      <Card style={[styles.botCard, { borderColor: colorOf(game, p.id) }]}>
        <Text style={styles.botEmoji}>{persona.emoji}</Text>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>
            {p.name} {doing}
          </Text>
          <Text style={styles.hint}>{persona.blurb}</Text>
        </View>
      </Card>
    </Animated.View>
  )
}

/** "▲ 24% last lap" / "▼ 8% last lap" / "new". */
export function trend(history: number[]) {
  if (history.length < 2) return 'new'
  const ch = history.at(-1)! / history.at(-2)! - 1
  return `${ch >= 0 ? '▲' : '▼'} ${Math.round(Math.abs(ch) * 100)}% last lap`
}

/** Colored dots for a company's outside investors. */
function InvestorDots({ game, companyId }: { game: GameState; companyId: string }) {
  const o = findOwner(game, companyId)
  if (!o?.holding.stakes.length) return null
  return (
    <View style={styles.investors}>
      {o.holding.stakes.map((st) => (
        <View key={st.playerId} style={[styles.investorDot, { backgroundColor: colorOf(game, st.playerId) }]} />
      ))}
      <Text style={styles.hint}>{pct(1 - ownerShare(o.holding))} held by investors</Text>
    </View>
  )
}

/** A company. Owned companies wear their owner's color. */
export function CompanyCard({ game, company: c, title }: { game: GameState; company: Company; title?: string }) {
  const sector = SECTORS[c.sector]
  const owned = findOwner(game, c.id)
  const border = ownerColor(game, c.id)
  const value = owned ? owned.holding.value : c.price
  return (
    <Card style={border ? { borderColor: border, borderWidth: 2 } : undefined}>
      {title ? <Text style={styles.kicker}>{title}</Text> : null}
      <View style={styles.companyHead}>
        <Text style={styles.sectorEmoji}>{sector.emoji}</Text>
        <View style={styles.flex}>
          <Text style={styles.cardTitle}>{c.name}</Text>
          <Text style={styles.hint}>
            {sector.label}
            {owned ? ` · owned by ${displayName(owned.owner)}` : ''}
          </Text>
        </View>
        <Text style={styles.price}>{money(value)}</Text>
      </View>
      <View style={styles.pipsRow}>
        <Pips level={c.growth} color={colors.good} label="Growth" />
        <Pips level={c.risk} color={colors.bad} label="Risk" />
      </View>
      <Text style={styles.hint}>
        {owned ? `${trend(owned.holding.history)} · ` : ''}avg +{Math.round(TUNING.growthRate[c.growth] * 100)}% a lap, swings{' '}
        {swingText(c)}
      </Text>
      {owned ? <InvestorDots game={game} companyId={c.id} /> : null}
      <Badges game={game} company={c} />
    </Card>
  )
}

/** Insured, sector set, and current news, when they apply. */
function Badges({ game, company: c }: { game: GameState; company: Company }) {
  const owned = findOwner(game, c.id)
  const news = hits(game, c)
  const set = owned ? setBonus(game, owned.owner, c.sector) : 1
  const tags = [
    owned?.holding.insured ? '🛡️ Insured' : null,
    owned?.holding.float ? `🔔 Public: ${pct(owned.holding.float)} on the market` : null,
    set > 1 ? `🧩 ${SECTORS[c.sector].label} set: income ×${set}` : null,
    news ? `${news.emoji} ${news.title}` : null,
  ].filter(Boolean)
  if (!tags.length) return null
  return <Text style={[styles.hint, { color: colors.text }]}>{tags.join('  ·  ')}</Text>
}

/** Compact company line with an action, for picking among several. */
function CompanyRow({
  game,
  company: c,
  note,
  showRisk,
  children,
}: {
  game: GameState
  company: Company
  note: string
  /** Risk instead of growth: riskier companies are less likely to beat a charge. */
  showRisk?: boolean
  children: ReactNode
}) {
  return (
    <View style={[styles.companyRow, { borderColor: ownerColor(game, c.id) ?? colors.border }]}>
      <Text style={styles.rowEmoji}>{SECTORS[c.sector].emoji}</Text>
      <View style={styles.flex}>
        <Text style={styles.rowTitle}>{c.name}</Text>
        <Text style={styles.hint}>{note}</Text>
        <View style={[styles.row, { marginTop: 4 }]}>
          {showRisk ? (
            <Pips level={c.risk} color={colors.bad} label="Risk" />
          ) : (
            <Pips level={c.growth} color={colors.good} label="Growth" />
          )}
        </View>
      </View>
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  gap: { gap: 10 },
  row: { flexDirection: 'row', gap: 10 },
  flex: { flex: 1 },
  kicker: { color: colors.muted, fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 6 },
  cardTitle: { color: colors.text, fontSize: 18, fontWeight: '800' },
  hint: { color: colors.muted, fontSize: 13, marginTop: 2 },
  section: { color: colors.muted, fontSize: 11, fontWeight: '800', textTransform: 'uppercase', marginTop: 4 },
  companyHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sectorEmoji: { fontSize: 32 },
  price: { color: colors.gold, fontSize: 20, fontWeight: '800' },
  botCard: { flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 2 },
  botEmoji: { fontSize: 36 },
  pipsRow: { flexDirection: 'row', gap: 16, marginTop: 10, marginBottom: 4 },
  investors: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 },
  investorDot: { width: 10, height: 10, borderRadius: 5 },
  companyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.panel,
    borderRadius: 14,
    borderWidth: 2,
    padding: 10,
  },
  rowEmoji: { fontSize: 26 },
  rowTitle: { color: colors.text, fontSize: 16, fontWeight: '800' },
  handoff: { borderWidth: 2, borderRadius: 14, padding: 12, backgroundColor: colors.panelHi, alignItems: 'center' },
})
