export const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
export const chineseMonths = [
  '一月',
  '二月',
  '三月',
  '四月',
  '五月',
  '六月',
  '七月',
  '八月',
  '九月',
  '十月',
  '十一月',
  '十二月',
]
export const ranks = [
  'A',
  '2',
  '3',
  '4',
  '5',
  '6',
  '7',
  '8',
  '9',
  '10',
  'J',
  'Q',
]

// The month is a zero-based index shared by cards and piles.
export const deck = ['♥', '♣', '♦', '♠'].flatMap((suit) =>
  months.map((_, month) => ({ month, suit })),
)
export type Card = (typeof deck)[number]
type Pile = { down: Card[]; up: Card[] }
export type Game = {
  piles: Pile[]
  active: number
  lucky: number[]
  ended: boolean
}

// Draw random bytes in batches. Discard the incomplete range at the end
// so every possible swap index corresponds to the same number of bytes.
function randomIndexSource() {
  const bytes = new Uint8Array(64)
  let cursor = bytes.length
  return (size: number) => {
    const limit = 256 - (256 % size)
    while (true) {
      if (cursor === bytes.length) {
        crypto.getRandomValues(bytes)
        cursor = 0
      }
      const value = bytes[cursor++]
      if (value < limit) return value % size
    }
  }
}

export function shuffle(cards: Card[], pickIndex = randomIndexSource()) {
  if (cards.length > 256) throw new RangeError('Deck exceeds 256 cards')
  const result = [...cards]
  for (let i = result.length - 1; i > 0; i--) {
    const j = pickIndex(i + 1)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

export function deal(cards: Card[]): Game {
  const piles = months.map((_, i) => ({
    down: cards.slice(i * 4, i * 4 + 4),
    up: [],
  }))
  return { piles, active: 0, lucky: [], ended: false }
}

export function draw(game: Game): Game {
  if (game.ended) return game
  const piles = [...game.piles]
  const source = piles[game.active]
  const [card, ...down] = source.down
  piles[game.active] = { ...source, down }

  // Read after removing the bottom card, since it may return to its own pile.
  const active = card.month
  const target = piles[active]
  const up = [...target.up, card]
  piles[active] = { ...target, up }
  const lucky = up.length === 4 ? [...game.lucky, active] : game.lucky
  return { piles, active, lucky, ended: piles[0].up.length === 4 }
}

export function ranking(game: Game) {
  const unfinished = months
    .map((_, i) => i)
    .filter((i) => !game.lucky.includes(i))
  unfinished.sort((a, b) => game.piles[b].up.length - game.piles[a].up.length)
  return [...game.lucky, ...unfinished]
}

export function fortune(count: number, zh = false) {
  if (count === 12)
    return zh
      ? {
          title: '福满全年',
          text: '十二个月，月月都有好运。新的一年，大胆许个愿吧！',
        }
      : {
          title: 'Perfect Fortune',
          text: 'All twelve months shine. Make room for a bold wish this year.',
        }
  if (count >= 9)
    return zh
      ? {
          title: '鸿运当头',
          text: '新的一年，好运常伴。别忘了把喜气也分给身边的人。',
        }
      : {
          title: 'Great Fortune',
          text: 'Good luck follows you through most of the year. Share it generously.',
        }
  if (count >= 6)
    return zh
      ? {
          title: '福星高照',
          text: '新的一年，值得期待。挑个最旺的月份，试试一直想做的事吧！',
        }
      : {
          title: 'Good Fortune',
          text: 'A promising year lies ahead. Begin something new in your luckiest month.',
        }
  if (count >= 4)
    return zh
      ? {
          title: '吉凶参半',
          text: '今年运势有起有落。重要的事，不妨留到幸运月再做。',
        }
      : {
          title: 'Mixed Fortune',
          text: 'The year brings changing tides. Save your biggest plans for lucky months.',
        }
  if (count >= 2)
    return zh
      ? {
          title: '小有福气',
          text: '今年有几个月格外顺心。其余的日子，慢慢来就好。',
        }
      : {
          title: 'Low Fortune',
          text: 'A few bright months light the way. Take the rest one step at a time.',
        }
  return zh
    ? {
        title: '运势偏低',
        text: '今年只有一月是幸运月。把握好开头，往后的好运靠自己。',
      }
    : {
        title: 'Lowest Fortune',
        text: 'Only January shines this year. Start gently and make your own luck.',
      }
}

// January always closes the reading, so its position also records the lucky count.
export function readRanking(hash: string) {
  const [ranking] = hash.split('&')
  if (!/^#fortune=[0-9ab]{12}$/.test(ranking)) return
  const order = [...ranking.slice(9)].map((value) => parseInt(value, 12))
  if (new Set(order).size === months.length) return order
}

export function fortuneHash(order: number[]) {
  return '#fortune=' + order.map((month) => month.toString(12)).join('')
}

export const nameLimit = 28

export function readName(hash: string) {
  const value = new URLSearchParams(hash.slice(1)).get('name') ?? ''
  return value
    .replace(/[\r\n]/g, ' ')
    .trim()
    .slice(0, nameLimit)
}

export function fortuneUrl(order: number[], name = '', zh = false) {
  const url = 'https://www.twelvemonths.space/' + fortuneHash(order)
  const params = new URLSearchParams()
  if (name.trim()) params.set('name', name.trim())
  if (zh) params.set('lang', 'zh')
  return params.size ? url + '&' + params : url
}

export function namedTitle(name: string, zh = false) {
  return name.trim() ? name.trim() + (zh ? '的新年运势' : '’s Fortune') : ''
}

export function monthLabel(index: number, count: number, zh = false) {
  if (zh) return index === 0 ? '最幸运' : index < count ? '幸运' : '不走运'
  if (index === 0) return 'Luckiest'
  return index < count ? 'Lucky' : 'Unlucky'
}
