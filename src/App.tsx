import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import {
  deal,
  deck,
  draw,
  fortune,
  months,
  ranking,
  readRanking,
  monthLabel,
  ranks,
  shuffle,
  type Card,
  type Game,
} from './game'
import ShareFortune from './ShareFortune'
import { playSound, muteSounds } from './sound'
import './App.css'

type Stage =
  'sealed' | 'opening' | 'ready' | 'shuffling' | 'playing' | 'ending' | 'recap'
const reduced = () =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches
const pause = (ms: number) =>
  new Promise((resolve) => setTimeout(resolve, reduced() ? 20 : ms))

function Face({ card }: { card: Card }) {
  const red = card.suit === '♥' || card.suit === '♦'
  return (
    <span className={'face ' + (red ? 'red' : '')}>
      <b>{ranks[card.month]}</b>
      <strong>{card.suit}</strong>
      <b>{ranks[card.month]}</b>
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
        <span className="medal">{rank}</span>
      </div>
      <h2 id="lucky-title">{month} is lucky!</h2>
      <p id="lucky-rank">
        Your <strong>{luckRanks[rank - 1]}</strong> month of the year
      </p>
      <button className="primary" onClick={onContinue}>
        {game.ended ? 'See My Fortune' : 'Keep Drawing'}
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
          duration: reduced() ? 1 : 410,
          delay: reduced() ? 0 : i * 48,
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
    const from = source.getBoundingClientRect()
    const to = target.getBoundingClientRect()
    const flying = flight.current!
    Object.assign(flying.style, {
      left: from.left + 'px',
      top: from.top + 'px',
      width: from.width + 'px',
    })
    const centerX = (innerWidth - from.width) / 2 - from.left
    const centerY = (innerHeight - from.height) / 2 - from.top
    const reveal =
      'translate(' +
      centerX +
      'px,' +
      centerY +
      'px) rotateY(180deg) scale(' +
      Math.max(1.25, 112 / from.width) +
      ')'
    const bottom = source.firstElementChild as HTMLElement
    bottom.style.visibility = 'hidden'
    flying.style.visibility = 'visible'
    await flying.animate(
      [
        { transform: 'translateY(8px) rotateY(0deg)' },
        { transform: 'translateY(26%) rotateY(40deg)', offset: 0.16 },
        { transform: reveal, offset: 0.47 },
        { transform: reveal, offset: 0.68 },
        {
          transform:
            'translate(' +
            (to.left - from.left) +
            'px,' +
            (to.top - from.top) +
            'px) rotateY(180deg)',
        },
      ],
      { duration: reduced() ? 1 : 760, easing: 'ease-in-out' },
    ).finished
    bottom.style.visibility = 'visible'
    flying.style.visibility = 'hidden'
    setGame(result)
    if (result.lucky.length > game.lucky.length) {
      void playSound('lucky')
      setCelebrate(true)
    } else {
      setBusy(false)
      if (source.matches(':focus-visible'))
        requestAnimationFrame(() => target.focus())
    }
  }

  function continueReading() {
    if (game.ended) return finish(game)
    setCelebrate(false)
    setBusy(false)
    requestAnimationFrame(() =>
      piles.current[game.active]?.focus({ preventScroll: true }),
    )
  }

  return (
    <section className="table">
      {celebrate && <LuckyMonth game={game} onContinue={continueReading} />}
      <div className="kicker" lang="zh">十二月算命</div>
      <h1 aria-live="polite">Draw from {months[game.active]}</h1>
      <p>{game.lucky.length} of 12 lucky months</p>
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
                disabled={!active || busy}
                aria-label={'Draw from ' + months[i]}
                onClick={pull}
              >
                {cards.map((card, j) => (
                  <span
                    key={j}
                    className="layer"
                    style={{
                      transform:
                        'translateY(' + (cards.length - j - 1) * 3 + 'px)',
                    }}
                  >
                    {card && <Face card={card} />}
                  </span>
                ))}
                {active && !busy && <span className="pointer">↓</span>}
              </button>
              <div>
                {lucky && '✦ '}
                {months[i]}
              </div>
              <small>{lucky ? 'completed' : `${up.length} / 4`}</small>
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
  const [sharing, setSharing] = useState(false)
  const count = order.indexOf(0) + 1
  const { title, text } = fortune(count)
  return (
    <section className="summary">
      <div className="kicker">Your year ahead</div>
      <h1>{title}</h1>
      <p>{text}</p>
      <h2>You will experience {count} of 12 lucky months</h2>
      <ol>
        {order.map((month, i) => {
          const lucky = i < count
          return (
            <li key={month} className={lucky ? 'lucky' : ''}>
              <small>{i + 1}</small>
              {months[month]}
              <span>
                {lucky && '✦ '}
                {monthLabel(i, count)}
              </span>
            </li>
          )
        })}
      </ol>
      <div className="actions">
        <button
          className="primary"
          aria-label="Share Fortune"
          onClick={() => setSharing(true)}
        >
          Share Fortune
        </button>
        <button
          className="secondary"
          aria-label="Retell Fortune"
          onClick={reset}
        >
          Retell Fortune
        </button>
      </div>
      {sharing && (
        <ShareFortune order={order} close={() => setSharing(false)} />
      )}
    </section>
  )
}

function App() {
  const [muted, setMuted] = useState(false)
  const [result, setResult] = useState(() => readRanking(location.hash))
  const [stage, setStage] = useState<Stage>(result ? 'recap' : 'sealed')
  const [cards, setCards] = useState(deck)
  useEffect(() => {
    function openSharedReading() {
      const order = readRanking(location.hash)
      if (order) {
        setResult(order)
        setStage('recap')
      }
    }
    window.addEventListener('hashchange', openSharedReading)
    return () => window.removeEventListener('hashchange', openSharedReading)
  }, [])
  const rules = useRef<HTMLDialogElement>(null)
  const sealed = stage === 'sealed' || stage === 'opening'
  const shuffled = cards !== deck

  async function unpack() {
    void playSound('shuffle')
    setStage('opening')
    await pause(1050)
    setStage('ready')
  }

  async function mix() {
    void playSound('shuffle')
    setStage('shuffling')
    const mixed = shuffle(cards)
    await pause(800)
    setCards(mixed)
    setStage('ready')
  }

  async function finish(game: Game) {
    setResult(ranking(game))
    setStage('ending')
    await pause(1550)
    setStage('recap')
  }

  return (
    <main className={stage}>
      <button
        className="sound"
        aria-label={muted ? 'Enable sound' : 'Mute sound'}
        onClick={() => {
          muteSounds(!muted)
          setMuted(!muted)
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
      ) : stage === 'ending' ? (
        <section className="end">
          <div className="kicker">福</div>
          <h1>Reading complete</h1>
        </section>
      ) : stage === 'recap' ? (
        <Recap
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
            十二月算命
          </div>
          <h1>Twelve Months <span>of Fortune</span></h1>
          <p>
            {sealed
              ? 'Discover your luck for the year ahead, the Chinese way.'
              : shuffled
                ? 'Shuffle again or begin your reading.'
                : 'Shuffle the cards to begin your reading.'}
          </p>
          <div className="display" aria-hidden="true">
            <div className="halo" />
            {Array.from({ length: 16 }, (_, i) => (
              <i
                key={i}
                style={{
                  transform:
                    'rotate(' +
                    i * 22.5 +
                    'deg) translateY(' +
                    (i % 3 === 0 ? 0 : 9) +
                    '%)',
                  animationDelay: i * 0.21 + 's',
                }}
              >
                ✦
              </i>
            ))}
            <div className="pack">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="packet">
                  <div className="back" />
                </div>
              ))}
              {sealed && (
                <div className="wrapper">
                  <div className="lid" />
                  <div className="back" />
                </div>
              )}
            </div>
          </div>
          <div className="actions">
            {sealed ? (
              <button
                aria-label="Start"
                className="primary"
                disabled={stage === 'opening'}
                onClick={unpack}
              >
                Start
              </button>
            ) : (
              <>
                <button
                  aria-label="Shuffle"
                  className={shuffled ? 'secondary' : 'primary'}
                  disabled={stage !== 'ready'}
                  onClick={mix}
                >
                  Shuffle
                </button>
                {shuffled && (
                  <button
                    aria-label="Tell Fortune"
                    className="primary"
                    disabled={stage !== 'ready'}
                    onClick={() => setStage('playing')}
                  >
                    Tell Fortune
                  </button>
                )}
              </>
            )}
          </div>
        </section>
      )}
      {stage !== 'ending' && (
        <button className="help" onClick={() => rules.current?.showModal()}>
          <span aria-hidden="true">?</span> How to play
        </button>
      )}
      <dialog ref={rules} aria-label="How to play">
        <div className="kicker">福</div>
        <h2>How to play</h2>
        <p>
          Open the pack and shuffle at least once. Deal the 48 cards into twelve
          piles of four.
        </p>
        <p>
          Start with January. Tap the marked pile to reveal its bottom card. The
          card lands face up on its month. Draw there next.
        </p>
        <p>
          Aces mean January, 2–10 mean February through October, Jacks mean
          November and Queens mean December.
        </p>
        <p>
          Collect four matching cards to make a month lucky. The earlier it
          fills, the luckier it is. The fourth ace ends the reading. Unfinished
          months are unlucky.
        </p>
        <form method="dialog">
          <button className="primary" aria-label="Got it">
            Got it
          </button>
        </form>
      </dialog>
    </main>
  )
}
export default App
