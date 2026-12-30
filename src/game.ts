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

export function fortune(count: number) {
  if (count === 12)
    return {
      title: 'Perfect Fortune',
      text: 'All twelve months shine. Make room for a bold wish this year.',
    }
  if (count >= 9)
    return {
      title: 'Great Fortune',
      text: 'Good luck follows you through most of the year. Share it generously.',
    }
  if (count >= 6)
    return {
      title: 'Good Fortune',
      text: 'A promising year lies ahead. Begin something new in your luckiest month.',
    }
  if (count >= 4)
    return {
      title: 'Mixed Fortune',
      text: 'The year brings changing tides. Save your biggest plans for lucky months.',
    }
  if (count >= 2)
    return {
      title: 'Low Fortune',
      text: 'A few bright months light the way. Take the rest one step at a time.',
    }
  return {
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
  return value.replace(/[\r\n]/g, ' ').trim().slice(0, nameLimit)
}

export function fortuneUrl(order: number[], name = '') {
  const url = 'https://www.twelvemonths.space/' + fortuneHash(order)
  return name.trim() ? url + '&' + new URLSearchParams({ name: name.trim() }) : url
}

export function namedTitle(name: string) {
  return name.trim() ? name.trim() + '’s Fortune' : ''
}

export function monthLabel(index: number, count: number) {
  if (index === 0) return 'Luckiest'
  return index < count ? 'Lucky' : 'Unlucky'
}
