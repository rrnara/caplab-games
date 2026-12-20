import { useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { BIOMES, FACTS, GUESTS, ITEMS, KIND_INFO, PAIRS, SPECIES, cropById, decorById, hasSpecies, pairClues, speciesById, type CropId } from 'src/common/core/capybara'
import { REACTION_ICON } from 'src/components/Sheet'
import { Card, Chip, Page, Portrait, text } from 'src/components/ui'
import { usePond } from 'src/game/store'
import { colors } from 'src/theme'

type Tab = 'animals' | 'together' | 'finds' | 'facts'

export default function Almanac() {
  const { pond } = usePond()
  const [tab, setTab] = useState<Tab>('animals')
  if (!pond) return null
  const clues = new Set(pairClues(pond).map((p) => p.id))

  return (
    <Page title="Almanac" emoji="📖">
      <View style={styles.tabs}>
        <Chip label="🐾 Animals" on={tab === 'animals'} onPress={() => setTab('animals')} />
        <Chip label="✨ Together" on={tab === 'together'} onPress={() => setTab('together')} />
        <Chip label="🐚 Finds" on={tab === 'finds'} onPress={() => setTab('finds')} />
        <Chip label="💡 Facts" on={tab === 'facts'} onPress={() => setTab('facts')} />
      </View>

      {tab === 'animals' &&
        SPECIES.map((sp) => {
          const seen = !!pond.notes[sp.id]?.seen
          const tried = pond.notes[sp.id]?.tried ?? {}
          const names = pond.residents.filter((r) => r.species === sp.id).map((r) => r.name)
          if (!seen)
            return (
              <Card key={sp.id} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <View style={styles.unknown}>
                  <Text style={{ fontSize: 26, color: colors.muted }}>?</Text>
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={text.h}>Not met yet</Text>
                  <Text style={text.body}>{sp.clue}</Text>
                  <Text style={text.small}>
                    {sp.biome < pond.biomes ? `Might visit now` : `Lives near the ${BIOMES[sp.biome].name.toLowerCase()}`}
                    {sp.needs && sp.biome < pond.biomes && pond.decor[sp.needs] ? ` · ${decorById[sp.needs].emoji} ready` : ''}
                  </Text>
                </View>
              </Card>
            )
          return (
            <Card key={sp.id}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                <Portrait species={sp.id} size={60} />
                <View style={{ flex: 1 }}>
                  <Text style={text.h}>{sp.name}</Text>
                  <Text style={text.small}>{names.length ? `At the pond: ${names.join(', ')}` : 'Visited, but hasn’t moved in yet'}</Text>
                </View>
              </View>
              <Text style={text.body}>{sp.about}</Text>
              {Object.keys(tried).length > 0 && (
                <View style={styles.tried}>
                  {(Object.entries(tried) as [CropId, keyof typeof REACTION_ICON][]).map(([c, r]) => (
                    <Text key={c} style={styles.triedChip}>
                      {cropById[c].emoji} {REACTION_ICON[r]}
                    </Text>
                  ))}
                </View>
              )}
            </Card>
          )
        })}

      {tab === 'together' && (
        <>
          <Text style={text.small}>When the right animals live side by side, they start helping each other, just like in the wild.</Text>
          {PAIRS.map((p) => {
            const found = pond.mutualisms.includes(p.id)
            const a = speciesById[p.a]
            const b = speciesById[p.b]
            if (found)
              return (
                <Card key={p.id}>
                  <Text style={text.h}>✨ {p.title}</Text>
                  <Text style={styles.kind}>
                    {a.name} + {b.name} · {p.kind} ({KIND_INFO[p.kind].toLowerCase()})
                  </Text>
                  <Text style={text.body}>{p.fact}</Text>
                </Card>
              )
            return (
              <Card key={p.id} style={{ opacity: 0.8 }}>
                <Text style={text.h}>{clues.has(p.id) ? '🔍 A hunch' : '❔ Undiscovered'}</Text>
                <Text style={text.body}>
                  {clues.has(p.id) ? `${(hasSpecies(pond, p.a) ? a : b).name}: ${p.clue}` : 'Someone still needs to move in first.'}
                </Text>
              </Card>
            )
          })}
        </>
      )}

      {tab === 'finds' && (
        <>
          <Text style={text.small}>Little treasures that wash up or turn up while paddling.</Text>
          <View style={styles.grid}>
            {ITEMS.map((it) => {
              const n = pond.items[it.id] ?? 0
              return (
                <Card key={it.id} style={styles.find}>
                  <Text style={{ fontSize: 28, opacity: n ? 1 : 0.25 }}>{n ? it.emoji : '❔'}</Text>
                  <Text style={styles.findName}>{n ? it.name : '???'}</Text>
                  {n > 0 && <Text style={text.small}>{it.text}</Text>}
                </Card>
              )
            })}
          </View>
        </>
      )}

      {tab === 'facts' &&
        FACTS.map((f, i) => (
          <Card key={i}>
            <Text style={text.body}>💡 {f}</Text>
          </Card>
        ))}
      <Text style={text.small}>
        {pond.mutualisms.length} pairings seen · {GUESTS.filter((g) => pond.notes[g.id]?.seen).length} kinds of visitor met
      </Text>
    </Page>
  )
}

const styles = StyleSheet.create({
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  unknown: { width: 60, height: 60, borderRadius: 30, backgroundColor: colors.panelHi, alignItems: 'center', justifyContent: 'center' },
  tried: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  triedChip: { fontSize: 14, backgroundColor: colors.panelHi, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, overflow: 'hidden' },
  kind: { fontSize: 13, fontWeight: '700', color: colors.leaf },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  find: { width: '47%', flexGrow: 1, alignItems: 'center' },
  findName: { fontSize: 14, fontWeight: '800', color: colors.text, textAlign: 'center' },
})
