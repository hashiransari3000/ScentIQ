import { useEffect, useRef, useState, useLayoutEffect } from 'react'
import { createRoot } from 'react-dom/client'
import { Compass, Library, Copy, Heart, ArrowLeftRight, X } from 'lucide-react'
import '@fontsource-variable/plus-jakarta-sans'
import '@fontsource-variable/dm-sans'
import './style.css'
import './pages.css'
import './discovery.css'
import './explore.css'
import { Ask } from './ask'
import { Swipe } from './swipe'
import { GiftFinder, Today } from './discovery'
import Home from './home'
import { AppContext, api, Photo, go, type Profile, type Bottle, type Prefs } from './core'
import { Lookup, Catalogue, PageTitle } from './browse'
import { Perfume, Dupes } from './perfume'
import { ProfilePage } from './profile'

import './mobile.css'
import { countVisitors } from './visits'
import { AccountMenu } from './account'
import { account, anonymous, saveEntry, type Account } from './client'
const nav = [
  ['discover', 'Discover'],
  ['catalogue', 'Catalogue'],
  ['dupes', 'Find dupes'],
  ['vault', 'My vault'],
]
const navIcons = [Compass, Library, Copy, Heart]
const positions = new Map<string, number>()
function HeaderSearch() {
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 540px)').matches)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 540px)')
    const update = () => setCompact(query.matches)
    query.addEventListener('change', update)
    return () => query.removeEventListener('change', update)
  }, [])
  return <Lookup placeholder={compact ? 'Search…' : undefined} />
}
const pageKey = () => location.hash.slice(1) || 'discover'
history.scrollRestoration = 'manual'
function Brand() {
  return (
    <a className="logo" href="#discover" aria-label="ScentIQ home">
      <i className="rosemark" aria-hidden="true" />
      Scent<span>IQ</span>
    </a>
  )
}

function Credits() {
  return (
    <section className="credits">
      <PageTitle title="Sources & credits" />
      <h2>Perfumes & photography</h2>
      <p>
        The catalogue, scent notes and community votes come from{' '}
        <a href="https://www.kaggle.com/datasets/ledecanteur/fragrantica-perfumes/versions/3">
          Fragrantica Perfumes by Le Decanteur
        </a>{' '}
        (<a href="https://creativecommons.org/licenses/by-nc-sa/4.0/">CC BY-NC-SA 4.0</a>). ScentIQ
        groups editions, standardizes notes and combines votes to suggest similar perfumes. The
        adapted catalogue is shared under the same license. Bottle and ingredient photos load from
        Fragrantica’s image service and belong to their respective rights holders.
      </p>
      <h2>Alternative fragrances</h2>
      <p>
        Suggestions combine community feedback, <a href="https://dupearchive.com/">Dupe Archive</a>{' '}
        and edition matches from <a href="https://dupejoy.com/data/">Dupejoy</a> (
        <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>).
      </p>
      <h2>Privacy</h2>
      <p>
        Guest vaults live in this browser. This AWS preview stores test accounts and vaults
        separately from the main website. Use a test name and a unique password. City searches use
        Open-Meteo. Product images are requested from fimgs.net.
      </p>
      <p>
        To estimate active and returning browsers, we store a random browser ID on your device. The
        service stores a one-way digest and last visit time separately from accounts. Only the owner
        can read the totals. Do Not Track and Global Privacy Control opt out. Under Vault &amp;
        privacy, you can choose to contribute likes and dislikes to aggregate recommendations.
        Ownership and wishlist entries stay private.
      </p>
      <h2>Price comparisons</h2>
      <p>
        USD prices come from brand stores, retailers,{' '}
        <a href="https://parfumtracker.app/">ParfumTracker</a>,{' '}
        <a href="https://scentprices.com/">ScentPrices</a> and{' '}
        <a href="https://www.kaggle.com/datasets/nadyinky/sephora-products-and-skincare-reviews">
          Nadyinky’s 2023 Sephora dataset
        </a>{' '}
        (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>). Prices can change.
        Savings compare whole bottles, which can differ in size and strength.
      </p>
    </section>
  )
}

