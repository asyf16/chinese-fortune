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
  const { readRanking, fortuneHash, monthLabel } =
    await import('../src/game.ts')
  for (let count = 1; count <= 12; count++) {
    const order = Array.from({ length: 12 }, (_, i) => (i + 13 - count) % 12)
    const restored = readRanking(fortuneHash(order))
    assert.deepEqual(restored, order)
    assert.equal(restored.indexOf(0) + 1, count)
    assert.equal(monthLabel(0, count), 'Luckiest')
    assert.equal(monthLabel(count, count), 'Unlucky')
  }
  assert.equal(readRanking('#fortune=0123456789aa'), undefined)
  assert.equal(readRanking('#fortune=0123456789ac'), undefined)
  assert.equal(readRanking('#fortune=012'), undefined)
})
