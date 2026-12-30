import { useEffect, useRef, useState, type FormEvent } from 'react'
import {
  UserRound,
  ChevronDown,
  X,
  Eye,
  EyeOff,
  LogOut,
  ShieldCheck,
  ArrowRight,
  Cloud,
  LockKeyhole,
} from 'lucide-react'
import { account, recovery, type Account } from './client'
import { go } from './core'

const params = new URLSearchParams(location.search)
let resetKey = params.has('recover') ? params.get('token') || '' : ''
let landing = params.has('passwordChanged')
  ? 'changed'
  : params.has('recover')
    ? resetKey
      ? 'reset'
      : 'forgot'
    : params.has('linked')
      ? 'linked'
      : ''
if (landing) {
  history.replaceState(history.state, '', location.pathname + location.hash)
  params.delete('token')
}
const titles: Record<string, string> = {
  login: 'Sign in to ScentIQ',
  register: 'Create your account',
  settings: 'Your account',
  clear: 'Clear your vault?',
  logout: 'Sign out?',
  forgot: 'Reset your password',
  reset: 'Choose a new password',
  link: 'Add recovery email',
  sent: 'Check your inbox',
  linked: 'Email confirmed',
  changed: 'Password changed',
  linkSent: 'Check your inbox',
}
const messages: Record<string, string> = {
  sent: 'If this email belongs to an account, a reset link is on its way. Check your spam folder too.',
  linkSent:
    'Follow the confirmation link to finish adding your email. Until then, keep using your username.',
  linked: 'Use your confirmed email address the next time you sign in.',
  changed: 'Sign in again with your new password.',
}
export function AccountMenu({ me, changed }: { me: Account; changed: (a: Account) => void }) {
  const [menu, open] = useState(false),
    [mode, choose] = useState('login'),
    [busy, wait] = useState(false),
    [error, report] = useState(''),
    [visible, reveal] = useState(false),
    [address, setAddress] = useState('')
  const dialog = useRef<HTMLDialogElement>(null)
  const register = mode === 'register',
    reset = mode === 'reset',
    link = mode === 'link',
    clearing = mode === 'clear'
  function enter(next: string) {
    open(false)
    choose(next)
    report('')
    reveal(false)
    if (!dialog.current?.open) dialog.current?.showModal()
  }
  useEffect(() => {
    if (landing) {
      const dest = landing
      landing = ''
      enter(dest)
    }
    const start = () => enter(me.user ? 'settings' : 'login')
    window.addEventListener('account', start)
    return () => window.removeEventListener('account', start)
  }, [me.user])
  async function request(op: string, body: Record<string, unknown> = {}) {
    if (busy) return
    wait(true)
    report('')
    try {
      const next = await account(op, body)
      dialog.current?.close()
      open(false)
      changed(next)
      go('vault')
    } catch (e) {
      report(e instanceof Error ? e.message : 'Please try again.')
    } finally {
      wait(false)
    }
  }
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const data = new FormData(e.currentTarget)
    const password = String(data.get('password') || '')
    if (mode === 'login' || register) return request(mode, { username: address, password })
    if (reset && password !== data.get('repeatPassword')) {
      report('The passwords don’t match.')
      return
    }
    wait(true)
    report('')
    try {
      await recovery(mode, String(data.get('email') || ''), password, resetKey)
      if (reset) {
        resetKey = ''
        location.replace(location.origin + '/?passwordChanged=1#discover')
      } else enter(link ? 'linkSent' : 'sent')
    } catch (e) {
      report(e instanceof Error ? e.message : 'Please try again.')
    } finally {
      wait(false)
    }
  }
  const passwordField = (
    <label>
      {reset ? 'New password' : 'Password'}
      <span className="pass">
        <input
          name="password"
          autoComplete={register || reset ? 'new-password' : 'current-password'}
          type={visible ? 'text' : 'password'}
          minLength={12}
          maxLength={128}
          placeholder={register || reset ? 'At least 12 characters' : 'Your password'}
          required
        />
        <button
          type="button"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => reveal(!visible)}
        >
          {visible ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </span>
    </label>
  )
  return (
    <>
      <div
        className="guests"
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) open(false)
        }}
        onKeyDown={(e) => {
          if (e.key === 'Escape') open(false)
        }}
      >
        <button
          className="guest"
          aria-label={me.user ? 'Account for ' + me.user : 'Sign in'}
          aria-expanded={menu}
          onClick={() => (me.user ? open(!menu) : enter('login'))}
        >
          <span>{me.user ? me.user[0].toUpperCase() : <UserRound size={19} />}</span>
          {me.user ? <strong>{me.user}</strong> : 'Sign in'}
          {me.user && <ChevronDown size={15} />}
        </button>
        {menu && (
          <div className="menu">
            <small>My account</small>
            <button onClick={() => enter('settings')}>
              Vault &amp; privacy <ShieldCheck size={17} />
            </button>
            <button
              onClick={() => {
                open(false)
                go('for-you')
              }}
            >
              Your picks
            </button>
            <button
              onClick={() => {
                open(false)
                go('quiz')
              }}
            >
              Scent quiz
            </button>
            <button onClick={() => enter('logout')}>
              Sign out <LogOut size={16} />
            </button>
          </div>
        )}
      </div>
      <dialog
        ref={dialog}
        className="account-dialog"
        aria-labelledby="account-title"
        onCancel={(e) => {
          if (busy) e.preventDefault()
        }}
        onClose={() => {
          dialog.current?.querySelector('form')?.reset()
          reveal(false)
          report('')
          setAddress('')
          resetKey = ''
        }}
      >
        <button
          className="circle dismiss"
          disabled={busy}
          aria-label="Close"
          onClick={() => dialog.current?.close()}
        >
          <X size={19} />
        </button>
        <i className="rosemark" aria-hidden="true" />
        <h2 id="account-title">{titles[mode]}</h2>
        {messages[mode] ? (
          <>
            <p role="status">{messages[mode]}</p>
            <button
              className="btn primary"
              onClick={() => (me.user ? dialog.current?.close() : enter('login'))}
            >
              {me.user ? 'Done' : 'Back to sign in'}
            </button>
          </>
        ) : reset || link || mode === 'forgot' ? (
          <form key={mode} onSubmit={submit}>
            {reset ? (
              <>
                {passwordField}
                <label>
                  Repeat password
                  <input
                    name="repeatPassword"
                    type="password"
                    minLength={12}
                    maxLength={128}
                    autoComplete="new-password"
                    required
                  />
                </label>
              </>
            ) : (
              <>
                <p>
                  {link
                    ? 'After confirmation, your email replaces your username for sign-in. Your vault stays with you.'
                    : 'Enter the email linked to your account. Username-only accounts need a linked email to recover access.'}
                </p>
                <label>
                  Email address
                  <input
                    type="email"
                    name="email"
                    autoComplete="email"
                    defaultValue={address.includes('@') ? address : ''}
                    maxLength={254}
                    placeholder="you@example.com"
                    required
                  />
                </label>
              </>
            )}
            <button className="btn primary" disabled={busy}>
              {busy
                ? 'Please wait…'
                : reset
                  ? 'Save password'
                  : link
                    ? 'Send confirmation'
                    : 'Send reset link'}
            </button>
            <button
              className="link"
              type="button"
              disabled={busy}
              onClick={() => enter(link ? 'settings' : reset ? 'forgot' : 'login')}
            >
              {link ? 'Back to settings' : reset ? 'Request a new link' : 'Back to sign in'}
            </button>
          </form>
        ) : mode === 'settings' ? (
          <>
            <p>
              Signed in as <b>{me.user}</b>. Your bottles, ratings and wishlist sync across devices.
            </p>
            {!me.hasEmail && (
              <button type="button" className="link" disabled={busy} onClick={() => enter('link')}>
                Add recovery email
              </button>
            )}
            <label className="optin">
              <input
                type="checkbox"
                disabled={busy || me.share === undefined}
                checked={!!me.share}
                onChange={(e) => request('sharing', { share: e.target.checked })}
              />
              <span>
                Use my likes and dislikes to improve community picks. My owned bottles and wishlist
                stay private.
              </span>
            </label>
            <small>
              {me.share === undefined
                ? 'Couldn’t load sharing settings. Reload to try again.'
                : 'Optional. Changes apply to new recommendations within a minute.'}
            </small>
            <button disabled={busy} className="link danger" onClick={() => enter('clear')}>
              Clear preview vault
            </button>
          </>
        ) : clearing || mode === 'logout' ? (
          <>
            <p>
              {clearing
                ? 'This removes your owned bottles, ratings and wishlist. Your account stays active.'
                : 'Your account vault stays saved. This device will return to its separate guest vault.'}
            </p>
            <button disabled={busy} className="btn primary" onClick={() => request(mode)}>
              {clearing ? 'Clear test data' : 'Sign out'}
            </button>
          </>
        ) : (
          <form onSubmit={submit} key={mode}>
            <p>
              {register
                ? 'Use an email for password recovery or choose a username. Guest picks stay on this device.'
                : 'Sign in to your Amplify vault. Accounts on the original site are separate.'}
            </p>
            <label>
              Email or username
              <input
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                minLength={3}
                maxLength={254}
                spellCheck={false}
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                placeholder="Email or username"
                required
              />
            </label>
            {passwordField}
            {register ? (
              <small>
                Use 12 or more characters. You can link an email later under Vault &amp; privacy.
              </small>
            ) : (
              <button
                type="button"
                className="link"
                disabled={busy}
                onClick={() => enter('forgot')}
              >
                Forgot password?
              </button>
            )}
            <button className="btn primary" disabled={busy}>
              {busy ? 'Please wait…' : register ? 'Create account' : 'Sign in'}
            </button>
            <button
              type="button"
              className="link"
              disabled={busy}
              onClick={() => enter(register ? 'login' : 'register')}
            >
              {register ? 'Already registered? Sign in' : 'New to ScentIQ? Create account'}
            </button>
          </form>
        )}
        {error && <p role="alert">{error}</p>}
      </dialog>
    </>
  )
}
export function SyncBanner({ guest }: { guest: string }) {
  return guest === 'Guest' ? (
    <button className="sync-banner" onClick={() => window.dispatchEvent(new Event('account'))}>
      <LockKeyhole size={19} />
      <span>
        <b>Keep your vault with you</b>Sign in to save new picks across devices.
      </span>
      <ArrowRight size={18} />
    </button>
  ) : (
    <p className="sync-label">
      <Cloud size={17} /> Saved to your account
    </p>
  )
}
