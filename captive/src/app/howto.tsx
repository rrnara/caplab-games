import { router, useLocalSearchParams } from 'expo-router'
import { SafeAreaView } from 'react-native-safe-area-context'
import { HowToPages } from 'src/components/Guide'
import { GUIDE_VERSION, PAGES } from 'src/game/guide'
import { loadPrefs, savePrefs } from 'src/game/storage'
import { colors } from 'src/theme'

export default function HowTo() {
  const { first } = useLocalSearchParams<{ first?: string }>()
  const done = async () => {
    await savePrefs({ ...(await loadPrefs()), introSeen: true, introVersion: GUIDE_VERSION })
    router.back()
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <HowToPages pages={PAGES} doneLabel={first ? 'Into the night 🏮' : 'Got it'} onDone={done} />
    </SafeAreaView>
  )
}
