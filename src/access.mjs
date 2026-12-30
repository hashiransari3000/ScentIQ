export const previewDomain = '@example.invalid'
export function emailAddress(value) {
  const email = String(value || '')
    .trim()
    .toLowerCase()
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.endsWith('.invalid') || email.length > 254)
    throw Error('Enter a valid email address for password recovery.')
  return email
}
export function identity(value) {
  const id = String(value || '')
    .trim()
    .toLowerCase()
  if (id.includes('@')) return { email: emailAddress(id), name: id.split('@')[0].slice(0, 40) }
  if (!/^[a-z0-9_]{3,24}$/.test(id) || id === 'guest')
    throw Error('Use an email or a username with 3–24 letters, numbers or underscores.')
  return { email: id + previewDomain, name: id }
}
export function accessMessage(op, failure) {
  const e = failure || {},
    status = Number(e.status || e.statusCode || 0),
    code = String(e.code || '')
  if (status === 429 || /rate.limit/i.test(code))
    return 'Too many attempts. Please wait a minute and try again.'
  if (code === 'PASSWORD_TOO_SHORT') return 'Use at least 12 characters for your password.'
  if (op === 'reset' && (/TOKEN|EXPIRED/.test(code) || status === 400))
    return 'This link expired or was already used. Request another reset link.'
  if (
    status >= 500 ||
    (status === 0 && !code) ||
    /NETWORK|FETCH|TIMEOUT|UNAVAILABLE|INTERNAL/.test(code)
  ) {
    if (op === 'register')
      return 'We couldn’t confirm your sign-up. Try signing in with the same details before registering again.'
    return 'We couldn’t reach the account service. Check your connection and try again shortly.'
  }
  if (op === 'register')
    return 'Couldn’t create this account. Try signing in or use another email or username.'
  if (op === 'login') return 'Check your email or username and password, then try again.'
  if (op === 'link') return 'Couldn’t link that email. Check the address and try again.'
  return 'This request couldn’t be completed. Please try again later.'
}
export async function authRequest(op, request) {
  let reply
  try {
    reply = await request()
  } catch (e) {
    throw Error(accessMessage(op, e))
  }
  if (reply.error) throw Error(accessMessage(op, reply.error))
  return reply.data
}
