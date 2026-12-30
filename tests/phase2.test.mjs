import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { gunzipSync } from 'node:zlib'
import { createHash } from 'node:crypto'
import { authRequest, accessMessage, identity, emailAddress } from '../src/access.mjs'
import { createEngine, browserLoad } from '../src/engine.mjs'
import { catalogue } from '../src/catalogue-version.mjs'
test('deployed migrations keep their original bytes across operating systems', () => {
  const recorded = {
    '20261227215111_private_test_vault.sql':
      '8e451f4dcf38541283aa7b0c1f79d9b07b0368ef7b8898bd8292a595683c47e5',
    '20261230082500_phase_two.sql':
      'd6a02862c93d2f24a01dc1738c6571e21e35f07157034627824581c8cf3055cc',
  }
  for (const [file, digest] of Object.entries(recorded))
    assert.equal(createHash('sha256').update(readFileSync('migrations/' + file)).digest('hex'), digest)
})
test('username accounts remain compatible and mail uses a real address', () => {
  assert.deepEqual(identity(' Test_User '), {
    name: 'test_user',
    email: 'test_user@example.invalid',
  })
  assert.equal(identity(' Person@Mail.Test ').email, 'person@mail.test')
  for (const invalid of ['abc@example.invalid', 'user', 'invalid@@foo.com', '@'])
    assert.throws(() => emailAddress(invalid))
  for (const invalid of ['aa', 'guest', 'a / b']) assert.throws(() => identity(invalid))
})
test('ambiguous registration errors do not create extra attempts', async () => {
  let attempts = 0
  await assert.rejects(
    authRequest('register', async () => {
      attempts++
      return { error: { status: 502 } }
    }),
    /signing in/,
  )
  assert.equal(attempts, 1)
  await assert.rejects(
    authRequest('register', async () => {
      throw TypeError('network')
    }),
    /signing in/,
  )
  assert.match(accessMessage('reset', { code: 'INVALID_TOKEN' }), /expired/)
  assert.match(accessMessage('forgot', { status: 429 }), /wait/)
  assert.match(
    accessMessage('login', { status: 401, code: 'INVALID_EMAIL_OR_PASSWORD' }),
    /password/,
  )
})
test('fast first page matches the full catalogue', async () => {
  const engine = createEngine(async (name) =>
    JSON.parse(gunzipSync(readFileSync('public/catalogue/' + name + '.gz'))),
  )
  const expected = await engine('search?limit=20')
  assert.equal(expected.count, 140228)
  assert.equal(catalogue.chunks, Math.ceil(expected.count / 20000))
  assert.deepEqual(JSON.parse(readFileSync('public/catalogue/first.json')), expected)
})
test('failed public catalogue request retries once and reuses verified cached JSON', async () => {
  const original = globalThis.fetch
  const cache = new Map()
  let calls = 0
  globalThis.caches = {
    open: async () => ({
      match: async (k) => cache.get(k)?.clone(),
      put: async (k, v) => cache.set(k, v),
      delete: async (k) => cache.delete(k),
    }),
  }
  globalThis.fetch = async (path) => {
    calls++
    if (calls === 1) throw Error('reset')
    assert.ok(path.includes(catalogue.version))
    return new Response(readFileSync('public/catalogue/trees.gz'))
  }
  try {
    const a = await browserLoad('trees')
    assert.deepEqual(await browserLoad('trees'), a)
    assert.equal(calls, 2)
  } finally {
    globalThis.fetch = original
    delete globalThis.caches
  }
})
test('community weights affect picks but baseline is unchanged without feedback', async () => {
  const engine = createEngine(async (name) =>
    JSON.parse(gunzipSync(readFileSync('public/catalogue/' + name + '.gz'))),
  )
  const ids = async (c) => (await engine('recommend', {}, {}, c)).map((x) => x.id)
  assert.deepEqual(await ids([]), await ids(Array(8).fill(0)))
  const a = await ids([0.4, -0.4, 0.4, -0.4, 0.4, -0.4, 0.4, -0.4])
  assert.notDeepEqual(a, await ids([-0.4, 0.4, -0.4, 0.4, -0.4, 0.4, -0.4, 0.4]))
})
