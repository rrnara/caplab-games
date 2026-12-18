import { Stack } from 'expo-router'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { StatusBar } from 'expo-status-bar'
import { PuzzleSkinProvider } from 'src/common/ui/puzzles/skin'
import { CAPITAL_SKIN } from 'src/game/puzzleSkin'
import { colors } from 'src/theme'

export default function RootLayout() {
  return (
    <PuzzleSkinProvider value={CAPITAL_SKIN}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </GestureHandlerRootView>
    </PuzzleSkinProvider>
  )
}
