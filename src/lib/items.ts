import type { Booking } from './types'
import { dateTimeLabel, patientLine, rupees } from './format'

export const COMPANY = {
  legal: 'Sevora Care Private Limited',
  brand: 'Razano Rapid',
  cin: 'U86201HR2026PTC143349',
  address: 'Sector 50, Gurugram, Haryana',
}

/** Items the nurse brings, plus the amounts. All numbers come from the server. */
export function itemsSummary(b: Booking) {
  const items = b.items ?? []
  const fee = Number(b.supplies_fee ?? 0)
  const due = Number(b.items_due ?? 0)
  const collected = Number(b.items_collected ?? 0)
  const servicesTotal = Number(b.services_total ?? b.services.reduce((a, s) => a + s.price, 0))
  const itemsTotal = items.reduce((a, i) => a + i.qty * Number(i.mrp), 0)
  return { items, fee, due, collected, dueLeft: Math.max(0, due - collected), servicesTotal, itemsTotal, grand: servicesTotal + itemsTotal + fee }
}

/** "Keep ready" text — used on the confirmation card and the evening-before WhatsApp reminder. */
export function keepReadyText(b: Booking) {
  const have = (b.have_items ?? []).filter(Boolean)
  return `Before the visit, please keep ready: the doctor’s prescription, all medicines / injections${have.length ? `, and ${have.join(', ')}` : ''}. The nurse will bring the sterile kit, gloves and equipment.`
}

export function reminderText(b: Booking) {
  const { items, dueLeft } = itemsSummary(b)
  const first = (b.customer?.name || '').split(/\s+/)[0]
  return [
    `Hello${first ? ' ' + first : ''}, a reminder from Razano Rapid 🙏`,
    `${b.patient.name}'s nurse visit is tomorrow at ${dateTimeLabel(b.scheduled_at).replace(/^Tomorrow, /, '')} (${b.services.map(s => s.name).join(' + ')}). The nurse may arrive up to 10 minutes early or late due to traffic.`,
    '',
    keepReadyText(b),
    items.length ? `The nurse will also bring: ${items.map(i => `${i.name}${i.qty > 1 ? ' ×' + i.qty : ''}`).join(', ')}.` : '',
    dueLeft > 0 ? `Please pay the nurse ${rupees(dueLeft)} after the visit (cash or UPI).` : '',
    '',
    `Booking: ${b.ref}`,
  ].filter((l, i, a) => l !== '' || (a[i - 1] ?? '') !== '').join('\n')
}

/** Plain-text receipt for WhatsApp sharing. */
export function receiptText(b: Booking) {
  const { items, fee, dueLeft, due, collected } = itemsSummary(b)
  const L: string[] = [
    `*${COMPANY.legal} · ${COMPANY.brand}*`,
    `CIN ${COMPANY.cin} · ${COMPANY.address}`,
    '',
    `Receipt no: ${b.ref}`,
    `Date: ${dateTimeLabel(b.paid_at || b.completed_at || b.scheduled_at)}`,
    `Patient: ${patientLine(b.patient)}`,
    b.nurse?.name || b.nurse_name ? `Nurse: ${b.nurse?.name || b.nurse_name}` : '',
    '',
    ...b.services.map(s => `${s.name}: ${rupees(s.price)}`),
    ...items.map(i => `${i.name} ${i.qty} × ${rupees(Number(i.mrp))} (MRP): ${rupees(i.qty * Number(i.mrp))}`),
    fee > 0 ? `Supplies arranged fee: ${rupees(fee)}` : '',
    '',
    `Paid online: ${rupees(b.pay_status === 'paid' ? b.total : 0)}${b.paid_via ? ` (${b.paid_via.toUpperCase()}${b.pay_ref ? ', ref ' + b.pay_ref : ''})` : ''}`,
    due > 0 ? `Paid after visit: ${rupees(collected)}${b.items_due_via ? ` (${b.items_due_via.toUpperCase()})` : ''}${dueLeft > 0 ? ` · Due ${rupees(dueLeft)}` : ''}` : '',
    `*Total: ${rupees(b.total + due)}*`,
  ]
  return L.filter((l, i, a) => l !== '' || (a[i - 1] ?? '') !== '').join('\n')
}
