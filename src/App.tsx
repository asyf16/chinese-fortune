import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  deal,
  deck,
  draw,
  fortune,
  ranking,
  readRanking,
  readName,
  namedTitle,
  monthLabel,
  ranks,
  shuffle,
  type Card,
  type Game,
} from './game'
import ShareFortune from './ShareFortune'
import { playSound, muteSounds } from './sound'
import { Chinese, initialChinese, useLanguage } from './language'
import './App.css'

type Stage = 'sealed' | 'opening' | 'shuffling' | 'ready' | 'playing' | 'recap'

function Scenery() {
  return (
    <div className="scenery" aria-hidden="true">
      <div className="valley" />
      <div className="branch left" />
      <div className="branch right" />
      <div className="petals">
        {Array.from({ length: 8 }, (_, i) => (
          <i
            key={i}
            style={{
              left: (i < 4 ? 4 : 52) + i * 6 + '%',
              animationDelay: -i * 3.7 + 's',
              animationDuration: 11 + (i % 3) * 2 + 's',
            }}
          />
        ))}
      </div>
    </div>
  )
}

const reduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
const pause = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, reduced() ? 20 : ms))

function Face({ card }: { card: Card }) {
  const red = card.suit === '♥' || card.suit === '♦'
  return (
    <span className={'face ' + (red ? 'red' : '')}>
      <b>
        {ranks[card.month]}
        {card.suit}
      </b>
      <strong>{card.suit}</strong>
      <b>
        {ranks[card.month]}
        {card.suit}
      </b>
    </span>
  )
}

const luckRanks = [
  'luckiest',
  'second luckiest',
  'third luckiest',
  'fourth luckiest',
  'fifth luckiest',
  'sixth luckiest',
  'seventh luckiest',
  'eighth luckiest',
  'ninth luckiest',
  'tenth luckiest',
  'eleventh luckiest',
  'twelfth luckiest',
]

function LuckyMonth({
  game,
  onContinue,
}: {
  game: Game
  onContinue: () => void
}) {
  const { zh, months } = useLanguage()
  const dialog = useRef<HTMLDialogElement>(null)
  const rank = game.lucky.length
  const month = months[game.active]

  useLayoutEffect(() => {
    const modal = dialog.current!
    modal.showModal()
    return () => modal.close()
  }, [])

  return (
    <dialog
      className="celebration"
      ref={dialog}
      aria-labelledby="lucky-title"
      aria-describedby="lucky-rank"
      onCancel={(event) => event.preventDefault()}
    >
      <div className="kicker" aria-hidden="true">
        <span className="medal">{game.ended ? '福' : rank}</span>
      </div>
      <h2 id="lucky-title">
        {game.ended
          ? zh
            ? '运势揭晓'
            : 'Reading complete'
          : zh
            ? `${month}是你的幸运月！`
            : `${month} is lucky!`}
      </h2>
      <p id="lucky-rank">
        {game.ended ? (
          zh ? (
            '你的新年运势已揭晓'
          ) : (
            'The fourth ace has turned up.'
          )
        ) : zh ? (
          rank === 1 ? (
            '这是你今年最幸运的月份！'
          ) : (
            <>
              在今年的幸运月中排名第 <strong>{rank}</strong>。
            </>
          )
        ) : (
          <>
            Your <strong>{luckRanks[rank - 1]}</strong> month of the year
          </>
        )}
      </p>
      <button className="primary" onClick={onContinue}>
        {game.ended
          ? zh
            ? '查看运势'
            : 'See My Fortune'
          : zh
            ? '继续抽牌'
            : 'Keep Drawing'}
      </button>
    </dialog>
  )
}

