import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { disablePush, enablePush, pushState, resyncPush, sendTestPush, type PushState } from '../lib/push'
import { Icon } from './ui'

/** "Turn on booking alerts" card for nurses and the team. Shrinks to one line once alerts are on. */
export function PushAlerts({ who }: { who: 'nurse' | 'admin' | 'family' }) {
  const [state, setState] = useState<PushState | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => { pushState().then(s => { setState(s); if (s === 'on') resyncPush() }).catch(() => setState('unsupported')) }, [])
  if (!state) return null
  // families: only offer it where it can actually work; no setup instructions
  if (who === 'family' && (state === 'ios-install' || state === 'denied' || state === 'unsupported')) return null

  const turnOn = async () => {
    setBusy(true)
    try {
      const s = await enablePush(); setState(s)
      if (s === 'on') { toast.success(who === 'family' ? 'Updates are on for this phone' : 'Alerts are on for this phone'); if (who !== 'family') sendTestPush().catch(() => {}) }
      else if (s === 'denied') toast.error('Notifications were blocked. Allow them in settings.')
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const test = async () => {
    setBusy(true)
    try { await sendTestPush(); toast('Test alert sent — it should arrive in a few seconds') } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  const turnOff = async () => { setBusy(true); try { await disablePush(); setState('off') } finally { setBusy(false) } }

  if (state === 'on') {
    return (
      <div className="flex items-center gap-2 rounded-lg bg-verified-emerald-light px-3 py-2">
        <Icon name="notifications_active" className="text-[18px] text-secondary" fill />
        <span className="font-label-md text-label-md text-secondary flex-1">{who === 'family' ? 'Visit updates on for this phone' : 'Booking alerts on for this phone'}</span>
        <button type="button" onClick={test} disabled={busy} className="font-label-md text-label-md text-primary underline">Test</button>
        <button type="button" onClick={turnOff} disabled={busy} className="font-label-md text-label-md text-on-surface-variant underline">Off</button>
      </div>
    )
  }

  const lead = who === 'nurse'
    ? 'Your phone rings for every new visit, even when this site is closed.'
    : who === 'family'
      ? 'We’ll tell you when your nurse accepts, arrives and finishes — even if this page is closed.'
      : 'Get a notification for every new booking, cancellation and refund.'

  return (
    <div className="rounded-xl border-2 border-primary-container bg-[#F0F7FF] p-3 flex flex-col gap-2">
      <div className="flex items-start gap-2.5">
        <div className="w-9 h-9 rounded-full bg-primary-container flex items-center justify-center flex-shrink-0">
          <Icon name="notifications" className="text-[20px] text-white" fill />
        </div>
        <div className="min-w-0">
          <div className="font-label-lg text-label-lg text-on-surface">{who === 'family' ? 'Get visit updates on this phone' : 'Turn on booking alerts'}</div>
          <p className="font-body-sm text-body-sm text-on-surface-variant">
            {state === 'ios-install' && <>On iPhone: tap <Icon name="ios_share" className="text-[15px] align-[-3px]" /> <b>Share</b> → <b>Add to Home Screen</b>, then open Razano Rapid from the new home-screen icon and turn alerts on there.</>}
            {state === 'denied' && <>Notifications are blocked for this site. Open your browser settings → Site settings → Notifications → allow razanorapid.in, then reload.</>}
            {state === 'unsupported' && <>This browser can’t show alerts. Use Chrome on Android, or Safari from the home-screen icon on iPhone.</>}
            {state === 'off' && lead}
          </p>
        </div>
      </div>
      {state === 'off' && (
        <button type="button" onClick={turnOn} disabled={busy}
          className="h-11 rounded-lg bg-primary text-on-primary font-label-lg text-label-lg flex items-center justify-center gap-2 active:scale-[0.98] disabled:opacity-60">
          <Icon name="notifications_active" className="text-[20px]" /> {busy ? 'Turning on…' : who === 'family' ? 'Turn on updates' : 'Turn on alerts'}
        </button>
      )}
    </div>
  )
}
