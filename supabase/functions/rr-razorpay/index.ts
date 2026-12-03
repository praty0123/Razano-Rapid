// Supabase Edge Function: rr-razorpay
// Creates Razorpay orders, verifies payments, and receives Razorpay webhooks.
// Secrets needed (Supabase → Edge Functions → Secrets):
//   RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET, RAZORPAY_WEBHOOK_SECRET
// SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are provided by Supabase automatically.
// Deploy with "Verify JWT" switched OFF (Razorpay webhooks don't send a Supabase JWT).

const KEY_ID = Deno.env.get('RAZORPAY_KEY_ID') ?? ''
const KEY_SECRET = Deno.env.get('RAZORPAY_KEY_SECRET') ?? ''
const WEBHOOK_SECRET = Deno.env.get('RAZORPAY_WEBHOOK_SECRET') ?? ''
const SB_URL = Deno.env.get('SUPABASE_URL') ?? ''
const SB_KEY = (() => {
  // legacy service_role key, or the new "secret" key on newer projects
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')
  if (legacy) return legacy
  try { const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}'); if (keys.default) return keys.default as string } catch { /* */ }
  return Deno.env.get('SUPABASE_SECRET_KEY') ?? ''
})()

const ALLOWED = ['https://www.razanorapid.in', 'https://razanorapid.in', 'http://localhost:5173', 'http://localhost:4173']

function cors(origin: string | null) {
  const o = origin && (ALLOWED.includes(origin) || origin.endsWith('.vercel.app')) ? origin : ALLOWED[0]
  return {
    'Access-Control-Allow-Origin': o,
    'Access-Control-Allow-Headers': 'content-type, apikey, authorization, x-client-info',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  }
}

function json(body: unknown, status: number, origin: string | null) {
  return new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(origin) } })
}

async function db<T = any>(fn: string, args: Record<string, unknown>): Promise<T> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', apikey: SB_KEY }
  if (SB_KEY.startsWith('ey')) headers.Authorization = `Bearer ${SB_KEY}`
  const res = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, { method: 'POST', headers, body: JSON.stringify(args) })
  const text = await res.text()
  const data = text ? JSON.parse(text) : null
  if (!res.ok) throw new Error(data?.message || `Database error (${fn})`)
  return data as T
}

async function rzp<T = any>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`https://api.razorpay.com/v1${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(`${KEY_ID}:${KEY_SECRET}`), ...(init.headers ?? {}) },
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data?.error?.description || 'Razorpay error')
  return data as T
}

async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(msg))
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, '0')).join('')
}

function safeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

Deno.serve(async req => {
  const origin = req.headers.get('origin')
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors(origin) })
  if (req.method !== 'POST') return json({ error: 'Method not allowed' }, 405, origin)
  if (!KEY_ID || !KEY_SECRET) return json({ error: 'Payments are not set up yet' }, 500, origin)

  const raw = await req.text()

  // ---------- Razorpay webhook (backup if the family closes the app after paying) ----------
  const whSig = req.headers.get('x-razorpay-signature')
  if (whSig) {
    if (!WEBHOOK_SECRET || !safeEqual(await hmacHex(WEBHOOK_SECRET, raw), whSig)) return json({ error: 'Bad signature' }, 401, origin)
    const ev = JSON.parse(raw)
    if (ev.event === 'payment.captured' || ev.event === 'order.paid') {
      const p = ev.payload?.payment?.entity
      if (p?.order_id) {
        try { await db('rr_pay_mark_paid', { p_order: p.order_id, p_payment: p.id, p_amount: p.amount }) }
        catch (e) { console.error('webhook mark_paid', p.order_id, (e as Error).message) }
      }
    }
    return json({ ok: true }, 200, origin)
  }

  let body: any
  try { body = JSON.parse(raw) } catch { return json({ error: 'Bad request' }, 400, origin) }

  try {
    // ---------- 1. create (or reuse) the order for a booking ----------
    if (body.action === 'order') {
      const prep = await db('rr_pay_prepare', { p_token: body.token, p_booking: body.booking_id })
      if (prep.already_paid) return json({ already_paid: true, booking: prep.booking }, 200, origin)
      let orderId: string | null = prep.order_id
      if (orderId) {
        const o = await rzp(`/orders/${orderId}`)
        if (o.amount !== prep.amount || o.status === 'paid') orderId = null
      }
      if (!orderId) {
        const o = await rzp('/orders', {
          method: 'POST',
          body: JSON.stringify({ amount: prep.amount, currency: 'INR', receipt: prep.ref, notes: { booking_id: prep.id, ref: prep.ref } }),
        })
        orderId = o.id
        await db('rr_pay_set_order', { p_booking: prep.id, p_order: orderId })
      }
      return json({
        key_id: KEY_ID, order_id: orderId, amount: prep.amount, currency: 'INR', ref: prep.ref,
        prefill: { name: prep.name, contact: prep.phone, email: prep.email ?? undefined }, patient: prep.patient,
      }, 200, origin)
    }

    // ---------- 2. verify the payment the browser reports ----------
    if (body.action === 'verify') {
      const { razorpay_order_id: oid, razorpay_payment_id: pid, razorpay_signature: sig } = body
      if (!oid || !pid || !sig) return json({ error: 'Missing payment details' }, 400, origin)
      if (!safeEqual(await hmacHex(KEY_SECRET, `${oid}|${pid}`), sig)) return json({ error: 'Payment could not be verified' }, 400, origin)
      let pay = await rzp(`/payments/${pid}`)
      if (pay.order_id !== oid) return json({ error: 'Payment does not match the order' }, 400, origin)
      if (pay.status === 'authorized') pay = await rzp(`/payments/${pid}/capture`, { method: 'POST', body: JSON.stringify({ amount: pay.amount, currency: 'INR' }) })
      if (pay.status !== 'captured') return json({ error: 'Payment not completed' }, 400, origin)
      const booking = await db('rr_pay_mark_paid', { p_order: oid, p_payment: pid, p_amount: pay.amount })
      return json({ booking }, 200, origin)
    }

    return json({ error: 'Unknown action' }, 400, origin)
  } catch (e) {
    return json({ error: (e as Error).message }, 400, origin)
  }
})
