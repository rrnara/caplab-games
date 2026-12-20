import { Pressable, StyleSheet, Text, View } from 'react-native'
import { router } from 'expo-router'
import {
  PERSONALITIES,
  SOAK_COOLDOWN,
  STARGAZE_COOLDOWN,
  cooldownLeft,
  countOf,
  grantWish,
  isBaby,
  residentById,
  speciesById,
  springOpen,
  stageLabel,
  wishText,
  type PondState,
} from 'src/common/core/capybara'
import { moodAt } from 'src/components/Pond'
import { Button, Card, Page, Portrait, Section, text } from 'src/components/ui'
import { formatLeft, useNow, usePond } from 'src/game/store'
import { colors } from 'src/theme'

export default function Friends() {
  const { pond, commit } = usePond()
  const now = useNow(5000)
  if (!pond) return null
  const open = (id: number) => router.navigate({ pathname: '/', params: { select: String(id) } })
  const night = moodAt(new Date(now)) === 'night'
  const soakLeft = cooldownLeft(pond.lastSoak, SOAK_COOLDOWN, now)
  const starLeft = cooldownLeft(pond.lastStargaze, STARGAZE_COOLDOWN, now)
  const capys = pond.residents.filter((r) => r.species === 'capybara')
  const guests = pond.residents.filter((r) => r.species !== 'capybara')

  return (
    <Page title="Friends" emoji="🏡">
      {pond.visitor && (
        <Pressable onPress={() => open(-1)}>
          <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: '#FFF1DC' }}>
            <Portrait species={pond.visitor.species} size={56} />
            <View style={{ flex: 1 }}>
              <Text style={text.h}>{pond.visitor.name} is visiting</Text>
              <Text style={text.small}>A {speciesById[pond.visitor.species].name.toLowerCase()} hoping for a treat. Tap to say hello.</Text>
            </View>
          </Card>
        </Pressable>
      )}

      <Section>Wishes</Section>
      {pond.wishes.length === 0 && <Text style={text.small}>Nobody is wishing for anything right now. Everyone seems content.</Text>}
      {pond.wishes.map((w) => {
        const r = residentById(pond, w.residentId)
        if (!r) return null
        const enough = w.kind === 'treat' && countOf(pond, w.crop!) >= (w.count ?? 1)
        return (
          <Card key={w.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
            <Text style={{ fontSize: 24 }}>💭</Text>
            <Text style={[text.body, { flex: 1 }]}>{wishText(pond, w)}</Text>
            {w.kind === 'treat' && (
              <Button small label={enough ? 'Give' : 'Grow'} color={enough ? colors.leaf : colors.muted} onPress={() => (enough ? commit(grantWish(pond, w.id, Date.now())) : router.push('/garden'))} />
            )}
            {w.kind === 'pet' && <Button small label="Brush" color={colors.water} onPress={() => open(r.id)} />}
            {w.kind === 'decor' && <Button small label="Build" color={colors.leaf} onPress={() => router.push('/build')} />}
          </Card>
        )
      })}

      <Section>Together</Section>
      <Card>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Button
            style={{ flex: 1 }}
            small
            label={springOpen(pond) ? (soakLeft ? `♨️ ${formatLeft(soakLeft)}` : '♨️ Hot spring soak') : '♨️ Needs a hot spring'}
            color={colors.water}
            disabled={!springOpen(pond) || soakLeft > 0}
            onPress={() => router.navigate({ pathname: '/', params: { moment: 'soak', t: String(Date.now()) } })}
          />
          <Button
            style={{ flex: 1 }}
            small
            label={!night ? '🌌 After dark' : starLeft ? `🌌 ${formatLeft(starLeft)}` : '🌌 Stargaze'}
            color="#5A64A8"
            disabled={!night || starLeft > 0}
            onPress={() => router.navigate({ pathname: '/', params: { moment: 'stars', t: String(Date.now()) } })}
          />
        </View>
        <Text style={text.small}>Pick one and everyone heads off together.</Text>
      </Card>

      <Section>The herd</Section>
      {capys.map((r) => (
        <Row key={r.id} pond={pond} now={now} id={r.id} onPress={() => open(r.id)} />
      ))}

      <Section>Animal friends</Section>
      {guests.length === 0 && <Text style={text.small}>No one yet. Keep an eye out for visitors at the pond’s edge.</Text>}
      {guests.map((r) => (
        <Row key={r.id} pond={pond} now={now} id={r.id} onPress={() => open(r.id)} />
      ))}
    </Page>
  )

}

function Row({ pond, now, id, onPress }: { pond: PondState; now: number; id: number; onPress: () => void }) {
  const r = residentById(pond, id)!
  const p = PERSONALITIES[r.personality]
  return (
    <Pressable onPress={onPress}>
      <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
        <Portrait species={r.species} accessory={r.accessory} size={52} />
        <View style={{ flex: 1 }}>
          <Text style={text.h}>
            {r.name}
            {isBaby(r, now) ? ' 🍼' : ''}
            {r.grumpy ? ' 💢' : ''}
          </Text>
          <Text style={text.small}>
            {speciesById[r.species].name} · {p.emoji} {p.label}
            {r.accessory ? ` · wears a ${r.accessory}` : ''}
          </Text>
        </View>
        <Text style={styles.stage}>{stageLabel(r.bond)}</Text>
      </Card>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  stage: { fontSize: 12, fontWeight: '800', color: colors.love, maxWidth: 80, textAlign: 'right' },
})
