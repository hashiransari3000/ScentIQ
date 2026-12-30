import { useState, type CSSProperties } from 'react'
import { ArrowLeft, ArrowRight, ArrowUpRight, Star, Check, ArrowLeftRight } from 'lucide-react'
import {
  useApp,
  Actions,
  tint,
  openBottle,
  Photo,
  Rail,
  ShelfTabs,
  Ring,
  Title,
  go,
  useData,
  money,
  bottleAmount,
  cap,
  url,
  type Bottle,
} from './core'
import { houses, Lookup, PageTitle, Select, genderLabel } from './browse'
export const wear = (b: Bottle) => {
  const entries = Object.entries(b.seasons).sort((a, c) => (c[1] || 0) - (a[1] || 0))
  const total = entries.reduce((s, v) => s + (v[1] || 0), 0)
  return total < 10
    ? 'Few votes'
    : cap(entries[0][0]) +
        (b.day && b.night && b.day !== b.night ? (b.day > b.night ? ' · Day' : ' · Night') : '')
}
export const duration = (b: Bottle) =>
  !b.longevity
    ? 'Unknown'
    : b.longevity < 2.5
      ? 'Short-lived'
      : b.longevity < 3.5
        ? 'Moderate'
        : 'Long-lasting'
export const strength = (b: Bottle) =>
  !b.sillage ? 'Unknown' : b.sillage < 2 ? 'Soft' : b.sillage < 2.5 ? 'Moderate' : 'Bold'
export function PriceLink({ p, unit = false }: { p: NonNullable<Bottle['retail']>; unit?: boolean }) {
  const volume = p.size.match(/^([0-9.]+) ml/)
  return (
    <>
      <a
        target="_blank"
        rel="noreferrer"
        className="source"
        href={p.source}
        title={[p.store, p.date].filter(Boolean).join(' · ') || 'View price source'}
      >
        {bottleAmount(p)} {p.size && '· ' + p.size} {p.date === '2023' && ' · 2023'}{' '}
        <ArrowUpRight size={13} />
      </a>
      {unit && volume && <span>{money(p.usd / Number(volume[1]))} per ml</span>}
    </>
  )
}
function Stats({ b }: { b: Bottle }) {
  return (
    <div className="facts">
      {[
        ['Best for', wear(b)],
        ['Lasts', duration(b)],
        ['Strength', strength(b)],
      ].map(([l, t]) => (
        <div key={l}>
          <small>{l}</small>
          <b>{t}</b>
        </div>
      ))}
    </div>
  )
}
function Notes({ b }: { b: Bottle }) {
  const parts =
    b.top.length || b.middle.length || b.base.length
      ? ([
          ['First spray', b.top],
          ['As it settles', b.middle],
          ['What lingers', b.base],
        ] as const)
      : ([['Scent notes', b.notes]] as const)
  return (
    <div className="notes">
      {parts.map(([title, notes]) =>
        notes.length ? (
          <div key={title}>
            <b>{title}</b>
            <div>
              {notes.map((n) => (
                <button key={n} title={'Explore ' + n} onClick={() => go(url('catalogue', { note: n }))}>
                  {cap(n)}
                </button>
              ))}
            </div>
          </div>
        ) : null,
      )}
      {!b.notes.length && <p className="sub">Notes haven’t been listed for this edition.</p>}
    </div>
  )
}
const disclosure =
  'Savings compare whole bottles in USD. Sizes and strengths may differ. Retail prices can change.'
