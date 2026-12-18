import { router } from 'expo-router'
import { useState } from 'react'
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { PUZZLE_NAMES, type Difficulty, type PuzzleKind, type Quality } from 'src/common/core/captain'
import { PuzzleHost, QUALITY_LABEL } from 'src/components/puzzles/PuzzleHost'
import { Button, Card } from 'src/components/ui'
import { colors } from 'src/theme'

const KINDS: PuzzleKind[] = ['fuse', 'reef', 'flags', 'gunner', 'pairs']

export default function Practice() {
  const { width } = useWindowDimensions()
  const [kind, setKind] = useState<PuzzleKind>('fuse')
  const [difficulty, setDifficulty] = useState<Difficulty>(1)
  const [run, setRun] = useState<number | null>(null)
  const [last, setLast] = useState<Quality | null>(null)

  if (run !== null)
    return (
      <SafeAreaView style={styles.safe}>
        <ScrollView contentContainerStyle={styles.content}>
          <PuzzleHost
            key={run}
            kind={kind}
            difficulty={difficulty}
            seed={run}
            size={width - 40}
            onDone={(q) => {
              setLast(q)
              setRun(null)
            }}
          />
          <Button label="Give up" color={colors.muted} onPress={() => setRun(null)} />
        </ScrollView>
      </SafeAreaView>
    )

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Puzzle practice</Text>
        <Text style={styles.hint}>
          In a raid, every card you play comes with a puzzle. Solve it fast for a critical hit; fumble it and the card is weak. Rarer cards
          have harder puzzles.
        </Text>
        {last ? (
          <Card>
            <Text style={[styles.last, { color: QUALITY_LABEL[last].color }]}>
              Last try: {QUALITY_LABEL[last].emoji} {QUALITY_LABEL[last].text}
            </Text>
          </Card>
        ) : null}
        {KINDS.map((k) => (
          <Button
            key={k}
            label={`${PUZZLE_NAMES[k].emoji} ${PUZZLE_NAMES[k].name}`}
            sub={PUZZLE_NAMES[k].how}
            color={kind === k ? colors.gold : colors.panelHi}
            onPress={() => setKind(k)}
          />
        ))}
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {([1, 2, 3] as Difficulty[]).map((d) => (
            <Button
              key={d}
              style={{ flex: 1 }}
              label={'★'.repeat(d)}
              sub={d === 1 ? 'Common' : d === 2 ? 'Rare' : 'Legendary'}
              color={difficulty === d ? colors.calm : colors.panelHi}
              onPress={() => setDifficulty(d)}
            />
          ))}
        </View>
        <Button big label="Start" onPress={() => setRun((Math.random() * 2 ** 31) >>> 0)} />
        <Button label="Back" color={colors.muted} onPress={() => router.back()} />
      </ScrollView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  content: { padding: 20, gap: 12 },
  title: { color: colors.text, fontSize: 28, fontWeight: '900' },
  hint: { color: colors.muted, fontSize: 14 },
  last: { fontSize: 16, fontWeight: '900' },
})
