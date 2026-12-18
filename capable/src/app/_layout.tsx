import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { PuzzleSkinProvider } from 'src/common/ui/puzzles/skin'
import { CAPABLE_SKIN } from 'src/game/puzzles'
import { colors } from 'src/theme'

export default function RootLayout() {
  return (
    <PuzzleSkinProvider value={CAPABLE_SKIN}>
      <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </GestureHandlerRootView>
    </PuzzleSkinProvider>
  )
}
