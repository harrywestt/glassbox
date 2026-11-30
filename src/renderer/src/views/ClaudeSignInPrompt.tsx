import { useEffect, useState } from 'react'
import type { SignInState } from '../../../shared/events'
import { Icon } from '../components/ui'
import { tr } from '../../../shared/i18n'
import { SignIn } from './AccountsButton'

type Reason = 'expired' | 'requested'

let reason: Reason | null = null
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

/**
 * Opens the Claude sign-in dialog. `/login` typed in a session starts the sign-in straight away (the
 * SDK's Claude can't run /login itself); a reply refusing the sign-in asks first.
 */
export function openClaudeSignIn(why: Reason) {
  reason = why
  notify()
  if (why === 'requested') void window.glassbox.accounts.signIn('claude')
}

/**
 * Signing in to Claude again, from any tab: shown when a session's reply says the sign-in has
 * expired ("Login expired · Run /login"), or when you type /login. Uses the same in-app sign-in as
 * the Accounts panel. No model calls.
 */
export function ClaudeSignInPrompt() {
  const [, tick] = useState(0)
  const [signing, setSigning] = useState<SignInState | null>(null)

  useEffect(() => {
    const l = () => tick((n) => n + 1)
    listeners.add(l)
    const offLogin = window.glassbox.accounts.onClaudeLogin(({ works }) => {
      if (!works && !reason) openClaudeSignIn('expired')
    })
    const offSignIn = window.glassbox.accounts.onSignIn((st) => {
      if (st.id !== 'claude') return
      setSigning(st)
      // Signed in: put the dialog away after a moment.
      if (st.status === 'done')
        setTimeout(() => {
          reason = null
          setSigning(null)
          notify()
        }, 2500)
    })
    return () => {
      listeners.delete(l)
      offLogin()
      offSignIn()
    }
  }, [])

  if (!reason) return null

  const close = () => {
    if (signing?.status === 'running') void window.glassbox.accounts.signInCancel('claude')
    reason = null
    setSigning(null)
    notify()
  }
  const start = () => void window.glassbox.accounts.signIn('claude')

  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="dialog admin-modal" role="dialog" aria-modal="true" aria-labelledby="claude-signin-title">
        <div className="admin-modal-icon">
          <Icon name="account" />
        </div>
        <h2 id="claude-signin-title">{reason === 'expired' ? tr('claudeSignIn.expiredTitle') : tr('claudeSignIn.requestedTitle')}</h2>
        <p>{reason === 'expired' ? tr('claudeSignIn.expiredBody') : tr('claudeSignIn.requestedBody')}</p>
        {signing ? (
          <>
            <SignIn s={signing} onClose={close} />
            {signing.status === 'done' && <p className="muted small">{tr('claudeSignIn.sendAgain')}</p>}
          </>
        ) : (
          <div className="dialog-actions">
            <button onClick={close}>{tr('claudeSignIn.notNow')}</button>
            <button className="primary" onClick={start}>
              <Icon name="account" /> {tr('claudeSignIn.signIn')}
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
