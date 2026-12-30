import { SyncBanner } from './account'
import { useEffect, useState, type CSSProperties } from 'react'
import { VaultSummary } from './discovery'
import {
  ArrowLeft,
  ArrowRight,
  BriefcaseBusiness,
  Compass,
  Gem,
  GraduationCap,
  Leaf,
  Moon,
  ShoppingBag,
  Snowflake,
  ScanHeart,
  Venus,
  Mars,
  VenusAndMars,
  Sun,
  X,
  Flower2,
  Heart,
  Bookmark,
  ThumbsDown,
  PackageOpen,
} from 'lucide-react'
import {
  go,
  url,
  openBottle,
  Photo,
  Card,
  Rail,
  Ring,
  useApp,
  useData,
  scents,
  cap,
  tint,
  type Prefs,
  type Bottle,
} from './core'
import { Lookup, groups, PageTitle, Select, seasons } from './browse'
import { PriceLink, wear, duration, strength } from './perfume'
import './profile.css'

const contexts = ['University', 'Work', 'Wedding', 'Evening out']
const senseLabels = [
  'A bouquet of flowers',
  'Fresh laundry',
  'A walk in the woods',
  'A peeled orange',
  'A warm dessert',
  'Fresh berries',
  'Cinnamon tea',
  'A lavender garden',
]
const questions = [
  ['occasion', 'Where will you wear it?', contexts, [GraduationCap, BriefcaseBusiness, Gem, Moon]],
  ['season', 'Which season is it for?', seasons, [Flower2, Sun, Leaf, Snowflake]],
  ['taste', 'Which smell makes you happy?', scents.map((s) => s[0]), []],
  ['avoid', 'Anything you want to avoid?', scents.map((s) => s[0]), []],
  [
    'gender',
    'Which perfumes should we show?',
    ['female', 'male', 'unisex'],
    [Venus, Mars, VenusAndMars],
  ],
] as const

function Quiz() {
  const { setPrefs } = useApp()
  const [step, move] = useState(0),
    [answers, set] = useState<Prefs>({})
  const [key, title, options, icons] = questions[step]
  function choose(v: string) {
    const next = { ...answers, [key]: v }
    if (key === 'taste' && v === next.avoid) next.avoid = ''
    set(next)
    if (step < questions.length - 1) move(step + 1)
    else {
      setPrefs(next)
      go('for-you')
    }
  }
  return (
    <div className="quiz">
      <div className="quiz-bar">
        <button
          className="circle"
          onClick={() => (step ? move(step - 1) : go('discover'))}
          aria-label="Previous question"
        >
          <ArrowLeft size={18} />
        </button>
        <b>
          Scent quiz · {step + 1} of {questions.length}
        </b>
        <button className="circle" onClick={() => go('discover')} aria-label="Close quiz">
          <X size={18} />
        </button>
      </div>
      <div className="progress">
        <span style={{ width: (100 * (step + 1)) / questions.length + '%' }} />
      </div>
      <div key={step} className="question">
        <h1>{title}</h1>
        <p>Choose one, or skip if you’re unsure.</p>
        <div className="options">
          {options.map((opt, i) => {
            const Icon = icons.length ? icons[i] : undefined
            if (key === 'avoid' && opt === answers.taste) return null
            return (
              <button
                key={opt}
                className={answers[key] === opt ? 'picked' : ''}
                onClick={() => choose(opt)}
              >
                <span style={{ backgroundColor: scents[i][2] }}>
                  {Icon ? (
                    <Icon size={24} />
                  ) : (
                    <img src={'https://fimgs.net/mdimg/sastojci/t.' + scents[i][1] + '.jpg'} alt="" />
                  )}
                </span>
                {key === 'gender' ? ['Women’s', 'Men’s', 'Unisex'][i] : Icon ? opt : senseLabels[i]}{' '}
                <ArrowRight size={18} />
              </button>
            )
          })}
        </div>
        <button className="link" onClick={() => choose('')}>
          {step === questions.length - 1 ? 'Show all perfumes' : 'Skip this question'}{' '}
          <ArrowRight size={17} />
        </button>
      </div>
    </div>
  )
}

