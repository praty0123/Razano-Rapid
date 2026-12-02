import type { Address, Patient, Service, User } from './types'
import { slotLabel } from './format'
import { FALLBACK_SERVICES } from './services'

/**
 * WhatsApp booking form. Same details the website asks for, prefilled with
 * whatever the family has already entered, so they only fill the blanks and send.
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
  const catalogue = (o.services?.length ? o.services : FALLBACK_SERVICES).filter(s => s.price > 0)
  const v = (x: unknown) => (x == null || x === '' ? '' : String(x))
  const gender = p?.gender === 'M' ? 'Male' : p?.gender === 'F' ? 'Female' : v(p?.gender)
  const pin = a?.lat != null && a?.lng != null ? `https://maps.google.com/?q=${a.lat},${a.lng}` : ''

  const serviceBlock = chosen.length
    ? chosen.map(s => `✅ ${s.name} – ₹${s.price}`).join('\n')
    : [
        'Number likhein (ek se zyada bhi chalega):',
        ...catalogue.map((s, i) => `${i + 1}. ${s.name} – ₹${s.price}`),
        'Meri service: ',
      ].join('\n')

  return [
    'Namaste Razano Rapid 🙏',
    'Mujhe nurse home visit book karni hai. Details:',
    '',
    '*👤 PATIENT*',
    `Naam: ${v(p?.name)}`,
    `Umar: ${v(p?.age)}`,
    `Gender (Male/Female): ${gender}`,
    `Patient aapke kya lagte hain (Papa/Mummy/Self…): ${v(p?.relation)}`,
    `Bimari / health issues (Sugar, BP, etc.): ${v(p?.notes)}`,
    'Kisi dawai se allergy: ',
    '',
    '*💉 SERVICE*',
    serviceBlock,
    '',
    '*📅 KAB CHAHIYE*',
    `Din / Date: ${slot ? new Date(slot).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' }) : ''}`,
    `Time (8 AM – 9 PM): ${slot ? slotLabel(slot) : ''}`,
    '',
    '*🏠 ADDRESS* (Sectors 47–57, Gurgaon)',
    `Flat / House no.: ${v(a?.line1)}`,
    `Society / Building: ${v(a?.line2)}`,
    `Sector: ${v(a?.sector)}`,
    `Landmark: ${v(a?.landmark)}`,
    `Location pin: ${pin || '📎 dabake “Location” bhejein'}`,
    '',
    '*📞 CONTACT*',
    `Aapka naam: ${v(user?.name)}`,
    `Aapka phone: ${v(user?.phone)}`,
    'Visit ke time ghar par kaun rahega (naam + phone): ',
    '',
    '*📄 ZAROORI*',
    '• Injection / insulin / drip ke liye doctor ki parchi ki photo bhejein',
    '• Dawai ghar par ready rakhein (hum dawai nahi laate)',
    '',
    'Payment: UPI se visit se pehle. Nurse 10 min aage-peeche pahunch sakti hai (traffic).',
    'Booking karke main razanorapid.in/privacy ki Terms & Conditions se sahmat hoon.',
  ].join('\n')
}
