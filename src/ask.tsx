import { useState } from 'react'
import { ArrowRight, Languages, Search, X } from 'lucide-react'
import { Card, ShelfTabs, cap, go, money, url, useApp, useData, type Bottle } from './core'

type Filters = Record<string, string | number | boolean | string[]>
type Result = {
  filters: Filters
  items: Bottle[]
  owned?: Bottle[]
  warning?: string
  direct?: boolean
}
const examples = [
  'Kal interview hai, halka sa perfume 50 dollar tak',
  'Something for work and the gym under $45',
  'Eid pe lagana hai, oud nahi chahiye',
  'A summer wedding, floral without vanilla',
  'Garmiyon ke liye fresh perfume, sweet na ho',
]
const occasions = [
  'Everyday',
  'Work',
  'University',
  'Wedding',
  'Gym',
  'Evening out',
  'Interview',
  'Eid',
  'Prayer',
  'Family gathering',
  'Birthday',
  'Graduation',
  'Home',
  'Outdoors',
  'Beach',
  'Travel',
  'Formal event',
  'Concert',
  'Funeral',
  'Hospital',
]
function heading(place: Filters[string]) {
  if (Array.isArray(place))
    return 'For ' + place.map((p) => (p === 'Eid' ? p : p.toLowerCase())).join(' & ')
  if (place === 'Funeral') return 'For a funeral'
  if (place === 'Hospital') return 'For a hospital visit'
  if (place === 'Prayer') return 'For prayer'
  if (place === 'Home') return 'For quiet time at home'
  if (place === 'Outdoors') return 'For a day outdoors'
  if (place === 'Evening out') return 'For an evening out'
  return place ? place + ' picks' : 'Your preferences'
}
function explanation(filters: Filters) {
  const { occasion, strength, taste } = filters
  if (Array.isArray(occasion)) return 'We balanced your occasions to find scents that work across them.'
  if (occasion === 'Funeral')
    return strength
      ? 'Going fragrance-free is also an option.'
      : 'We picked quiet scents that stay close to the skin. Going fragrance-free is also an option.'
  if (occasion === 'Hospital')
    return 'Check the hospital’s fragrance policy first. If scents are discouraged, skip perfume.'
  if (occasion === 'Gym' && !taste && !strength)
    return 'We focused on fresh, citrusy scents that stay close to the skin.'
  if (occasion === 'Travel' || occasion === 'Interview' || occasion === 'Prayer')
    return strength ? '' : 'We favored subtle scents that feel comfortable in shared spaces.'
  if (occasion === 'Everyday' && !strength) return 'We favored balanced scents for daytime wear.'
  if (occasion === 'Graduation' || occasion === 'Eid')
    return 'We favored daytime scents that last through the celebrations.'
  if (Array.isArray(taste)) return 'These picks match at least one of your scent styles.'
  return ''
}
function label(k: string, v: string, filters: Filters) {
  if (k === 'gender') return v === 'male' ? 'Men’s' : v === 'female' ? 'Women’s' : 'Unisex'
  if (k === 'budget')
    return (
      (filters.min_budget
        ? money(Number(filters.min_budget)) + ' – '
        : filters.strict
          ? 'Under '
          : 'Up to ') + money(Number(v))
    )
  if (k === 'avoid' || k === 'omit') return 'Avoid ' + v.toLowerCase()
  if (k === 'lasting') return 'Long-lasting'
  return cap(v)
}

export function Ask({ args }: { args: Record<string, string> }) {
  const { q = '', drop = '' } = args
  const [text, edit] = useState(q)
  const { guest, profile, ready } = useApp()
  const [vaultOnly, showVault] = useState(false)
  const count = Object.values(profile).filter((v) => v.owned).length
  const { data, wait } = useData<Result>(
    q && ready ? url('ask', { q, drop, guest, revision: count }) : '',
    0,
    false,
  )
  const matches = data?.owned || []
  const inVault = !!matches.length && (vaultOnly || !data?.items.length)
  const visible = inVault ? matches : data?.items || []
  const submit = (value: string) => go(url('ask', { q: value.trim() }))
  const filters = data?.filters || {}
  const tags = Object.entries(filters).flatMap(([k, v]) =>
    k === 'strict' || k === 'min_budget'
      ? []
      : (Array.isArray(v) ? v : [v]).map((item) => ({
          key: Array.isArray(v) ? k + ':' + item : k,
          name: label(k, String(item), filters),
        })),
  )
  return (
    <>
      <div className="ask-panel">
        <div className="ask-language">
          <Languages size={19} /> English + Roman Urdu
        </div>
        <h1>Describe a scent</h1>
        <p>Tell us what you like, where you’ll wear it or how much you’d like to spend.</p>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            submit(text)
          }}
        >
          <textarea
            aria-label="Describe a scent"
            maxLength={240}
            rows={2}
            placeholder="Mujhe garmiyon ke liye fresh perfume chahiye…"
            value={text}
            onChange={(e) => edit(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault()
                if (text.trim()) submit(text)
              }
            }}
          />
          <div>
            <small>Prices in USD</small>
            <button className="btn primary" disabled={!text.trim()}>
              <Search size={17} />
              Find perfumes
            </button>
          </div>
        </form>
      </div>
      {q &&
        (!data ? (
          wait
        ) : (
          <div className="ask-results" aria-live="polite">
            {tags.length > 0 && (
              <>
                <h2>{heading(filters.occasion)}</h2>
                <div className="choice-row">
                  {tags.map((t) => (
                    <button
                      key={t.key}
                      aria-label={'Remove ' + t.name}
                      onClick={() =>
                        go(
                          url('ask', {
                            q,
                            drop: [drop, t.key].filter(Boolean).join(','),
                          }),
                        )
                      }
                    >
                      {t.name}
                      <X size={15} />
                    </button>
                  ))}
                  {drop && <button onClick={() => submit(q)}>Reset</button>}
                </div>
                <p>
                  {explanation(filters)} Tap a preference to remove it.{' '}
                  {filters.budget ? 'Only bottles with listed USD retail prices are shown.' : ''}
                </p>
              </>
            )}
            <ShelfTabs
              count={matches.length}
              active={inVault}
              onChange={showVault}
              all={data.items.length ? 'New picks' : ''}
            />
            {visible.length ? (
              <div className="grid">
                {visible.map((b) => (
                  <Card key={b.id} b={b} extra />
                ))}
              </div>
            ) : (
              <div className="empty">
                {data.warning ||
                  (tags.length
                    ? 'No perfumes fit every choice. Remove a preference to broaden your search.'
                    : drop
                      ? 'All preferences removed.'
                      : 'Where will you wear it?')}
                {!drop && !tags.length && !data.warning && (
                  <div className="choice-row ask-occasions">
                    {occasions.map((occasion) => (
                      <button
                        key={occasion}
                        onClick={() => submit('Perfume for ' + occasion.toLowerCase())}
                      >
                        {occasion}
                      </button>
                    ))}
                  </div>
                )}
                {drop && !tags.length && (
                  <button className="link" onClick={() => submit(q)}>
                    Reset
                  </button>
                )}
                {!drop && !tags.length && !data.warning && (
                  <button className="link" onClick={() => go(url('catalogue', { q: q.slice(0, 100) }))}>
                    Search the catalogue <ArrowRight size={15} />
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      <section className="try-queries">
        <h2>Try asking</h2>
        {examples.map((s) => (
          <button key={s} onClick={() => submit(s)}>
            {s}
            <ArrowRight size={17} />
          </button>
        ))}
      </section>
    </>
  )
}