const provenance = (kind?: string) => {
  if (kind === 'Editorial pick') return 'Dupejoy pick'
  if (kind === 'Dupe Archive') return 'Dupe Archive pick'
  return kind
}
function Offer({ base, b, reverse = false }: { base: Bottle; b: Bottle; reverse?: boolean }) {
  const { compare } = useApp()
  const d = b.deal
  return (
    <article className="offer">
      <button
        className="mini-img"
        aria-label={'Open ' + b.name}
        style={{ backgroundColor: tint(b) }}
        onClick={() => openBottle(b)}
      >
        <Photo b={b} />
      </button>
      <div className="offer-body">
        <button className="label" onClick={() => openBottle(b)}>
          <small>{b.brand}</small>
          <b>{b.name}</b>
        </button>
        <p className="why">{b.why}</p>
        <div className="offer-meta">
          <a className="source" target="_blank" rel="noreferrer" href={b.source}>
            {provenance(b.kind)} <ArrowUpRight size={13} />
          </a>
          <button className="link" onClick={() => (reverse ? compare(base, b) : compare(b, base))}>
            <ArrowLeftRight size={14} />
            Compare pair
          </button>
        </div>
      </div>
      <div className="sim">
        <Ring b={b} />
        {b.match != null && <small>similar</small>}
      </div>
      <div className="cost">
        {d ? (
          <>
            {reverse && <small>{base.name} is</small>}
            <strong className={d.saving > 0 ? 'saving' : ''}>
              {d.saving > 0
                ? d.saving + '% cheaper'
                : d.saving === 0
                  ? 'the same price'
                  : Math.abs(d.saving) + '% more expensive'}
            </strong>
            <div>
              {d.kind} USD · <PriceLink p={d.alternative} />
            </div>
            <small>
              vs. {reverse ? b.name : base.name} <PriceLink p={d.original} />
            </small>
          </>
        ) : (
          <>
            <b>{b.retail ? <PriceLink p={b.retail} /> : 'Price unavailable'}</b>
            <small>No verified saving</small>
          </>
        )}
      </div>
    </article>
  )
}
function Originals({ base, compact = false }: { base: Bottle; compact?: boolean }) {
  const { data, wait } = useData<Bottle[]>('originals/' + base.id)
  const [count, more] = useState(compact ? 2 : 5)
  if (compact && !data?.length) return null
  if (!data) return wait
  return (
    <section className="alt">
      <Title>{compact ? 'What does it smell like?' : 'Possible originals'}</Title>
      {data.length ? (
        <>
          <p className="explain">
            Guides and perfume fans suggest {base.name} as an alternative to these scents. Similarity
            doesn’t confirm what inspired it. {disclosure}
          </p>
          {data.slice(0, count).map((b) => (
            <Offer reverse base={base} b={b} key={b.id} />
          ))}
          {count < data.length && (
            <button
              className="btn more"
              onClick={() => (compact ? go('dupes?reverse=1&id=' + base.id) : more(count + 10))}
            >
              {compact ? 'See all possible originals' : 'Show more'} ({data.length - count} more)
            </button>
          )}
        </>
      ) : (
        <div className="empty">
          No original has been linked to this edition yet.{' '}
          <button className="link" onClick={() => openBottle(base)}>
            View perfume details <ArrowRight size={16} />
          </button>
        </div>
      )}
    </section>
  )
}

function ReverseExamples() {
  const { data, wait } = useData<Bottle[]>('collection?ids=34696,72821,65414,94713,41898')
  return (
    <section>
      <Title>Start with a popular dupe</Title>
      {data ? (
        <div className="examples">
          {data.map((b) => (
            <button key={b.id} className="label" onClick={() => go('dupes?reverse=1&id=' + b.id)}>
              <span className="mini-img" style={{ backgroundColor: tint(b) }}>
                <Photo b={b} />
              </span>
              <small>{b.brand}</small>
              <b>{b.name}</b>
            </button>
          ))}
        </div>
      ) : (
        wait
      )}
    </section>
  )
}

