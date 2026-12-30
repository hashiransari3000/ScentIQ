import { test } from 'node:test'
import assert from 'node:assert/strict'
import { gunzipSync } from 'node:zlib'
import { readFileSync } from 'node:fs'
import { createEngine } from '../src/engine.mjs'
test('a cold bilingual search starts both downloads and ordinary browsing skips the model', async () => {
  const requests = []
  const cold = createEngine(async (key) => {
    requests.push(key)
    throw new Error('Offline')
  })
  await assert.rejects(cold('search?q=aventus'), /Offline/)
  assert.deepEqual(requests, ['directory'])
  requests.length = 0
  await assert.rejects(cold('ask?q=gym'), /Offline/)
  assert.deepEqual(requests, ['directory', 'intent'])
})
const run = createEngine(async (k) =>
  JSON.parse(gunzipSync(readFileSync('public/catalogue/' + k + '.gz'))),
)
const profile = { 75805: { owned: true, vote: 1 }, 9828: { owned: false, vote: -1 } }
test('the full catalogue and note pyramid are available', async () => {
  assert.equal((await run('search')).count, 140228)
  assert.equal((await run('search?q=creed+aventus')).items[0].id, 9828)
  const aventus = await run('item/9828')
  assert.deepEqual(aventus.top, ['bergamot', 'black currant', 'apple', 'lemon', 'pink pepper'])
  assert.ok(aventus.middle.includes('pineapple'))
  assert.ok(aventus.base.includes('birch'))
  const items = await run('search?note=vanilla&limit=1', {}, profile)
  assert.deepEqual(
    items.owned.map((r) => r.id),
    [75805],
  )
  assert.deepEqual((await run('search?note=vanilla')).owned, [])
})
test('published price comparisons, reverse lookup and matching', async () => {
  const pair = await run('pair/9828/34696')
  assert.equal(pair.match, 74)
  assert.equal(pair.deal.saving, 91.5)
  assert.equal((await run('dupes?mode=savings')).total, 2699)
  assert.ok((await run('originals/34696')).some((r) => r.id === 9828))
  assert.equal((await run('pair/9828/31861')).deal.kind, 'Launch')
  const [r] = await run('similar/75805')
  assert.equal(r.name, 'Riqqa')
  assert.equal(r.match, 94)
})
test('bilingual SVM, price filters and vault matches', async () => {
  assert.equal((await run('ask?q=gym+k+lye+purfume+chahye')).filters.occasion, 'Gym')
  assert.equal((await run('ask?q=concert+night')).filters.occasion, 'Concert')
  const resp = await run('ask?q=fresh+for+summer+under+45+usd')
  assert.equal(resp.filters.season, 'Summer')
  assert.ok(resp.items.length && resp.items.every((b) => b.retail.usd < 45))
  const shelf = await run('ask?q=vanilla', {}, profile)
  assert.deepEqual(
    shelf.owned.map((x) => x.id),
    [75805],
  )
  assert.ok(shelf.items.every((x) => x.id !== 75805))
})
test('personalization, quizzes and both swipe modes', async () => {
  const base = await run('recommend/anonymous')
  const next = await run('recommend/personal', {}, profile)
  assert.notDeepEqual(
    base.map((x) => x.id),
    next.map((x) => x.id),
  )
  assert.ok(next.every((r) => !profile[r.id]))
  const deck = await run('swipe/demo', { step: 3, skipped: [base[0].id] }, profile)
  assert.equal(deck.explore, true)
  assert.ok(!deck.items.some((x) => x.id === base[0].id || profile[x.id]))
  assert.equal((await run('today/demo?weather=Cold', {}, profile)).items[0].id, 75805)
  assert.equal((await run('value/demo', {}, profile)).owned, 1)
  assert.equal(
    (await run('universe')).reduce((n, g) => n + g.count, 0),
    137435,
  )
  assert.ok((await run('gifts?budget=60&style=Romantic')).every((x) => x.retail.usd <= 60))
})
