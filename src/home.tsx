import { ArrowRight, ArrowUpRight, Flame } from 'lucide-react'
import { go, scents, Rail, Title, useApp, useData, type Bottle } from './core'
import { Picks } from './profile'
import { Shortcuts } from './discovery'
export default function Home() {
  const { quiz, prefs, profile } = useApp()
  const popular = useData<Bottle[]>('popular')
  return (
    <>
      <div className="hero">
        <div className="hero-image" />
        <div className="intro">
          <h1>
            Find your
            <br />
            <em>signature scent.</em>
            <svg
              className="rays"
              viewBox="0 0 50 52"
              fill="none"
              stroke="#9659ef"
              strokeWidth="5"
              strokeLinecap="round"
            >
              <path d="M7 25Q11 11 13 5M18 33L37 16M25 45L46 41" />
            </svg>
          </h1>
          <p>
            Discover perfumes you'll love, explore similar scents,
            <br className="wide" /> and find affordable dupes.
          </p>
          <div className="buttons">
            <button className="btn primary" onClick={quiz}>
              <svg
                aria-hidden="true"
                width="19"
                height="19"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.9"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M8 9V6h5v3M9 6V2.5h3V6M16 4l3-1.5M17 7h4" />
                <rect x="3" y="9" width="15" height="13" rx="4" />
                <path
                  fill="#ffda94"
                  stroke="none"
                  d="M10.5 19 7.6 16a2.05 2.05 0 0 1 2.9-2.9 2.05 2.05 0 0 1 2.9 2.9Z"
                />
              </svg>
              Take the scent quiz
            </button>
            <button className="btn light" onClick={() => go('catalogue')}>
              Browse catalogue <ArrowRight size={18} />
            </button>
          </div>
        </div>
      </div>
      <section className="explore">
        <Title
          action={
            <button className="link" onClick={() => go('universe')}>
              Scent universe <ArrowUpRight size={18} />
            </button>
          }
        >
          Explore by scent
        </Title>
        <div className="scents">
          {scents.map(([name, id, color]) => (
            <button
              key={name}
              style={{ backgroundColor: color }}
              onClick={() => go('catalogue?family=' + name)}
            >
              <img src={'https://fimgs.net/mdimg/sastojci/t.' + id + '.jpg'} alt="" />
              {name}
            </button>
          ))}
        </div>
      </section>
      <Shortcuts />
      {popular.data ? (
        <Rail
          title={
            <>
              Popular picks <Flame className="flame" fill="#ff976a" color="#ff845e" />
            </>
          }
          items={popular.data}
          all="catalogue"
        />
      ) : (
        popular.wait
      )}
      {(Object.values(prefs).some(Boolean) || Object.keys(profile).length > 0) && <Picks brief />}
    </>
  )
}
