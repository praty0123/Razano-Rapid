import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'
import { TabPage, useUI } from '../components/AppShell'
import { Icon, OutlineButton, PrimaryButton, Sheet, Spinner } from '../components/ui'
import { rpc } from '../lib/api'
import { useSession } from '../lib/session'
import { usePoll } from '../lib/useInterval'
import { AREA_LABEL, RAZANO_WHATSAPP, SERVICE_SECTORS } from '../lib/config'
import { FALLBACK_SERVICES, HERO_IMG } from '../lib/services'
import type { Availability, Booking, ItemGroup, Service } from '../lib/types'
import { addressLine, dayLabel, istDayKey, rupees, slotLabel, timeLabel, waLink } from '../lib/format'
import { inServiceRadius, WAITLIST_MSG, WAITLIST_WA_TEXT } from '../lib/area'
import { WhatsAppIcon } from '../components/WhatsAppIcon'
import { SERVICE_INFO } from '../lib/serviceInfo'
import { waBookingText } from '../lib/waBooking'
import { payForBooking } from '../lib/razorpay'
import { canAskPush, enablePush } from '../lib/push'
import { PushAlerts } from '../components/PushAlerts'
import { itemsSummary, keepReadyText } from '../lib/items'

const CART_KEY = 'rr_cart'

