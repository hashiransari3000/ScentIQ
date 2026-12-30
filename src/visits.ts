import { heartbeat } from './client'
// One random browser ID, never a username, URL, referrer or search term.
export function countVisitors() {
  if (
    location.hostname !== 'scentiq-test.amplify.app' ||
    navigator.doNotTrack === '1' ||
    navigator.webdriver ||
    ('globalPrivacyControl' in navigator && navigator.globalPrivacyControl)
  )
    return
  const key = 'scentiq-visitor-v2'
  let pending = false
  async function pulse() {
    if (document.visibilityState !== 'visible' || pending || !navigator.onLine) return
    pending = true
    try {
      const now = Date.now()
      const last = Number(localStorage.getItem(key + '-time'))
      if (last && now >= last && now - last < 30000) return
      let id = localStorage.getItem(key)
      if (!id) {
        id = crypto.randomUUID()
        localStorage.setItem(key, id)
      }
      if (await heartbeat(id)) localStorage.setItem(key + '-time', String(now))
    } catch {
      /* Counting never blocks the visitor. */
    } finally {
      pending = false
    }
  }
  const run = () => {
    if (navigator.locks)
      void navigator.locks
        .request(key, { ifAvailable: true }, (lock) => (lock ? pulse() : undefined))
        .catch(() => {})
    else void pulse()
  }
  setTimeout(run, 2000)
  setInterval(run, 45000)
  document.addEventListener('visibilitychange', run)
  window.addEventListener('online', run)
}