export function Alternatives({
  base,
  limit = '',
  brand = '',
}: {
  base: Bottle
  limit?: string
  brand?: string
}) {
  const { data, wait } = useData<Bottle[]>('alternatives/' + base.id)
  const [budget, setBudget] = useState(limit)
  const [house, pick] = useState(brand)
  const [count, more] = useState(6)
  const rows = data?.filter(
    (b) =>
      (!budget || (b.retail && b.retail.usd <= Number(budget))) &&
      (!house || house === b.brand || (house === 'J.' && b.brand === 'Junaid Jamshed')),
  )
  return (
    <section className="alt" id="alternatives">
      <Title>Dupes & alternatives</Title>
      <p className="explain">
        Suggested alternatives to {base.name}. The circles estimate scent similarity. {disclosure}
      </p>
      <div className="filters">
        <input
          aria-label="Maximum dupe price USD"
          type="number"
          min="1"
          placeholder="Max USD"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
        />
        <Select
          label="All brands"
          items={[...new Set((data || []).map((b) => (b.brand === 'Junaid Jamshed' ? 'J.' : b.brand)))]}
          value={house}
          onChange={pick}
        />
      </div>
      {!rows ? (
        wait
      ) : !rows.length ? (
        <div className="empty">
          {data?.length ? (
            <>
              No matches with verified prices for these filters.
              <button
                className="link"
                onClick={() => {
                  pick('')
                  setBudget('')
                }}
              >
                Remove filters
              </button>
            </>
          ) : (
            <>No published alternatives for this edition. Try exploring similar scents.</>
          )}
        </div>
      ) : (
        <div>
          {rows.slice(0, count).map((b) => (
            <Offer key={b.id} base={base} b={b} />
          ))}
          {rows.length > count && (
            <button className="btn more" onClick={() => more(count + 12)}>
              Show more alternatives ({rows.length - count} left)
            </button>
          )}
        </div>
      )}
    </section>
  )
}
function Similar({ b }: { b: Bottle }) {
  const { profile } = useApp()
  const [vaultOnly, showVault] = useState(false)
  const [keep, pin] = useState<string[]>([]),
    [tweak, change] = useState(''),
    [advanced, toggle] = useState(false),
    [budget, set] = useState('')
  const { data, wait } = useData<Bottle[]>(
    url('similar/' + b.id, { keep: keep.join(','), tweak, budget }),
    budget ? 220 : 0,
  )
  const matches = data?.filter((item) => profile[item.id]?.owned) || []
  const inVault = vaultOnly && !!matches.length
  return (
    <section id="similar">
      <Title
        action={
          <button className="link" onClick={() => toggle(!advanced)}>
            {advanced ? 'Close' : 'Fine-tune'} <ArrowRight size={16} />
          </button>
        }
      >
        Similar perfumes
      </Title>
      <p className="explain">Each circle shows how closely the listed scents match {b.name}.</p>
      {advanced && (
        <div className="tune">
          <b>Which notes should stay?</b>
          <div className="filters tags">
            {b.notes.map((n) => (
              <button
                key={n}
                className={keep.includes(n) ? 'active' : ''}
                onClick={() => pin(keep.includes(n) ? keep.filter((x) => x !== n) : [...keep, n])}
              >
                {keep.includes(n) && <Check size={14} />}
                {cap(n)}
              </button>
            ))}
          </div>
          <div className="filters">
            <Select
              label="Any variation"
              items={['More citrus', 'Less sweet', 'Less smoky', ...(b.retail ? ['Cheaper'] : [])]}
              onChange={change}
              value={tweak}
            />
            <input
              type="number"
              min="1"
              value={budget}
              onChange={(e) => set(e.target.value)}
              placeholder="Max retail USD"
              aria-label="Max retail USD"
            />
            <button
              className="link"
              onClick={() => {
                pin([])
                set('')
                change('')
              }}
            >
              Reset
            </button>
          </div>
        </div>
      )}
      {(keep.length > 0 || tweak || budget) && (
        <p className="sub">
          {[keep.length ? 'Keeping ' + keep.join(', ') : '', tweak, budget ? 'Up to $' + budget : '']
            .filter(Boolean)
            .join(' · ')}
        </p>
      )}
      {!data ? (
        wait
      ) : data.length ? (
        <>
          <ShelfTabs count={matches.length} active={inVault} onChange={showVault} all="All similar" />
          <Rail key={String(inVault)} title="" items={inVault ? matches : data} />
        </>
      ) : (
        <p className="empty">No close matches. Remove a pinned note or relax the price limit.</p>
      )}
    </section>
  )
}
export function Perfume({ id }: { id: string }) {
  const { data: b, wait } = useData<Bottle>('item/' + id)
  if (!b) return wait
  const jump = (part: string) =>
    document.getElementById(part)?.scrollIntoView({
      behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  return (
    <>
      <button
        className="link back"
        onClick={() => (history.state?.scent ? history.back() : go('catalogue'))}
      >
        <ArrowLeft size={17} /> Back
      </button>
      <div className="detail">
        <div className="art showcase" style={{ '--tone': tint(b) } as CSSProperties}>
          <Photo key={id} b={b} />
        </div>
        <div className="description">
          <div className="eyebrow">
            {b.brand} · {genderLabel(b.gender)} {b.year && ' · ' + b.year}
          </div>
          <h1>{b.name}</h1>
          <div className="ratings">
            {b.rating != null && (
              <>
                <Star size={17} fill="#ffb33c" color="#ffb33c" /> <b>{b.rating.toFixed(2)}</b>
                <a className="source" href={b.url} target="_blank" rel="noreferrer">
                  {b.votes.toLocaleString()} ratings <ArrowUpRight size={13} />
                </a>
              </>
            )}
            {b.launch && (
              <span>
                Launch USD <PriceLink p={b.launch} />
              </span>
            )}
            {b.retail && (
              <span>
                Retail USD <PriceLink p={b.retail} />
              </span>
            )}
          </div>
          <div className="filters tags">
            {b.accords.slice(0, 5).map((s) => (
              <button key={s} onClick={() => go(url('catalogue', { family: s }))}>
                {cap(s)}
              </button>
            ))}
          </div>
          <Stats b={b} />
          <Notes b={b} />
          <Actions b={b} />
          <div className="buttons shortcuts">
            {b.available && (
              <button className="link" onClick={() => jump('similar')}>
                See similar scents ↓
              </button>
            )}
            <button className="link" onClick={() => jump('alternatives')}>
              Find dupes ↓
            </button>
          </div>
        </div>
      </div>
      {b.available ? (
        <Similar b={b} />
      ) : (
        <p className="empty">
          We need more scent details to estimate similarity. You can still save this bottle.
        </p>
      )}
      <Originals base={b} compact />
      <Alternatives base={b} />
    </>
  )
}
export function Dupes({ args }: { args: Record<string, string> }) {
  const reverse = args.reverse === '1'
  const pickBottle = (id: string | number) => go(url('dupes', { reverse: reverse ? 1 : undefined, id }))
  const [house, pick] = useState(''),
    [budget, set] = useState(''),
    [mode, choose] = useState('savings'),
    [page, changePage] = useState(0)
  const limit = 12
  const showPage = (target: number) => {
    changePage(target)
    document.getElementById('swaps')?.scrollIntoView({ block: 'start' })
  }
  const active = useData<Bottle>(args.id ? 'item/' + args.id : '')
  const { data, wait } = useData<{
    items: { original: Bottle; alternative: Bottle }[]
    counts: Record<string, number>
    total: number
    all: number
  }>(args.id || reverse ? '' : url('dupes', { house, budget, mode, page, limit }), budget ? 200 : 0)
  return (
    <>
      <PageTitle title={reverse ? 'Reverse dupe finder' : 'Find a dupe'}>
        {reverse
          ? 'Start with a dupe to see which originals it resembles.'
          : 'Start with a perfume you love. See what smells similar and what you could save.'}
      </PageTitle>
      <div className="dupe-direction" role="group" aria-label="Search direction">
        <button aria-pressed={!reverse} onClick={() => go('dupes')}>
          Find a dupe
        </button>
        <button aria-pressed={reverse} onClick={() => go('dupes?reverse=1')}>
          Find the original
        </button>
      </div>
      <div className="finder">
        <Lookup
          key={String(reverse)}
          large
          placeholder={
            reverse ? 'Search for a dupe, like Lattafa Asad' : 'Search for the original perfume'
          }
          onSelect={(b) => pickBottle(b.id)}
        />
        {!reverse && (
          <div className="filters tags">
            Try{' '}
            {[
              [9828, 'Aventus'],
              [68415, 'Sauvage Elixir'],
              [84109, 'Althaïr'],
              [30947, 'Ultra Male'],
            ].map(([id, label]) => (
              <button key={id} onClick={() => go('dupes?id=' + id)}>
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      {args.id ? (
        active.data ? (
          <>
            <div className="selected-item">
              <span className="tiny">
                <Photo b={active.data} />
              </span>
              <button onClick={() => openBottle(active.data!)}>
                {active.data.brand} · {active.data.name} ↗
              </button>
              <button className="link" onClick={() => go(reverse ? 'dupes?reverse=1' : 'dupes')}>
                Change
              </button>
            </div>
            {reverse ? (
              <Originals base={active.data} key={args.id} />
            ) : (
              <Alternatives base={active.data} key={args.id} />
            )}
            <button className="btn" onClick={() => openBottle(active.data!)}>
              Explore {active.data.name} <ArrowRight size={16} />
            </button>
          </>
        ) : (
          active.wait
        )
      ) : reverse ? (
        <ReverseExamples />
      ) : (
        <section id="swaps">
          <Title>Popular swaps</Title>
          <div className="swap-filters">
            <div className="brand-tabs" aria-label="Alternative brand">
              {['', ...houses].map((h) => (
                <button
                  key={h}
                  aria-pressed={h === house}
                  onClick={() => {
                    pick(h)
                    changePage(0)
                  }}
                >
                  {h === 'Lattafa Perfumes' ? 'Lattafa' : h || 'All brands'}
                  <span>{data ? (h ? data.counts[h] || 0 : data.all).toLocaleString() : '…'}</span>
                </button>
              ))}
            </div>
            <div className="filters">
              <select
                aria-label="Which alternatives to show"
                value={mode}
                onChange={(e) => {
                  choose(e.target.value)
                  changePage(0)
                }}
              >
                <option value="savings">With savings</option>
                <option value="published">Dupe guides only</option>
                <option value="all">All suggestions</option>
              </select>
              <input
                aria-label="Maximum price USD"
                placeholder="Max USD"
                type="number"
                min="1"
                value={budget}
                onChange={(e) => {
                  set(e.target.value)
                  changePage(0)
                }}
              />
            </div>
          </div>
          <p className="explain">
            {mode === 'published'
              ? 'Picks from Dupe Archive and Dupejoy. '
              : 'Includes community suggestions. '}
            {disclosure}
          </p>
          {!data ? (
            wait
          ) : !data.total ? (
            <div className="empty">
              No pairs for this selection. Try another brand or search by perfume.
              <button
                className="link"
                onClick={() => {
                  set('')
                  pick('')
                  choose('savings')
                  changePage(0)
                }}
              >
                Clear filters
              </button>
            </div>
          ) : (
            <>
              <div className="swaps">
                {data.items.map(({ original: o, alternative: b }) => (
                  <article className="swap" key={o.id + '-' + b.id}>
                    <div className="pair-art">
                      {[o, b].map((p) => (
                        <button
                          key={p.id}
                          style={{ backgroundColor: tint(p) }}
                          onClick={() => openBottle(p)}
                        >
                          <Photo b={p} />
                        </button>
                      ))}
                      <Ring b={b} />
                    </div>
                    <div className="swap-title">
                      <button onClick={() => openBottle(o)}>
                        <small>{o.brand}</small>
                        <b>{o.name}</b>
                        <BottlePrice price={b.deal?.original || o.retail} />
                      </button>
                      <ArrowRight size={16} />
                      <button onClick={() => openBottle(b)}>
                        <small>{b.brand}</small>
                        <b>{b.name}</b>
                        <BottlePrice price={b.deal?.alternative || b.retail} />
                      </button>
                    </div>
                    <div className="price-line">
                      <a href={b.source} className="source" target="_blank" rel="noreferrer">
                        {provenance(b.kind)} <ArrowUpRight size={12} />
                      </a>
                      <button onClick={() => go('dupes?id=' + o.id)}>
                        {b.deal ? (
                          <>
                            <strong className={b.deal.saving > 0 ? 'saving' : ''}>
                              {b.deal.saving > 0
                                ? b.deal.saving + '% cheaper'
                                : b.deal.saving < 0
                                  ? Math.abs(b.deal.saving) + '% more'
                                  : 'Same price'}
                            </strong>
                            <small>{b.deal.kind} USD</small>
                          </>
                        ) : (
                          'See alternatives →'
                        )}
                      </button>
                    </div>
                  </article>
                ))}
              </div>
              {data.total > limit && (
                <div className="swap-pages">
                  <button className="btn" disabled={!page} onClick={() => showPage(page - 1)}>
                    Previous
                  </button>
                  <span>
                    {page * limit + 1}–{page * limit + data.items.length} of{' '}
                    {data.total.toLocaleString()}
                  </span>
                  <button
                    className="btn"
                    disabled={(page + 1) * limit >= data.total}
                    onClick={() => showPage(page + 1)}
                  >
                    Next <ArrowRight size={16} />
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      )}
    </>
  )
}

function BottlePrice({ price }: { price: Bottle['retail'] }) {
  return (
    <span className="swap-price">
      {price
        ? [bottleAmount(price), price.size, price.date === '2023' ? '2023' : '']
            .filter(Boolean)
            .join(' · ')
        : 'Price unavailable'}
    </span>
  )
}
