import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type CSSProperties,
} from 'react'
import {
  ArrowRight,
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  Heart,
  Star,
  ImageOff,
  Check,
  CheckCheck,
  Plus,
  ThumbsDown,
  Bookmark,
} from 'lucide-react'

type Price = {
  usd: number
  size: string
  source: string
  date?: string
  store?: string
}
export type Bottle = {
  id: number
  name: string
  brand: string
  year: number | null
  gender: string
  url: string
  rating: number | null
  votes: number
  notes: string[]
  accords: string[]
  top: string[]
  middle: string[]
  base: string[]
  seasons: Record<string, number | null>
  day: number | null
  night: number | null
  longevity: number | null
  sillage: number | null
  retail: Price | null
  launch: Price | null
  available: boolean
  match?: number | null
  why?: string
  source?: string
  kind?: string
  deal?: {
    original: Price
    alternative: Price
    saving: number
    kind: string
  } | null
}
export type Entry = { owned: boolean; vote: number; wish: boolean }
export type Profile = Record<number, Entry>
export type Prefs = {
  occasion?: string
  season?: string
  taste?: string
  avoid?: string
  gender?: string
}
export const AppContext = createContext(
  {} as {
    guest: string
    profile: Profile
    change: (b: Bottle, action: 'like' | 'dislike' | 'own' | 'wish', quiet?: boolean) => Promise<boolean>
    ready: boolean
    tray: Bottle[]
    compare: (b: Bottle, base?: Bottle) => void
    quiz: () => void
    prefs: Prefs
    setPrefs: (prefs: Prefs) => void
    before: Bottle[]
    remember: (b: Bottle[]) => void
    notify: (msg: string) => void
  },
)
export const useApp = () => useContext(AppContext)
export const money = (n: number) => '$' + n.toLocaleString('en-US', { maximumFractionDigits: 2 })
export const bottleAmount = (p: Price) => (p.store === 'ScentPrices' ? 'From ' : '') + money(p.usd)
export const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
export const url = (path: string, params: Record<string, unknown> = {}) => {
  const q = new URLSearchParams()
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== null && v !== '') q.set(k, String(v))
  return path + (q.size ? '?' + q : '')
}
export const go = (path: string) => {
  if (location.hash === '#' + path) window.scrollTo({ top: 0, behavior: 'smooth' })
  else location.hash = path
}
export const openBottle = (b: Bottle) => go('perfume/' + b.id)
const cache = new Map<string, unknown>()
export { api }
import { query as api } from './client'
export function useData<T>(path: string, delay = 0, stable = true) {
  const [response, set] = useState<{ path: string; data?: T; error?: boolean }>({ path: '' })
  const [attempt, retry] = useState(0)
  const hit = stable ? (cache.get(path) as T) : undefined
  useEffect(() => {
    if (!path || hit) return
    let active = true
    const t = setTimeout(() => {
      api<T>(path)
        .then((data) => {
          if (!active) return
          if (stable) {
            if (cache.size > 90) cache.delete(cache.keys().next().value!)
            cache.set(path, data)
          }
          set({ path, data })
        })
        .catch(() => {
          if (active) set({ path, error: true })
        })
    }, delay)
    return () => {
      active = false
      clearTimeout(t)
    }
  }, [path, hit, attempt, stable, delay])
  const data = hit || (response.path === path ? response.data : undefined)
  const wait =
    response.path === path && response.error ? (
      <div className="empty">
        Couldn’t load these perfumes.{' '}
        <button className="link" onClick={() => retry((a) => a + 1)}>
          Try again
        </button>
      </div>
    ) : (
      <div className="skeleton" role="status">
        <span>{path.startsWith('ask?') ? 'Finding scents for you…' : 'Loading perfumes…'}</span>
      </div>
    )
  return { data, wait }
}

