import { useState } from 'react'
import { toast } from 'sonner'
import { rupees } from '../lib/format'
import { payForBooking } from '../lib/razorpay'
import type { Booking } from '../lib/types'
import { Icon } from './ui'

/** Payment card on the visit page. Unpaid bookings pay through Razorpay; the server confirms. */
export function UpiPayCard({ booking, onUpdated, flat = false }: { booking: Booking; onUpdated: (b: Booking) => void; flat?: boolean }) {
  const [busy, setBusy] = useState(false)
  const wrap = flat ? 'flex flex-col gap-space-md' : 'bg-surface-container-lowest rounded-xl p-space-md shadow-sm space-y-space-md'

  if (booking.total <= 0) {
    return (
      <div className={wrap}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-verified-emerald-light text-secondary flex items-center justify-center"><Icon name="volunteer_activism" className="text-[22px]" /></div>
          <div>
            <div className="font-headline-sm text-headline-sm text-on-surface">Free visit</div>
            <p className="font-body-sm text-body-sm text-on-surface-variant">No payment needed for this visit.</p>
          </div>
        </div>
      </div>
    )
  }

  if (booking.pay_status !== 'unpaid') {
    return (
      <div className={wrap}>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-verified-emerald-light text-secondary flex items-center justify-center"><Icon name={booking.pay_status === 'paid' ? 'check_circle' : 'hourglass_top'} fill className="text-[24px]" /></div>
          <div>
            <div className="font-headline-sm text-headline-sm text-on-surface">{booking.pay_status === 'paid' ? `${rupees(booking.total)} paid` : 'Payment being confirmed'}</div>
            <p className="font-body-sm text-body-sm text-on-surface-variant">
              {booking.pay_status === 'paid' ? `Received${booking.paid_via ? ' via ' + booking.paid_via.toUpperCase() : ''}. Thank you!` : `We'll match your UPI payment${booking.pay_ref ? ` (Ref ${booking.pay_ref})` : ''} and confirm.`}
            </p>
          </div>
        </div>
      </div>
    )
  }

  const pay = async () => {
    setBusy(true)
    try {
      const r = await payForBooking(booking.id)
      if (r.status === 'paid') { onUpdated(r.booking); toast.success('Payment received. Your visit is confirmed!') }
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  if (booking.status === 'cancelled') return null

  return (
    <div className={wrap}>
      <div className="flex items-center justify-between">
        <div>
          <h3 className="font-headline-sm text-headline-sm text-on-surface">Complete payment</h3>
          <p className="font-body-sm text-body-sm text-on-surface-variant">Your slot is held for 20 mins from booking.</p>
        </div>
        <span className="font-headline-sm text-headline-sm text-primary">{rupees(booking.total)}</span>
      </div>
      <button type="button" onClick={pay} disabled={busy}
        className="w-full h-[52px] bg-primary text-on-primary rounded-xl flex items-center justify-center gap-2 shadow-md active:scale-[0.98] transition-all disabled:opacity-60">
        <Icon name="lock" className="text-[22px]" />
        <span className="font-label-lg text-label-lg">{busy ? 'Opening secure payment…' : `Pay ${rupees(booking.total)} securely`}</span>
      </button>
      <p className="font-body-sm text-body-sm text-outline text-center">UPI · Cards · Net banking · Wallets — secured by Razorpay</p>
    </div>
  )
}