function Board({
  cards,
  finish,
}: {
  cards: Card[]
  finish: (game: Game) => void
}) {
  const { zh, months } = useLanguage()
  const [game, setGame] = useState(() => deal(cards))
  const [busy, setBusy] = useState(true)
  const [celebrate, setCelebrate] = useState(false)
  const piles = useRef<(HTMLButtonElement | null)[]>([])
  const flight = useRef<HTMLDivElement>(null)
  const next = game.piles[game.active].down[0]

  useLayoutEffect(() => {
    const positions = piles.current.map((button) =>
      button!.getBoundingClientRect(),
    )
    const animations = positions.map((rect, i) => {
      const x = innerWidth / 2 - rect.left - rect.width / 2
      const y = innerHeight / 2 - rect.top - rect.height / 2
      return piles.current[i]!.parentElement!.animate(
        [
          {
            transform: `translate(${x}px, ${y}px) rotate(-8deg)`,
            opacity: 0.1,
          },
          { transform: 'none', opacity: 1 },
        ],
        {
          duration: reduced() ? 1 : 310,
          delay: reduced() ? 0 : i * 27,
          easing: 'ease-out',
          fill: 'backwards',
        },
      )
    })
    animations.at(-1)!.onfinish = () => setBusy(false)
    return () => animations.forEach((animation) => animation.cancel())
  }, [])

  async function pull() {
    if (busy || game.ended) return
    void playSound('draw')
    setBusy(true)
    const result = draw(game)
    const source = piles.current[game.active]!
    const target = piles.current[result.active]!
    const bottom = source.querySelector<HTMLElement>('.layer')!
    const front = target.querySelector<HTMLElement>('.front')!
    const from = bottom.getBoundingClientRect()
    const to = front.getBoundingClientRect()
    const flying = flight.current!
    const duration = reduced() ? 1 : 540
    const followFocus = source.matches(':focus-visible')

    // Pull the actual back card out from under the stack, toward the table center.
    const slide = from.left + from.width / 2 < innerWidth / 2 ? 1 : -1
    const exit = `translate(${slide * 103}%, -12%) rotate(${slide * 6}deg)`
    const pullOut = bottom.animate(
      [{ transform: 'none' }, { transform: exit }],
      { duration: duration * 0.2, easing: 'ease-in', fill: 'forwards' },
    )
    await pullOut.finished
    bottom.style.visibility = 'hidden'
    pullOut.cancel()

    Object.assign(flying.style, {
      left: from.left + 'px',
      top: from.top + 'px',
      width: from.width + 'px',
      visibility: 'visible',
    })
    const x = (innerWidth - from.width) / 2 - from.left
    const y = (innerHeight - from.height) / 2 - from.top
    const scale = Math.max(1.25, 112 / from.width)
    const reveal = `translate(${x}px, ${y}px) rotate(0deg) rotateY(180deg) scale(${scale})`
    const landing = `translate(${to.left - from.left}px, ${to.top - from.top}px) rotate(0deg) rotateY(180deg)`

    // Make space for the incoming card without moving the month labels.
    target.classList.add('receiving')
    await flying.animate(
      [
        { transform: exit + ' rotateY(0deg)' },
        { transform: reveal, offset: 0.38 },
        { transform: reveal, offset: 0.62 },
        { transform: landing },
      ],
      { duration: duration * 0.8, easing: 'ease-in-out' },
    ).finished
    target.classList.remove('receiving')
    bottom.style.visibility = 'visible'
    flying.style.visibility = 'hidden'
    setGame(result)
    if (result.lucky.length > game.lucky.length) {
      void playSound('lucky')
      setCelebrate(true)
    } else {
      setBusy(false)
      if (followFocus)
        requestAnimationFrame(() => target.focus({ preventScroll: true }))
    }
  }

  function continueReading() {
    if (game.ended) return finish(game)
    setCelebrate(false)
    setBusy(false)
    requestAnimationFrame(() => {
      piles.current[game.active]?.focus({ preventScroll: true })
    })
  }

  return (
    <section className="table">
      {celebrate && <LuckyMonth game={game} onContinue={continueReading} />}
      <div className="kicker" lang="zh">
        十二月算命
      </div>
      <h1 aria-live="polite">
        {zh
          ? `从${months[game.active]}抽牌`
          : `Draw from ${months[game.active]}`}
      </h1>
      <p className="reading-progress">
        <b aria-hidden="true">✦</b>{' '}
        {zh ? '已抽出的幸运月' : 'Lucky months drawn'}{' '}
        <strong>{game.lucky.length}/12</strong>
      </p>
      <div className="grid">
        {game.piles.map(({ down, up }, i) => {
          const active = game.active === i
          const lucky = up.length === 4
          const cards = [...down.map(() => null), ...up]
          return (
            <div
              key={i}
              className={
                'slot ' + (lucky ? 'lucky ' : '') + (active ? 'active' : '')
              }
            >
              <button
                ref={(el) => {
                  piles.current[i] = el
                }}
                disabled={!active}
                aria-disabled={!active || busy}
                aria-label={
                  zh
                    ? `从${months[i]}抽牌，${down.length} 张朝下，${up.length} 张朝上`
                    : `Draw from ${months[i]}, ${down.length} face down, ${up.length} face up`
                }
                onClick={pull}
              >
                {cards.map((card, j) => (
                  <span
                    key={j}
                    className={j === cards.length - 1 ? 'layer front' : 'layer'}
                    style={{
                      bottom: `calc(${cards.length - j - 1} * var(--step))`,
                    }}
                  >
                    {card && <Face card={card} />}
                  </span>
                ))}
                {active && !busy && <span className="pointer">↓</span>}
              </button>
              <div>
                {lucky && <span aria-hidden="true">✦ </span>}
                {months[i]}
              </div>
              <small>
                {lucky ? (zh ? '已集齐' : 'completed') : `${up.length} / 4`}
              </small>
            </div>
          )
        })}
      </div>
      {next && (
        <div ref={flight} className="flight">
          <span className="back" />
          <Face card={next} />
        </div>
      )}
    </section>
  )
}