export const scents: [string, number, string][] = [
  ['Floral', 155, '#ffe0eb'],
  ['Fresh', 160, '#d9f5ea'],
  ['Woody', 33, '#f6e5d6'],
  ['Citrus', 80, '#ffedbc'],
  ['Sweet', 74, '#ffdfd1'],
  ['Fruity', 297, '#ffdee2'],
  ['Spicy', 65, '#ffe6ce'],
  ['Aromatic', 1, '#e9e1ff'],
]
export function tint(b: Bottle) {
  const a = b.accords[0] || ''
  if (/fresh|marine|aquatic|ozonic/.test(a)) return '#dbedff'
  if (/green|aromatic|herbal|mint/.test(a)) return '#d9f6ed'
  if (/floral|rose|tuberose/.test(a)) return '#ffe1ec'
  if (/sweet|spicy|amber|vanilla|caramel/.test(a)) return '#ffe4cd'
  if (/fruity/.test(a)) return '#e5dfff'
  if (/citrus/.test(a)) return '#fff0be'
  if (/woody|leather|oud/.test(a)) return '#f5e5d7'
  return '#e7e1ff'
}
export function Photo({ b }: { b: Bottle }) {
  const [missing, set] = useState(false)
  return missing ? (
    <span className="noimg">
      <ImageOff />
      Photo unavailable
    </span>
  ) : (
    <img
      referrerPolicy="no-referrer"
      src={'https://fimgs.net/mdimg/perfume/375x500.' + b.id + '.jpg'}
      loading="lazy"
      decoding="async"
      onError={() => set(true)}
      className="bottle"
      alt={b.brand + ' ' + b.name}
    />
  )
}
export function ShelfTabs({
  count,
  active,
  onChange,
  all = 'All results',
}: {
  count: number
  active: boolean
  onChange: (active: boolean) => void
  all?: string
}) {
  if (!count) return null
  return (
    <div className="ask-shelves" role="group" aria-label="Which bottles to show">
      {all && (
        <button aria-pressed={!active} onClick={() => onChange(false)}>
          {all}
        </button>
      )}
      <button aria-pressed={active} onClick={() => onChange(true)}>
        <CheckCheck size={18} aria-hidden /> Already in your vault <span>{count}</span>
      </button>
    </div>
  )
}
export function Actions({ b, small = false }: { b: Bottle; small?: boolean }) {
  const { profile, change, tray, compare } = useApp()
  const v = profile[b.id],
    added = tray.some((x) => x.id === b.id)
  const options = [
    ['own', v?.owned, v?.owned ? 'In vault' : 'I own it', v?.owned ? Check : Plus],
    ['like', v?.vote === 1, 'Like', Heart],
    ['dislike', v?.vote === -1, 'Dislike', ThumbsDown],
    ['wish', v?.wish, 'Wishlist', Bookmark],
    ['compare', added, 'Compare', ArrowLeftRight],
  ] as const
  return (
    <div className={'actions ' + (small ? 'compact' : '')}>
      {options.map(([key, on, label, Icon]) => (
        <button
          key={key}
          className={'btn ' + key + (on ? ' on' : '')}
          title={label}
          aria-pressed={!!on}
          aria-label={label + ' ' + b.name}
          onClick={() => (key === 'compare' ? compare(b) : change(b, key))}
        >
          <Icon size={17} fill={on && ['wish', 'like'].includes(key) ? 'currentColor' : 'none'} />
          {(!small || key === 'own') && label}
        </button>
      ))}
    </div>
  )
}
export function Ring({ b }: { b: Bottle }) {
  return b.match == null ? null : (
    <div
      className="ring"
      aria-label={b.match + '% scent similarity'}
      style={{ '--pct': b.match + '%' } as CSSProperties}
    >
      <b>{b.match}%</b>
    </div>
  )
}
export function Card({ b, extra = false }: { b: Bottle; extra?: boolean }) {
  const { profile, change, compare, tray } = useApp()
  const liked = profile[b.id]?.vote === 1
  return (
    <article className="card">
      <div className="art" style={{ '--tone': tint(b) } as CSSProperties}>
        <button
          className="fill"
          onClick={() => openBottle(b)}
          aria-label={'View ' + b.brand + ' ' + b.name}
        >
          <Photo b={b} />
        </button>
        {b.match != null ? (
          <Ring b={b} />
        ) : (
          !!b.rating && (
            <span className="star">
              <Star fill="#ffb932" color="#ffb932" size={15} />
              {b.rating.toFixed(1)}
            </span>
          )
        )}
        <button
          className={'circle fav ' + (liked ? 'liked' : '')}
          title={liked ? 'Unlike' : 'Like'}
          aria-label={'Like ' + b.name}
          aria-pressed={liked}
          onClick={() => change(b, 'like')}
        >
          <Heart size={19} fill={liked ? 'currentColor' : 'none'} />
        </button>
        <button
          className={'circle quick ' + (tray.some((t) => t.id === b.id) ? 'selected' : '')}
          title="Compare"
          aria-label={'Compare ' + b.name}
          onClick={() => compare(b)}
        >
          <ArrowLeftRight size={17} />
        </button>
      </div>
      <button className="label" onClick={() => openBottle(b)}>
        <small>{b.brand}</small>
        <b>{b.name}</b>
      </button>
      {b.deal && <Deal b={b} />}
      {!b.deal && !b.why && b.retail && <p className="sub">{bottleAmount(b.retail)} · Retail USD</p>}
      {b.why ? (
        <p className="why">{b.why}</p>
      ) : (
        <p className="sub">{b.accords.slice(0, 3).map(cap).join(' · ')}</p>
      )}
      {extra && <Actions b={b} small />}
    </article>
  )
}
export function Deal({ b }: { b: Bottle }) {
  const d = b.deal
  if (!d) return null
  return (
    <div className="deal">
      <strong>
        {d.saving > 0
          ? Number(d.saving.toFixed(d.saving < 1 ? 1 : 0)) + '% cheaper'
          : d.saving === 0
            ? 'Same price'
            : Math.abs(d.saving) + '% more'}
      </strong>{' '}
      {bottleAmount(d.alternative)} <span>· {d.kind} USD</span>
    </div>
  )
}
export function Title({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return (
    <div className="section-title">
      <h2>{children}</h2>
      {action}
    </div>
  )
}
export function Rail({
  title,
  items,
  extra = false,
  all,
}: {
  title: ReactNode
  items: Bottle[]
  extra?: boolean
  all?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const [pos, set] = useState(0)
  function move(dir: number) {
    const el = ref.current!
    el.scrollBy({
      left:
        dir * (el.firstElementChild!.clientWidth + 18) * Math.max(1, Math.floor(el.clientWidth / 420)),
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }
  return (
    <section>
      <Title
        action={
          <div className="row">
            {all && (
              <button className="link" onClick={() => go(all)}>
                View all <ArrowRight size={17} />
              </button>
            )}
            {items.length > 5 && (
              <div className="arrows">
                <button
                  className="circle"
                  aria-label="Previous perfumes"
                  disabled={pos === 0}
                  onClick={() => move(-1)}
                >
                  <ChevronLeft />
                </button>
                <button
                  className="circle"
                  aria-label="Next perfumes"
                  disabled={pos === 2}
                  onClick={() => move(1)}
                >
                  <ChevronRight />
                </button>
              </div>
            )}
          </div>
        }
      >
        {title}
      </Title>
      <div
        className="rail"
        ref={ref}
        onScroll={(e) => {
          const el = e.currentTarget
          set(el.scrollLeft < 2 ? 0 : el.scrollWidth - el.clientWidth - el.scrollLeft < 3 ? 2 : 1)
        }}
      >
        {items.map((b) => (
          <Card key={b.id} b={b} extra={extra} />
        ))}
      </div>
    </section>
  )
}
