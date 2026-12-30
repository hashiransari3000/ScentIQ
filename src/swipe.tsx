import { useEffect, useRef, useState, type PointerEvent } from 'react'
import {
  Heart,
  X,
  SkipForward,
  Undo2,
  Infinity as Endless,
  Layers,
  ArrowRight,
  ArrowUpRight,
  Flower2,
  RotateCcw,
  Star,
} from 'lucide-react'
import { api, useApp, Photo, cap, tint, go, openBottle, Card, bottleAmount, type Bottle } from './core'

type Choice = 'like' | 'dislike' | 'skip'
type Turn = { b: Bottle; choice: Choice }
type Round = { step: number; turns: Turn[]; skips: number[] }
type Deck = { items: Bottle[]; explore: boolean }
const start: Round = { step: 0, turns: [], skips: [] }
function restore(key: string): Round {
  try {
    return JSON.parse(sessionStorage.getItem(key) || 'null') || start
  } catch {
    return start
  }
}

function personality(likes: Bottle[]) {
  const types = [
    [
      'Fresh spirit',
      'Crisp, breezy scents that feel like a fresh start.',
      'fresh|fresh spicy|aquatic|marine|ozonic|citrus|green|aromatic',
    ],
    [
      'Velvet gourmand',
      'Rich, cozy scents with a sweet, dessert-like side.',
      'sweet|vanilla|caramel|honey|chocolate|coffee',
    ],
    [
      'Garden romantic',
      'Soft petals, fresh blooms and a touch of elegance.',
      'rose|white floral|floral|yellow floral|iris|tuberose',
    ],
    [
      'After dark',
      'Warm, bold scents with spice and depth.',
      'amber|warm spicy|leather|cinnamon|smoky|balsamic',
    ],
    [
      'Woodland explorer',
      'Grounded scents with woods, herbs and earthy notes.',
      'woody|oud|earthy|patchouli|mossy|herbal',
    ],
    ['Sun chaser', 'Bright, juicy blends with a playful side.', 'fruity|tropical|coconut|cherry'],
  ]
  const scores = types
    .map(([name, desc, keys]) => ({
      name,
      desc,
      score: likes.reduce(
        (sum, b) =>
          sum +
          b.accords.slice(0, 3).reduce((n, a, i) => n + (keys.split('|').includes(a) ? 3 - i : 0), 0),
        0,
      ),
    }))
    .sort((a, b) => b.score - a.score)
  if (!likes.length)
    return {
      name: 'Still exploring',
      desc: 'No likes this round. Try another ten to find a scent that feels like you.',
    }
  if (scores[0].score === scores[1].score)
    return {
      name: 'Scent explorer',
      desc: 'Your likes span different styles. Keep exploring to find a favorite.',
    }
  return scores[0]
}