function Recap({ order, reset }: { order: number[]; reset: () => void }) {
  const { zh, months } = useLanguage()
  const [name, setName] = useState(() => readName(location.hash))
  const [sharing, setSharing] = useState(false)
  const count = order.indexOf(0) + 1
  const { title, text } = fortune(count, zh)
  return (
    <section className="summary">
      <div className="kicker">
        {namedTitle(name, zh) ? (
          <span className="shared-name">{namedTitle(name, zh)}</span>
        ) : zh ? (
          '你的新年运势'
        ) : (
          'Your year ahead'
        )}
      </div>
      <h1>{title}</h1>
      <p>{text}</p>
      <h2>
        {zh
          ? `新的一年，12 个月中有 ${count} 个幸运月`
          : `You have ${count} lucky ${count === 1 ? 'month' : 'months'} this year`}
      </h2>
      <ol>
        {order.map((month, i) => {
          const lucky = i < count
          return (
            <li key={month} className={lucky ? 'lucky' : ''}>
              <small>{i + 1}</small>
              {months[month]}
              <span>
                {lucky && '✦ '}
                {monthLabel(i, count, zh)}
              </span>
            </li>
          )
        })}
      </ol>
      <div className="actions">
        <button
          className="primary"
          aria-label={zh ? '分享运势' : 'Share Fortune'}
          onClick={() => setSharing(true)}
        >
          {zh ? '分享运势' : 'Share Fortune'}
        </button>
        <button
          className="secondary"
          aria-label={zh ? '再算一次' : 'Retell Fortune'}
          onClick={reset}
        >
          {zh ? '再算一次' : 'Retell Fortune'}
        </button>
      </div>
      {sharing && (
        <ShareFortune
          name={name}
          setName={setName}
          order={order}
          close={() => setSharing(false)}
        />
      )}
    </section>
  )
}

