import { Stack } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import { GestureHandlerRootView } from 'react-native-gesture-handler'
import { PuzzleSkinProvider } from 'src/common/ui/puzzles/skin'
import { CAPTURE_SKIN } from 'src/game/puzzleSkin'
import { colors } from 'src/theme'

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <PuzzleSkinProvider value={CAPTURE_SKIN}>
        <StatusBar style="light" />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }} />
      </PuzzleSkinProvider>
    </GestureHandlerRootView>
  )
}