export function Picks({ brief = false }: { brief?: boolean }) {
  const { guest, profile, prefs, setPrefs, quiz, before, remember } = useApp()
  const [showOld, toggle] = useState(false)
  const signals = Object.entries(profile)
    .filter(([, v]) => v.owned || v.vote)
    .map(([id, v]) => id + (v.vote === 1 ? 'L' : v.vote === -1 ? 'D' : 'O'))
    .join('.')
  const { data, wait } = useData<Bottle[]>(url('recommend/' + guest, prefs) + '#' + signals, 0, false)
  useEffect(() => {
    if (data) remember(data)
  }, [data])
  const controls = (
    <button className="link" onClick={() => (brief ? go('for-you') : quiz())}>
      {brief ? 'All your picks' : 'Retake quiz'} <ArrowRight size={16} />
    </button>
  )
  if (brief)
    return data?.length ? <Rail title="Picked for you" items={data} extra all="for-you" /> : wait
  return (
    <>
      <PageTitle title="Picked for you" action={controls}>
        Your likes and the bottles you own help shape these picks. Dislike a scent to see fewer like it.
      </PageTitle>
      <div className="filters">
        {(
          [
            ['occasion', 'Any occasion', contexts],
            ['season', 'Any season', seasons],
            ['taste', 'Any scent', scents.map((s) => s[0])],
            ['gender', 'For anyone', ['male', 'female', 'unisex']],
          ] as const
        ).map(([k, l, items]) => (
          <Select
            key={k}
            label={l}
            value={prefs[k]}
            items={[...items]}
            onChange={(v) =>
              setPrefs({
                ...prefs,
                [k]: v,
                ...(k === 'taste' && v === prefs.avoid ? { avoid: '' } : {}),
              })
            }
          />
        ))}
        {prefs.avoid && (
          <button className="btn" onClick={() => setPrefs({ ...prefs, avoid: '' })}>
            Avoid {prefs.avoid} <X size={15} />
          </button>
        )}
        <button className="link" onClick={() => setPrefs({})}>
          Reset quiz
        </button>
        {!!before.length && (
          <button className="btn" onClick={() => toggle(!showOld)}>
            {showOld ? 'Hide previous' : 'See previous picks'}
          </button>
        )}
      </div>
      {showOld && !!before.length && (
        <div className="previous">
          <b>Before your last change</b>
          <div>
            {before.slice(0, 5).map((b) => (
              <button key={b.id} onClick={() => openBottle(b)}>
                <span className="tiny">
                  <Photo b={b} />
                </span>
                {b.name}
              </button>
            ))}
          </div>
        </div>
      )}
      {data ? (
        data.length ? (
          <div className="grid">
            {data.map((b) => (
              <Card key={b.id} b={b} extra />
            ))}
          </div>
        ) : (
          <div className="empty">Try a different occasion or scent.</div>
        )
      ) : (
        wait
      )}
    </>
  )
}
function Wardrobe({ items }: { items: Bottle[] }) {
  const { profile } = useApp()
  const owned = items.filter((b) => profile[b.id]?.owned && b.available)
  const watched = owned.slice(0, 60)
  const { guest } = useApp()
  const { data } = useData<{
    overlaps: { a: number; b: number; pct: number }[]
    different: Bottle | null
  }>(
    watched.length
      ? url('wardrobe', { ids: watched.map((b) => b.id).join(','), guest }) +
          '#' +
          Object.keys(profile).join('.')
      : '',
    0,
    false,
  )
  const stats: Record<string, number> = {}
  for (const b of items) {
    const e = profile[b.id]
    const w = e.vote === 1 ? 1 : e.vote === -1 ? 0 : e.owned ? 0.25 : 0
    if (w) for (const s of b.accords.slice(0, 3)) stats[s] = (stats[s] || 0) + w
  }
  const order = Object.entries(stats)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4)
  if (!order.length && !data?.overlaps.length) return null
  return (
    <div className="wardrobe">
      <div>
        <h3>Your scent profile</h3>
        <p className="sub">
          {order.length
            ? 'From the bottles you like or own.'
            : 'Like perfumes to build your scent profile.'}
        </p>
        {order.map(([s, v], i) => (
          <button key={s} onClick={() => go(url('catalogue', { family: s }))}>
            <b>{cap(s)}</b>
            <span>
              <i
                style={{
                  width: (v / order[0][1]) * 100 + '%',
                  background: ['#9164f4', '#f793a9', '#ffb761', '#69c6ae'][i],
                }}
              />
            </span>
          </button>
        ))}
      </div>
      {data && (
        <div>
          <h3>Your wardrobe</h3>
          {data.overlaps.map((pair) => (
            <p className="sub" key={pair.a + '-' + pair.b}>
              {items.find((b) => b.id === pair.a)?.name} and {items.find((b) => b.id === pair.b)?.name}{' '}
              are {pair.pct}% similar.
            </p>
          ))}
          {!data.overlaps.length && (
            <p className="sub">
              {owned.length < 2
                ? 'Add another bottle to check for overlap.'
                : 'Your bottles cover different scent profiles.'}
            </p>
          )}
          {owned.length > 60 && <small>Checking the first 60 bottles.</small>}
          {data.different && (
            <button className="different" onClick={() => openBottle(data.different!)}>
              <span className="tiny">
                <Photo b={data.different} />
              </span>
              <span>
                Try something different for {wear(data.different).split(' · ')[0].toLowerCase()}
                <b>{data.different.name} →</b>
              </span>
            </button>
          )}
        </div>
      )}
    </div>
  )
}
function Vault() {
  const { guest, profile, change } = useApp()
  const [tab, switchTab] = useState('All')
  const keys = Object.keys(profile)
  const { data, wait } = useData<Bottle[]>(keys.length ? url('collection', { ids: keys.join(',') }) : '')
  const tabs = [
    ['All', PackageOpen],
    ['Owned', ShoppingBag],
    ['Liked', Heart],
    ['Disliked', ThumbsDown],
    ['Wishlist', Bookmark],
  ] as const
  function visible(b: Bottle, t: string) {
    const e = profile[b.id]
    return (
      e &&
      (t === 'All' ||
        (t === 'Owned' && e.owned) ||
        (t === 'Liked' && e.vote === 1) ||
        (t === 'Disliked' && e.vote === -1) ||
        (t === 'Wishlist' && e.wish))
    )
  }
  const results = data?.filter((b) => visible(b, tab)) || []
  return (
    <>
      <PageTitle
        title="My vault"
        action={
          <button className="btn primary" onClick={() => go('for-you')}>
            <ScanHeart size={19} aria-hidden="true" />
            Your picks
          </button>
        }
      >
        {guest} · Keep track of what you own, love and want to try.
      </PageTitle>
      <SyncBanner guest={guest} />
      <Lookup
        large
        placeholder="Search to add a bottle you own"
        onSelect={(b) => (profile[b.id]?.owned ? openBottle(b) : change(b, 'own'))}
      />
      <VaultSummary />
      {!!data?.length && <Wardrobe items={data} />}
      <div className="tabs">
        {tabs.map(([name, Icon]) => (
          <button
            className={'btn ' + (tab === name ? 'on' : '')}
            key={name}
            onClick={() => switchTab(name)}
          >
            <Icon size={16} />
            {name} {data?.filter((b) => visible(b, name)).length || 0}
          </button>
        ))}
      </div>
      {keys.length && !data ? (
        wait
      ) : results.length ? (
        <div className="grid">
          {results.map((b) => (
            <Card key={b.id} b={b} extra />
          ))}
        </div>
      ) : (
        <div className="empty placeholder">
          <PackageOpen size={38} />
          <h3>
            {tab === 'All'
              ? 'Your first bottle starts here'
              : 'No ' + tab.toLowerCase() + ' perfumes yet'}
          </h3>
          Search above or browse the catalogue to start your collection.
          <button className="btn" onClick={() => go('catalogue')}>
            Browse perfumes <ArrowRight size={16} />
          </button>
        </div>
      )}
      <Picks brief />
    </>
  )
}
function Pair({ first, other }: { first: Bottle; other: Bottle }) {
  const { data, wait } = useData<Bottle>('pair/' + first.id + '/' + other.id)
  if (!data) return wait
  return (
    <div className="paired">
      <Ring b={data} />
      <div>
        {data.match == null ? (
          'Not enough notes to estimate similarity.'
        ) : (
          <>
            Similar to {first.name}
            <p className="sub">{data.why}</p>
          </>
        )}
        {data.deal && (
          <p className="deal">
            {data.deal.saving === 0
              ? 'Same price'
              : Math.abs(data.deal.saving) + '% ' + (data.deal.saving > 0 ? 'cheaper' : 'more')}{' '}
            · {data.deal.kind} USD
          </p>
        )}
      </div>
    </div>
  )
}
function Compare() {
  const { tray, compare } = useApp()
  const groups = [
    ['First spray', 'top'],
    ['As it settles', 'middle'],
    ['What lingers', 'base'],
    ['All notes', 'notes'],
  ] as const
  const shared = (k: 'top' | 'middle' | 'base' | 'notes', n: string) =>
    tray.length > 1 && tray.every((b) => b[k].includes(n))
  return (
    <>
      <PageTitle title="Compare perfumes">
        Choose two or three bottles. Purple highlights notes they share.
      </PageTitle>
      {tray.length < 3 && (
        <Lookup
          large
          placeholder="Add a perfume to compare"
          onSelect={(b) => {
            if (!tray.find((x) => x.id === b.id)) compare(b)
          }}
        />
      )}
      {!tray.length ? (
        <div className="empty placeholder">
          <Compass size={36} />
          <h3>Choose your first perfume</h3>
          <p>Add another to see how similar they smell.</p>
        </div>
      ) : (
        <div className="compare-wrap">
          <div className="comparison" style={{ '--num': tray.length } as CSSProperties}>
            {tray.map((b, i) => (
              <article key={b.id}>
                <div className="stick">
                  <button
                    onClick={() => openBottle(b)}
                    className="mini-img"
                    style={{ background: tint(b) }}
                  >
                    <Photo b={b} />
                  </button>
                  <button
                    className="circle remove"
                    onClick={() => compare(b)}
                    aria-label={'Remove ' + b.name}
                  >
                    <X size={15} />
                  </button>
                  <button className="label" onClick={() => openBottle(b)}>
                    <small>{b.brand}</small>
                    <b>{b.name}</b>
                  </button>
                </div>
                {i ? (
                  <Pair first={tray[0]} other={b} />
                ) : (
                  <div className="paired">Your reference perfume</div>
                )}
                <div className="compare-info">
                  <b>Best for</b>
                  {wear(b)}
                  <b>Lasting power · Strength</b>
                  {duration(b)} · {strength(b)}
                </div>
                <div className="compare-info">
                  <b>Season votes</b>
                  {Object.entries(b.seasons).map(([s, v]) => (
                    <span key={s}>
                      {cap(s)} · {v?.toLocaleString() || '–'}
                    </span>
                  ))}
                </div>
                <div className="compare-info">
                  <b>Launch price · USD</b>
                  {b.launch ? <PriceLink p={b.launch} unit /> : 'Unavailable'}
                  <b>Retail · USD</b>
                  {b.retail ? <PriceLink p={b.retail} unit /> : 'Unavailable'}
                </div>
                {groups.map(([label, k]) => (
                  <div className="compare-info" key={k}>
                    <b>{label}</b>
                    <div>
                      {b[k].length
                        ? b[k].map((n) => (
                            <span key={n} className={shared(k, n) ? 'common' : ''}>
                              {cap(n)}{' '}
                            </span>
                          ))
                        : '–'}
                    </div>
                  </div>
                ))}
              </article>
            ))}
          </div>
        </div>
      )}
      <p className="sub">
        Bottle prices may refer to different sizes and strengths. Savings use both launch prices when
        available, otherwise both retail prices.
      </p>
    </>
  )
}