function App() {
  const [zh, setZh] = useState(initialChinese)
  useLayoutEffect(() => {
    document.documentElement.lang = zh ? 'zh-Hans' : 'en'
    document.title = zh
      ? '十二月算命 · 新年运势'
      : 'Twelve Months of Fortune · Chinese New Year Cards'
  }, [zh])

  function switchLanguage() {
    setZh(!zh)
    try {
      localStorage.setItem('language', zh ? 'en' : 'zh')
    } catch {
      // The switch still works when browser storage is unavailable.
    }
  }

  const [muted, setMuted] = useState(() => {
    try {
      return localStorage.getItem('muted') === 'true'
    } catch {
      return false
    }
  })
  useLayoutEffect(() => muteSounds(muted), [muted])
  const [result, setResult] = useState(() => readRanking(location.hash))
  const [stage, setStage] = useState<Stage>(result ? 'recap' : 'sealed')
  const [cards, setCards] = useState(deck)
  useEffect(() => {
    function openSharedReading() {
      const order = readRanking(location.hash)
      if (order) {
        setZh(initialChinese())
        setResult(order)
        setStage('recap')
      }
    }
    window.addEventListener('hashchange', openSharedReading)
    return () => window.removeEventListener('hashchange', openSharedReading)
  }, [])
  const rules = useRef<HTMLDialogElement>(null)
  const sealed = stage === 'sealed' || stage === 'opening'
  const busy = stage === 'opening' || stage === 'shuffling'
  const shuffled = cards !== deck
  const startLabel = sealed
    ? zh
      ? '开始'
      : 'Start'
    : shuffled
      ? zh
        ? '算运势'
        : 'Tell fortune'
      : zh
        ? '洗牌'
        : 'Shuffle cards'

  async function unpack() {
    void playSound('shuffle')
    setStage('opening')
    await pause(1100)
    setStage((current) => (current === 'opening' ? 'ready' : current))
  }

  async function mix() {
    void playSound('shuffle')
    setStage('shuffling')
    const mixed = shuffle(cards)
    await pause(620)
    if (readRanking(location.hash)) return
    setCards(mixed)
    setStage('ready')
  }

  function finish(game: Game) {
    setResult(ranking(game))
    setStage('recap')
  }

  function start() {
    if (busy) return
    if (sealed) void unpack()
    else if (shuffled) setStage('playing')
    else void mix()
  }

  return (
    <Chinese.Provider value={zh}>
      <main className={stage}>
        <Scenery />
        <button
          className="sound"
          aria-label={
            zh
              ? muted
                ? '开启音效'
                : '关闭音效'
              : muted
                ? 'Enable sound'
                : 'Mute sound'
          }
          onClick={() => {
            setMuted(!muted)
            try {
              localStorage.setItem('muted', String(!muted))
            } catch {
              // The control works for this session without storage.
            }
          }}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M3 9h4l5-4v14l-5-4H3Z" />
            <path
              d={muted ? 'M16 9l6 6m-6 0 6-6' : 'M16 8q4 4 0 8M19 5q7 7 0 14'}
            />
          </svg>
        </button>
        {stage === 'playing' ? (
          <Board cards={cards} finish={finish} />
        ) : stage === 'recap' ? (
          <Recap
            key={location.hash}
            order={result!}
            reset={() => {
              if (readRanking(location.hash))
                history.replaceState(
                  null,
                  '',
                  location.pathname + location.search,
                )
              setCards(deck)
              setStage('sealed')
            }}
          />
        ) : (
          <section className="intro">
            <div className="kicker" lang="zh">
              {zh ? '新春纳福' : '十二月算命'}
            </div>
            <h1>
              {zh ? (
                '十二月算命'
              ) : (
                <>
                  Twelve Months{' '}
                  <span>
                    <em>of</em> Fortune
                  </span>
                </>
              )}
            </h1>
            <p aria-live="polite">
              {sealed
                ? zh
                  ? '拆开一副新牌，看看哪几个月你最走运。'
                  : 'Open a fresh pack to discover your luckiest months.'
                : shuffled
                  ? zh
                    ? '牌洗好了，看看哪几个月最走运吧。'
                    : 'Your cards are ready. Let’s find your lucky months.'
                  : zh
                    ? '先洗一洗新牌，再看看新年的运势。'
                    : 'Shuffle your new deck to begin your reading.'}
            </p>
            <div className="deck-action">
              <label
                className="display"
                htmlFor="deck-start"
                aria-hidden="true"
              >
                <span className="halo" />
                <span className="pack">
                  {[-2, -1, 2, 1, 0].map((i) => (
                    <span
                      key={i}
                      className="packet"
                      style={{
                        transform:
                          stage === 'sealed'
                            ? 'none'
                            : `translate(${i * 51}%, ${i * i * 6}%) rotate(${i * 16}deg)`,
                      }}
                    >
                      <span className="back" />
                    </span>
                  ))}
                  {sealed && (
                    <>
                      <span className="sleeve" />
                      <span className="lid">
                        <span className="seal">✦</span>
                      </span>
                    </>
                  )}
                </span>
              </label>
              <div className="actions">
                {shuffled && (
                  <button
                    className="secondary"
                    disabled={stage === 'shuffling'}
                    onClick={mix}
                  >
                    <svg
                      width="18"
                      height="18"
                      viewBox="0 0 24 24"
                      fill="none"
                      aria-hidden="true"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M3 12a9 9 0 1 0 3-6L3 9m0-6v6h6" />
                    </svg>
                    {zh ? '再洗一次' : 'Shuffle again'}
                  </button>
                )}
                <button
                  id="deck-start"
                  className="primary"
                  aria-label={startLabel}
                  aria-disabled={busy}
                  onClick={start}
                >
                  {startLabel}
                  {!sealed && (
                    <svg
                      width="23"
                      height="20"
                      viewBox="0 0 24 20"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M3 10H21M14 3L21 10 14 17" />
                    </svg>
                  )}
                </button>
              </div>
            </div>
          </section>
        )}
        <div className="footer">
          {stage === 'playing' && (
            <p className="game-tip">
              {zh
                ? '集齐四张牌就是幸运月。第四张 A 结束游戏。'
                : 'Four matching cards make a lucky month. The fourth ace ends the reading.'}
            </p>
          )}
          <button className="help" onClick={() => rules.current?.showModal()}>
            <svg
              width="19"
              height="19"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14" />
            </svg>
            {zh ? '玩法说明' : 'How to play'}
          </button>
        </div>
        <button
          className="language"
          onClick={switchLanguage}
          role="switch"
          aria-label={zh ? '简体中文' : 'Simplified Chinese'}
          aria-checked={zh}
        >
          <span aria-hidden="true">EN</span>
          <span aria-hidden="true">中</span>
        </button>
        <dialog
          className="rules"
          ref={rules}
          aria-label={zh ? '玩法说明' : 'How to play'}
        >
          <div className="kicker">福</div>
          <h2>{zh ? '玩法说明' : 'How to play'}</h2>
          <p>
            {zh
              ? '十二月算命是过年时的一种老习俗。新年抽张牌，看看哪几个月最走运。'
              : 'In this Chinese New Year tradition, a deck of cards reveals your luckiest months.'}
          </p>
          <ol>
            <li>
              {zh ? (
                <>
                  点<strong>开始</strong>拆开新牌，洗牌后再点
                  <strong>算运势</strong>
                  。每个月会分到四张牌。
                </>
              ) : (
                <>
                  Tap <strong>Start</strong> to open a fresh pack. Shuffle as
                  often as you like, then tap <strong>Tell fortune</strong> to
                  deal four cards to each month.
                </>
              )}
            </li>
            <li>
              {zh ? (
                <>
                  从一月开始，点击<strong>亮起的牌堆</strong>抽牌
                  。抽到几就去几月，A、J、Q 分别代表一月、十一月、十二月。
                </>
              ) : (
                <>
                  Tap the <strong>highlighted pile</strong> to draw a card. Each
                  card leads to a month. A 4 goes to April, a jack to November
                  and a queen to December.
                </>
              )}
            </li>
            <li>
              {zh ? (
                <>
                  集齐四张正面朝上的牌就是<strong>幸运月</strong>
                  。越早集齐，运气越好。
                </>
              ) : (
                <>
                  Four face-up cards make a <strong>lucky month</strong>. The
                  first one you complete is your luckiest.
                </>
              )}
            </li>
            <li>
              {zh ? (
                <>
                  第四张 <strong>A</strong>{' '}
                  集齐一月，游戏结束。看看你能集齐几个月！
                </>
              ) : (
                <>
                  Aces go to January. The <strong>fourth ace</strong> ends your
                  reading. How many months can you finish before then?
                </>
              )}
            </li>
          </ol>
          <form method="dialog">
            <button className="primary" aria-label={zh ? '知道了' : 'Got it'}>
              {zh ? '知道了' : 'Got it'}
            </button>
          </form>
        </dialog>
      </main>
    </Chinese.Provider>
  )
}
export default App
