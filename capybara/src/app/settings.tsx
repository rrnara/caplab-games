import { Alert, Text, View } from 'react-native'
import { router } from 'expo-router'
import { setFrequency, type Frequency } from 'src/common/core/capybara'
import { Button, Card, Chip, Page, Section, text } from 'src/components/ui'
import { usePond } from 'src/game/store'
import { colors } from 'src/theme'

const FREQ: { id: Frequency; label: string }[] = [
  { id: 'few', label: '🍃 Fewer' },
  { id: 'normal', label: '🌿 Normal' },
  { id: 'lots', label: '🌳 Lots' },
]

export default function Settings() {
  const { pond, commit, reset } = usePond()
  if (!pond) return null
  return (
    <Page title="Settings" emoji="⚙️">
      <Section>Little happenings</Section>
      <Card>
        <Text style={text.body}>How often small life events pop up while you’re at the pond.</Text>
        <View style={{ flexDirection: 'row', gap: 8 }}>
          {FREQ.map((f) => (
            <Chip key={f.id} label={f.label} on={pond.settings.frequency === f.id} onPress={() => commit(setFrequency(pond, f.id))} />
          ))}
        </View>
      </Card>
      <Section>Help</Section>
      <Button label="📘 How the pond works" color={colors.water} onPress={() => router.push('/howto')} />
      <Section>Start fresh</Section>
      <Card>
        <Text style={text.small}>Begin a brand-new pond with two new capybaras. Your current pond and memories will be gone.</Text>
        <Button
          small
          label="New pond"
          color={colors.muted}
          onPress={() =>
            Alert.alert('Start a new pond?', 'Your current pond and its memories will be replaced.', [
              { text: 'Keep my pond', style: 'cancel' },
              {
                text: 'Start fresh',
                style: 'destructive',
                onPress: () => {
                  reset()
                  router.replace('/')
                },
              },
            ])
          }
        />
      </Card>
    </Page>
  )
}
