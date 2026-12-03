import { getToken } from './api'
import { SUPABASE_ANON_KEY, SUPABASE_URL } from './config'
import type { Booking } from './types'

declare global { interface Window { Razorpay?: any } }

const FN_URL = `${SUPABASE_URL}/functions/v1/rr-razorpay`

let loading: Promise<void> | null = null
export function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  if (!loading) {
    loading = new Promise((resolve, reject) => {
      const s = document.createElement('script')
      s.src = 'https://checkout.razorpay.com/v1/checkout.js'
      s.async = true
      s.onload = () => resolve()
      s.onerror = () => { loading = null; reject(new Error('Could not load the payment page. Check your internet and try again.')) }
      document.head.appendChild(s)
    })
  }
  return loading
}

async function call<T = any>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch(FN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY, ...(SUPABASE_ANON_KEY.startsWith('ey') ? { Authorization: `Bearer ${SUPABASE_ANON_KEY}` } : {}) },
    body: JSON.stringify(body),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error('rr-razorpay', res.status, data)
    if (res.status === 401 && !data?.error) throw new Error('Payment service is not set up correctly (401). Please WhatsApp us to book.')
    if (res.status === 404) throw new Error('Payment service is not set up yet (404). Please WhatsApp us to book.')
    throw new Error(data?.error || data?.message || data?.msg || 'Payment service is not reachable. Please try again.')
  }
  return data as T
}

export type PayResult = { status: 'paid'; booking: Booking & { refund_due?: boolean } } | { status: 'dismissed' }

/** Opens Razorpay Checkout for a booking. Resolves when the payment is verified by the server, or the family closes it. */
export async function payForBooking(bookingId: string): Promise<PayResult> {
  const token = getToken()
  if (!token) throw new Error('Please log in first')
  const [order] = await Promise.all([call({ action: 'order', token, booking_id: bookingId }), loadCheckout()])
  if (order.already_paid) return { status: 'paid', booking: order.booking }

  return new Promise<PayResult>((resolve, reject) => {
    let settled = false
    const rz = new window.Razorpay({
      key: order.key_id,
      order_id: order.order_id,
      amount: order.amount,
      currency: order.currency,
      name: 'Razano Rapid',
      description: `Nurse visit ${order.ref}${order.patient ? ' · ' + order.patient : ''}`,
      image: `${window.location.origin}/icon-192.png`,
      prefill: order.prefill,
      notes: { booking_id: bookingId, ref: order.ref },
      theme: { color: '#0052CC' },
      retry: { enabled: true },
      handler: async (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => {
        settled = true
        try {
          const r = await call<{ booking: Booking }>({ action: 'verify', token, booking_id: bookingId, ...resp })
          resolve({ status: 'paid', booking: r.booking })
        } catch (e) {
          reject(new Error(`${(e as Error).message}. If money was deducted, it will be confirmed automatically in a few minutes — or WhatsApp us your payment ID ${resp.razorpay_payment_id}.`))
        }
      },
      modal: { ondismiss: () => { if (!settled) resolve({ status: 'dismissed' }) }, confirm_close: true },
    })
    rz.open()
  })
}
