import { useEffect, useRef, useState, type ReactNode } from 'react'
import { Search, X, SlidersHorizontal, ArrowRight, ArrowLeft, ChevronRight } from 'lucide-react'
import {
  url,
  go,
  openBottle,
  Photo,
  Card,
  scents,
  useData,
  useApp,
  ShelfTabs,
  cap,
  type Bottle,
} from './core'
type Results = { items: Bottle[]; count: number; related: string[]; owned?: Bottle[] }
const conversational = (s: string) =>
  /\b(janaz\w*|jnaz\w*|fun+e?ra+l|taziyat|masjid|namaz|jumma\w*|convocation|graduation|interview|picnic|concert|safar|shaadi|shadi|walima|salgirah|ayadat|chye|chahye|lgau\w*|laga\w+|btao|batao|kya|kuch|mjy|mjhy|something for|going to|what should|what can i|i need|i'm looking)\b/i.test(
    s,
  ) ||
  /^(eid|eid ul fitr|travel|prayer|hospital|birthday|family gathering|formal event|outdoors|beach|home|everyday|intreview|flig[h]?t|cnvocation|funeral|gym|office|uni|university|wedding|dinner|work)$/i.test(
    s.trim(),
  ) ||
  /\b(gym+|work[ -]?out|working out|kasrat|warzish|cardio|jogging|rozana|roz marra|daily wear|everyday wear|k(?:e|y|ay)?\s*(?:lye|liye|liay|lyay|lie|ly)|chah?i?y[ea]|chahie|for exercise|for running|for the office|for the gym)\b/i.test(
    s,
  ) ||
  /\b(mujh\w*|chahiye|chaiye|liye|under|below|budget|recommend|perfume for|something|zyada|without|not too|ke lie|k liye|suggest|i want|for work|for summer|for uni\w*|for winter|for a wedding)\b|\$/i.test(
    s,
  )
