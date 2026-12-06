import { getToken, rpc } from './api'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config'

const FN_URL = `${SUPABASE_URL}/functions/v1/rapid-push`

export type PushState = 'unsupported' | 'ios-install' | 'denied' | 'off' | 'on'

const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true

function urlB64ToBytes(s: string) {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(b, c => c.charCodeAt(0))
}

async function registration() {
  return navigator.serviceWorker.register('/rr-sw.js', { scope: '/' })
}

export async function pushState(): Promise<PushState> {
  if (isIOS() && !isStandalone()) return 'ios-install'
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  if (Notification.permission !== 'granted') return 'off'
  const reg = await navigator.serviceWorker.getRegistration('/')
  const sub = await reg?.pushManager.getSubscription()
  return sub ? 'on' : 'off'
}

/** Must be called from a tap (browsers only ask for permission after a user gesture). */
export async function enablePush(): Promise<PushState> {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off'
  const reg = await registration()
  await navigator.serviceWorker.ready
  const res = await fetch(FN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, ...(SUPABASE_ANON_KEY.startsWith('ey') ? { Authorization: `Bearer ${SUPABASE_ANON_KEY}` } : {}) },
    body: JSON.stringify({ action: 'key' }),
  })
  const { publicKey, error } = await res.json().catch(() => ({}))
  if (!res.ok || !publicKey) throw new Error(error || 'Alerts service is not set up yet')
  let sub = await reg.pushManager.getSubscription()
  if (sub && sub.options.applicationServerKey) {
    const cur = new Uint8Array(sub.options.applicationServerKey)
    const want = urlB64ToBytes(publicKey)
    if (cur.length !== want.length || cur.some((x, i) => x !== want[i])) { await sub.unsubscribe(); sub = null }
  }
  sub ??= await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlB64ToBytes(publicKey) })
  await rpc('rr_push_subscribe', { p_sub: sub.toJSON(), p_ua: navigator.userAgent.slice(0, 200) })
  return 'on'
}

export async function disablePush() {
  const reg = await navigator.serviceWorker.getRegistration('/')
  const sub = await reg?.pushManager.getSubscription()
  if (sub) {
    if (getToken()) await rpc('rr_push_unsubscribe', { p_endpoint: sub.endpoint }).catch(() => {})
    await sub.unsubscribe()
  }
}

export const sendTestPush = () => rpc('rr_push_test')

/** Can this browser ask for notifications right now? (false on iPhone Safari unless opened from the home screen) */
export function canAskPush() {
  return !(isIOS() && !isStandalone()) && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window && Notification.permission === 'default'
}

/** Keep the server copy fresh (phones sometimes rotate the subscription). */
export async function resyncPush() {
  try {
    if ((await pushState()) !== 'on') return
    const reg = await navigator.serviceWorker.getRegistration('/')
    const sub = await reg?.pushManager.getSubscription()
    if (sub) await rpc('rr_push_subscribe', { p_sub: sub.toJSON(), p_ua: navigator.userAgent.slice(0, 200) })
  } catch { /* best effort */ }
}