function App() {
  const [page, set] = useState(pageKey)
  const [path, search] = page.split('?'),
    [view, id] = path.split('/')
  const args = Object.fromEntries(new URLSearchParams(search))
  const [me, setMe] = useState<Account>()
  const [epoch, tick] = useState(0)
  const guest = me?.user || 'Guest'
  const keyFor = (user: string) => (user ? 'user:' + (me?.owner || user) : 'guest')
  function changed(next: Account) {
    if (me?.user && me.owner !== next.owner) {
      for (const suffix of ['prefs', 'compare'])
        localStorage.removeItem('scent-' + keyFor(me.user) + suffix)
      for (const suffix of ['-ten', '-endless'])
        sessionStorage.removeItem('swipe-v1-' + me.user + suffix)
    }
    setMe(next)
    tick((x) => x + 1)
    localStorage.setItem('scentiq-session-change', String(Date.now()))
  }
  useEffect(() => {
    let live = true
    const sync = () =>
      account('session')
        .then((a) => {
          if (live) {
            setMe(a)
            tick((x) => x + 1)
          }
        })
        .catch(() => {
          if (live) {
            setMe(anonymous())
            notify('Account offline. Using your device vault.')
          }
        })
    const onStorage = (event: StorageEvent) => {
      if (event.key === 'scentiq-session-change') location.reload()
    }
    window.addEventListener('storage', onStorage)
    void sync()
    return () => {
      live = false
      window.removeEventListener('storage', onStorage)
    }
  }, [])
  const [msg, setMsg] = useState('')
  const timer = useRef(0)
  function notify(text: string) {
    setMsg(text)
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setMsg(''), 2300)
  }
  useLayoutEffect(() => {
    function route() {
      const restore = history.state?.scent
      if (!restore) history.replaceState({ scent: true }, '')
      set(pageKey())
      requestAnimationFrame(() => window.scrollTo(0, restore ? positions.get(pageKey()) || 0 : 0))
    }
    function record() {
      if (page === pageKey()) positions.set(page, window.scrollY)
    }
    window.addEventListener('scroll', record)
    window.addEventListener('hashchange', route)
    return () => {
      window.removeEventListener('hashchange', route)
      window.removeEventListener('scroll', record)
    }
  }, [page])
  return (
    <>
      <header>
        <div className="wrap header">
          <Brand />
          <nav>
            {nav.map(([name, label], index) => (
              <a className={view === name ? 'active' : ''} key={name} href={'#' + name}>
                {(() => {
                  const Icon = navIcons[index]
                  return <Icon size={20} aria-hidden />
                })()}
                {label}
              </a>
            ))}
          </nav>
          <HeaderSearch key={page} />
          <button
            className="circle compare-icon"
            aria-label="Compare perfumes"
            title="Compare perfumes"
            onClick={() => go('compare')}
          >
            <ArrowLeftRight size={19} />
          </button>
          {me ? (
            <AccountMenu me={me} changed={changed} />
          ) : (
            <div className="circle" aria-label="Loading account" />
          )}
        </div>
      </header>
      {me ? (
        <Session
          key={guest + epoch}
          initial={me.vault}
          storageKey={keyFor(me.user)}
          guest={guest}
          view={view}
          notify={notify}
        >
          <main key={path} className="wrap">
            {view === 'catalogue' ? (
              <Catalogue args={args} />
            ) : view === 'perfume' ? (
              <Perfume id={id} />
            ) : view === 'dupes' ? (
              <Dupes args={args} />
            ) : view === 'swipe' ? (
              <Swipe mode={args.mode} key={page} />
            ) : view === 'ask' ? (
              <Ask args={args} key={page} />
            ) : view === 'today' ? (
              <Today />
            ) : view === 'gifts' ? (
              <GiftFinder args={args} key={page} />
            ) : view === 'credits' ? (
              <Credits />
            ) : ['quiz', 'for-you', 'vault', 'compare', 'universe'].includes(view) ? (
              <ProfilePage view={view} />
            ) : (
              <Home />
            )}
          </main>
        </Session>
      ) : (
        <main className="wrap">
          <div className="skeleton" role="status">
            <span>Opening ScentIQ…</span>
          </div>
        </main>
      )}
      <footer className="wrap">
        <Brand />
        <small>Amplify preview · Separate test accounts</small>
        <p className="tagline">Your personal fragrance guide.</p>
        <p className="byline">
          Created by <strong>Hashir Ansari</strong>
        </p>
        <a className="source-link" href="#credits">
          Sources & credits
        </a>
      </footer>
      {msg && (
        <div className="toast" role="status">
          {msg}
        </div>
      )}
    </>
  )
}

