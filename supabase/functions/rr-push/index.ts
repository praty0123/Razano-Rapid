// Supabase Edge Function: rr-push
// Sends phone notifications (Web Push) to Razano Rapid nurses and the team.
// No secrets to add: it creates its own push keys on first use and stores them in the database.
// SUPABASE_URL and the service key are provided by Supabase automatically.
// Deploy with "Verify JWT" switched OFF (the database and the website call it directly).

const SB_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SB_KEY = (() => {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (legacy) return legacy
  try { const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); if (keys.default) return keys.default as string } catch { /* */ }
  return Deno.env.get('SUPABASE_SECRET_KEY') ?? ''
})()
const CONTACT = 'mailto:pratyaksh@razano.in'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json', ...CORS } })

async function db<T = any>(fn: string, args: Record<string, unknown> = {}): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: SB_KEY }
  if (SB_KEY.startsWith('ey')) headers.Authorization = `Bearer ${SB_KEY}`
  const res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) throw new Error(data?.message || `Database error (${fn})`)
  return data as T
}

// ---------- base64url ----------
const enc = new TextEncoder()
function b64u(buf: ArrayBuffer | Uint8Array) {
  const b = buf instanceof Uint8Array ? buf : new Uint8Array(buf)
  let s = ''
  for (const x of b) s += String.fromCharCode(x)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}
function unb64u(s: string) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4))
  return Uint8Array.from(bin, c => c.charCodeAt(0))
}
function concat(...parts: Uint8Array[]) {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0))
  let o = 0
  for (const p of parts) { out.set(p, o); o += p.length }
  return out
}

// ---------- VAPID keys (created once, kept in rr_config) ----------
type Vapid = { publicKey: string; privateJwk: JsonWebKey }
let vapidCache: { v: Vapid; key: CryptoKey } | null = null

async function getVapid() {
  if (vapidCache) return vapidCache
  let v = await db<Vapid | null>('rr_push_vapid')
  if (!v?.publicKey) {
    const kp = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']) as CryptoKeyPair
    const fresh: Vapid = {
      publicKey: b64u(await crypto.subtle.exportKey('raw', kp.publicKey)),
      privateJwk: await crypto.subtle.exportKey('jwk', kp.privateKey),
    }
    v = await db<Vapid>('rr_push_set_vapid', { p: fresh })   // if two calls race, the first saved key wins
  }
  const key = await crypto.subtle.importKey('jwk', v!.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign'])
  vapidCache = { v: v!, key }
  return vapidCache
}

async function vapidHeader(endpoint: string) {
  const { v, key } = await getVapid()
  const aud = new URL(endpoint).origin
  const head = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })))
  const body = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: CONTACT })))
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(`${head}.${body}`))
  return `vapid t=${head}.${body}.${b64u(sig)}, k=${v.publicKey}`
}

// ---------- payload encryption (RFC 8291, aes128gcm) ----------
async function hmac(key: Uint8Array, data: Uint8Array) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data))
}

export async function encryptPayload(p256dh: string, authSecret: string, plaintext: Uint8Array) {
  const uaPublic = unb64u(p256dh)
  const auth = unb64u(authSecret)
  const as = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']) as CryptoKeyPair
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey))
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, [])
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, as.privateKey, 256))

  const prkKey = await hmac(auth, ecdh)
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])))
  const salt = crypto.getRandomValues(new Uint8Array(16))
  const prk = await hmac(salt, ikm)
  const cek = (await hmac(prk, enc.encode('Content-Encoding: aes128gcm\0\x01'))).slice(0, 16)
  const nonce = (await hmac(prk, enc.encode('Content-Encoding: nonce\0\x01'))).slice(0, 12)

  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt'])
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, concat(plaintext, new Uint8Array([2]))))
  const rs = new Uint8Array([0, 0, 16, 0])   // record size 4096
  return concat(salt, rs, new Uint8Array([asPublic.length]), asPublic, cipher)
}

type Sub = { id: string; endpoint: string; p256dh: string; auth: string }
type Item = { id: number; title: string; body: string; url: string; tag: string | null; urgent: boolean; subs: Sub[] }

async function sendOne(sub: Sub, item: Item) {
  const payload = enc.encode(JSON.stringify({ title: item.title, body: item.body, url: item.url, tag: item.tag, urgent: item.urgent }))
  const res = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidHeader(sub.endpoint),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: item.urgent ? '3600' : '86400',
      Urgency: item.urgent ? 'high' : 'normal',
    },
    body: await encryptPayload(sub.p256dh, sub.auth, payload),
  })
  await res.body?.cancel()
  return res.status
}

async function flush() {
  let total = 0
  for (let round = 0; round < 5; round++) {
    const items = await db<Item[]>('rr_push_take', { p_limit: 50 })
    if (!items.length) break
    const sent: number[] = [], failed: { id: number; error: string }[] = [], dead: string[] = [], ok_subs: string[] = []
    await Promise.all(items.map(async item => {
      if (!item.subs.length) { sent.push(item.id); return }   // nobody has alerts on: nothing to send
      let anyOk = false, lastErr = ''
      await Promise.all(item.subs.map(async s => {
        try {
          const st = await sendOne(s, item)
          if (st >= 200 && st < 300) { anyOk = true; ok_subs.push(s.id) }
          else if (st === 404 || st === 410) dead.push(s.id)           // phone unsubscribed / app removed
          else lastErr = `push service ${st}`
        } catch (e) { lastErr = (e as Error).message }
      }))
      if (anyOk || !lastErr) sent.push(item.id); else failed.push({ id: item.id, error: lastErr })
    }))
    await db('rr_push_done', { p: { sent, failed, dead, ok_subs } })
    total += items.length
  }
  return total
}

if (typeof Deno !== 'undefined' && Deno.serve) Deno.serve(async req => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405)
  let body: any = {}
  try { body = JSON.parse((await req.text()) || '{}') } catch { /* empty body = flush */ }
  try {
    if (body.action === 'key') return json({ publicKey: (await getVapid()).v.publicKey })
    return json({ processed: await flush() })
  } catch (e) {
    console.error('rr-push', (e as Error).message)
    return json({ error: (e as Error).message }, 500)
  }
})
