import { catalogue } from './catalogue-version.mjs'
import type { Profile, Entry } from './core'
import { createClient } from '@aws-amplifygen3/backend-client-js'
import { authRequest, emailAddress, identity, previewDomain } from './access.mjs'
const url = import.meta.env.VITE_AMPLIFY_URL
const publishableKey = import.meta.env.VITE_AMPLIFY_KEY
const db = url && publishableKey ? createClient(url, publishableKey) : null
export type Account = {
  user: string
  owner?: string
  share?: boolean
  hasEmail?: boolean
  vault: Profile
  community: number[]
}
const local = (): Profile => JSON.parse(localStorage.getItem('scentiq-anonymous') || '{}')
export const anonymous = (): Account => ({ user: '', vault: local(), community: [] })
let active = anonymous()
let trendsUntil = 0
let trending: Promise<number[]> | undefined
export async function heartbeat(browser_id: string) {
  if (!db) return false
  const { error } = await db.rpc('scent_heartbeat', { browser_id })
  return !error
}
function refreshTrends() {
  if (!db) return Promise.resolve([])
  if (!trending || Date.now() > trendsUntil) {
    trendsUntil = Date.now() + 60000
    const backend = db
    trending = (async () => {
      try {
        const { data, error } = await backend.rpc('scent_trends', {})
        return !error && Array.isArray(data) && data.length === 8 && data.every(Number.isFinite)
          ? data
          : []
      } catch {
        return []
      }
    })()
  }
  return trending
}
export async function recovery(op: string, email: string, password: string, token: string) {
  if (!db) throw Error('The account service is unavailable.')
  const auth = db.auth
  if (op === 'reset') {
    if (!token) throw Error('Open the link in the reset email to continue.')
    return authRequest(op, () => auth.resetPassword({ token, newPassword: password }))
  }
  const address = emailAddress(email)
  if (op === 'link')
    return authRequest(op, () =>
      auth.changeEmail({ newEmail: address, callbackURL: location.origin + '/?linked=1' }),
    )
  return authRequest(op, () =>
    auth.requestPasswordReset({ email: address, redirectTo: location.origin + '/?recover=1' }),
  )
}
export async function account(op: string, body: Record<string, unknown> = {}): Promise<Account> {
  if (!db) {
    if (op === 'session') return (active = anonymous())
    throw Error('This preview needs an Amplify backend to sign in.')
  }
  if (op === 'logout') {
    const { error } = await db.auth.signOut()
    if (error) throw Error('Unable to sign out. Please try again.')
    return (active = anonymous())
  }
  if (op === 'register' || op === 'login') {
    const { email, name } = identity(body.username)
    const auth = db.auth
    const params = { email, password: String(body.password || '') }
    await authRequest(op, () =>
      op === 'register' ? auth.signUp.email({ ...params, name }) : auth.signIn.email(params),
    )
  }
  const { data, error } = await db.auth.getSession()
  if (error) throw Error('Unable to check the preview session. Reload this page.')
  const person = data?.session?.user
  if (!person) {
    if (op !== 'session') throw Error('Please sign in to the preview again.')
    return (active = anonymous())
  }
  const owner = person.id
  if (op === 'sharing') {
    if (owner !== active.owner) throw Error('Account changed. Reload before saving.')
    const share = body.share === true
    const { error } = await db.from('feedback_preferences').upsert({ owner_id: owner, share })
    if (error) throw Error('Couldn’t save your preference. Please try again.')
    trendsUntil = 0
    return (active = { ...active, share, community: [] })
  }
  if (op === 'save' || op === 'clear') {
    if (owner !== active.owner) throw Error('Account changed. Reload before saving.')
    const { id, owned, wish, vote } = body
    const response =
      op === 'clear'
        ? await db.from('vault').delete().eq('owner_id', owner)
        : owned || wish || vote
          ? await db.from('vault').upsert({ owner_id: owner, bottle: id, owned, wish, vote })
          : await db.from('vault').delete().eq('owner_id', owner).eq('bottle', Number(id))
    if (response.error) throw Error('Unable to save your preview vault. Please try again.')
  }
  if (op === 'clear' || op === 'save') trendsUntil = 0
  const readSharing = async () => {
    if ((op === 'save' || op === 'clear') && owner === active.owner) return active.share
    const result = await db
      .from('feedback_preferences')
      .select('share')
      .eq('owner_id', owner)
      .maybeSingle()
    if (result.error) throw Error('Couldn’t read your privacy settings. Please reload.')
    return !!result.data?.share
  }
  const sharing = readSharing().then(
    (value) => ({ value }),
    () => ({ value: undefined }),
  )
  const vault: Profile = {}
  const batch = 200
  for (let offset = 0; ; offset += batch) {
    const rows = await db
      .from('vault')
      .select('bottle,owned,wish,vote')
      .eq('owner_id', owner)
      .order('bottle')
      .range(offset, offset + batch - 1)
    if (rows.error || !rows.data) throw Error('Unable to load your preview vault. Please reload.')
    for (const row of rows.data)
      vault[Number(row.bottle)] = {
        owned: Boolean(row.owned),
        wish: Boolean(row.wish),
        vote: Number(row.vote),
      }
    if (rows.data.length < batch) break
  }
  const user = person.name || person.email?.split('@')[0] || 'Member'
  return (active = {
    user,
    owner,
    vault,
    share: (await sharing).value,
    hasEmail: !person.email?.endsWith(previewDomain),
    community: [],
  })
}
export async function saveEntry(id: number, next: Entry) {
  if (active.user) await account('save', { id, ...next })
  else {
    const vault = local()
    if (next.owned || next.vote || next.wish) vault[id] = next
    else delete vault[id]
    localStorage.setItem('scentiq-anonymous', JSON.stringify(vault))
    active.vault = vault
  }
  return active.vault
}
let worker: Worker | undefined,
  sequence = 0
