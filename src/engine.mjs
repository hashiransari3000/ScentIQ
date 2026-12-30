import { catalogue as exportedCatalogue } from './catalogue-version.mjs'
import { classifier } from './intent.mjs'
const houses = ['Lattafa Perfumes', 'Armaf', 'Afnan', 'French Avenue', 'Junaid Jamshed', 'J.']
const families = {
  Floral: 'floral|white floral|rose|yellow floral|iris|tuberose',
  Fresh: 'fresh|aquatic|clean|marine|green|ozonic|fresh spicy',
  Citrus: 'citrus',
  Woody: 'woody|oud',
  Sweet: 'sweet|vanilla|caramel|honey',
  Spicy: 'warm spicy|cinnamon',
  Fruity: 'fruity|tropical|cherry',
  Aromatic: 'aromatic|lavender|herbal',
}
const seasons = ['summer', 'winter', 'spring', 'autumn']
const norm = (s) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\p{L}\p{N}]/gu, '')
const all = (x) => (x ? [x].flat() : [])
const intersect = (a, b) => a.filter((x) => b.includes(x))
const group = (r) => r[17],
  id = (r) => r[0],
  valid = (r) => r[17] >= 0
const seasonScore = (r, i) =>
  i < 0 ? 0 : (2 + (r[9 + i] || 0)) / (8 + (r[9] || 0) + (r[10] || 0) + (r[11] || 0) + (r[12] || 0))