export default function Book() {
  const nav = useNavigate()
  const { user, patients, addresses, patientId, addressId, requireAuth, refreshActive } = useSession()
  const { openPicker } = useUI()
  const [services, setServices] = useState<Service[]>(FALLBACK_SERVICES)
  const [selected, setSelected] = useState<string[]>(() => { try { return JSON.parse(sessionStorage.getItem(CART_KEY) || '[]') } catch { return [] } })
  const [mode, setMode] = useState<'now' | 'scheduled'>('scheduled')
  const [slot, setSlot] = useState<string | null>(null)
  const [day, setDay] = useState<string | null>(null)
  const [av, setAv] = useState<Availability | null>(null)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [heroSrc, setHeroSrc] = useState('/hero.jpg')
  const [info, setInfo] = useState<Service | null>(null)
  const [confirmed, setConfirmed] = useState<(Booking & { refund_due?: boolean }) | null>(null)

  const patient = patients.find(p => p.id === patientId) || null
  const address = addresses.find(a => a.id === addressId) || null
  const inArea = !!address?.sector && SERVICE_SECTORS.includes(address.sector) && (address.lat == null || inServiceRadius(address.lat, address.lng))

  useEffect(() => { rpc<{ services: Service[] }>('rr_services', {}, false).then(r => r.services?.length && setServices(r.services)).catch(() => {}) }, [])
  useEffect(() => { try { sessionStorage.setItem(CART_KEY, JSON.stringify(selected)) } catch { /* ignore */ } }, [selected])

  const chosen = services.filter(s => selected.includes(s.code))
  const total = chosen.reduce((a, s) => a + s.price, 0)
  // a 45-min procedure blocks a full hour, so slots are checked for the whole visit length
  const visitMin = Math.max(30, chosen.reduce((a, s) => a + (s.minutes || 0), 0))

  const loadAv = () => {
    rpc<Availability>('rr_availability', { p_sector: address?.sector ?? 50, p_lat: address?.lat ?? null, p_lng: address?.lng ?? null, p_minutes: visitMin }, false)
      .then(setAv).catch(() => {})
  }
  usePoll(loadAv, 20000)
  useEffect(loadAv, [address?.id, visitMin]) // eslint-disable-line react-hooks/exhaustive-deps
  const toggle = (code: string) => setSelected(sel => sel.includes(code) ? sel.filter(c => c !== code) : [...sel, code])

  const days = useMemo(() => {
    const m = new Map<string, string[]>()
    for (const s of av?.slots || []) { const k = istDayKey(new Date(s)); m.set(k, [...(m.get(k) || []), s]) }
    return [...m.entries()]
  }, [av])
  const activeDay = day && days.find(d => d[0] === day) ? day : days[0]?.[0] ?? null
  const firstSlot = av?.slots?.[0] ?? null
  // "Send Nearest Nurse Now" is paused (coming soon) — only scheduled visits for now
  useEffect(() => { if (mode !== 'scheduled') setMode('scheduled') }, [mode])
  const waBookingLink = waLink(RAZANO_WHATSAPP, waBookingText({ user, patient, address, chosen, slot, services }))
  useEffect(() => { if (slot && av && !av.slots.includes(slot)) setSlot(null) }, [av, slot])

  const proceed = async () => {
    if (!selected.length) return toast.error('Select at least one procedure')
    try { await requireAuth() } catch { return }
    if (!patientId) return openPicker('patient')
    if (!addressId) return openPicker('address')
    if (!inArea) { toast.error(WAITLIST_MSG, { action: { label: 'WhatsApp', onClick: () => window.open(waLink(RAZANO_WHATSAPP, WAITLIST_WA_TEXT), '_blank') } }); return openPicker('address') }
    if (address?.lat == null || !address.pin_confirmed_at) { toast.error('Please confirm the exact location pin of the house, so the nurse reaches the right place'); return openPicker('address') }
    if (!slot) return toast.error('Pick a time slot')
    setConfirmOpen(true)
  }

  type Tone = 'ok' | 'warn' | 'neutral'
  const slotText = (x: string) => `${dayLabel(x)} ${timeLabel(x)}`
  const helper: { tone: Tone; icon: string; text: string; tag: string } = (() => {
    if (mode === 'scheduled' && slot) return { tone: 'ok', icon: 'event_available', text: `Slot reserved: ${dayLabel(slot)} ${slotLabel(slot)}`, tag: 'Booked slot' }
    if (!av) return { tone: 'neutral', icon: 'radar', text: 'Checking nurses near you…', tag: '' }
    if (!firstSlot) return { tone: 'neutral', icon: 'chat', text: 'No free slots in the next 2 days — WhatsApp us', tag: '' }
    return { tone: 'neutral', icon: 'calendar_month', text: `Book a time · earliest ${slotText(firstSlot)}`, tag: '' }
  })()
  const toneBg = helper.tone === 'ok' ? 'bg-verified-emerald-light' : helper.tone === 'warn' ? 'bg-amber-warning-light' : 'bg-surface-container-low'
  const toneFg = helper.tone === 'ok' ? 'text-secondary' : helper.tone === 'warn' ? 'text-tertiary-container' : 'text-on-surface-variant'

  return (
    <TabPage>
      {/* One-line WhatsApp booking note */}
      <div className="px-margin-mobile pt-1">
        <a href={waBookingLink} target="_blank" rel="noreferrer"
          className="h-9 px-3 rounded-full bg-[#E8F9EF] text-[#0B7A3E] flex items-center gap-2 active:scale-[0.99] transition-transform">
          <WhatsAppIcon className="w-[18px] h-[18px] flex-shrink-0" color="#25D366" />
          <span className="font-label-md text-label-md truncate flex-1">Prefer WhatsApp? Book by message</span>
          <Icon name="chevron_right" className="text-[18px] flex-shrink-0" />
        </a>
      </div>

      {/* Top Rapid Dispatch Notice & Coverage Area Banner */}
      <div className="px-margin-mobile pt-2 pb-1">
        <div className="bg-gradient-to-r from-primary to-primary-container text-on-primary rounded-xl p-3.5 shadow-sm relative overflow-hidden">
          <div className="absolute -right-6 -bottom-6 w-28 h-28 bg-white/10 rounded-full blur-xl pointer-events-none" />
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-secondary-container text-on-secondary-container">
              <Icon name="bolt" className="text-[16px]" />
            </span>
            <span className="font-headline-sm text-headline-sm tracking-tight text-white">Registered nurse at your door</span>
          </div>
          <p className="font-body-sm text-body-sm text-on-primary-container">Sealed sterile kit • Registered GNM / B.Sc nurses • Starting ₹249</p>
          <div className="mt-2.5 pt-2 border-t border-white/15 flex items-center justify-between">
            <div className="flex items-center gap-1.5 text-white/95">
              <Icon name="radar" className="text-[15px] text-secondary-fixed" />
              <span className="font-label-md text-label-md tracking-tight">{AREA_LABEL}</span>
            </div>
            <span className="font-label-sm text-label-sm uppercase bg-white/20 text-white px-2 py-0.5 rounded-full font-bold tracking-wider">Live</span>
          </div>
        </div>
      </div>

      {/* Recipient Profile Selector */}
      <div className="px-margin-mobile py-2.5">
        <div className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between gap-3 shadow-sm">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full bg-surface-container-high flex items-center justify-center flex-shrink-0 text-primary">
              <Icon name="elderly" className="text-[22px]" />
            </div>
            <div className="flex flex-col min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="font-label-sm text-label-sm uppercase bg-primary-fixed text-on-primary-fixed px-1.5 py-0.5 rounded font-bold flex-shrink-0">Booking For</span>
                <span className="font-label-lg text-label-lg text-on-surface truncate">
                  {patient ? `${patient.relation && patient.relation !== 'Self' ? patient.relation + ' ' : ''}(${patient.name}, ${patient.age})` : user ? 'Add patient details' : 'Your parent / loved one'}
                </span>
              </div>
              <p className={`font-body-sm text-body-sm truncate ${address && !inArea ? 'text-error' : 'text-on-surface-variant'}`}>
                {address ? (inArea ? addressLine(address) : `Outside ${AREA_LABEL}`) : 'Add visit address'}
              </p>
            </div>
          </div>
          <button onClick={() => openPicker(patient ? 'address' : 'patient')} type="button"
            className="px-2.5 py-1.5 rounded-lg bg-surface-container-highest text-primary font-label-md text-label-md hover:bg-surface-container active:scale-95 transition-all flex-shrink-0">
            {patient && address ? 'Change' : 'Add'}
          </button>
        </div>
      </div>

      {/* Dual Mode Urgent Booking Card */}
      <div className="px-margin-mobile py-2">
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-md flex flex-col gap-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="relative flex h-3 w-3">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-vital-red opacity-75" />
                <span className="relative inline-flex rounded-full h-3 w-3 bg-vital-red" />
              </span>
              <span className="font-headline-sm text-headline-sm text-on-surface">Book a Nurse Visit</span>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 p-1 bg-surface-container-low rounded-lg">
            <button type="button" disabled aria-disabled="true" title="Coming soon"
              onClick={() => toast('Instant visits are coming soon — book a time slot for now')}
              className="relative py-2.5 px-3 rounded font-label-md text-label-md flex items-center justify-center gap-1.5 text-outline/70 cursor-not-allowed">
              <Icon name="electric_bolt" className="text-[18px]" />
              <span>Send Nearest Nurse Now</span>
              <span className="absolute -top-2 right-1 px-1.5 py-[1px] rounded-full text-[9px] leading-[14px] font-extrabold uppercase tracking-[0.08em] text-white bg-gradient-to-r from-primary-container to-secondary shadow-sm">✦ Coming soon</span>
            </button>
            <button type="button" onClick={() => setMode('scheduled')}
              className="py-2.5 px-3 rounded font-label-md text-label-md transition-all flex items-center justify-center gap-1.5 bg-primary text-on-primary shadow-sm">
              <Icon name="calendar_month" className="text-[18px]" />
              <span>Schedule for Parent</span>
            </button>
          </div>
          <div className={`p-2.5 rounded-lg flex items-center justify-between gap-2 ${toneBg}`}>
            <div className="flex items-center gap-2 min-w-0">
              <Icon name={helper.icon} className={`text-[18px] flex-shrink-0 ${toneFg}`} />
              <span className={`font-body-sm text-body-sm font-bold ${toneFg}`}>{helper.text}</span>
            </div>
            {helper.tag && <span className={`font-label-md text-label-md uppercase tracking-tight font-extrabold flex-shrink-0 ${toneFg}`}>{helper.tag}</span>}
          </div>
          {mode === 'scheduled' && (
            <div className="flex flex-col gap-2">
              {!av ? <div className="flex justify-center py-3 text-primary"><Spinner /></div> : days.length === 0 ? (
                <p className="font-body-sm text-body-sm text-on-surface-variant">No free slots in the next 2 days. Please WhatsApp us.</p>
              ) : (
                <>
                  <p className="font-body-sm text-body-sm text-on-surface-variant flex items-start gap-1.5">
                    <Icon name="two_wheeler" className="text-[16px] text-primary flex-shrink-0 mt-[1px]" />
                    <span>Nurse may reach up to 10 mins before or after your slot due to traffic.{visitMin > 30 ? ` This visit needs ${visitMin} mins.` : ''}</span>
                  </p>
                  <div className="flex gap-1.5 overflow-x-auto">
                    {days.map(([k, list]) => (
                      <button key={k} type="button" onClick={() => setDay(k)}
                        className={`px-3 h-9 rounded-full font-label-md text-label-md border flex-shrink-0 ${activeDay === k ? 'bg-primary-container text-on-primary border-primary-container' : 'bg-surface-container-lowest border-[#E2E8F0] text-on-surface'}`}>
                        {dayLabel(list[0]!)}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 max-h-52 overflow-y-auto">
                    {(days.find(d => d[0] === activeDay)?.[1] || []).map(s => (
                      <button key={s} type="button" onClick={() => setSlot(s)}
                        className={`h-10 rounded-lg font-label-md text-label-md border ${slot === s ? 'border-2 border-primary-container bg-[#F0F7FF] text-primary-container' : 'border-[#E2E8F0] bg-surface-container-lowest text-on-surface'}`}>
                        {slotLabel(s).split(' – ')[0]}
                      </button>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Medical Safety & Authority Pillars */}
      <div className="px-margin-mobile py-2">
        <div className="rounded-3xl bg-surface-container-lowest border border-[#DCE8FB] shadow-[0_10px_30px_-12px_rgba(0,82,204,0.35)] overflow-hidden">
          <div className="relative overflow-hidden px-5 pt-5 pb-6 bg-gradient-to-br from-[#0A63E8] via-[#0052CC] to-[#003d9b]">
            <Icon name="verified_user" className="pointer-events-none absolute -right-6 -bottom-8 text-[150px] text-white/10" fill />
            <div className="pointer-events-none absolute -top-12 -left-10 w-40 h-40 rounded-full bg-white/10 blur-2xl" />
            <span className="relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 border border-white/25 backdrop-blur-sm">
              <Icon name="verified_user" className="text-[14px] text-white" fill />
              <span className="font-label-sm text-label-sm uppercase tracking-[0.14em] text-white font-bold">Razano Safety Protocol</span>
            </span>
            <h3 className="relative mt-3 font-headline-md text-headline-md text-white font-extrabold leading-tight tracking-tight">3 checks behind<br />every visit</h3>
          </div>
          <div className="relative -mt-3 mx-3 mb-3 rounded-2xl bg-surface-container-lowest border border-[#E6EEFB] shadow-sm px-4 py-2">
            {([
              ['badge', 'Registered nurses only', 'GNM / B.Sc nurses with nursing council registration and a practical skills test.'],
              ['inventory_2', 'Zero drug sales', 'We bring sealed single-use sterile supplies. Your family provides the prescribed medicine.'],
              ['fact_check', 'Prescription check', 'A 5-point check before every injection. Anything unclear goes to a doctor first.'],
            ] as const).map(([icon, title, text], i, arr) => (
              <div key={title} className="relative flex gap-3.5 py-3">
                {i < arr.length - 1 && <span className="absolute left-[21px] top-[58px] bottom-[-10px] w-[2px] bg-gradient-to-b from-[#0052CC]/40 to-[#0052CC]/10" />}
                <div className="relative w-11 h-11 rounded-full bg-gradient-to-br from-[#0A63E8] to-[#003d9b] flex items-center justify-center flex-shrink-0 shadow-[0_6px_14px_-6px_rgba(0,82,204,0.8)] ring-4 ring-[#F0F7FF]">
                  <span className="font-label-lg text-label-lg font-extrabold text-white">0{i + 1}</span>
                </div>
                <div className="min-w-0 pt-0.5">
                  <div className="flex items-center gap-1.5">
                    <Icon name={icon} className="text-[18px] text-primary-container" fill />
                    <span className="font-label-lg text-label-lg text-on-surface font-extrabold">{title}</span>
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant mt-1 leading-snug">{text}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="flex items-center justify-center gap-2 px-4 pb-4">
            <span className="h-px flex-1 bg-gradient-to-r from-transparent to-[#C9DBF7]" />
            <span className="inline-flex items-center gap-1.5 font-label-md text-label-md text-primary font-bold">
              <Icon name="verified" className="text-[16px] text-primary-container" fill />Every nurse · Every visit · No exceptions
            </span>
            <span className="h-px flex-1 bg-gradient-to-l from-transparent to-[#C9DBF7]" />
          </div>
        </div>
      </div>

      {/* Visual Clinical Glimpse Strip */}
      <div className="px-margin-mobile py-2">
        <div className="relative rounded-2xl overflow-hidden shadow-md h-44 bg-surface-container">
          <img className="w-full h-full object-cover object-[center_30%]" alt="Razano nurse checking a senior's heartbeat at home" src={heroSrc} onError={() => heroSrc !== HERO_IMG && setHeroSrc(HERO_IMG)} />
          <div className="absolute inset-0 bg-gradient-to-t from-[#1A2332]/90 via-[#1A2332]/25 to-transparent" />
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/15 backdrop-blur-md border border-white/20 font-label-sm text-label-sm text-white font-bold">
            <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#97F3E2] opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-[#97F3E2]" /></span>
            Live tracking for family
          </span>
          <div className="absolute inset-x-0 bottom-0 p-3.5">
            <span className="block font-headline-sm text-headline-sm text-white font-bold leading-tight">Compassionate care, at home</span>
            <span className="block font-body-sm text-body-sm text-white/80 mt-0.5">Hospital-grade hygiene for your parents, without the hospital.</span>
          </div>
        </div>
      </div>

      {/* Services Catalog */}
      <div className="px-margin-mobile pt-3 pb-1 flex items-center justify-between">
        <div>
          <h2 className="font-headline-md text-headline-md text-on-surface tracking-tight">Select Nursing Procedure</h2>
          <p className="font-body-sm text-body-sm text-on-surface-variant">Tap a procedure to see what the nurse does</p>
        </div>
        <span className="font-label-sm text-label-sm uppercase bg-surface-container-high px-2 py-1 rounded text-primary font-bold flex-shrink-0">{services.length} Available</span>
      </div>
      <div className="px-margin-mobile py-2 flex flex-col gap-2.5">
        {services.map(s => {
          const on = selected.includes(s.code)
          return (
            <div key={s.code} role="button" tabIndex={0} onClick={() => setInfo(s)} onKeyDown={e => e.key === 'Enter' && setInfo(s)}
              className={`p-3.5 rounded-xl shadow-sm flex items-center justify-between gap-3 active:scale-[0.99] transition-transform cursor-pointer ${on ? 'bg-surface-container-low' : 'bg-surface-container-lowest'}`}>
              <div className="flex items-start gap-3 min-w-0">
                <div className={`w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0 ${on ? 'bg-primary text-on-primary' : 'bg-surface-container-low text-primary'}`}>
                  <Icon name={s.icon} className="text-[24px]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className={`font-headline-sm text-headline-sm text-on-surface ${on ? 'font-bold' : ''}`}>{s.name}</span>
                    {s.popular && <span className="font-label-sm text-label-sm bg-verified-emerald-light text-secondary px-1.5 py-0.5 rounded font-extrabold uppercase">Most Popular</span>}
                    {s.needs_rx && <span className="font-label-sm text-label-sm bg-primary-fixed text-on-primary-fixed px-1.5 py-0.5 rounded font-extrabold uppercase">Prescription Needed</span>}
                  </div>
                  <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-1 mt-0.5">{s.description}</p>
                  <div className="flex items-center gap-3 mt-1.5">
                    <span className="font-headline-sm text-headline-sm text-primary font-bold">{rupees(s.price)}</span>
                    <span className="font-body-sm text-body-sm text-outline flex items-center gap-0.5">
                      <Icon name="schedule" className="text-[14px]" /> {s.minutes} mins
                    </span>
                    <span className="font-label-md text-label-md text-primary-container flex items-center gap-0.5">
                      <Icon name="info" className="text-[14px]" /> Details
                    </span>
                  </div>
                </div>
              </div>
              <button type="button" aria-label={on ? `Remove ${s.name}` : `Add ${s.name}`} onClick={e => { e.stopPropagation(); toggle(s.code) }}
                className={`w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0 transition-colors active:scale-90 ${on ? 'bg-primary text-on-primary' : 'bg-surface-container text-primary'}`}>
                <Icon name={on ? 'check' : 'add'} className="text-[20px]" />
              </button>
            </div>
          )
        })}
      </div>

      {/* Instant UPI strip */}
      <div className="px-margin-mobile py-2.5">
        <div className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Icon name="verified" className="text-[20px] text-secondary" />
            <span className="font-body-sm text-body-sm text-on-surface">Pay by UPI before the visit</span>
          </div>
          <div className="flex items-center gap-1.5">
            {['GPay', 'PhonePe', 'Paytm'].map(x => <span key={x} className="font-label-sm text-label-sm font-extrabold px-2 py-0.5 bg-surface-container-lowest rounded-full text-on-surface">{x}</span>)}
          </div>
        </div>
      </div>

      <div className="px-margin-mobile pt-1 pb-24 flex flex-col items-center justify-center text-center">
        <div className="flex items-center gap-2 text-outline">
          <Icon name="lock" className="text-[16px]" />
          <span className="font-label-sm text-label-sm uppercase tracking-wider">Registered GNM / B.Sc nurses • Sealed sterile kit</span>
        </div>
        <span className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">Emergency? Call <a href="tel:112" className="underline font-bold">112</a> · Razano Rapid is not an emergency service.</span>
        <span className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">Razano Rapid by Sevora Care Pvt Ltd • {AREA_LABEL}</span>
        <div className="flex gap-3 mt-1"><a href="/privacy" className="font-label-sm text-label-sm text-outline underline">Terms & Privacy</a><a href="/nurse" className="font-label-sm text-label-sm text-outline underline">Razano nurse? Log in</a></div>
      </div>

      {/* Floating Bottom Dispatch CTA Bar */}
      <div className="fixed bottom-20 left-0 right-0 z-40 px-margin-mobile py-2 bg-surface/90 backdrop-blur-md mb-[env(safe-area-inset-bottom)]">
        <div className="bg-surface-container-lowest rounded-xl p-3 shadow-lg flex items-center justify-between gap-3 max-w-[528px] mx-auto">
          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-label-md text-label-md text-primary font-extrabold uppercase">{chosen.length === 1 ? '1 Service' : `${chosen.length} Services`}</span>
              <span className="w-1.5 h-1.5 rounded-full bg-outline-variant hidden min-[420px]:inline-block" />
              <span className="font-body-sm text-body-sm text-on-surface-variant hidden min-[420px]:inline whitespace-nowrap">Standard Kit Incl.</span>
            </div>
            <div className="flex items-baseline gap-1 whitespace-nowrap">
              <span className="font-headline-md text-headline-md text-on-surface font-extrabold">{rupees(total)}</span>
              <span className="font-label-sm text-label-sm text-outline">all inclusive</span>
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0">
          <a href={waBookingLink} target="_blank" rel="noreferrer" aria-label="Book on WhatsApp"
            className="h-12 w-12 rounded-lg bg-[#25D366] text-white flex flex-col items-center justify-center leading-none shadow-md active:scale-95 transition-all">
            <WhatsAppIcon className="w-[22px] h-[22px]" />
            <span className="font-label-sm text-[9px] mt-0.5">WhatsApp</span>
          </a>
          <button onClick={proceed} type="button"
            className="h-12 px-4 bg-primary text-on-primary rounded-lg font-label-lg text-label-lg flex items-center justify-center gap-1.5 whitespace-nowrap active:scale-95 transition-all shadow-md flex-shrink-0 disabled:opacity-50"
            disabled={!chosen.length}>
            <span>Book Slot</span>
            <Icon name="arrow_forward" className="text-[18px]" />
          </button>
          </div>
        </div>
      </div>

      <ServiceInfoSheet service={info} added={!!info && selected.includes(info.code)} onClose={() => setInfo(null)}
        onToggle={() => { if (info) { toggle(info.code); setInfo(null) } }} />

      <ConfirmSheet open={confirmOpen} onClose={() => setConfirmOpen(false)} services={chosen} total={total} mode={mode} slot={slot}
        eta={av?.eta_min ?? 20}
        onBooked={b => {
          setConfirmOpen(false); setSelected([]); setSlot(null); refreshActive()
          setConfirmed(b)
        }} />
      {confirmed && <BookingConfirmed booking={confirmed} onTrack={() => nav(`/track/${confirmed.id}`)} onClose={() => setConfirmed(null)} />}
    </TabPage>
  )
}

function ServiceInfoSheet({ service, added, onClose, onToggle }: { service: Service | null; added: boolean; onClose: () => void; onToggle: () => void }) {
  const d = service ? SERVICE_INFO[service.code] : undefined
  return (
    <Sheet open={!!service} onClose={onClose} title={service?.name}
      footer={service && (
        added ? (
          <OutlineButton onClick={onToggle} className="w-full h-[52px]"><Icon name="remove_circle" className="text-[20px]" /><span>Remove from visit</span></OutlineButton>
        ) : (
          <PrimaryButton onClick={onToggle}><Icon name="add_circle" className="text-[20px]" /><span>Add to visit • {service.price > 0 ? rupees(service.price) : 'Free'}</span></PrimaryButton>
        )
      )}>
      {service && (
        <div className="flex flex-col gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="font-label-md text-label-md bg-surface-container-low text-primary px-2 py-1 rounded-full flex items-center gap-1"><Icon name="schedule" className="text-[14px]" />{service.minutes} mins</span>
            <span className="font-label-md text-label-md bg-surface-container-low text-primary px-2 py-1 rounded-full">{service.price > 0 ? rupees(service.price) : 'Free'}</span>
            <span className="font-label-md text-label-md bg-verified-emerald-light text-secondary px-2 py-1 rounded-full flex items-center gap-1"><Icon name="medical_services" className="text-[14px]" />Sterile kit included</span>
          </div>
          <p className="font-body-md text-body-md text-on-surface">{d?.what || service.description}</p>
          {d && <>
            <InfoList icon="stethoscope" title="What the nurse will do" items={d.nurse} dot="bg-primary" />
            <InfoList icon="checklist" title="Keep ready before booking" items={d.family} dot="bg-tertiary-container" tint />
            {d.note && (
              <div className="rounded-lg bg-surface-container-low p-3 flex gap-2">
                <Icon name="info" className="text-[18px] text-on-surface-variant flex-shrink-0 mt-[1px]" />
                <p className="font-body-sm text-body-sm text-on-surface-variant">{d.note}</p>
              </div>
            )}
          </>}
          {service.needs_rx && !d?.family.some(x => /prescription/i.test(x)) && (
            <p className="font-body-sm text-body-sm text-on-surface">A valid doctor’s prescription is needed for this procedure.</p>
          )}
        </div>
      )}
    </Sheet>
  )
}

function InfoList({ icon, title, items, dot, tint = false }: { icon: string; title: string; items: string[]; dot: string; tint?: boolean }) {
  return (
    <div className={`rounded-xl p-3 flex flex-col gap-2 ${tint ? 'bg-amber-warning-light' : 'bg-surface-container-lowest shadow-sm'}`}>
      <div className="flex items-center gap-1.5">
        <Icon name={icon} className="text-[18px] text-primary" />
        <span className="font-label-lg text-label-lg text-on-surface">{title}</span>
      </div>
      <ul className="flex flex-col gap-1.5">
        {items.map(t => (
          <li key={t} className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface">
            <span className={`w-1.5 h-1.5 rounded-full flex-shrink-0 mt-[7px] ${dot}`} />
            <span>{t}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function BookingConfirmed({ booking: b, onTrack, onClose }: { booking: Booking & { refund_due?: boolean }; onTrack: () => void; onClose: () => void }) {
  const codes = (b.services ?? []).map(s => s.code)
  const names = (b.services ?? []).map(s => s.name)
  const ready = [...new Set(codes.flatMap(c => SERVICE_INFO[c]?.family ?? []))].filter(t => !t.includes('Nurse brings')).slice(0, 5)
  const it = itemsSummary(b)
  const nurse = (b as Booking & { nurse?: { name?: string } | null }).nurse
  if (b.refund_due) {
    return (
      <div className="fixed inset-0 z-[80] bg-surface flex flex-col items-center justify-center p-6 text-center gap-3">
        <div className="w-16 h-16 rounded-full bg-amber-warning-light flex items-center justify-center"><Icon name="currency_rupee" className="text-[34px] text-tertiary" /></div>
        <h2 className="font-headline-md text-headline-md text-on-surface">Payment received, slot no longer free</h2>
        <p className="font-body-md text-body-md text-on-surface-variant max-w-[320px]">Your 20-minute hold ran out and the slot was taken. Your full refund of {rupees(b.total)} is on its way (5–7 working days). We'll call you to rebook.</p>
        <PrimaryButton onClick={onClose} className="max-w-[320px]"><span>Pick another time</span></PrimaryButton>
      </div>
    )
  }
  return (
    <div className="fixed inset-0 z-[80] bg-surface overflow-y-auto">
      <div className="max-w-[480px] mx-auto px-margin-mobile pt-10 pb-8 flex flex-col gap-4">
        <div className="flex flex-col items-center text-center gap-2">
          <div className="relative">
            <span className="absolute inset-0 rounded-full bg-secondary/20 animate-ping" />
            <div className="relative w-20 h-20 rounded-full bg-secondary flex items-center justify-center shadow-lg"><Icon name="check" className="text-[44px] text-white" /></div>
          </div>
          <h1 className="font-headline-md text-headline-md text-on-surface mt-2">Visit confirmed</h1>
          <p className="font-body-md text-body-md text-on-surface-variant">Booking <strong className="text-on-surface">{b.ref}</strong>{b.total > 0 ? <> · {rupees(b.total)} paid</> : <> · Free visit</>}</p>
        </div>

        <PushAlerts who="family" />

        <div className="bg-surface-container-lowest rounded-2xl shadow-sm p-4 flex flex-col gap-3">
          <Row icon="calendar_month" label="When" value={`${dayLabel(b.scheduled_at)}, ${slotLabel(b.scheduled_at)}`} sub="Nurse may arrive up to 10 mins before or after" />
          <Row icon="elderly" label="Patient" value={`${b.patient?.name ?? ''}${b.patient?.age ? `, ${b.patient.age}` : ''}`} />
          <Row icon="location_on" label="Address" value={b.address ? addressLine(b.address as any) : ''} />
          <Row icon="medical_services" label="Procedures" value={names.join(', ')} />
          {it.items.length > 0 && <Row icon="inventory_2" label="Nurse will bring" value={it.items.map(i => `${i.name}${i.qty > 1 ? ' ×' + i.qty : ''}`).join(', ')}
            sub={`At MRP${it.fee > 0 ? ` + ${rupees(it.fee)} supplies arranged fee` : ''}`} />}
          {it.dueLeft > 0 && <Row icon="payments" label="Pay the nurse after the visit" value={`${rupees(it.dueLeft)} · cash or UPI`} />}
          <Row icon="badge" label="Nurse" value={nurse?.name ? `${nurse.name} (Registered Nurse)` : 'Being assigned — you’ll see the name shortly'} />
          {b.pay_ref && <Row icon="receipt" label="Payment ID" value={b.pay_ref} />}
        </div>

        {(
          <div className="rounded-2xl bg-amber-warning-light p-4 flex flex-col gap-2">
            <div className="flex items-center gap-1.5"><Icon name="checklist" className="text-[18px] text-primary" /><span className="font-label-lg text-label-lg text-on-surface">Keep ready for the nurse</span></div>
            <p className="font-body-sm text-body-sm text-on-surface font-bold">{keepReadyText(b)}</p>
            {ready.map(t => (
              <div key={t} className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface"><span className="w-1.5 h-1.5 rounded-full bg-tertiary-container flex-shrink-0 mt-[7px]" /><span>{t}</span></div>
            ))}
            <div className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface"><span className="w-1.5 h-1.5 rounded-full bg-tertiary-container flex-shrink-0 mt-[7px]" /><span>An adult family member at home during the visit</span></div>
          </div>
        )}

        <PrimaryButton onClick={onTrack}><Icon name="share_location" className="text-[20px]" /><span>Track this visit</span></PrimaryButton>
        <a href={waLink(RAZANO_WHATSAPP, `Hi, my booking ${b.ref} is confirmed. I have a question:`)} target="_blank" rel="noreferrer"
          className="h-12 rounded-lg border border-[#25D366] text-[#128C4B] font-label-lg text-label-lg flex items-center justify-center gap-2">
          <WhatsAppIcon className="w-5 h-5" color="#25D366" /> Questions? WhatsApp us
        </a>
        <button type="button" onClick={onClose} className="font-label-md text-label-md text-on-surface-variant py-1">Back to home</button>
        <p className="font-body-sm text-body-sm text-outline text-center">Free cancellation up to 2 hours before the visit. <a href="/privacy#cancellation" className="underline">Policy</a></p>
      </div>
    </div>
  )
}

function Row({ icon, label, value, sub }: { icon: string; label: string; value: string; sub?: string }) {
  return (
    <div className="flex items-start gap-3">
      <div className="w-9 h-9 rounded-full bg-surface-container-low flex items-center justify-center flex-shrink-0"><Icon name={icon} className="text-[18px] text-primary" /></div>
      <div className="min-w-0">
        <div className="font-label-sm text-label-sm text-outline uppercase tracking-wider">{label}</div>
        <div className="font-label-lg text-label-lg text-on-surface">{value}</div>
        {sub && <div className="font-body-sm text-body-sm text-on-surface-variant">{sub}</div>}
      </div>
    </div>
  )
}

function ConfirmSheet({ open, onClose, services, total, mode, slot, eta, onBooked }: {
  open: boolean; onClose: () => void; services: Service[]; total: number; mode: 'now' | 'scheduled'; slot: string | null; eta: number
  onBooked: (b: Booking) => void
}) {
  const { patients, addresses, patientId, addressId } = useSession()
  const { openPicker } = useUI()
  const [consent, setConsent] = useState(false)
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<Booking | null>(null)   // booked, waiting for payment
  const [askUpdates] = useState(canAskPush)                      // offer phone updates where the browser supports it
  const [wantUpdates, setWantUpdates] = useState(true)
  // patient items: per group, the chosen item id ("Nurse brings") or null ("We have it")
  const [groups, setGroups] = useState<ItemGroup[]>([])
  const [fee, setFee] = useState(0)
  const [pick, setPick] = useState<Record<string, string | null>>({})
  const [itemsPay, setItemsPay] = useState<'online' | 'after'>('online')
  const svcKey = services.map(s => s.code).sort().join()
  useEffect(() => {
    if (!open || !services.length) return
    rpc<{ fee: number; groups: ItemGroup[] }>('rr_items_for', { p_services: services.map(s => s.code) }, false)
      .then(r => { setGroups(r.groups || []); setFee(Number(r.fee) || 0) }).catch(() => setGroups([]))
  }, [open, svcKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const gk = (g: ItemGroup) => `${g.service_code}:${g.group}`
  const picked = groups.flatMap(g => { const id = pick[gk(g)]; const it = id ? g.items.find(i => i.id === id) : null; return it ? [{ ...it, qty: it.qty ?? 1 }] : [] })
  const itemsTotal = picked.reduce((a, i) => a + i.mrp * (i.qty ?? 1), 0)
  const feeNow = picked.length ? fee : 0
  const payNow = total + (itemsPay === 'online' ? itemsTotal + feeNow : 0)
  const payAfter = itemsPay === 'after' ? itemsTotal + feeNow : 0
  const saveItems = async (b: Booking) => groups.length || (b.items?.length ?? 0)
    ? rpc<Booking>('rr_booking_set_items', { p_booking: b.id, p: { pay_mode: itemsPay, items: picked.map(i => ({ item_id: i.id })) } })
    : b
  useEffect(() => {
    if (!open) return
    setConsent(false)
    // a held-but-unpaid booking is reused if nothing changed; otherwise release it
    const same = pending && (!slot || pending.scheduled_at === slot) && pending.services.map(x => x.code).sort().join() === services.map(x => x.code).sort().join()
    if (pending && !same) { rpc('rr_cancel', { p_id: pending.id, p_reason: 'Changed before payment' }).catch(() => {}); setPending(null) }
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  const patient = patients.find(p => p.id === patientId)
  const address = addresses.find(a => a.id === addressId)
  const needsRx = services.some(s => s.needs_rx)
  const when = pending?.scheduled_at ?? slot   // our own hold removes the slot from the list, so show the held time

  const done = (b: Booking) => {
    if ('Notification' in window && Notification.permission === 'granted') enablePush().catch(() => {})   // already allowed: subscribe quietly
    onBooked(b)
  }

  const pay = async (b: Booking) => {
    const r = await payForBooking(b.id)
    if (r.status === 'paid') return done(r.booking)
    setPending(b)
    toast('Payment not completed. Your slot is held for 20 mins.')
  }

  const book = async () => {
    setBusy(true)
    try {
      // ask for phone updates on this tap (browsers only allow the prompt right after a tap)
      if (!pending && askUpdates && wantUpdates) await Notification.requestPermission().catch(() => 'default')
      if (pending) { const p2 = await saveItems(pending); setPending(p2); return await pay(p2) }
      const b0 = await rpc<Booking>('rr_book', { p: { patient_id: patientId, address_id: addressId, services: services.map(s => s.code), mode, scheduled_at: slot, pay_method: 'now', consent } })
      setPending(b0)
      const b = await saveItems(b0)   // prices are worked out on the server
      if (b.pay_status !== 'unpaid' || b.total <= 0) return done(b)
      setPending(b)
      await pay(b)
    } catch (e) {
      const m = (e as Error).message
      if (/book again/i.test(m)) setPending(null)
      toast.error(m)
    } finally { setBusy(false) }
  }

  const cancelPending = async () => {
    if (!pending) return onClose()
    setBusy(true)
    try { await rpc('rr_cancel', { p_id: pending.id, p_reason: 'Payment not completed' }); toast('Booking cancelled. Slot released.'); setPending(null); onClose() }
    catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }

  return (
    <Sheet open={open} onClose={onClose} title="Confirm your visit"
      footer={<div className="flex flex-col gap-2">
        {askUpdates && !pending && (
          <label className="flex items-center gap-2.5 cursor-pointer rounded-lg bg-surface-container-low px-3 py-2">
            <Icon name="notifications_active" className="text-[18px] text-primary flex-shrink-0" />
            <span className="font-body-sm text-body-sm text-on-surface flex-1">Send me visit updates on this phone</span>
            <input type="checkbox" checked={wantUpdates} onChange={e => setWantUpdates(e.target.checked)} className="w-5 h-5 accent-primary flex-shrink-0" aria-label="Send me visit updates on this phone" />
          </label>
        )}
        <label className="flex items-start gap-2.5 cursor-pointer">
          <input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-0.5 w-5 h-5 accent-primary flex-shrink-0" />
          <span className="font-body-sm text-body-sm text-on-surface">I have read and agree to the <a href="/privacy" target="_blank" rel="noreferrer" className="text-primary underline font-bold">Terms & Conditions, Cancellation & Privacy Policy</a>, confirm the patient's details are true, and consent to the procedure as per the doctor's prescription.</span>
        </label>
        <PrimaryButton busy={busy} disabled={!consent} onClick={book}><Icon name={total > 0 ? 'lock' : 'check_circle'} className="text-[20px]" /><span>{pending ? `Complete Payment ${rupees(payNow)}` : payNow > 0 ? `Book & Pay ${rupees(payNow)}` : 'Book Free Visit'}</span></PrimaryButton>
        {pending && <button type="button" onClick={cancelPending} disabled={busy} className="font-label-md text-label-md text-on-surface-variant underline py-1">Cancel this booking</button>}
      </div>}>
      <div className="flex flex-col gap-3">
        {pending && (
          <div className="rounded-lg bg-amber-warning-light p-3 flex gap-2">
            <Icon name="hourglass_top" className="text-[20px] text-tertiary-container flex-shrink-0" />
            <p className="font-body-sm text-body-sm text-on-surface"><strong className="font-label-md text-label-md">Slot held for you ({pending.ref}).</strong> Complete payment within 20 mins to confirm, or it will be released.</p>
          </div>
        )}
        <div className="bg-surface-container-lowest rounded-xl p-3 shadow-sm flex flex-col gap-2">
          <Line icon="elderly" label="Patient" value={patient ? `${patient.name} (${patient.age}${patient.gender ? ' ' + patient.gender : ''})` : '-'} onEdit={() => { onClose(); openPicker('patient') }} />
          <Line icon="location_on" label="Address" value={address ? addressLine(address) : '-'} onEdit={() => { onClose(); openPicker('address') }} />
          <Line icon={mode === 'now' ? 'electric_bolt' : 'calendar_month'} label="When"
            value={mode === 'now' && !pending ? `Now — nurse reaches in about ${eta} mins` : when ? `${dayLabel(when)}, ${slotLabel(when)} (±10 min for traffic)` : '-'} />
        </div>
        {groups.length > 0 && (
          <PatientItems groups={groups} pick={pick} setPick={setPick} gk={gk} fee={fee} itemsPay={itemsPay} setItemsPay={setItemsPay} anyPicked={picked.length > 0} />
        )}
        <div className="bg-surface-container-lowest rounded-xl p-3 shadow-sm flex flex-col gap-1.5">
          {services.map(s => (
            <div key={s.code} className="flex justify-between font-body-sm text-body-sm text-on-surface"><span>{s.name}</span><span className="font-label-lg text-label-lg">{rupees(s.price)}</span></div>
          ))}
          <div className="flex justify-between font-body-sm text-body-sm text-on-surface-variant"><span>Sterile consumables kit</span><span className="text-secondary font-label-md text-label-md">INCLUDED</span></div>
          {picked.map(i => (
            <div key={i.id} className="flex justify-between font-body-sm text-body-sm text-on-surface"><span>{i.name}{(i.qty ?? 1) > 1 ? ` × ${i.qty}` : ''} <span className="text-outline">(MRP)</span></span><span className="font-label-lg text-label-lg">{rupees(i.mrp * (i.qty ?? 1))}</span></div>
          ))}
          {feeNow > 0 && <div className="flex justify-between font-body-sm text-body-sm text-on-surface"><span>Supplies arranged fee</span><span className="font-label-lg text-label-lg">{rupees(feeNow)}</span></div>}
          <div className="h-px bg-surface-container my-1" />
          <div className="flex justify-between items-center"><span className="font-headline-sm text-headline-sm">{payAfter > 0 ? 'Pay now' : 'Total'}</span><span className="font-headline-md text-headline-md text-primary">{rupees(payNow)}</span></div>
          {payAfter > 0 && <div className="flex justify-between items-center font-body-sm text-body-sm text-on-surface"><span>Pay the nurse after the visit (cash / UPI)</span><span className="font-label-lg text-label-lg">{rupees(payAfter)}</span></div>}
        </div>
        {needsRx && (
          <div className="rounded-lg bg-amber-warning-light p-3 flex gap-2">
            <Icon name="receipt_long" className="text-[20px] text-tertiary-container flex-shrink-0" />
            <p className="font-body-sm text-body-sm text-on-surface">
              <strong className="font-label-md text-label-md">Keep the doctor's prescription and the medicine ready.</strong> We don't carry medicines. The nurse checks the prescription before giving any injection.
            </p>
          </div>
        )}
        {total === 0 ? (
          <div className="rounded-lg bg-verified-emerald-light p-3 font-label-md text-label-md text-secondary">Free visit — no payment needed</div>
        ) : (
          <div className="rounded-lg p-3 flex items-center gap-3 border-2 border-primary-container bg-[#F0F7FF]">
            <Icon name="lock" className="text-[22px] text-primary-container flex-shrink-0" />
            <div>
              <div className="font-label-lg text-label-lg text-on-surface">Pay online to confirm</div>
              <div className="font-body-sm text-body-sm text-on-surface-variant">UPI, cards, net banking or wallets — secured by Razorpay. Your visit is confirmed as soon as payment goes through.</div>
            </div>
          </div>
        )}
        <p className="font-body-sm text-body-sm text-outline">Medical emergency? Don't book — call 112 now. Razano Rapid is not an emergency service.</p>
      </div>
    </Sheet>
  )
}

function PatientItems({ groups, pick, setPick, gk, fee, itemsPay, setItemsPay, anyPicked }: {
  groups: ItemGroup[]; pick: Record<string, string | null>; setPick: (p: Record<string, string | null>) => void; gk: (g: ItemGroup) => string
  fee: number; itemsPay: 'online' | 'after'; setItemsPay: (v: 'online' | 'after') => void; anyPicked: boolean
}) {
  const btn = (on: boolean, disabled = false) => `flex-1 min-h-10 px-2 py-1.5 rounded-lg font-label-md text-label-md border text-center leading-tight ${disabled ? 'border-[#E2E8F0] bg-surface-container-low text-outline cursor-not-allowed' : on ? 'border-2 border-primary-container bg-[#F0F7FF] text-primary-container' : 'border-[#E2E8F0] bg-surface-container-lowest text-on-surface'}`
  return (
    <div className="bg-surface-container-lowest rounded-xl p-3 shadow-sm flex flex-col gap-3">
      <div>
        <div className="flex items-center gap-1.5"><Icon name="inventory_2" className="text-[18px] text-primary" /><span className="font-label-lg text-label-lg text-on-surface">Patient items</span></div>
        <p className="font-body-sm text-body-sm text-on-surface-variant mt-0.5">If you have these at home, we won’t bring them. If not, the nurse can bring them at MRP{fee > 0 ? ` (+ ${rupees(fee)} supplies arranged fee, once per booking)` : ''}.</p>
      </div>
      {groups.map(g => {
        const key = gk(g)
        const chosen = pick[key] ?? null
        const avail = g.items.filter(i => i.available)
        const cheapest = avail.length ? Math.min(...avail.map(i => i.mrp)) : null
        return (
          <div key={key} className="flex flex-col gap-1.5">
            <div className="font-label-md text-label-md text-on-surface">{g.label} <span className="font-body-sm text-body-sm text-outline">· {g.service_name}</span></div>
            <div className="flex gap-2">
              <button type="button" className={btn(!chosen)} onClick={() => setPick({ ...pick, [key]: null })}>We have it</button>
              <button type="button" disabled={!avail.length} className={btn(!!chosen, !avail.length)}
                onClick={() => avail.length && setPick({ ...pick, [key]: chosen ?? avail[0]!.id })}>
                {avail.length ? `Nurse brings (${g.items.length > 1 && avail.length > 1 ? 'from ' : ''}${rupees(cheapest!)})` : 'Not available right now'}
              </button>
            </div>
            {chosen && g.items.length > 1 && (
              <div className="flex gap-1.5 flex-wrap">
                {g.items.map(i => (
                  <button key={i.id} type="button" disabled={!i.available} onClick={() => setPick({ ...pick, [key]: i.id })}
                    className={`px-2.5 h-8 rounded-full font-label-sm text-label-sm border ${!i.available ? 'border-[#E2E8F0] text-outline line-through' : chosen === i.id ? 'bg-primary-container text-on-primary border-primary-container' : 'border-[#E2E8F0] bg-surface-container-lowest text-on-surface'}`}>
                    {i.name} · {rupees(i.mrp)}{!i.available ? ' · N/A' : ''}
                  </button>
                ))}
              </div>
            )}
          </div>
        )
      })}
      {anyPicked && (
        <div className="flex flex-col gap-1.5 pt-1 border-t border-surface-container">
          <span className="font-label-md text-label-md text-on-surface pt-2">Pay for these items</span>
          <div className="flex gap-2">
            <button type="button" className={btn(itemsPay === 'online')} onClick={() => setItemsPay('online')}>Now, with the visit</button>
            <button type="button" className={btn(itemsPay === 'after')} onClick={() => setItemsPay('after')}>Cash / UPI to nurse after visit</button>
          </div>
        </div>
      )}
    </div>
  )
}

function Line({ icon, label, value, onEdit }: { icon: string; label: string; value: string; onEdit?: () => void }) {
  return (
    <div className="flex items-start gap-2.5">
      <Icon name={icon} className="text-[20px] text-primary mt-0.5 flex-shrink-0" />
      <div className="min-w-0 flex-1">
        <div className="font-label-sm text-label-sm text-outline uppercase">{label}</div>
        <div className="font-body-md text-body-md text-on-surface">{value}</div>
      </div>
      {onEdit && <button type="button" onClick={onEdit} className="font-label-md text-label-md text-primary px-2 py-1">Change</button>}
    </div>
  )
}
