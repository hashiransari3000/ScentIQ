import { useState, useRef, useEffect, type FormEvent } from 'react'
import {
  ArrowRight,
  ArrowUpRight,
  CloudSun,
  Gift,
  Flower2,
  TreePine,
  Flame,
  Sun,
  MapPin,
  X,
  Wallet,
  ChevronDown,
  Wind,
  Compass,
  Languages,
  GalleryHorizontalEnd,
  PartyPopper,
  Check,
} from 'lucide-react'
import { go, openBottle, Photo, tint, useApp, useData, money, url, type Bottle } from './core'
import { Lookup, PageTitle } from './browse'
import { PriceLink } from './perfume'

const occasions = ['Any', 'University', 'Work', 'Evening out', 'Wedding']
const conditions = ['Any', 'Hot', 'Mild', 'Cool', 'Cold']
const styles = [
  ['Easygoing', 'Fresh & citrusy', Wind],
  ['Romantic', 'Floral & sweet', Flower2],
  ['Outdoorsy', 'Woody & herbal', TreePine],
  ['Bold', 'Spicy & woody', Flame],
  ['Playful', 'Fruity & sweet', PartyPopper],
  ['Any', 'All scents', Compass],
] as const
const genders: Record<string, string> = {
  '': 'Any style',
  female: 'Women’s',
  male: 'Men’s',
  unisex: 'Unisex',
}

function DailyLink() {
  return (
    <a href="#today" className="tool-link daily-link">
      <span className="tool-icon">
        <CloudSun strokeWidth={2} />
      </span>
      <span>
        <b>What should I wear today?</b>
        <small>Pick a scent from my vault</small>
      </span>
      <ArrowUpRight size={19} />
    </a>
  )
}

export function Shortcuts() {
  return (
    <div className="tool-links explore-links">
      <a className="tool-link swipe-link" href="#swipe">
        <span className="tool-icon">
          <GalleryHorizontalEnd />
        </span>
        <span>
          <b>Scent Swipe</b>
          <small>Find your scent personality</small>
        </span>
        <ArrowUpRight size={19} />
      </a>
      <a className="tool-link ask-link" href="#ask">
        <span className="tool-icon">
          <Languages />
        </span>
        <span>
          <b>Describe a scent</b>
          <small>English or Roman Urdu</small>
        </span>
        <ArrowUpRight size={19} />
      </a>
      <DailyLink />
      <a href="#gifts" className="tool-link gift-link">
        <span className="tool-icon">
          <Gift strokeWidth={2} />
        </span>
        <span>
          <b>Gift finder</b>
          <small>Find a perfume for someone special</small>
        </span>
        <ArrowUpRight size={19} />
      </a>
    </div>
  )
}

function Choices({
  label,
  items,
  selected,
  pick,
  labels = {},
}: {
  label: string
  items: string[]
  selected: string
  pick: (s: string) => void
  labels?: Record<string, string>
}) {
  return (
    <div className="choice-row" role="group" aria-label={label}>
      {items.map((s) => (
        <button key={s} type="button" aria-pressed={selected === s} onClick={() => pick(s)}>
          {labels[s] || s}
        </button>
      ))}
    </div>
  )
}