type Zone = { items: Bottle[]; count: number; near: number[] }
function Universe() {
  const [zone, choose] = useState(2)
  const { data, wait } = useData<Zone[]>('universe')
  const labels = [
    'Vanilla, brown sugar and warm desserts',
    'Jasmine blossoms and orange flowers',
    'Freshly squeezed oranges and lemon zest',
    'Mint leaves, herbs and fresh air',
    'Sandalwood, cedar and warm spices',
    'Clean cotton and soft powder',
    'Sweet peaches and juicy berries',
    'A fresh bouquet of roses',
  ]
  const swatches = [4, 0, 3, 1, 2, 7, 5, 0],
    pics = [74, 14, 80, 160, 33, 301, 117, 105]
  if (!data) return wait
  const current = data[zone]
  return (
    <>
      <PageTitle title="Scent universe">
        Explore eight scent families. Pick one to discover its perfumes and closest neighbors.
      </PageTitle>
      <div className="universe">
        <div className="wheel">
          <div className="orbit" />
          <div className="core">
            <i className="rosemark" aria-hidden="true" />
            <b>Explore</b>
          </div>
          {[2, 3, 4, 0, 6, 7, 1, 5].map((g, i) => (
            <button
              key={g}
              style={{
                left: 50 + 37 * Math.sin((i * Math.PI) / 4) + '%',
                top: 50 - 37 * Math.cos((i * Math.PI) / 4) + '%',
              }}
              onClick={() => choose(g)}
              className={g === zone ? 'selected' : ''}
            >
              <span style={{ background: scents[swatches[g]][2] }}>
                <img src={'https://fimgs.net/mdimg/sastojci/t.' + pics[g] + '.jpg'} alt="" />
              </span>
              {groups[g]}
            </button>
          ))}
        </div>
        <div className="zone" key={zone}>
          <div className="eyebrow">{current.count.toLocaleString()} perfumes</div>
          <h2>{groups[zone]}</h2>
          <p>{labels[zone]}.</p>
          <div className="samples">
            {current.items.slice(0, 3).map((b) => (
              <button key={b.id} onClick={() => openBottle(b)}>
                <span className="mini-img" style={{ background: tint(b) }}>
                  <Photo b={b} />
                </span>
                <b>{b.name}</b>
              </button>
            ))}
          </div>
          <button className="btn primary" onClick={() => go('catalogue?group=' + zone)}>
            Explore this family <ArrowRight size={16} />
          </button>
          <div className="filters tags">
            Nearby{' '}
            {current.near.map((g) => (
              <button key={g} onClick={() => choose(g)}>
                {groups[g]}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  )
}
export function ProfilePage({ view }: { view: string }) {
  return view === 'quiz' ? (
    <Quiz />
  ) : view === 'for-you' ? (
    <Picks />
  ) : view === 'vault' ? (
    <Vault />
  ) : view === 'universe' ? (
    <Universe />
  ) : (
    <Compare />
  )
}