export function Swipe({ mode }: { mode: string }) {
  const { guest, profile, change, ready, prefs, notify } = useApp()
  const endless = mode === 'endless'
  const key = 'swipe-v1-' + guest + (endless ? '-endless' : '-ten')
  const [round, setRound] = useState<Round>(() => restore(key))
  const [deck, setDeck] = useState<Deck>()
  const [error, setError] = useState(false)
  const [retry, reload] = useState(0)
  const [busy, lock] = useState(false)
  const [exit, fly] = useState<Choice>()
  const [offset, move] = useState(0)
  const drag = useRef<{ x: number; id: number } | null>(null)
  const gate = useRef(false)
  const previous = round.turns.at(-1)
  const done = !endless && round.step === 10
  const b = deck?.items[0]
  const likes = round.turns
    .filter((t) => t.choice === 'like' && profile[t.b.id]?.vote === 1)
    .map((t) => t.b)
  const result = personality(likes)
  useEffect(() => {
    if (done) window.scrollTo(0, 0)
  }, [done])
  useEffect(() => {
    if (!ready) return
    let active = true
    setError(false)
    const controller = new AbortController()
    api<Deck>('swipe/' + guest, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...prefs, step: done ? 0 : round.step, skipped: round.skips }),
      signal: controller.signal,
    })
      .then((res) => {
        if (active) {
          // Prefer a new house when two editions dominate the top three.
          const next = res.items.find((x) => x.brand !== previous?.b.brand)
          if (!done && next && next !== res.items[0])
            res.items = [next, ...res.items.filter((x) => x.id !== next.id)]
          setDeck(res)
          if (!done)
            for (const x of res.items.slice(0, 2)) {
              const image = new Image()
              image.src = 'https://fimgs.net/mdimg/perfume/375x500.' + x.id + '.jpg'
            }
          fly(undefined)
          lock(false)
          gate.current = false
        }
      })
      .catch(() => {
        if (active) {
          setError(true)
          lock(false)
          gate.current = false
          fly(undefined)
        }
      })
    return () => {
      active = false
      controller.abort()
    }
  }, [ready, guest, prefs, round, done, retry])
  function commit(next: Round) {
    try {
      sessionStorage.setItem(key, JSON.stringify(next))
    } catch {
      notify('This round is only saved while you stay here.')
    }
    setRound(next)
  }
  function reset() {
    if (busy) return
    setDeck(undefined)
    commit({ ...start })
  }
  async function vote(choice: Choice) {
    if (!b || busy || done || gate.current || error) return
    gate.current = true
    lock(true)
    fly(choice)
    move(0)
    const [ok] = await Promise.all([
      choice === 'skip' ? true : change(b, choice, true),
      new Promise((resolve) => setTimeout(resolve, 175)),
    ])
    if (!ok) {
      gate.current = false
      lock(false)
      fly(undefined)
      return
    }
    commit({
      step: round.step + 1,
      turns: [...round.turns, { b, choice }].slice(-20),
      skips: choice === 'skip' ? [...round.skips, b.id].slice(-2000) : round.skips,
    })
  }
  async function undo() {
    if (!previous || busy || gate.current) return
    gate.current = true
    lock(true)
    const { b, choice } = previous
    if (choice !== 'skip' && profile[b.id]?.vote === (choice === 'like' ? 1 : -1)) {
      if (!(await change(b, choice, true))) {
        lock(false)
        gate.current = false
        return
      }
    }
    setDeck(undefined)
    commit({
      step: round.step - 1,
      turns: round.turns.slice(0, -1),
      skips: choice === 'skip' ? round.skips.filter((i) => i !== b.id) : round.skips,
    })
  }
  useEffect(() => {
    function keyboard(e: KeyboardEvent) {
      if (
        e.repeat ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        (e.target as HTMLElement)?.closest('input,textarea,select,[contenteditable]')
      )
        return
      if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
        e.preventDefault()
        vote(e.key === 'ArrowLeft' ? 'dislike' : 'like')
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })
  function release(e: PointerEvent) {
    if (!drag.current || e.pointerId !== drag.current.id) return
    const dx = e.clientX - drag.current.x
    drag.current = null
    move(0)
    if (Math.abs(dx) > Math.min(80, e.currentTarget.clientWidth * 0.21))
      vote(dx > 0 ? 'like' : 'dislike')
  }
  const undoButton = (
    <button className="link undo" disabled={!previous || busy} onClick={undo}>
      <Undo2 size={17} />
      Undo
    </button>
  )
  return (
    <div className="swipe-page">
      <div className="swipe-head">
        <h1>Scent Swipe</h1>
        <div className="dupe-direction" role="group" aria-label="Swipe mode">
          <button disabled={busy} aria-pressed={!endless} onClick={() => go('swipe')}>
            <Layers size={16} />
            10 swipes
          </button>
          <button disabled={busy} aria-pressed={endless} onClick={() => go('swipe?mode=endless')}>
            <Endless size={18} />
            Endless
          </button>
        </div>
      </div>
      <p className="swipe-intro">
        {endless ? 'Explore at your own pace.' : 'Discover your scent personality in 10 cards.'} Likes
        and dislikes update your picks.
      </p>
      {error ? (
        <div role="alert" className="empty">
          Your progress is saved.{' '}
          <button className="link" onClick={() => reload(retry + 1)}>
            Reload cards
          </button>
        </div>
      ) : done ? (
        <div className="reveal">
          <div className="persona">
            <Flower2 size={32} />
            <small>YOUR SCENT PERSONALITY</small>
            <h2>{result.name}</h2>
            <p>{result.desc}</p>
            <div className="round-likes">
              {likes.map((x) => (
                <button className="tiny" key={x.id} onClick={() => openBottle(x)}>
                  <Photo b={x} />
                </button>
              ))}
            </div>
            <div className="buttons">
              <button className="btn primary" onClick={() => go('for-you')}>
                Your picks <ArrowRight size={16} />
              </button>
              <button className="btn" disabled={busy} onClick={reset}>
                <RotateCcw size={16} />
                Play again
              </button>
              {undoButton}
            </div>
          </div>
          {!!deck?.items.length && !busy && (
            <section>
              <h2>Try these next</h2>
              <div className="grid">
                {deck.items.map((x) => (
                  <Card key={x.id} b={x} />
                ))}
              </div>
            </section>
          )}
        </div>
      ) : (
        <div className="swipe-frame">
          <div className="swipe-progress">
            <b>{endless ? round.step + ' swiped' : round.step + ' of 10'}</b>
            {!endless && (
              <div
                className="track"
                role="progressbar"
                aria-label="Swipes completed"
                aria-valuenow={round.step}
                aria-valuemin={0}
                aria-valuemax={10}
              >
                <i style={{ width: round.step * 10 + '%' }} />
              </div>
            )}
            {undoButton}
          </div>
          {!deck ? (
            <div className="skeleton" role="status" aria-label="Finding your next perfume" />
          ) : !b ? (
            <div className="empty">
              No unseen perfumes match your quiz choices.{' '}
              <button className="link" onClick={() => go('for-you')}>
                Adjust your preferences
              </button>
            </div>
          ) : (
            <>
              <div className="swipe-pack">
                <article
                  key={b.id}
                  className={'swipe-card' + (exit ? ' leave-' + exit : '')}
                  style={{
                    backgroundColor: tint(b),
                    transform: 'translateX(' + offset + 'px) rotate(' + offset * 0.045 + 'deg)',
                    transition: drag.current ? 'none' : undefined,
                  }}
                  onPointerDown={(e) => {
                    if (!busy && e.isPrimary && e.button === 0) {
                      drag.current = { x: e.clientX, id: e.pointerId }
                      e.currentTarget.setPointerCapture(e.pointerId)
                    }
                  }}
                  onPointerMove={(e) => {
                    if (drag.current?.id === e.pointerId) move(e.clientX - drag.current.x)
                  }}
                  onPointerUp={release}
                  onPointerCancel={() => {
                    drag.current = null
                    move(0)
                  }}
                >
                  <div className="swipe-art">
                    <Photo b={b} />
                    {!!b.rating && (
                      <span>
                        <Star size={14} fill="#ffb629" color="#ffb629" />
                        {b.rating.toFixed(1)}
                      </span>
                    )}
                    {b.retail && <span>{bottleAmount(b.retail)}</span>}
                    {Math.abs(offset) > 24 && (
                      <strong className={offset > 0 ? 'yes' : 'no'}>
                        {offset > 0 ? 'Like' : 'Dislike'}
                      </strong>
                    )}
                  </div>
                  <div className="swipe-info" aria-live="polite">
                    <small>{b.brand}</small>
                    <h2>{b.name}</h2>
                    <p>{b.accords.slice(0, 3).map(cap).join(' · ')}</p>
                  </div>
                </article>
              </div>
              <div className="react-actions">
                <button disabled={busy} className="downvote" onClick={() => vote('dislike')}>
                  <X />
                  Dislike
                </button>
                <button disabled={busy} onClick={() => vote('skip')}>
                  <SkipForward />
                  Skip
                </button>
                <button disabled={busy} className="upvote" onClick={() => vote('like')}>
                  <Heart fill="currentColor" />
                  Like
                </button>
              </div>
              <div className="swipe-foot">
                <button disabled={busy} className="link" onClick={() => openBottle(b)}>
                  View perfume <ArrowUpRight size={15} />
                </button>
                <button className="link" disabled={busy} onClick={() => go('for-you')}>
                  Your picks <ArrowRight size={16} />
                </button>
              </div>
              <p className="swipe-help">
                {deck.explore ? 'A different style to try. ' : ''}Swipe right to like or left to dislike.
                Skip has no effect on your taste.
              </p>
            </>
          )}
        </div>
      )}
    </div>
  )
}