function Session({
  guest,
  initial,
  storageKey,
  view,
  notify,
  children,
}: {
  guest: string
  initial: Profile
  storageKey: string
  view: string
  notify: (s: string) => void
  children: React.ReactNode
}) {
  const get = <T,>(key: string, def: T): T =>
    JSON.parse(localStorage.getItem('scent-' + storageKey + key) || 'null') ?? def
  const save = (key: string, v: unknown) =>
    localStorage.setItem('scent-' + storageKey + key, JSON.stringify(v))
  const [prefs, assign] = useState<Prefs>(() => get('prefs', {}))
  const [profile, update] = useState<Profile>(initial)
  const ready = true
  const pending = useRef(false)
  const [tray, setTray] = useState<Bottle[]>(() => get('compare', []))
  const [before, previous] = useState<Bottle[]>([])
  const current = useRef<Bottle[]>([])
  const remember = (picks: Bottle[]) => {
    current.current = picks
  }
  function setPrefs(next: Prefs) {
    previous(current.current)
    assign(next)
    save('prefs', next)
  }
  async function change(b: Bottle, action: 'like' | 'dislike' | 'own' | 'wish', quiet = false) {
    if (!ready || pending.current) {
      notify('Please wait for your vault to sync')
      return false
    }
    const old = profile[b.id] || { owned: false, vote: 0, wish: false }
    const next = { ...old }
    if (action === 'wish') next.wish = !old.wish
    else if (action === 'own') next.owned = !old.owned
    else {
      const vote = action === 'like' ? 1 : -1
      next.vote = old.vote === vote ? 0 : vote
    }
    pending.current = true
    try {
      const saved = await saveEntry(b.id, next)
      if (action !== 'wish') previous(current.current)
      update({ ...saved })
      if (!quiet)
        notify(
          action === 'wish'
            ? next.wish
              ? 'Added to wishlist'
              : 'Removed from wishlist'
            : action === 'own'
              ? next.owned
                ? 'Added to your vault'
                : 'Removed from owned'
              : next.vote === 1
                ? 'Liked · Updating your picks'
                : next.vote === -1
                  ? 'Disliked · Updating your picks'
                  : 'Reaction removed',
        )
      return true
    } catch (e) {
      notify(e instanceof Error ? e.message : 'Please try again.')
      return false
    } finally {
      pending.current = false
    }
  }
  function compare(b: Bottle, base?: Bottle) {
    if (base) {
      const items = [base, b]
      setTray(items)
      save('compare', items)
      go('compare')
      return
    }
    const exists = tray.some((t) => t.id === b.id)
    if (!exists && tray.length === 3) {
      notify('Remove a perfume to compare another')
      return
    }
    const items = exists ? tray.filter((t) => t.id !== b.id) : [...tray, b]
    setTray(items)
    save('compare', items)
  }
  return (
    <AppContext.Provider
      value={{
        guest,
        profile,
        ready,
        change,
        tray,
        compare,
        quiz: () => go('quiz'),
        prefs,
        setPrefs,
        before,
        remember,
        notify,
      }}
    >
      {children}
      {!!tray.length && view !== 'compare' && (
        <div className="tray">
          {tray.map((b) => (
            <button
              className="tiny"
              title={'Remove ' + b.name}
              key={b.id}
              onClick={() => compare(b)}
            >
              <Photo b={b} />
              <X size={12} />
            </button>
          ))}
          <button className="btn primary" onClick={() => go('compare')}>
            Compare ({tray.length}/3)
          </button>
        </div>
      )}
    </AppContext.Provider>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
countVisitors()