type Collection = {
  total: number | null
  owned: number
  priced: number
  items: Pick<Bottle, 'id' | 'name' | 'brand' | 'retail'>[]
}
export function VaultSummary() {
  const { guest, profile } = useApp()
  const ids = Object.keys(profile).filter((id) => profile[Number(id)].owned)
  const { data, wait } = useData<Collection>('value/' + guest + '#' + ids.join(','), 0, false)
  const [open, toggle] = useState(false)
  return (
    <>
      <div className="tool-links vault-summary">
        {data ? (
          <button
            className="tool-link value-link"
            onClick={() => toggle(!open)}
            aria-expanded={open}
            aria-controls="value-details"
          >
            <span className="tool-icon">
              <Wallet />
            </span>
            <span>
              <small>Collection value · USD retail</small>
              <b>
                {data.total == null
                  ? data.owned
                    ? 'No prices yet'
                    : 'No bottles yet'
                  : '≈ ' + money(data.total)}
              </b>
              <small>
                {data.owned
                  ? data.priced +
                    ' of ' +
                    data.owned +
                    ' priced' +
                    (data.priced < data.owned ? ' · ' + (data.owned - data.priced) + ' missing' : '')
                  : 'Add your first bottle to get an estimate'}
              </small>
            </span>
            <ChevronDown size={19} />
          </button>
        ) : (
          wait
        )}
        <DailyLink />
      </div>
      {data && (
        <div id="value-details" hidden={!open} className="value-details">
          <b>How we estimate your collection</b>
          <p>
            We add one listed bottle per owned perfume. Sizes vary and some listings show starting
            prices. Missing prices are left out. Your purchase and resale prices may differ.
          </p>
          {data.items.map((b) => (
            <div key={b.id}>
              <button onClick={() => go('perfume/' + b.id)}>
                {b.brand} · {b.name}
              </button>
              {b.retail ? <PriceLink p={b.retail} /> : <small>Price unavailable</small>}
            </div>
          ))}
        </div>
      )}
    </>
  )
}

