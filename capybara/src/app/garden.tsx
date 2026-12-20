import { useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import { CROPS, countOf, cropById, harvest, harvestAll, isRipe, openCrops, plant, plantAll, type CropId } from 'src/common/core/capybara'
import { Button, Card, Page, Section, text } from 'src/components/ui'
import { formatLeft, useNow, usePond } from 'src/game/store'
import { colors } from 'src/theme'

export default function Garden() {
  const { pond, commit } = usePond()
  const now = useNow(1000)
  const [picking, setPicking] = useState<number | 'all' | null>(null)
  if (!pond) return null
  const open = openCrops(pond)
  const ripe = pond.plots.filter((_, i) => isRipe(pond, i, now)).length
  const empty = pond.plots.filter((p) => !p.crop).length

  const choose = (crop: CropId) => {
    if (picking === 'all') commit(plantAll(pond, crop, Date.now()))
    else if (picking !== null) commit(plant(pond, picking, crop, Date.now()))
    setPicking(null)
  }

  return (
    <Page title="Garden" emoji="🌱">
      <Text style={text.small}>Plant anything, any time. Nothing ever wilts: ripe crops wait patiently for you.</Text>
      {now < pond.dryUntil && <Text style={styles.dry}>☀️ Dry spell: new plantings grow a little slower for {formatLeft(pond.dryUntil - now)}.</Text>}

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Button style={{ flex: 1 }} label={`🧺 Harvest all${ripe ? ` (${ripe})` : ''}`} color={colors.leaf} disabled={!ripe} onPress={() => commit(harvestAll(pond, Date.now()))} />
        <Button style={{ flex: 1 }} label="🌱 Plant all" disabled={!empty} onPress={() => setPicking('all')} />
      </View>

      {picking !== null && (
        <Card>
          <Text style={text.h}>{picking === 'all' ? 'Plant every empty bed with…' : 'Plant…'}</Text>
          <View style={styles.grid}>
            {open.map((c) => (
              <Pressable key={c.id} onPress={() => choose(c.id)} style={({ pressed }) => [styles.seed, pressed && { transform: [{ scale: 0.95 }] }]}>
                <Text style={{ fontSize: 28 }}>{c.emoji}</Text>
                <Text style={styles.seedName}>{c.name}</Text>
                <Text style={text.small}>
                  {c.minutes} min · ×{c.yield}
                </Text>
              </Pressable>
            ))}
          </View>
          <Button small label="Cancel" color={colors.muted} onPress={() => setPicking(null)} />
        </Card>
      )}

      <Section>Beds</Section>
      <View style={styles.grid}>
        {pond.plots.map((p, i) => {
          const c = p.crop ? cropById[p.crop] : null
          const ready = isRipe(pond, i, now)
          const k = c ? Math.min(1, (now - p.plantedAt) / Math.max(1, p.readyAt - p.plantedAt)) : 0
          return (
            <Pressable
              key={i}
              onPress={() => (ready ? commit(harvest(pond, i, Date.now())) : !c ? setPicking(i) : undefined)}
              style={({ pressed }) => [styles.bed, ready && styles.bedRipe, pressed && { transform: [{ scale: 0.96 }] }]}
            >
              {c ? (
                <>
                  <Text style={{ fontSize: ready ? 34 : 18 + k * 12, opacity: ready ? 1 : 0.5 + k * 0.5 }}>{ready ? c.emoji : k < 0.4 ? '🌱' : c.emoji}</Text>
                  <Text style={styles.bedText}>{ready ? 'Harvest!' : formatLeft(p.readyAt - now)}</Text>
                  {!ready && (
                    <View style={styles.bar}>
                      <View style={[styles.barFill, { width: `${k * 100}%` }]} />
                    </View>
                  )}
                </>
              ) : (
                <>
                  <Text style={{ fontSize: 22, opacity: 0.6 }}>🟫</Text>
                  <Text style={styles.bedText}>Plant</Text>
                </>
              )}
            </Pressable>
          )
        })}
      </View>
      <Text style={text.small}>More beds appear as the pond grows.</Text>

      <Section>Basket</Section>
      <Card>
        <View style={styles.basket}>
          {CROPS.filter((c) => countOf(pond, c.id) > 0).map((c) => (
            <Text key={c.id} style={styles.basketItem}>
              {c.emoji} {countOf(pond, c.id)}
            </Text>
          ))}
          {!CROPS.some((c) => countOf(pond, c.id) > 0) && <Text style={text.small}>Empty for now.</Text>}
        </View>
        <Text style={text.small}>Share treats with visitors and friends, or use them to build things for the pond.</Text>
      </Card>
      {open.length < CROPS.length && <Text style={text.small}>New seeds turn up as new areas open.</Text>}
    </Page>
  )
}

const styles = StyleSheet.create({
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  seed: { width: '30%', flexGrow: 1, backgroundColor: colors.panelHi, borderRadius: 14, padding: 10, alignItems: 'center' },
  seedName: { fontSize: 13, fontWeight: '800', color: colors.text, textAlign: 'center' },
  bed: { width: '30%', flexGrow: 1, height: 104, backgroundColor: '#D9C3A0', borderRadius: 18, alignItems: 'center', justifyContent: 'center', gap: 4, borderWidth: 3, borderColor: '#C4A87E' },
  bedRipe: { backgroundColor: '#E5F2D5', borderColor: colors.leaf },
  bedText: { fontSize: 13, fontWeight: '800', color: colors.text },
  bar: { width: '70%', height: 5, borderRadius: 3, backgroundColor: 'rgba(0,0,0,0.12)', overflow: 'hidden' },
  barFill: { height: 5, backgroundColor: colors.leaf },
  basket: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  basketItem: { fontSize: 18, fontWeight: '700', color: colors.text },
  dry: { fontSize: 14, color: colors.text, backgroundColor: '#FBE9C8', padding: 10, borderRadius: 12 },
})
