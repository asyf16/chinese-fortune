import test from 'node:test'
import assert from 'node:assert/strict'
import { deck, shuffle, deal, draw, fortune, ranking } from '../src/game.ts'

test('four suits, ace through queen, shuffled without mutating the pack', () => {
  const original = structuredClone(deck)
  const mixed = shuffle(deck, () => 0)
  assert.equal(new Set(deck.map((card) => JSON.stringify(card))).size, 48)
  assert.deepEqual(deck, original)
  assert.notDeepEqual(mixed, deck)
  assert.deepEqual(new Set(mixed), new Set(deck))
  assert.deepEqual(
    deal(mixed).piles.map((p) => p.down.length),
    Array(12).fill(4),
  )
})

test('bottom four goes face up to April, then draw from April', () => {
  const cards = [...deck]
  const index = cards.findIndex((c) => c.month === 3)
  ;[cards[0], cards[index]] = [cards[index], cards[0]]
  const game = draw(deal(cards))
  assert.equal(game.active, 3)
  assert.equal(game.piles[3].up[0], cards[0])
  assert.equal(game.piles[0].down[0], cards[1])
  assert.equal(draw(game).active, cards[12].month)
})

test('four aces end the reading immediately with the lowest fortune', () => {
  let game = deal([...deck].sort((a, b) => a.month - b.month))
  for (let i = 0; i < 4; i++) game = draw(game)
  assert.deepEqual(game.lucky, [0])
  assert.equal(game.ended, true)
  assert.equal(draw(game), game)
  assert.match(fortune(1).title, /Lowest/)
})

test('can complete all months in order before January', () => {
  const cards = [...deck].sort((a, b) => a.month - b.month)
  cards.push(cards.shift())
  let game = deal(cards)
  for (let i = 0; i < 48; i++) game = draw(game)
  assert.deepEqual(game.lucky, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 0])
  assert.match(fortune(12).title, /Perfect/)
})

test('each reading conserves cards and ends on exactly the fourth ace', () => {
  for (let i = 0; i < 300; i++) {
    let game = deal(shuffle(deck))
    let count = 0
    while (!game.ended) {
      assert.ok(game.piles[game.active].down.length)
      game = draw(game)
      assert.ok(++count <= 48)
      assert.equal(game.piles.flatMap((p) => p.up).length, count)
      assert.equal(game.piles.flatMap((p) => p.down).length, 48 - count)
    }
    assert.equal(game.lucky.at(-1), 0)
    assert.equal(new Set(ranking(game)).size, 12)
    assert.deepEqual(ranking(game).slice(0, game.lucky.length), game.lucky)
  }
})

test('shared rankings preserve the lucky cutoff and reject malformed links', async () => {
  const { readRanking, fortuneHash, fortuneUrl, monthLabel } =
    await import('../src/game.ts')
  for (let count = 1; count <= 12; count++) {
    const order = Array.from({ length: 12 }, (_, i) => (i + 13 - count) % 12)
    const url = new URL(fortuneUrl(order))
    assert.equal(
      url.href,
      'https://www.twelvemonths.space/' + fortuneHash(order),
    )
    const restored = readRanking(url.hash)
    assert.deepEqual(restored, order)
    assert.equal(restored.indexOf(0) + 1, count)
    assert.equal(monthLabel(0, count), 'Luckiest')
    assert.equal(monthLabel(count, count), 'Unlucky')
  }
  assert.equal(readRanking('#fortune=0123456789aa'), undefined)
  assert.equal(readRanking('#fortune=0123456789ac'), undefined)
  assert.equal(readRanking('#fortune=012'), undefined)
})

test('every swap sequence for four cards yields a distinct ordering', () => {
  const orders = new Set()
  for (let a = 0; a < 4; a++) {
    for (let b = 0; b < 3; b++) {
      for (let c = 0; c < 2; c++) {
        const choices = [a, b, c]
        const mixed = shuffle(deck.slice(0, 4), (size) => {
          assert.equal(size, choices.length + 1)
          return choices.shift()
        })
        orders.add(mixed.map((card) => card.month).join(''))
      }
    }
  }
  assert.equal(orders.size, 24)
})

test('repeated shuffles preserve all 48 distinct cards', () => {
  let cards = deck
  for (let i = 0; i < 100; i++) {
    cards = shuffle(cards)
    assert.equal(cards.length, deck.length)
    assert.deepEqual(new Set(cards), new Set(deck))
  }
})

test('each draw takes the back card and places its actual suit at the front', () => {
  const cards = [...deck].sort((a, b) => a.month - b.month)
  cards.push(cards.shift())
  let game = deal(cards)
  while (!game.ended) {
    const source = game.piles[game.active]
    const [back, ...remaining] = source.down
    const previous = game.piles[back.month].up
    const next = draw(game)
    assert.deepEqual(next.piles[game.active].down, remaining)
    const faces = next.piles[back.month].up
    assert.deepEqual(faces, [...previous, back])
    assert.equal(new Set(faces.map((card) => card.suit)).size, faces.length)
    game = next
  }
})

test('personalized links keep the order and safely encode names', async () => {
  const { fortuneUrl, readName, readRanking, namedTitle } =
    await import('../src/game.ts')
  const order = Array.from({ length: 12 }, (_, i) => i)
  for (const name of ['Aurora', '林 & 王', 'Renée + #1', '']) {
    const { hash } = new URL(fortuneUrl(order, ' ' + name + ' '))
    assert.deepEqual(readRanking(hash), order)
    assert.equal(readName(hash), name)
  }
  assert.equal(namedTitle(' Aurora '), 'Aurora’s Fortune')
  assert.equal(fortuneUrl(order, '  '), fortuneUrl(order))
})

test('Chinese fortunes keep the same rankings, optional names and language', async () => {
  const { fortuneUrl, readName, readRanking, monthLabel, namedTitle } =
    await import('../src/game.ts')
  const order = Array.from({ length: 12 }, (_, i) => 11 - i)
  const link = new URL(fortuneUrl(order, '小林', true))
  assert.equal(new URLSearchParams(link.hash.slice(1)).get('lang'), 'zh')
  assert.equal(namedTitle(readName(link.hash), true), '小林的新年运势')
  assert.deepEqual(readRanking(link.hash), order)
  assert.deepEqual(
    [0, 1, 2].map((i) => monthLabel(i, 2, true)),
    ['最幸运', '幸运', '不走运'],
  )
  for (let i = 1; i <= 12; i++) {
    const { title, text } = fortune(i, true)
    assert.doesNotMatch(title + text, /[A-Za-z]/)
  }
})
