import { useState } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native'
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated'
import { router } from 'expo-router'
import * as Haptics from 'expo-haptics'
import {
  PERSONALITIES,
  TRUST_TO_JOIN,
  cropById,
  countOf,
  feed,
  grantWish,
  isBaby,
  offer,
  openCrops,
  pet,
  rename,
  residentById,
  speciesById,
  stageLabel,
  wishText,
  type CropId,
  type Reaction,
} from 'src/common/core/capybara'
import { usePond } from 'src/game/store'
import { colors } from 'src/theme'
import { Button, Portrait, text } from './ui'

export const REACTION_ICON: Record<Reaction, string> = { love: '❤️', like: '🙂', meh: '😐' }

/** Bottom card for one animal: a resident (by id) or the visitor (-1). */
export function CritterSheet({
  id,
  carrying,
  onClose,
  onFloat,
  onAct,
  bottom,
}: {
  id: number
  carrying: string[]
  onClose: () => void
  onFloat: (emoji: string) => void
  /** Play a little animation on the animal: a treat flying over, or a brush. */
  onAct: (a: { kind: 'treat' | 'brush'; emoji?: string; after: string }) => void
  bottom: number
}) {
  const { pond, commit } = usePond()
  const [treats, setTreats] = useState(id === -1)
  const [said, setSaid] = useState<string | null>(null)
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  if (!pond) return null
  const now = Date.now()
  const visitor = id === -1 ? pond.visitor : null
  const resident = id >= 0 ? residentById(pond, id) : undefined
  if (!visitor && !resident) return null

  const species = (visitor ?? resident)!.species
  const def = speciesById[species]
  const name = (visitor ?? resident)!.name
  const personality = PERSONALITIES[(visitor ?? resident)!.personality]
  const tried = pond.notes[species]?.tried ?? {}
  const basket = openCrops(pond).filter((c) => countOf(pond, c.id) > 0)
  const wish = resident ? pond.wishes.find((w) => w.residentId === resident.id) : undefined

  const tap = () => Haptics.selectionAsync().catch(() => {})

  const give = (crop: CropId) => {
    tap()
    const c = cropById[crop]
    if (visitor) {
      const r = offer(pond, crop, Date.now())
      if (!r.reaction) return
      commit(r.state)
      onAct({ kind: 'treat', emoji: c.emoji, after: r.joined ? '🏡' : REACTION_ICON[r.reaction] })
      if (r.joined) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {})
        onClose()
        return
      }
      setSaid(
        r.reaction === 'like'
          ? `${name} happily munched the ${c.name.toLowerCase()}. They’re warming up to you.`
          : `${name} sniffed the ${c.name.toLowerCase()} and looked away. ${def.hint}`,
      )
    } else if (resident) {
      const r = feed(pond, resident.id, crop, Date.now())
      if (!r.reaction) return
      commit(r.state)
      onAct({ kind: 'treat', emoji: c.emoji, after: REACTION_ICON[r.reaction] })
      setSaid(
        r.reaction === 'love'
          ? `${name} loved it! ${c.emoji}`
          : r.reaction === 'like'
            ? `${name} nibbled the ${c.name.toLowerCase()} contentedly.`
            : `Not really ${name}’s thing. ${def.hint}`,
      )
    }
  }

  const brush = () => {
    if (!resident) return
    tap()
    const r = pet(pond, resident.id, Date.now())
    commit(r.state)
    onAct({ kind: 'brush', after: r.cheered ? '😊' : r.closer ? '💗' : '✨' })
    setSaid(
      r.cheered
        ? `${name} perked right up.`
        : r.closer
          ? `${name} leaned into the brush and closed their eyes.`
          : `${name} enjoyed that. They’re still glowing from the last one.`,
    )
  }

  const trustText = visitor
    ? visitor.trust === 0
      ? 'Shy, watching from the bank'
      : visitor.trust < TRUST_TO_JOIN - 1
        ? 'Curious about you'
        : 'Almost ready to stay'
    : ''

  return (
    <Animated.View entering={SlideInDown.springify().damping(18)} exiting={SlideOutDown.duration(180)} style={[styles.sheet, { paddingBottom: bottom + 14 }]}>
      <Pressable onPress={onClose} hitSlop={14} style={styles.closeBtn}>
        <Text style={{ fontSize: 15, fontWeight: '800', color: colors.muted }}>✕</Text>
      </Pressable>
      <View style={styles.top}>
        <Portrait species={species} accessory={resident?.accessory} size={78} sleepy={personality.label === 'Sleepy'} />
        <View style={{ flex: 1, gap: 2 }}>
          {editing && resident ? (
            <TextInput
              value={draft}
              onChangeText={setDraft}
              autoFocus
              maxLength={18}
              onSubmitEditing={() => {
                commit(rename(pond, resident.id, draft))
                setEditing(false)
              }}
              onBlur={() => setEditing(false)}
              style={styles.nameInput}
              returnKeyType="done"
            />
          ) : (
            <Pressable
              disabled={!resident}
              onPress={() => {
                setDraft(name)
                setEditing(true)
              }}
            >
              <Text style={styles.name}>
                {name} {resident ? <Text style={styles.pencil}>✎</Text> : null}
              </Text>
            </Pressable>
          )}
          <Text style={text.small}>
            {visitor ? `Visiting ${def.name.toLowerCase()}` : def.name}
            {resident && isBaby(resident, now) ? ' · baby' : ''} · {personality.emoji} {personality.label}
          </Text>
          <Text style={styles.stage}>{visitor ? trustText : stageLabel(resident!.bond)}</Text>
        </View>
      </View>

      {resident?.parents && (
        <Text style={text.small}>
          Little one of {resident.parents.map((p) => residentById(pond, p)?.name ?? 'someone').join(' and ')}
        </Text>
      )}
      {carrying.length > 0 && <Text style={text.small}>Carrying {carrying.join(', ')}</Text>}
      {resident?.grumpy && <Text style={styles.note}>😤 A bit grumpy today. A brush would help.</Text>}
      {wish && (
        <View style={styles.wish}>
          <Text style={[text.body, { flex: 1 }]}>💭 {wishText(pond, wish)}</Text>
          {wish.kind === 'treat' && (
            <Button
              small
              label={countOf(pond, wish.crop!) >= (wish.count ?? 1) ? 'Give' : 'Grow'}
              color={countOf(pond, wish.crop!) >= (wish.count ?? 1) ? colors.leaf : colors.muted}
              onPress={() => {
                if (countOf(pond, wish.crop!) >= (wish.count ?? 1)) {
                  commit(grantWish(pond, wish.id, Date.now()))
                  onFloat('🎁')
                } else router.push('/garden')
              }}
            />
          )}
          {wish.kind === 'decor' && <Button small label="Build" color={colors.leaf} onPress={() => router.push('/build')} />}
        </View>
      )}

      {said && <Text style={styles.said}>{said}</Text>}

      {resident && (
        <View style={styles.actions}>
          <Button style={{ flex: 1 }} label="🪮 Brush" color={colors.water} onPress={brush} />
          <Button style={{ flex: 1 }} label={treats ? 'Hide treats' : '🍽 Share a treat'} color={colors.accent} onPress={() => setTreats((t) => !t)} />
        </View>
      )}

      {treats &&
        (basket.length ? (
          <View style={{ gap: 6 }}>
            {visitor && <Text style={text.small}>Offer a treat. Find their favourite and they’ll move in.</Text>}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
              {basket.map((c) => (
                <Pressable key={c.id} onPress={() => give(c.id)} style={({ pressed }) => [styles.treat, pressed && { transform: [{ scale: 0.94 }] }]}>
                  <Text style={{ fontSize: 26 }}>{c.emoji}</Text>
                  <Text style={styles.treatCount}>×{countOf(pond, c.id)}</Text>
                  {tried[c.id] && <Text style={styles.tried}>{REACTION_ICON[tried[c.id]!]}</Text>}
                </Pressable>
              ))}
            </ScrollView>
          </View>
        ) : (
          <View style={styles.wish}>
            <Text style={[text.body, { flex: 1 }]}>Your basket is empty. Grow something tasty first.</Text>
            <Button small label="🌱 Garden" color={colors.leaf} onPress={() => router.push('/garden')} />
          </View>
        ))}
    </Animated.View>
  )
}

const styles = StyleSheet.create({
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: colors.panel,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    padding: 18,
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 16,
    elevation: 12,
  },
  closeBtn: { position: 'absolute', right: 16, top: 14, zIndex: 2 },
  top: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  name: { fontSize: 22, fontWeight: '800', color: colors.text },
  pencil: { fontSize: 15, color: colors.muted },
  nameInput: { fontSize: 20, fontWeight: '800', color: colors.text, borderBottomWidth: 2, borderColor: colors.accent, paddingVertical: 2 },
  stage: { fontSize: 14, fontWeight: '700', color: colors.love },
  note: { fontSize: 14, color: colors.text, backgroundColor: '#FBE3D6', padding: 8, borderRadius: 10 },
  wish: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.panelHi, padding: 10, borderRadius: 14 },
  said: { fontSize: 15, color: colors.text, fontStyle: 'italic' },
  actions: { flexDirection: 'row', gap: 10 },
  treat: { width: 62, height: 66, borderRadius: 16, backgroundColor: colors.panelHi, alignItems: 'center', justifyContent: 'center' },
  treatCount: { fontSize: 12, fontWeight: '800', color: colors.muted },
  tried: { position: 'absolute', top: 2, right: 4, fontSize: 13 },
})
