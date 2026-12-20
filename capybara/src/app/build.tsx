import { StyleSheet, Text, View } from 'react-native'
import { BIOMES, DECOR, GUESTS, build, countOf, cropById, fix, friendsCount, nextBiome, type CropId } from 'src/common/core/capybara'
import { Button, Card, Page, Section, text } from 'src/components/ui'
import { usePond } from 'src/game/store'
import { colors } from 'src/theme'

export default function Build() {
  const { pond, commit } = usePond()
  if (!pond) return null
  const next = nextBiome(pond)
  const broken = DECOR.filter((d) => pond.decor[d.id]?.broken)

  return (
    <Page title="Build" emoji="🔨">
      <Text style={text.small}>Make the pond cozier. Some animals only visit once there’s something here they love.</Text>

      <Card style={{ backgroundColor: '#E5F2E8' }}>
        {next ? (
          <>
            <Text style={text.h}>
              {next.emoji} Next: {next.name}
            </Text>
            <Text style={text.body}>
              {next.more === 0
                ? 'Any moment now…'
                : `The pond will grow when ${next.more} more friend${next.more === 1 ? '' : 's'} move${next.more === 1 ? 's' : ''} in.`}{' '}
              {next.blurb}
            </Text>
          </>
        ) : (
          <Text style={text.body}>🏞️ Every corner of the pond has opened up. It’s all yours to enjoy.</Text>
        )}
        <Text style={text.small}>{friendsCount(pond)} animal friends so far</Text>
      </Card>

      {broken.length > 0 && (
        <>
          <Section>Needs a hand</Section>
          {broken.map((d) => (
            <Card key={d.id} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Text style={{ fontSize: 28 }}>{d.emoji}</Text>
              <Text style={[text.body, { flex: 1 }]}>The {d.name.toLowerCase()} blew over.</Text>
              <Button small label="Set it up" color={colors.leaf} onPress={() => commit(fix(pond, d.id, Date.now()))} />
            </Card>
          ))}
        </>
      )}

      {BIOMES.map((b, bi) => {
        const items = DECOR.filter((d) => d.biome === bi)
        if (!items.length) return null
        const open = bi < pond.biomes
        return (
          <View key={b.name} style={{ gap: 10 }}>
            <Section>
              {b.emoji} {b.name}
            </Section>
            {!open && <Text style={text.small}>Opens with the {b.name.toLowerCase()}.</Text>}
            {open &&
              items.map((d) => {
                const built = !!pond.decor[d.id]
                const draws = GUESTS.find((g) => g.needs === d.id)
                const afford = Object.entries(d.cost).every(([c, n]) => countOf(pond, c as CropId) >= (n ?? 0))
                return (
                  <Card key={d.id} style={built ? { opacity: 0.75 } : undefined}>
                    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                      <Text style={{ fontSize: 32 }}>{d.emoji}</Text>
                      <View style={{ flex: 1 }}>
                        <Text style={text.h}>{d.name}</Text>
                        <Text style={text.small}>{d.blurb}</Text>
                        {draws && built && pond.notes[draws.id]?.seen && <Text style={styles.draws}>Loved by {draws.plural}</Text>}
                      </View>
                    </View>
                    {built ? (
                      <Text style={styles.built}>✓ In the pond</Text>
                    ) : (
                      <View style={styles.costRow}>
                        {Object.entries(d.cost).map(([c, n]) => {
                          const have = countOf(pond, c as CropId)
                          return (
                            <Text key={c} style={[styles.cost, have >= (n ?? 0) ? styles.costOk : null]}>
                              {cropById[c as CropId].emoji} {Math.min(have, n ?? 0)}/{n}
                            </Text>
                          )
                        })}
                        <View style={{ flex: 1 }} />
                        <Button small label="Build" color={colors.leaf} disabled={!afford} onPress={() => commit(build(pond, d.id, Date.now()))} />
                      </View>
                    )}
                  </Card>
                )
              })}
          </View>
        )
      })}
    </Page>
  )
}

const styles = StyleSheet.create({
  costRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  cost: { fontSize: 14, fontWeight: '700', color: colors.muted, backgroundColor: colors.panelHi, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  costOk: { color: colors.text, backgroundColor: '#E5F2D5' },
  built: { fontSize: 14, fontWeight: '800', color: colors.leaf },
  draws: { fontSize: 13, fontWeight: '700', color: colors.love, marginTop: 2 },
})
