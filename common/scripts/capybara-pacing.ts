// Pacing check for Capybara: when do friends and new areas arrive?
// Usage: npm run sim:capybara -- [seeds]
import { BIOMES, createPond, friendsCount, HOUR, MIN, type PondState } from '../core/capybara'
import { visit } from '../core/capybara/play'

const seeds = Number(process.argv[2] ?? 20)
const T0 = Date.UTC(2026, 11, 1, 9)

type Style = { name: string; checkins: (day: number) => number[] }
const styles: Style[] = [
  // A first session of 20 minutes, tapping every minute, then a few short visits a day.
  { name: 'eager (20-min first session, then 6 visits/day)', checkins: (d) => (d === 0 ? [...Array.from({ length: 21 }, (_, i) => i), 180, 360, 540, 720] : [0, 180, 360, 540, 720, 840]) },
  { name: 'casual (3 visits a day)', checkins: () => [0, 300, 720] },
  { name: 'once a day', checkins: () => [0] },
]

for (const st of styles) {
  const firstFriend: number[] = []
  const biomeAt: number[][] = BIOMES.map(() => [])
  const friendsAt: Record<number, number[]> = { 1: [], 3: [], 12: [] }
  for (let k = 0; k < seeds; k++) {
    let s: PondState = createPond(1000 + k, T0)
    let seenBiomes = 1
    for (let day = 0; day < 30; day++) {
      for (const m of st.checkins(day)) {
        const now = T0 + day * 24 * HOUR + m * MIN
        s = visit(s, now)
        const elapsed = (now - T0) / HOUR
        for (const n of [1, 3, 12]) if (friendsCount(s) >= n && friendsAt[n].length < k + 1) friendsAt[n].push(elapsed)
        while (seenBiomes < s.biomes) biomeAt[seenBiomes++].push(elapsed)
      }
    }
    void firstFriend
  }
  const med = (a: number[]) => (a.length ? a.slice().sort((x, y) => x - y)[Math.floor(a.length / 2)] : NaN)
  const fmt = (h: number) => (isNaN(h) ? 'never' : h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} days`)
  console.log(`\n${st.name}`)
  for (const n of [1, 3, 12]) console.log(`  ${n} friend${n > 1 ? 's' : ''}: ${fmt(med(friendsAt[n]))}  (${friendsAt[n].length}/${seeds})`)
  BIOMES.forEach((b, i) => i && console.log(`  ${b.name}: ${fmt(med(biomeAt[i]))}  (${biomeAt[i].length}/${seeds})`))
}
