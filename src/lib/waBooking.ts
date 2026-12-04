import type { Address, Patient, Service, User } from './types'
import { timeLabel } from './format'

/**
 * Short WhatsApp booking message. Prefilled with whatever the family has already
 * entered on the site; blanks are left for them to fill. Nikita collects the rest
 * (allergies, prescription photo, payment link) in the chat.
 */
export function waBookingText(o: {
  user?: User | null
  patient?: Patient | null
  address?: Address | null
  chosen?: Service[]
  slot?: string | null
  services?: Service[]
} = {}): string {
  const { user, patient: p, address: a, chosen = [], slot } = o

  const patient = p?.name ? `${p.name}${p.age ? `, ${p.age}` : ''}` : ''
  const service = chosen.map(s => `${s.name} (₹${s.price})`).join(', ')
  const when = slot
    ? `${new Date(slot).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' })}, ${timeLabel(slot)}`
    : ''
  const address = a ? [a.line1, a.line2, a.sector ? `Sector ${a.sector}` : ''].filter(Boolean).join(', ') : ''
  const pin = a?.lat != null && a?.lng != null ? `https://maps.google.com/?q=${a.lat},${a.lng}` : ''

  return [
    'Hi Razano Rapid, I’d like to book a nurse visit 🙏',
    '',
    `Patient name & age: ${patient}`,
    `Service needed: ${service}`,
    `Date & time: ${when}`,
    `Address (society, sector): ${address}`,
    `Your name: ${user?.name ?? ''}`,
    '',
    pin ? `Location: ${pin}` : '📍 Please also share your location pin',
  ].join('\n')
}