const pending = new Map<number, { resolve: (v: any) => void; reject: (err: Error) => void }>()
export async function query<T>(path: string, init?: RequestInit): Promise<T> {
  if (path.startsWith('search?') && !Object.values(active.vault).some((v) => v.owned)) {
    const params = new URLSearchParams(path.split('?')[1])
    if (
      params.get('limit') === '20' &&
      [...params.keys()].every((k) => ['limit', 'guest', 'revision'].includes(k))
    ) {
      try {
        const r = await fetch('/catalogue/first.json?v=' + catalogue.version)
        if (r.ok) {
          const data = await r.json()
          if (data?.items?.length === 20) return data
        }
      } catch {
        /* fall through to the complete catalogue */
      }
    }
  }
  if (path === 'popular') {
    const response = await fetch('/catalogue/popular.json')
    if (!response.ok) throw Error('Could not load popular picks.')
    return response.json()
  }
  if (/^(recommend|swipe)([/?]|$)/.test(path)) {
    const session = active
    session.community = await refreshTrends()
    if (session !== active) throw new DOMException('Cancelled', 'AbortError')
  }
  if (!worker) {
    worker = new Worker(new URL('./catalogue.worker.ts', import.meta.url), { type: 'module' })
    worker.onmessage = ({ data }) => {
      const p = pending.get(data.key)
      pending.delete(data.key)
      if (data.error) p?.reject(Error('Unable to load this page'))
      else p?.resolve(data.result)
    }
    worker.onerror = () => {
      for (const p of pending.values()) p.reject(Error('Catalogue unavailable'))
      pending.clear()
      worker?.terminate()
      worker = undefined
    }
  }
  const key = ++sequence
  const body = init?.body ? JSON.parse(String(init.body)) : {}
  return new Promise<T>((resolve, reject) => {
    pending.set(key, { resolve, reject })
    init?.signal?.addEventListener(
      'abort',
      () => {
        pending.delete(key)
        reject(new DOMException('Cancelled', 'AbortError'))
      },
      { once: true },
    )
    worker!.postMessage({ key, path, body, profile: active.vault, community: active.community })
  })
}