type Forecast = { city: string; celsius: number; night: boolean; weather: string }
type Daily = { owned: number; items: Bottle[] }
export function Today() {
  const { guest, profile } = useApp()
  const [occasion, select] = useState('Any')
  const [weather, setWeather] = useState('Any')
  const [city, input] = useState('')
  const [forecast, show] = useState<Forecast>()
  const [busy, loading] = useState(false)
  const [message, alert] = useState('')
  const request = useRef<AbortController | null>(null)
  useEffect(() => () => request.current?.abort(), [])
  function manual(value: string) {
    request.current?.abort()
    loading(false)
    alert('')
    show(undefined)
    setWeather(value)
  }
  async function lookup(e: FormEvent) {
    e.preventDefault()
    manual('Any')
    const controller = new AbortController()
    request.current = controller
    loading(true)
    try {
      const get = async (url: string) => {
        const r = await fetch(url, {
          signal: controller.signal,
          credentials: 'omit',
          referrerPolicy: 'no-referrer',
        })
        if (!r.ok) throw Error('Weather service unavailable')
        return r.json()
      }
      const { results } = await get(
        'https://geocoding-api.open-meteo.com/v1/search?count=1&name=' + encodeURIComponent(city.trim()),
      )
      const place = results?.[0]
      if (!place) {
        alert('City not found. Try a different spelling or pick the weather below.')
        return
      }
      const { current } = await get(
        'https://api.open-meteo.com/v1/forecast?current=temperature_2m,is_day&latitude=' +
          place.latitude +
          '&longitude=' +
          place.longitude,
      )
      const t = Math.round(current.temperature_2m)
      const next: Forecast = {
        city: [place.name, place.country_code].filter(Boolean).join(', '),
        celsius: t,
        night: current.is_day === 0,
        weather: t >= 27 ? 'Hot' : t >= 20 ? 'Mild' : t >= 12 ? 'Cool' : 'Cold',
      }
      if (controller.signal.aborted) return
      show(next)
      setWeather(next.weather)
    } catch {
      if (!controller.signal.aborted) alert('Weather unavailable. Choose how it feels outside.')
    } finally {
      if (!controller.signal.aborted) loading(false)
    }
  }
  const { data, wait } = useData<Daily>(
    url('today/' + guest, { weather, occasion, night: forecast?.night }) + '#' + JSON.stringify(profile),
    0,
    false,
  )
  const best = data?.items[0]
  return (
    <>
      <PageTitle title="What should I wear today?">
        A pick from your own bottles. We’ll skip anything you dislike.
      </PageTitle>
      {data && !best ? (
        <div className="daily-empty">
          <div className="tool-icon">
            <Sun />
          </div>
          <h2>{data.owned ? 'Every bottle is marked Dislike' : 'What’s on your shelf?'}</h2>
          <p>
            {data.owned
              ? 'Add another perfume or update your ratings to get a pick.'
              : 'In My vault, search for a perfume you own. Then come back for a daily pick.'}
          </p>
          <button className="btn primary" onClick={() => go('vault')}>
            Open my vault <ArrowRight size={16} />
          </button>
        </div>
      ) : (
        <div className="day-layout">
          <div className="planner day-planner">
            <h3>Where are you going?</h3>
            <Choices
              label="Where are you going?"
              items={occasions}
              selected={occasion}
              pick={select}
              labels={{ Any: 'Everyday' }}
            />
            <h3>How does it feel outside?</h3>
            <Choices
              label="Weather"
              items={conditions}
              selected={weather}
              pick={manual}
              labels={{ Any: 'Skip' }}
            />
            <form className="weather-check" onSubmit={lookup}>
              <label>
                <MapPin size={17} />
                <input
                  required
                  minLength={2}
                  maxLength={80}
                  value={city}
                  placeholder="Or enter a city"
                  aria-label="City"
                  onChange={(e) => {
                    if (forecast || message) manual('Any')
                    input(e.target.value)
                  }}
                  readOnly={busy}
                />
              </label>
              <button className="btn" disabled={busy || city.trim().length < 2}>
                {busy ? 'Checking…' : 'Check weather'}
              </button>
            </form>
            <div role="status" className="forecast">
              {forecast && (
                <b>
                  {forecast.city} · {forecast.celsius}°C · {forecast.night ? 'Night' : 'Day'}
                </b>
              )}
              {message && <b>{message}</b>}
              <small>
                City lookup by{' '}
                <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">
                  Open-Meteo
                </a>{' '}
                and{' '}
                <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
                  GeoNames
                </a>
              </small>
            </div>
          </div>
          <div aria-live="polite" className="today-results">
            {best ? (
              <article className="today-best" key={best.id} style={{ backgroundColor: tint(best) }}>
                <button className="mini-img" onClick={() => openBottle(best)}>
                  <Photo b={best} />
                </button>
                <div>
                  <span className="daily-stamp">
                    <Sun size={15} /> Today’s pick
                  </span>
                  <small className="eyebrow">{best.brand}</small>
                  <h2>{best.name}</h2>
                  <p>{best.why}</p>
                  <button className="link" onClick={() => openBottle(best)}>
                    View perfume <ArrowRight size={16} />
                  </button>
                </div>
              </article>
            ) : (
              wait
            )}
            {data && data.items.length > 1 && (
              <div className="daily-others">
                {data.items.slice(1).map((b) => (
                  <button key={b.id} onClick={() => openBottle(b)}>
                    <span className="mini-img" style={{ backgroundColor: tint(b) }}>
                      <Photo b={b} />
                    </span>
                    <span>
                      <b>{b.name}</b>
                      <small>{b.why}</small>
                    </span>
                    <ArrowUpRight size={16} />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  )
}

type GiftBottle = Bottle & { traits: string[] }
export function GiftFinder({ args }: { args: Record<string, string> }) {
  const [style, pick] = useState(args.style || 'Any')
  const [occasion, select] = useState(args.occasion || 'Any')
  const [gender, change] = useState(args.gender || '')
  const [budget, set] = useState(args.budget || '')
  const [favorite, choose] = useState(args.favorite || '')
  const [message, alert] = useState('')
  const selected = useData<Bottle>(favorite ? 'item/' + favorite : '')
  const filters = { style, occasion, gender, budget, favorite }
  const results = args.show === '1'
  const { data, wait } = useData<GiftBottle[]>(results ? url('gifts', filters) : '')
  const title = results ? 'Gift ideas' : 'Gift finder'
  const subtitle = results
    ? [
        style === 'Any' ? 'Any personality' : style,
        occasion === 'Any' ? 'Any occasion' : occasion,
        genders[gender],
        budget ? 'Up to ' + money(Number(budget)) : 'Any budget',
        selected.data?.name,
      ]
        .filter(Boolean)
        .join(' · ')
    : 'Tell us a little about them. Your own recommendations won’t change.'
  return (
    <>
      <PageTitle
        title={title}
        action={
          results ? (
            <button className="btn" onClick={() => go(url('gifts', filters))}>
              Edit choices
            </button>
          ) : undefined
        }
      >
        {subtitle}
      </PageTitle>
      {results ? (
        !data ? (
          wait
        ) : !data.length ? (
          <div className="empty">
            No matches for these choices. Try a broader style or a higher budget.{' '}
            <button onClick={() => go('gifts')} className="link">
              Start over
            </button>
          </div>
        ) : (
          <>
            <p className="explain">
              USD retail prices can change. A budget limits results to bottles with a listed price.
            </p>
            <div className="gift-results">
              {data.map((b) => (
                <article className="gift-result" key={b.id}>
                  <button
                    className="mini-img"
                    style={{ backgroundColor: tint(b) }}
                    onClick={() => openBottle(b)}
                  >
                    <Photo b={b} />
                  </button>
                  <div>
                    <button className="label" onClick={() => openBottle(b)}>
                      <small>{b.brand}</small>
                      <b>
                        {b.name} <ArrowUpRight size={14} />
                      </b>
                    </button>
                    <p>
                      {b.traits.length > 0 && <strong>{b.traits.join(' & ')} · </strong>}
                      {b.why}
                    </p>
                    {b.retail ? <PriceLink p={b.retail} /> : <small>Price unavailable</small>}
                  </div>
                </article>
              ))}
            </div>
          </>
        )
      ) : (
        <div className="planner gift-planner">
          <h3>What are they like?</h3>
          <p>Pick one, or skip if you’re unsure.</p>
          <div className="personality">
            {styles.map(([key, desc, Icon]) => (
              <button
                key={key}
                aria-pressed={style === key}
                onClick={() => pick(style === key ? 'Any' : key)}
              >
                <span className="tool-icon">
                  <Icon />
                </span>
                <span>
                  <b>{key === 'Any' ? 'Not sure' : key}</b>
                  <small>{desc}</small>
                </span>
                {style === key && <Check size={17} />}
              </button>
            ))}
          </div>
          <div className="gift-columns">
            <div>
              <h3>Where would they wear it?</h3>
              <Choices
                label="Occasion"
                selected={occasion}
                pick={select}
                items={occasions}
                labels={{ Any: 'Anywhere' }}
              />
              <h3>Which perfumes do they prefer?</h3>
              <Choices
                label="Perfume style"
                selected={gender}
                pick={change}
                items={Object.keys(genders)}
                labels={genders}
              />
            </div>
            <div>
              <h3>Know a perfume they love?</h3>
              {favorite ? (
                selected.data ? (
                  <div className="chosen-gift">
                    <span className="tiny">
                      <Photo b={selected.data} />
                    </span>
                    <b>{selected.data.name}</b>
                    <button className="circle" aria-label="Remove favorite" onClick={() => choose('')}>
                      <X size={17} />
                    </button>
                  </div>
                ) : (
                  selected.wait
                )
              ) : (
                <Lookup
                  large
                  placeholder="Search for a favorite (optional)"
                  onSelect={(b) => {
                    if (!b.available) {
                      alert('Too few scent details. Try another favorite or skip this step.')
                      return
                    }
                    alert('')
                    choose(String(b.id))
                  }}
                />
              )}
              {message && <small role="status">{message}</small>}
              <form
                className="gift-actions"
                onSubmit={(e) => {
                  e.preventDefault()
                  go(url('gifts', { ...filters, show: 1 }))
                }}
              >
                <label>
                  Max price in USD
                  <input
                    aria-label="Max price in USD"
                    type="number"
                    min="0.01"
                    max="100000"
                    step=".01"
                    placeholder="Any budget"
                    value={budget}
                    onChange={(e) => set(e.target.value)}
                  />
                </label>
                <button className="btn primary" type="submit">
                  <Gift size={18} />
                  Find gifts
                </button>
              </form>
            </div>
          </div>
        </div>
      )}
    </>
  )
}