const strongest = (r) => {
  let k = -1,
    best = 0
  for (let i = 0; i < 4; i++)
    if (r[9 + i] > best) {
      best = r[9 + i]
      k = i
    }
  return k
}
const cacheName = 'scentiq-public-' + exportedCatalogue.version
let store
async function publicCache() {
  if (!globalThis.caches) return
  try {
    if (!store) store = await caches.open(cacheName)
    return store
  } catch {
    return undefined
  }
}
async function decode(res) {
  const bytes = new Uint8Array(await res.arrayBuffer())
  if (bytes[0] !== 31) return JSON.parse(new TextDecoder().decode(bytes))
  return new Response(
    new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')),
  ).json()
}
export async function browserLoad(name) {
  const cache = await publicCache()
  const path = '/catalogue/' + name + '.gz?v=' + exportedCatalogue.version
  if (cache) {
    try {
      const hit = await cache.match(path)
      if (hit) return await decode(hit)
    } catch {
      await cache.delete(path).catch(() => {})
    }
  }
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(path, {
        signal: AbortSignal.timeout(35000),
        cache: attempt ? 'reload' : 'default',
      })
      if (!response.ok) throw Error('Catalogue unavailable')
      const copy = cache ? response.clone() : null
      const data = await decode(response)
      if (cache && copy) void cache.put(path, copy).catch(() => {})
      return data
    } catch (e) {
      if (attempt) throw e
    }
  }
}
export function createEngine(load = browserLoad) {
  let meta,
    rows,
    order,
    byID,
    brands,
    terms,
    prices,
    alts,
    launch,
    keys,
    facets,
    tree,
    weights,
    dist,
    interpret
  const loading = new Map(),
    details = new Map()
  function once(k, fn) {
    if (!loading.has(k))
      loading.set(
        k,
        fn().catch((e) => {
          loading.delete(k)
          throw e
        }),
      )
    return loading.get(k)
  }
  const init = () =>
    once('base', async () => {
      const getChunks = (count) =>
        Promise.all(Array.from({ length: count }, (_, i) => load('index' + i)))
      const [directory, shards] = await Promise.all([
        load('directory'),
        load === browserLoad ? getChunks(exportedCatalogue.chunks) : null,
      ])
      meta = directory
      ;({ brands, terms, prices, alts, launch } = meta)
      const chunks = shards || (await getChunks(Math.ceil(meta.count / 20000)))
      rows = chunks.flat()
      if (rows.length !== meta.count) throw Error('Incomplete catalogue download')
      byID = new Map(rows.map((r, i) => [id(r), i]))
      order = rows.slice().sort((a, b) => b[6] - a[6])
      const normBrands = brands.map(norm)
      keys = rows.map((r) => normBrands[r[2]] + norm(r[1]))
      facets = Object.fromEntries(
        Object.entries(families).map(([k, v]) => [
          k,
          new Set(v.split('|').map((n) => terms.indexOf(n))),
        ]),
      )
    })
  const family = (r, k) => {
    const s = facets[k]
    return s && (s.has(r[8][0]) || s.has(r[8][1]) || s.has(r[8][2]))
  }
  const name = (r) => brands[r[2]]
  const get = (pid) => rows[byID.get(+pid)]
  const price = (r) => prices[id(r)]?.usd ?? Infinity
  const common = (a, b) => intersect(a[7], b[7]).map((x) => terms[x])
  function card(r) {
    const pid = id(r)
    return {
      id: pid,
      name: r[1],
      brand: name(r),
      year: r[3],
      gender: r[4],
      rating: r[5],
      votes: r[6],
      notes: r[7].map((i) => terms[i]),
      accords: r[8].map((i) => terms[i]),
      seasons: { summer: r[9], winter: r[10], spring: r[11], autumn: r[12] },
      day: r[13],
      night: r[14],
      available: valid(r),
      retail: prices[pid] || null,
      launch: launch[pid] || null,
      top: [],
      middle: [],
      base: [],
      url: '',
    }
  }
  async function tiers(r) {
    const i = byID.get(id(r)),
      k = Math.floor(i / 2000)
    if (!details.has(k)) {
      if (details.size >= 12) details.delete(details.keys().next().value)
      details.set(
        k,
        load('details' + k).catch((e) => {
          details.delete(k)
          throw e
        }),
      )
    }
    return (await details.get(k))[i % 2000]
  }
  async function full(r) {
    if (!r) throw Error('Unknown edition')
    const [top, middle, base, url] = await tiers(r),
      decode = (arr) => arr.map((x) => terms[x])
    return { ...card(r), top: decode(top), middle: decode(middle), base: decode(base), url }
  }
  const vectors = () =>
    once('weights', async () => {
      weights = await Promise.all(
        ['note', 'accord'].map(async (key) => {
          const [ind, values] = await load(key),
            ptr = Uint32Array.from(ind),
            data = Uint32Array.from(values)
          const len = new Float32Array(ind.length)
          for (let i = 0; i < ind.length - 1; i++) {
            let s = 0
            for (let j = ptr[i]; j < ptr[i + 1]; j++) s += (data[j] & 127) ** 2
            len[i] = Math.sqrt(s)
          }
          return { ptr, data, len }
        }),
      )
    })
  const loadTrees = () =>
    once('trees', async () => {
      tree = await load('trees')
    })
  const loadIntent = () =>
    once('intent', async () => {
      interpret = classifier(await load('intent'))
    })
  const models = () =>
    once('model', async () => {
      const [profile, groups] = await Promise.all([
        load('distance'),
        load('tiers'),
        vectors(),
        loadTrees(),
      ])
      dist = profile
      tierCache = groups
    })
  function cosine(i, j) {
    let result = 0,
      na = 0,
      nb = 0
    for (const { ptr, data, len } of weights) {
      if (len[i]) na++
      if (len[j]) nb++
      if (!len[i] || !len[j]) continue
      let x = ptr[i],
        y = ptr[j],
        s = 0
      while (x < ptr[i + 1] && y < ptr[j + 1]) {
        const a = data[x] >> 7,
          b = data[y] >> 7
        if (a === b) s += (data[x++] & 127) * (data[y++] & 127)
        else if (a < b) x++
        else y++
      }
      result += s / (len[i] * len[j])
    }
    return na * nb ? result / Math.sqrt(na * nb) : 0
  }
  function pct(a, b) {
    if (!valid(a) || !valid(b) || !a[7].length || !b[7].length || !a[8].length || !b[8].length)
      return null
    return Math.round(100 * cosine(byID.get(id(a)), byID.get(id(b))))
  }
  function pair(a, b) {
    const shared = common(a, b),
      added = b[7].filter((k) => !a[7].includes(k)).map((k) => terms[k])
    const why =
      (shared.length
        ? 'Both have ' + shared.slice(0, 2).join(' and ') + '.'
        : 'No shared notes listed.') + (added.length ? ' Adds ' + added[0] + '.' : '')
    return { ...card(b), match: pct(a, b), why, deal: deal(id(a), id(b)) }
  }
  function deal(a, b) {
    const first = launch[a] && launch[b],
      t = first ? launch : prices
    return t[a] && t[b]
      ? {
          original: t[a],
          alternative: t[b],
          kind: first ? 'Launch' : 'Retail',
          saving: Math.round(1000 * (1 - t[b].usd / t[a].usd)) / 10,
        }
      : null
  }
  function treeSupport(a, b) {
    const i = byID.get(id(a)),
      j = byID.get(id(b)),
      f = []
    for (const { ptr, data, len } of weights) {
      let x = ptr[i],
        y = ptr[j],
        s = 0,
        n = 0,
        dot = 0,
        sa = 0,
        sb = 0,
        hi = -1,
        hj = -1,
        mi = -1,
        mj = -1
      const endX = ptr[i + 1],
        endY = ptr[j + 1]
      while (x < endX || y < endY) {
        const l = x < endX ? data[x] >> 7 : Infinity,
          r = y < endY ? data[y] >> 7 : Infinity,
          va = data[x] & 127,
          vb = data[y] & 127
        if (l === r) {
          n++
          s += Math.min(va, vb)
          dot += va * vb
        }
        if (l <= r) {
          sa += va
          if (va > mi) {
            mi = va
            hi = l
          }
          x++
        }
        if (l >= r) {
          sb += vb
          if (vb > mj) {
            mj = vb
            hj = r
          }
          y++
        }
      }
      f.push(
        s / Math.max(1, sa + sb - s),
        n / Math.max(1, endX - ptr[i] + endY - ptr[j] - n),
        n,
        Math.abs(sa - sb) / 100,
        +(hi === hj),
        dot / (len[i] * len[j] || 1),
      )
    }
    const ta = tierCache[i],
      tb = tierCache[j]
    for (let t = 0; t < 3; t++) {
      const n = intersect(ta[t], tb[t]).length
      f.push(n / Math.max(1, ta[t].length + tb[t].length - n))
    }
    const u = group(a),
      v = group(b)
    f.push(
      +(u === v),
      tree.centres[u][v],
      Math.sqrt(dist[i].reduce((s, w, k) => s + (w - dist[j][k]) ** 2, 0)) / 10000,
    )
    for (let t = 0; t < 8; t++) f.push(+(u === t) + +(v === t))
    function score(nodes) {
      let n = nodes[0]
      while (n[0] >= 0) n = nodes[f[n[0]] <= n[1] ? n[2] : n[3]]
      return n[4]
    }
    return [tree.bag.reduce((s, nodes) => s + score(nodes), 0) / tree.bag.length, score(tree.tree)]
  }
  let tierCache
  async function similar(a, p) {
    if (!valid(a)) return []
    await models()
    const keep = (p.keep || '')
        .split(',')
        .filter(Boolean)
        .map((k) => terms.indexOf(k)),
      i = byID.get(id(a))
    const pool = []
    for (const b of rows) {
      if (
        b === a ||
        !valid(b) ||
        (p.budget && price(b) > +p.budget) ||
        !keep.every((t) => b[7].includes(t))
      )
        continue
      if (p.tweak === 'Cheaper' && (!Number.isFinite(price(a)) || price(b) >= price(a))) continue
      if (p.tweak === 'More citrus' && !family(b, 'Citrus')) continue
      if (p.tweak?.startsWith('Less ') && b[8].includes(terms.indexOf(p.tweak.slice(5)))) continue
      const sim = cosine(i, byID.get(id(b)))
      if (sim >= 0.3 || !(p.tweak || p.budget || p.keep)) pool.push([b, sim])
    }
    pool.sort((a, b) => b[1] - a[1])
    const candidates = pool
      .slice(0, 450)
      .map(([b, s]) => [b, s, treeSupport(a, b)[0]])
      .sort((a, b) => b[2] - a[2] || b[1] - a[1])
    const seen = new Set(),
      out = []
    for (const [b] of candidates) {
      const label = keys[byID.get(id(b))]
      if (seen.has(label)) continue
      seen.add(label)
      out.push(pair(a, b))
      if (out.length === 12) break
    }
    return out
  }
  function catalogue(p, profile) {
    const query = (p.q || '').toLowerCase(),
      words = query.split(/\s+/).map(norm).filter(Boolean)
    if (/^j\.( |$)/.test(query)) {
      p.house = 'J.'
      words.shift()
    }
    const note = terms.indexOf(p.note),
      avoid = terms.indexOf(p.avoid),
      season = seasons.indexOf(p.season?.toLowerCase())
    const names = [],
      matches = [],
      sets = words.map((w) => new Set(terms.map((t, i) => (norm(t).includes(w) ? i : -1))))
    for (const b of order) {
      if (
        (p.family && !family(b, p.family)) ||
        (p.gender && b[4] !== p.gender) ||
        (p.note && !b[7].includes(note)) ||
        (p.avoid && b[7].includes(avoid))
      )
        continue
      if (
        (p.group !== undefined && +p.group >= 0 && +p.group !== group(b)) ||
        (season >= 0 && strongest(b) !== season)
      )
        continue
      if (
        (p.time === 'Day' && b[13] <= b[14]) ||
        (p.time === 'Night' && b[14] <= b[13]) ||
        (p.lasting && b[15] < 3.5)
      )
        continue
      if (
        (p.strength === 'Bold' && b[16] < 2.5) ||
        (p.strength === 'Soft' && !(b[16] && b[16] < 2))
      )
        continue
      if (
        (p.budget && price(b) > +p.budget) ||
        (p.sort === 'Price' && !isFinite(price(b))) ||
        (p.sort === 'Rating' && b[6] < 50)
      )
        continue
      if (
        p.house &&
        (p.house === 'Popular alternatives'
          ? !houses.includes(name(b))
          : p.house === 'J.'
            ? !houses.slice(-2).includes(name(b))
            : name(b) !== p.house)
      )
        continue
      if (/^#\d+$/.test(query)) {
        if (+query.slice(1) === id(b)) names.push(b)
        continue
      }
      const key = keys[byID.get(id(b))]
      if (words.every((w) => key.includes(w))) names.push(b)
      else if (
        words.every(
          (w, i) =>
            key.includes(w) || b[7].some((t) => sets[i].has(t)) || b[8].some((t) => sets[i].has(t)),
        )
      )
        matches.push(b)
    }
    const found = names.concat(matches)
    if (p.sort)
      found.sort((a, b) =>
        p.sort === 'Price' ? price(a) - price(b) : p.sort === 'Newest' ? b[3] - a[3] : b[5] - a[5],
      )
    const count = {},
      limit = +(p.limit || 20),
      start = limit * +(p.page || 0)
    if (p.note)
      for (const r of found.slice(0, 2000))
        for (const t of r[7]) if (t !== note) count[t] = (count[t] || 0) + 1
    return {
      count: found.length,
      items: found.slice(start, start + limit).map(card),
      owned: found.filter((b) => profile[id(b)]?.owned).map(card),
      related: Object.keys(count)
        .sort((a, b) => count[b] - count[a])
        .slice(0, 5)
        .map((t) => terms[t]),
    }
  }
  function swaps(which, a, p) {
    const list = []
    for (const [original, items] of Object.entries(alts)) {
      if (which === 'alternatives' && +original !== id(a)) continue
      const orig = get(original)
      for (const [other, kind, source] of items) {
        if (which === 'originals' && other !== id(a)) continue
        const alt = get(other),
          d = deal(+original, other)
        if (!alt || !orig) continue
        const house = name(alt) === 'Junaid Jamshed' ? 'J.' : name(alt)
        const cost = d?.alternative.usd ?? price(alt)
        if (
          (p.mode === 'savings' && !(d?.saving > 0)) ||
          (p.mode === 'published' && kind.startsWith('Community')) ||
          (p.budget && cost > +p.budget)
        )
          continue
        list.push({
          orig,
          alt,
          kind,
          source,
          house,
          priority:
            (d?.saving > 0 ? 0 : 8) +
            (houses.includes(house) ? 0 : 4) +
            (kind.startsWith('Community') ? 2 : 0) +
            (+original === 9828 ? 0 : 1),
        })
      }
    }
    list.sort((x, y) => x.priority - y.priority || y.orig[6] - x.orig[6] || y.alt[6] - x.alt[6])
    const swap = (x) => ({ ...pair(x.orig, x.alt), source: x.source, kind: x.kind })
    if (which === 'alternatives') return list.map(swap)
    if (which === 'originals')
      return list.map((x) => ({
        ...pair(x.orig, x.alt),
        ...card(x.orig),
        source: x.source,
        kind: x.kind,
      }))
    const counts = {},
      seen = new Map(),
      result = []
    for (const x of list) {
      counts[x.house] = (counts[x.house] || 0) + 1
      if (p.house && p.house !== x.house) continue
      x.round = seen.get(x.orig) || 0
      seen.set(x.orig, x.round + 1)
      result.push(x)
    }
    const limit = +(p.limit || 12),
      start = limit * +(p.page || 0)
    result.sort((a, b) => a.round - b.round)
    return {
      counts,
      total: result.length,
      all: list.length,
      priced: Object.keys(prices).length,
      items: result
        .slice(start, start + limit)
        .map((x) => ({ original: card(x.orig), alternative: swap(x) })),
    }
  }

  // Fit per-profile Bernoulli NB on the fitted accord columns after both classes exist.
  function personal(records) {
    const { ptr, data } = weights[1],
      counts = [0, 0],
      c = [new Float64Array(91), new Float64Array(91)]
    for (const [i, w] of records) {
      if (Math.abs(w) !== 1) continue
      const k = +(w > 0)
      counts[k]++
      for (let j = ptr[i]; j < ptr[i + 1]; j++) c[k][data[j] >> 7]++
    }
    const minority = Math.min(...counts)
    if (!minority) return () => 0
    const add = new Float64Array(91)
    let init = 0
    for (let k = 0; k < 91; k++) {
      const p = (2 + c[1][k]) / (4 + counts[1]),
        q = (2 + c[0][k]) / (4 + counts[0])
      init += Math.log((1 - p) / (1 - q))
      add[k] = Math.log((p * (1 - q)) / (q * (1 - p)))
    }
    return (i) => {
      let sum = init
      for (let j = ptr[i]; j < ptr[i + 1]; j++) sum += add[data[j] >> 7]
      return (0.3 * minority) / (minority + 3) / (1 + Math.exp(-sum))
    }
  }
  function context(b, place) {
    const d = (2 + b[13]) / (4 + b[13] + b[14]),
      quiet = Math.max(-0.7, Math.min(0.7, 2.5 - (b[16] || 2.25)))
    if (['Funeral', 'Prayer', 'Hospital', 'Travel', 'Interview'].includes(place))
      return 0.11 * d + 0.32 * quiet
    if (['Gym', 'Outdoors', 'Beach'].includes(place))
      return (
        0.14 * d +
        0.25 * +(family(b, 'Fresh') || family(b, 'Citrus') || false) +
        (place === 'Gym' ? 0.16 * quiet : 0.025 * b[15])
      )
    if (['Birthday', 'Concert', 'Formal event', 'Evening out'].includes(place))
      return 0.16 * (1 - d) + 0.015 * b[15]
    if (['Wedding', 'Graduation', 'Eid'].includes(place)) return 0.03 * b[15]
    if (['University', 'Work', 'Everyday', 'Family gathering'].includes(place)) return 0.15 * d
    return place === 'Home' ? 0.2 * quiet : 0
  }
  async function rank(p, profile, community, n, filter = () => true, exactTaste = false) {
    const rated = Object.entries(profile)
      .map(([pid, o]) => [byID.get(+pid), o.vote || (o.owned ? 0.25 : 0)])
      .filter(([i, v]) => v && rows[i] && valid(rows[i]))
    const pos = rated
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
    const neg = rated.filter(([, v]) => v < 0).slice(-12)
    const total = pos.reduce((s, x) => s + x[1], 0),
      confidence = Math.min(1, total)
    if (pos.length) await models()
    else if (neg.length) await vectors()
    const learn = pos.length && neg.length ? personal(rated) : () => 0
    const wanted = all(p.taste),
      avoid = all(p.avoid),
      places = all(p.occasion),
      ss = all(p.season).map((t) => seasons.indexOf(t.toLowerCase()))
    const top = Math.log1p(order[0][6]),
      pool = []
    for (let i = 0; i < rows.length; i++) {
      const r = rows[i],
        state = profile[id(r)]
      if (
        !valid(r) ||
        state?.owned ||
        state?.vote ||
        (p.gender && p.gender !== r[4]) ||
        !filter(r) ||
        avoid.some((t) => family(r, t))
      )
        continue
      const style = wanted.some((t) => family(r, t))
      if (exactTaste && wanted.length && !style) continue
      const season = ss.reduce((s, t) => s + seasonScore(r, t), 0) / (ss.length || 1)
      const venue = places.reduce((s, t) => s + context(r, t), 0) / (places.length || 1)
      const comfort = neg.reduce((s, [j]) => s + cosine(i, j), 0) / (neg.length || 1)
      const interest = pos.reduce((s, [j, w]) => s + w * cosine(i, j), 0) / (total || 1)
      const pop = Math.log1p(r[6]) / top
      const base =
        venue +
        (style ? 0.48 : 0) +
        0.28 * season -
        0.46 * comfort +
        learn(i) +
        0.12 * (community[group(r)] || 0)
      pool.push([
        i,
        base + confidence * interest + (pos.length ? 0.13 : 0.55) * pop,
        base + 0.24 * pop + 0.36 * confidence * interest,
      ])
    }
    pool.sort((a, b) => b[1] - a[1])
    const finalists = pool
      .slice(0, 450)
      .map(([i, , score]) => {
        const r = rows[i]
        let ref = null,
          best = -1
        for (const [j, w] of pos) {
          const [prob, reason] = treeSupport(rows[j], r)
          score += ((0.52 * confidence * w) / total) * prob
          if (w * reason > best) {
            ref = rows[j]
            best = w * reason
          }
        }
        return { r, score, ref }
      })
      .sort((a, b) => b.score - a.score || id(a.r) - id(b.r))
    const result = [],
      seen = new Set()
    for (const { r, ref } of finalists) {
      const label = name(r) + r[1]
      if (seen.has(label)) continue
      seen.add(label)
      const shared = ref ? common(ref, r) : []
      const why = ref
        ? (shared.length
            ? 'Shares ' + shared.slice(0, 2).join(' and ') + ' with '
            : 'Similar in style to ') +
          ref[1] +
          '.'
        : wanted.length
          ? 'Fits your ' + wanted.join(' or ').toLowerCase() + ' preference.'
          : ss.length && ss[0] >= 0
            ? 'Often worn in ' + seasons[ss[0]] + '.'
            : r[13] > r[14]
              ? 'Often worn during the day.'
              : 'A popular choice for evenings.'
      result.push({ ...card(r), why })
      if (result.length >= n) break
    }
    return result
  }
  async function ask(p, profile) {
    const q = p.q.trim(),
      key = norm(q)
    if (q.includes(' ') && !/\$| under | for | ke liye /.test(q)) {
      const r = order.find((r) => keys[byID.get(id(r))] === key || norm(r[1]) === key)
      if (r) {
        const own = profile[id(r)]?.owned
        return {
          items: own ? [] : [card(r)],
          owned: own ? [card(r)] : [],
          direct: true,
          filters: {},
        }
      }
    }
    const f = interpret(q)
    if (f.warning) return { items: [], filters: {}, warning: f.warning }
    for (const drop of (p.drop || '').split(',')) {
      const [k, v] = drop.split(':')
      if (v && Array.isArray(f[k])) {
        f[k] = f[k].filter((t) => t !== v)
        if (f[k].length) continue
      }
      delete f[k]
      if (k === 'budget') {
        delete f.min_budget
        delete f.strict
      }
    }
    if (!Object.keys(f).length) return { items: [], filters: f }
    const note = all(f.note).map((x) => terms.indexOf(x)),
      omit = all(f.omit).map((x) => terms.indexOf(x))
    const eligible = (r) =>
      note.every((t) => r[7].includes(t)) &&
      !omit.some((t) => r[7].includes(t)) &&
      (!f.budget ||
        ((f.strict ? price(r) < f.budget : price(r) <= f.budget) &&
          price(r) >= (f.min_budget || 0))) &&
      (!f.lasting || r[15] >= 3.5) &&
      (!f.strength || (f.strength === 'Bold' ? r[16] >= 2.5 : r[16] && r[16] < 2))
    const matches = await rank(f, {}, [], 18, eligible, true)
    const owned = Object.entries(profile)
      .filter(([, e]) => e.owned)
      .map(([pid]) => get(pid))
      .filter(
        (r) =>
          r &&
          eligible(r) &&
          (!f.gender || f.gender === r[4]) &&
          !all(f.avoid).some((t) => family(r, t)) &&
          (!f.taste || all(f.taste).some((t) => family(r, t))) &&
          (f.note || f.taste || matches.some((t) => t.id === id(r))),
      )
      .map(card)
    const items = matches.some((b) => profile[b.id]?.owned)
      ? await rank(f, {}, [], 18, (r) => eligible(r) && !profile[id(r)]?.owned, true)
      : matches
    return { items, owned, filters: f }
  }
  return async function run(path, body = {}, profile = {}, community = []) {
    const [route, query] = path.split('#')[0].split('?'),
      [op, pid, other] = route.split('/')
    // Fetch the relevant model alongside the index on cold visits. A plain
    // catalogue search never needs the bilingual classifier or similarity data.
    const firstLoad = [init()]
    if (op === 'ask') firstLoad.push(loadIntent())
    if (op === 'universe') firstLoad.push(loadTrees())
    if (['dupes', 'pair', 'originals', 'alternatives', 'wardrobe'].includes(op))
      firstLoad.push(vectors())
    await Promise.all(firstLoad)
    const p = Object.fromEntries(new URLSearchParams(query)),
      b = get(pid)
    const ids = () => [...new Set((p.ids || '').split(',').map(get).filter(Boolean))]
    const owned = () =>
      Object.keys(profile)
        .filter((k) => profile[k].owned)
        .map(get)
        .filter(Boolean)
    if (op === 'item') return full(b)
    if (op === 'collection') return Promise.all(ids().map(full))
    if (op === 'search') return catalogue(p, profile)
    if (op === 'ask') return ask(p, profile)
    if (op === 'recommend') return rank(p, profile, community, 12)
    if (op === 'similar') return similar(b, p)
    if (op === 'pair') {
      return pair(b, get(other))
    }
    if (['originals', 'alternatives', 'dupes'].includes(op)) {
      return swaps(op, b, p)
    }
    if (op === 'value') {
      const list = owned(),
        priced = list.filter((x) => Number.isFinite(price(x)))
      return {
        owned: list.length,
        priced: priced.length,
        total: priced.length
          ? Math.round(100 * priced.reduce((sum, r) => sum + price(r), 0)) / 100
          : null,
        items: list.map(card),
      }
    }
    if (op === 'swipe') {
      const explore = body.step % 4 === 3,
        skip = new Set(body.skipped)
      const seen = Array(8).fill(0)
      for (const k of Object.keys(profile)) {
        const r = get(k)
        if (r && valid(r)) seen[group(r)]++
      }
      const pick = seen.indexOf(Math.min(...seen))
      let items = await rank(
        body,
        profile,
        community,
        3,
        (r) => !skip.has(id(r)) && (!explore || group(r) === pick),
      )
      if (!items.length && explore)
        items = await rank(body, profile, community, 3, (r) => !skip.has(id(r)))
      return { items, explore }
    }
    if (op === 'universe') {
      return tree.centres.map((d, k) => {
        const list = order.filter((r) => group(r) === k)
        return {
          count: list.length,
          items: list.slice(0, 5).map(card),
          near: d
            .map((_, j) => j)
            .filter((j) => j !== k)
            .sort((a, b) => d[a] - d[b])
            .slice(0, 2),
        }
      })
    }
    if (op === 'wardrobe') {
      const list = ids().filter(valid),
        overlaps = []
      for (let i = 0; i < list.length; i++)
        for (const r of list.slice(i + 1)) {
          const score = pct(list[i], r)
          if (score >= 70) overlaps.push({ a: id(list[i]), b: id(r), pct: score })
        }
      const worn = new Set(list.map(strongest))
      const alt = order.find(
        (r) =>
          valid(r) &&
          !profile[id(r)] &&
          (worn.size >= 4 || !worn.has(strongest(r))) &&
          list.every((x) => pct(r, x) < 40),
      )
      return {
        overlaps: overlaps.sort((a, b) => b.pct - a.pct).slice(0, 3),
        different: alt ? card(alt) : null,
      }
    }
    if (op === 'today') {
      const list = owned(),
        season = ['Hot', 'Cold', 'Mild', 'Cool'].indexOf(p.weather)
      const score = (r) =>
        seasonScore(r, season) +
        context(r, p.occasion) +
        0.1 * profile[id(r)].vote +
        (0.12 * (p.night === 'true' ? r[14] : r[13])) / (1 + r[13] + r[14])
      return {
        owned: list.length,
        items: list
          .filter((r) => profile[id(r)].vote >= 0)
          .sort((a, b) => score(b) - score(a))
          .slice(0, 3)
          .map((r) => ({
            ...card(r),
            why: [
              p.weather !== 'Any' && p.weather ? p.weather + ' weather' : 'From your collection',
              p.occasion !== 'Any' && p.occasion ? p.occasion : '',
              r[8]
                .slice(0, 2)
                .map((i) => terms[i])
                .join(' and '),
            ]
              .filter(Boolean)
              .join(' · '),
          })),
      }
    }
    if (op === 'gifts') {
      const style = {
        Easygoing: ['Fresh', 'Citrus'],
        Romantic: ['Floral', 'Sweet'],
        Outdoorsy: ['Woody', 'Aromatic'],
        Bold: ['Spicy', 'Woody'],
        Playful: ['Fruity', 'Sweet'],
      }[p.style]
      const fav = get(p.favorite)
      const result = await rank(
        { ...p, taste: style },
        fav ? { [id(fav)]: { vote: 1 } } : {},
        [],
        12,
        (r) => r !== fav && (!p.budget || price(r) <= +p.budget),
      )
      return result.map((x) => ({
        ...x,
        traits: x.accords.slice(0, 3),
        match: fav && valid(fav) ? pct(fav, get(x.id)) : null,
      }))
    }
    throw Error('Unknown request')
  }
}