export const houses = ['Lattafa Perfumes', 'Armaf', 'Afnan', 'French Avenue', 'J.']
export const seasons = ['Spring', 'Summer', 'Autumn', 'Winter']
export const genderLabel = (g: string) => (g === 'male' ? 'Men' : g === 'female' ? 'Women' : 'Unisex')
export const groups = [
  'Vanilla & sugar',
  'White flowers',
  'Bright citrus',
  'Green herbs',
  'Woods & spice',
  'Soft musk',
  'Juicy fruit',
  'Fresh roses',
]
export function Lookup({
  onSelect,
  placeholder = 'Search or describe a scent…',
  initial = '',
  large = false,
}: {
  onSelect?: (b: Bottle) => void
  placeholder?: string
  initial?: string
  large?: boolean
}) {
  const [q, set] = useState(initial),
    [open, show] = useState(false),
    [index, select] = useState(-1)
  useEffect(() => {
    set(initial)
  }, [initial])
  const box = useRef<HTMLDivElement>(null)
  const describe = !onSelect && (conversational(q) || q.length > 100)
  const { data, wait } = useData<Results>(
    open && q.trim() && !describe ? url('search', { q, limit: 6 }) : '',
    140,
  )
  const items = data?.items || []
  function pick(b?: Bottle) {
    if (b) (onSelect || openBottle)(b)
    else if (onSelect) {
      if (items[0]) onSelect(items[0])
      else return
    } else
      go(
        url(describe || (data?.count === 0 && q.trim().includes(' ')) ? 'ask' : 'catalogue', {
          q: q.trim(),
        }),
      )
    set('')
    show(false)
    select(-1)
    box.current?.querySelector('input')?.blur()
  }
  return (
    <div
      ref={box}
      className={'lookup' + (large ? ' large' : '')}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) show(false)
      }}
    >
      <form
        className="search"
        onSubmit={(e) => {
          e.preventDefault()
          pick(items[index])
        }}
      >
        <Search size={19} />
        <input
          aria-label={placeholder}
          maxLength={onSelect ? 100 : 240}
          autoComplete="off"
          placeholder={placeholder}
          value={q}
          onFocus={() => show(true)}
          onChange={(e) => {
            set(e.target.value)
            show(true)
            select(-1)
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              show(false)
              select(-1)
            }
            if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
              e.preventDefault()
              show(true)
              select((i) =>
                Math.min(items.length - 1, Math.max(-1, i + (e.key === 'ArrowDown' ? 1 : -1))),
              )
            }
          }}
        />
        {q && (
          <button
            className="icon"
            aria-label="Clear search"
            type="button"
            onClick={() => {
              set('')
              select(-1)
              box.current?.querySelector('input')?.focus()
            }}
          >
            <X size={17} />
          </button>
        )}
        {large && (
          <button className="circle" aria-label="Search" type="submit">
            <ArrowRight size={18} />
          </button>
        )}
      </form>
      {open && q.trim() && (
        <div className="menu results" onMouseDown={(e) => e.preventDefault()}>
          {!onSelect && (
            <button className="link describe-link" onClick={() => go(url('ask', { q: q.trim() }))}>
              Describe a scent · English or Roman Urdu <ArrowRight size={15} />
            </button>
          )}
          {describe ? null : !data ? (
            wait
          ) : !items.length ? (
            <p className="empty">No exact matches. Try a shorter name.</p>
          ) : (
            items.map((b, i) => (
              <button key={b.id} onClick={() => pick(b)} className={index === i ? 'selected' : ''}>
                <span className="tiny">
                  <Photo b={b} />
                </span>
                <span>
                  <b>{b.name}</b>
                  <small>
                    {b.brand} {b.year ? ' · ' + b.year : ''}
                  </small>
                </span>
                <ChevronRight size={16} />
              </button>
            ))
          )}
          {data && data.count > 0 && !onSelect && (
            <button className="link" onClick={() => pick()}>
              See all {data.count.toLocaleString()} results <ArrowRight size={15} />
            </button>
          )}
        </div>
      )}
    </div>
  )
}
export function Select({
  label,
  value = '',
  items,
  onChange,
}: {
  label: string
  value?: string
  items: string[]
  onChange: (v: string) => void
}) {
  return (
    <select
      className={value ? 'selected' : ''}
      aria-label={label}
      value={value}
      onChange={(e) => onChange(e.target.value)}
    >
      <option value="">{label}</option>
      {items.map((v) => (
        <option key={v} value={v}>
          {['male', 'female', 'unisex'].includes(v) ? genderLabel(v) : v}
        </option>
      ))}
    </select>
  )
}
export function PageTitle({
  title,
  children,
  action,
}: {
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <div className="page-title">
      <div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
      {action}
    </div>
  )
}
export function Catalogue({ args }: { args: Record<string, string> }) {
  const {
    q = '',
    family,
    house,
    season,
    gender,
    group,
    time,
    sort,
    note,
    avoid,
    strength,
    budget,
    lasting,
  } = args
  const page = Number(args.page || 0)
  const [advanced, toggle] = useState(
    !!(note || avoid || strength || time || budget || lasting || house),
  )
  const [search, setSearch] = useState(q)
  useEffect(() => {
    setSearch(q)
  }, [q])
  function update(key: string, v: string) {
    go(url('catalogue', { ...args, page: '', [key]: v }))
  }
  const { guest, profile } = useApp()
  const [vaultOnly, showVault] = useState(false)
  const revision = Object.values(profile).filter((entry) => entry.owned).length
  const { data, wait } = useData<Results>(
    url('search', { ...args, limit: 20, guest, revision }),
    0,
    false,
  )
  const matches = data?.owned || []
  const inVault = vaultOnly && !!matches.length
  const visible = inVault ? matches : data?.items || []
  const label = q
    ? 'Results for “' + q + '”'
    : group
      ? groups[Number(group)]
      : family
        ? family + ' perfumes'
        : note
          ? cap(note) + ' perfumes'
          : 'Perfume catalogue'
  const filters = Object.entries(args).filter(([k, v]) => k !== 'page' && v)
  return (
    <>
      <PageTitle title={label}>
        {data
          ? (inVault ? matches.length : data.count).toLocaleString('en-US') + ' perfumes'
          : 'Finding perfumes…'}
        {budget || sort === 'Price' ? ' with listed USD retail prices' : ''}
      </PageTitle>
      <div className="catalogue-bar">
        <div className="filters">
          <form
            className="search"
            onSubmit={(e) => {
              e.preventDefault()
              if (conversational(search)) go(url('ask', { q: search.trim() }))
              else update('q', search.trim())
            }}
          >
            <Search size={17} />
            <input
              aria-label="Search this catalogue"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search catalogue"
              maxLength={100}
            />
            <button className="icon" aria-label="Apply search">
              <ArrowRight size={16} />
            </button>
          </form>
          <Select
            label="Scent"
            value={family}
            items={scents.map((s) => s[0])}
            onChange={(v) => update('family', v)}
          />
          <Select label="Season" value={season} items={seasons} onChange={(v) => update('season', v)} />
          <Select
            label="For anyone"
            value={gender}
            items={['female', 'male', 'unisex']}
            onChange={(v) => update('gender', v)}
          />
          <button className={'btn ' + (advanced ? 'on' : '')} onClick={() => toggle(!advanced)}>
            <SlidersHorizontal size={16} /> Filters
          </button>
          <Select
            label="Most popular"
            value={sort}
            items={['Newest', 'Rating', 'Price']}
            onChange={(v) => update('sort', v)}
          />
        </div>
        {advanced && (
          <form
            key={location.hash}
            className="filters advanced"
            onSubmit={(e) => {
              e.preventDefault()
              go(
                url('catalogue', {
                  ...args,
                  page: '',
                  lasting: '',
                  ...Object.fromEntries(new FormData(e.currentTarget)),
                }),
              )
            }}
          >
            <input
              name="note"
              defaultValue={note}
              aria-label="Include note"
              placeholder="Include a note"
              list="notes"
            />
            <input
              name="avoid"
              defaultValue={avoid}
              aria-label="Avoid note"
              placeholder="Avoid a note"
              list="notes"
            />
            <datalist id="notes">
              {[
                'rose',
                'bergamot',
                'apple',
                'pineapple',
                'sandalwood',
                'mint',
                'amber',
                'vanilla',
                'lavender',
                'lemon',
                'musk',
                'jasmine',
                'cinnamon',
              ].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </datalist>
            <input
              name="budget"
              type="number"
              min="1"
              step=".01"
              defaultValue={budget}
              placeholder="Max USD"
              aria-label="Maximum retail USD"
            />
            <select name="house" aria-label="Alternative brands" defaultValue={house}>
              <option value="">All brands</option>
              {['Popular alternatives', ...houses].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select name="time" defaultValue={time} aria-label="Time">
              <option value="">Any time</option>
              <option>Day</option>
              <option>Night</option>
            </select>
            <select name="strength" defaultValue={strength} aria-label="Projection">
              <option value="">Any strength</option>
              <option>Soft</option>
              <option>Bold</option>
            </select>
            <label>
              <input type="checkbox" name="lasting" defaultChecked={!!lasting} value="true" />{' '}
              Long-lasting
            </label>
            <button className="btn primary">Apply</button>
          </form>
        )}
        {filters.length > 0 && (
          <div className="filters tags">
            {filters.map(([k, v]) => (
              <button key={k} onClick={() => update(k, '')}>
                {k === 'group'
                  ? groups[Number(v)]
                  : k === 'lasting'
                    ? 'Long-lasting'
                    : cap(k) + ' · ' + v}
                <X size={14} />
              </button>
            ))}
            <button className="link" onClick={() => go('catalogue')}>
              Clear all
            </button>
          </div>
        )}
      </div>
      {sort === 'Rating' && <p className="sub">Includes perfumes with at least 50 ratings.</p>}
      {data?.related.length ? (
        <div className="filters tags">
          Often paired with{' '}
          {data.related.map((v) => (
            <button key={v} onClick={() => update('note', v)}>
              {v}
            </button>
          ))}
        </div>
      ) : null}
      {!data ? (
        wait
      ) : visible.length ? (
        <>
          <ShelfTabs count={matches.length} active={inVault} onChange={showVault} />
          <div className="grid">
            {visible.map((b) => (
              <Card key={b.id} b={b} />
            ))}
          </div>
          {!inVault && (
            <div className="pager">
              <button
                className="circle"
                disabled={!page}
                onClick={() => update('page', String(page - 1))}
              >
                <ArrowLeft size={18} />
              </button>
              Page {page + 1} of {Math.ceil(data.count / 20).toLocaleString()}
              <button
                aria-label="Next page"
                className="circle"
                disabled={data.count <= (page + 1) * 20}
                onClick={() => update('page', String(page + 1))}
              >
                <ArrowRight size={18} />
              </button>
            </div>
          )}
        </>
      ) : (
        <div className="empty">
          No results with these filters. Try a different note or remove the budget.
          <button className="btn" onClick={() => go('catalogue')}>
            Browse all
          </button>
        </div>
      )}
    </>
  )
}
