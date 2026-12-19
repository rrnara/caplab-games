import { useEffect, useState } from 'react'
import { StyleSheet, View } from 'react-native'
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { colors } from 'src/theme'

const PIPS: Record<number, [number, number][]> = {
  1: [[1, 1]],
  2: [[0, 0], [2, 2]],
  3: [[0, 0], [1, 1], [2, 2]],
  4: [[0, 0], [0, 2], [2, 0], [2, 2]],
  5: [[0, 0], [0, 2], [1, 1], [2, 0], [2, 2]],
  6: [[0, 0], [0, 2], [1, 0], [1, 2], [2, 0], [2, 2]],
}

interface Props {
  value: number | null
  /** While true the die tumbles through random faces; when it flips to false it settles on `value`. */
  rolling: boolean
  size?: number
}

export function Dice({ value, rolling, size = 64 }: Props) {
  const [face, setFace] = useState(value ?? 1)
  const rot = useSharedValue(0)
  const scale = useSharedValue(1)

  useEffect(() => {
    if (rolling) {
      const id = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70)
      rot.value = withTiming(rot.value + 720, { duration: 650, easing: Easing.out(Easing.cubic) })
      scale.value = withSequence(withTiming(1.25, { duration: 150 }), withTiming(1, { duration: 500 }))
      return () => clearInterval(id)
    }
    if (value !== null) {
      setFace(value)
      scale.value = withSequence(withTiming(1.15, { duration: 80 }), withSpring(1))
    }
  }, [rolling, value, rot, scale])

  const style = useAnimatedStyle(() => ({ transform: [{ rotate: `${rot.value}deg` }, { scale: scale.value }] }))
  const cell = size / 3

  return (
    <Animated.View style={[styles.die, { width: size, height: size, borderRadius: size * 0.2 }, style]}>
      {PIPS[face].map(([row, col], i) => (
        <View
          key={i}
          style={[
            styles.pip,
            {
              width: cell * 0.5,
              height: cell * 0.5,
              borderRadius: cell * 0.25,
              top: row * cell + cell * 0.25,
              left: col * cell + cell * 0.25,
            },
          ]}
        />
      ))}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  die: {
    backgroundColor: colors.text,
    shadowColor: '#000',
    shadowOpacity: 0.4,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  pip: { position: 'absolute', backgroundColor: colors.bg },
})
