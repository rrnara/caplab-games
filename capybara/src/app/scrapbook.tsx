import { Text, View } from 'react-native'
import { Card, Page, Section, text } from 'src/components/ui'
import { usePond } from 'src/game/store'

export default function Scrapbook() {
  const { pond } = usePond()
  if (!pond) return null
  const days = new Map<string, typeof pond.scrapbook>()
  for (const e of [...pond.scrapbook].reverse()) {
    const key = new Date(e.at).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
    days.set(key, [...(days.get(key) ?? []), e])
  }
  return (
    <Page title="Memories" emoji="📔">
      <Text style={text.small}>The pond remembers the little moments for you.</Text>
      {[...days.entries()].map(([day, entries]) => (
        <View key={day} style={{ gap: 8 }}>
          <Section>{day}</Section>
          {entries.map((e, i) => (
            <Card key={i} style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
              <Text style={{ fontSize: 26 }}>{e.emoji}</Text>
              <Text style={[text.body, { flex: 1 }]}>{e.text}</Text>
            </Card>
          ))}
        </View>
      ))}
    </Page>
  )
}
