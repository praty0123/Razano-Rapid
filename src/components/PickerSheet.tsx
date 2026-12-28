import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { rpc } from '../lib/api'
import { useSession } from '../lib/session'
import { AREA_LABEL, RAZANO_WHATSAPP, SERVICE_SECTORS } from '../lib/config'
import type { Address, Patient } from '../lib/types'
import { addressLine, patientLine, waLink } from '../lib/format'
import { Field, Icon, PrimaryButton, Sheet } from './ui'
import { MapPicker, type PinMeta } from './MapPicker'
import { reversePlace, type Place } from '../lib/geo'
import { inServiceRadius, WAITLIST_MSG, WAITLIST_WA_TEXT } from '../lib/area'

type View = { kind: 'list' } | { kind: 'patient'; p: Partial<Patient> } | { kind: 'address'; a: Partial<Address> }

export function PickerSheet({ open, onClose, focus }: { open: boolean; onClose: () => void; focus: 'patient' | 'address' }) {
  const { user, patients, addresses, patientId, addressId, setPatientId, setAddressId, requireAuth } = useSession()
  const [view, setView] = useState<View>({ kind: 'list' })

  useEffect(() => {
    if (!open) return
    if (user && focus === 'patient' && patients.length === 0) setView({ kind: 'patient', p: {} })
    else if (user && focus === 'address' && addresses.length === 0) setView({ kind: 'address', a: {} })
    else setView({ kind: 'list' })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, focus])

  const title = view.kind === 'patient' ? (view.p.id ? 'Edit patient' : 'Who is the visit for?')
    : view.kind === 'address' ? (view.a.id ? 'Edit address' : 'Visit address') : 'Booking for'

  return (
    <Sheet open={open} onClose={onClose} title={title} tall={view.kind === 'address'}>
      {!user ? (
        <div className="flex flex-col gap-3 pt-2">
          <p className="font-body-md text-body-md text-on-surface-variant">Log in once to save your parent's details and address. Next time booking takes one tap.</p>
          <PrimaryButton onClick={() => { requireAuth().catch(() => {}) }}>Log in / Sign up</PrimaryButton>
        </div>
      ) : view.kind === 'patient' ? (
        <PatientForm initial={view.p} onDone={id => { if (id) setPatientId(id); setView({ kind: 'list' }); if (addresses.length === 0 && id) setView({ kind: 'address', a: {} }) }} />
      ) : view.kind === 'address' ? (
        <AddressForm initial={view.a} onDone={id => { if (id) setAddressId(id); setView({ kind: 'list' }) }} />
      ) : (
        <div className="flex flex-col gap-4 pt-1">
          <section className="flex flex-col gap-2">
            <div className="font-label-md text-label-md text-outline uppercase tracking-wider">Patient</div>
            {patients.map(p => (
              <Row key={p.id} selected={p.id === patientId} icon="elderly"
                title={`${p.relation ? p.relation + ' · ' : ''}${patientLine(p)}`} sub={p.notes || 'No medical notes'}
                onSelect={() => setPatientId(p.id)} onEdit={() => setView({ kind: 'patient', p })} />
            ))}
            <AddRow label="Add a patient" onClick={() => setView({ kind: 'patient', p: {} })} />
          </section>
          <section className="flex flex-col gap-2">
            <div className="font-label-md text-label-md text-outline uppercase tracking-wider">Visit address</div>
            {addresses.map(a => (
              <Row key={a.id} selected={a.id === addressId} icon="home_pin"
                title={a.label || a.line2 || 'Address'} sub={addressLine(a)}
                warn={a.lat == null || !a.pin_confirmed_at ? 'Exact map pin not confirmed — tap edit to confirm it' : !a.sector || !SERVICE_SECTORS.includes(a.sector) || !inServiceRadius(a.lat, a.lng) ? `Outside ${AREA_LABEL}` : undefined}
                onSelect={() => setAddressId(a.id)} onEdit={() => setView({ kind: 'address', a })} />
            ))}
            <AddRow label="Add an address" onClick={() => setView({ kind: 'address', a: {} })} />
          </section>
          <PrimaryButton onClick={onClose}>Done</PrimaryButton>
        </div>
      )}
    </Sheet>
  )
}

function Row({ selected, icon, title, sub, warn, onSelect, onEdit }: {
  selected: boolean; icon: string; title: string; sub: string; warn?: string; onSelect: () => void; onEdit: () => void
}) {
  return (
    <div className={`rounded-xl p-3 flex items-center gap-3 transition-colors ${selected ? 'bg-surface-container-low ring-2 ring-primary-container' : 'bg-surface-container-lowest shadow-sm'}`}>
      <button type="button" onClick={onSelect} className="flex items-center gap-3 min-w-0 flex-1 text-left">
        <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${selected ? 'bg-primary text-on-primary' : 'bg-surface-container-high text-primary'}`}>
          <Icon name={icon} className="text-[22px]" />
        </div>
        <div className="min-w-0">
          <div className="font-label-lg text-label-lg text-on-surface truncate">{title}</div>
          <div className="font-body-sm text-body-sm text-on-surface-variant truncate">{sub}</div>
          {warn && <div className="font-label-sm text-label-sm text-error mt-0.5">{warn}</div>}
        </div>
      </button>
      <button type="button" aria-label="Edit" onClick={onEdit} className="w-9 h-9 rounded-full bg-surface-container text-primary flex items-center justify-center flex-shrink-0">
        <Icon name="edit" className="text-[18px]" />
      </button>
    </div>
  )
}

function AddRow({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button type="button" onClick={onClick} className="rounded-xl p-3 flex items-center gap-3 border-[1.5px] border-dashed border-outline-variant text-primary active:scale-[0.99]">
      <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center"><Icon name="add" className="text-[22px]" /></div>
      <span className="font-label-lg text-label-lg">{label}</span>
    </button>
  )
}

const RELATIONS = ['Father', 'Mother', 'Self', 'Spouse', 'Grandparent', 'Other']

function PatientForm({ initial, onDone }: { initial: Partial<Patient>; onDone: (id?: string) => void }) {
  const { refresh } = useSession()
  const [f, setF] = useState({ name: initial.name || '', age: initial.age ? String(initial.age) : '', gender: initial.gender || '', relation: initial.relation || '', notes: initial.notes || '' })
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const save = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true)
    try {
      const r = await rpc<Patient>('rr_save_patient', { p: { ...f, id: initial.id } })
      await refresh(); toast.success('Patient saved'); onDone(r.id)
    } catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  const del = async () => {
    if (!initial.id || !confirm('Remove this patient?')) return
    try { await rpc('rr_delete_patient', { p_id: initial.id }); await refresh(); onDone() } catch (err) { toast.error((err as Error).message) }
  }
  return (
    <form onSubmit={save} className="flex flex-col gap-3 pt-1">
      <div className="flex flex-wrap gap-1.5">
        {RELATIONS.map(r => (
          <button type="button" key={r} onClick={() => setF({ ...f, relation: r })}
            className={`px-3 h-9 rounded-full font-label-md text-label-md border ${f.relation === r ? 'bg-primary-container text-on-primary border-primary-container' : 'bg-surface-container-lowest border-[#E2E8F0] text-on-surface'}`}>{r}</button>
        ))}
      </div>
      <Field label="Patient's full name"><input className="field" value={f.name} onChange={set('name')} placeholder="e.g. Devendra Sharma" required /></Field>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Age"><input className="field" value={f.age} onChange={set('age')} inputMode="numeric" placeholder="72" required /></Field>
        <Field label="Gender">
          <select className="field" value={f.gender} onChange={set('gender')}>
            <option value="">—</option><option value="M">Male</option><option value="F">Female</option><option value="O">Other</option>
          </select>
        </Field>
      </div>
      <Field label="Medical notes for the nurse (optional)">
        <textarea className="field" value={f.notes} onChange={set('notes')} placeholder="e.g. Diabetic, on insulin. Allergic to sulfa. Uses walker." />
      </Field>
      <PrimaryButton type="submit" busy={busy}>Save patient</PrimaryButton>
      {initial.id && <button type="button" onClick={del} className="font-label-md text-label-md text-error py-2">Remove patient</button>}
    </form>
  )
}

function AddressForm({ initial, onDone }: { initial: Partial<Address>; onDone: (id?: string) => void }) {
  const { refresh } = useSession()
  const [f, setF] = useState({
    label: initial.label || '', line1: initial.line1 || '', line2: initial.line2 || '',
    sector: initial.sector ? String(initial.sector) : '', landmark: initial.landmark || '',
  })
  const [pos, setPos] = useState<[number, number] | null>(initial.lat && initial.lng ? [initial.lat, initial.lng] : null)
  // an address goes straight to details only if its exact pin was already confirmed
  const [step, setStep] = useState<'pin' | 'details'>(initial.lat && initial.lng && initial.pin_confirmed_at ? 'details' : 'pin')
  const [meta, setMeta] = useState<PinMeta>({ source: null, zoom: 15, accuracy: null })
  const [checked, setChecked] = useState(false)
  const [pinOk, setPinOk] = useState(!!initial.pin_confirmed_at)   // confirmed in this form (or before)
  const userSet = meta.source === 'drag' || meta.source === 'tap' || (meta.source === 'gps' && (meta.accuracy ?? 999) <= 50)
  const zoomOk = meta.zoom >= 18
  const missing = !pos ? 'Search your society or use your location' : !zoomOk ? 'Zoom in closer (+) so you can see the buildings'
    : !userSet ? 'Drag the map or tap the building so the pin sits exactly on it' : !checked ? 'Tick the box once the pin is on the building' : ''
  const [near, setNear] = useState<Place | null>(null)
  const [picked, setPicked] = useState<Place | null>(null)
  const [busy, setBusy] = useState(false)
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value })
  const outside = f.sector === '0'
  const pinOutside = !!pos && !inServiceRadius(pos[0], pos[1])

  // show what's under the pin so the family knows it's right
  useEffect(() => {
    if (step !== 'pin' || !pos) return
    const ctl = new AbortController()
    const t = setTimeout(() => { reversePlace(pos[0], pos[1], ctl.signal).then(setNear).catch(() => {}) }, 700)
    return () => { clearTimeout(t); ctl.abort() }
  }, [pos?.[0], pos?.[1], step]) // eslint-disable-line react-hooks/exhaustive-deps

  const confirmPin = () => {
    if (!pos) return toast.error('Move the map to your door first')
    if (pinOutside) return toast.error(WAITLIST_MSG)
    if (missing) return toast.error(missing)
    setPinOk(true)
    const src = picked || near
    const sec = picked?.sector ?? near?.sector ?? null
    setF(x => ({
      ...x,
      line2: x.line2 || (src ? [src.label, src.sub.split(',')[0]].filter((v, i, a) => v && a.indexOf(v) === i && !/^gurugram$/i.test(v)).join(', ') : ''),
      sector: x.sector || (sec && SERVICE_SECTORS.includes(sec) ? String(sec) : sec ? '0' : ''),
    }))
    setStep('details')
  }

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!pos || !pinOk) { setStep('pin'); return toast.error('Confirm the exact location pin on the map') }
    if (pinOutside) { setStep('pin'); return toast.error(WAITLIST_MSG) }
    if (!f.sector) return toast.error('Choose your sector')
    setBusy(true)
    try {
      const fresh = meta.source != null   // pin set or moved in this form
      const r = await rpc<Address>('rr_save_address', { p: { ...f, sector: outside ? null : f.sector, id: initial.id, lat: pos[0], lng: pos[1],
        pin_confirmed: fresh || !initial.pin_confirmed_at, pin_source: meta.source === 'search' ? null : meta.source, pin_accuracy: meta.accuracy } })
      await refresh(); toast.success('Address saved'); onDone(r.id)
    } catch (err) { toast.error((err as Error).message) } finally { setBusy(false) }
  }
  const del = async () => {
    if (!initial.id || !confirm('Remove this address?')) return
    try { await rpc('rr_delete_address', { p_id: initial.id }); await refresh(); onDone() } catch (err) { toast.error((err as Error).message) }
  }

  if (step === 'pin') {
    return (
      <div className="flex flex-col gap-3 pt-1">
        <div className="flex items-center gap-2 font-label-md text-label-md text-outline">
          <span className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center">1</span> Find your home
          <span className="flex-1 h-px bg-surface-container" />
          <span className="w-6 h-6 rounded-full bg-surface-container text-outline flex items-center justify-center">2</span> Flat details
        </div>
        <MapPicker value={pos} onChange={p => { setPos(p); setChecked(false) }} onPlace={p => { setPicked(p); setNear(p) }} onMeta={setMeta} />
        <div className="rounded-lg bg-surface-container-low p-3 flex items-start gap-2 min-h-[56px]">
          <Icon name="home_pin" className="text-[22px] text-primary flex-shrink-0" />
          <div className="min-w-0">
            <div className="font-label-sm text-label-sm text-outline uppercase">Pin location</div>
            <div className="font-body-md text-body-md text-on-surface truncate">{near ? `Near ${near.label}` : 'Search above or drag the map'}</div>
            {near?.sub && <div className="font-body-sm text-body-sm text-on-surface-variant truncate">{near.sub}</div>}
          </div>
        </div>
        {pos && (
          <a href={`https://www.google.com/maps/search/?api=1&query=${pos[0]},${pos[1]}`} target="_blank" rel="noreferrer"
            className="h-10 rounded-lg border border-primary-container text-primary-container font-label-md text-label-md flex items-center justify-center gap-1.5">
            <Icon name="map" className="text-[18px]" /> Check this pin on Google Maps (what the nurse will see)
          </a>
        )}
        <label className={`flex items-start gap-2.5 rounded-lg p-3 ${zoomOk && userSet ? 'bg-amber-warning-light cursor-pointer' : 'bg-surface-container-low opacity-60'}`}>
          <input type="checkbox" className="mt-0.5 w-5 h-5 accent-primary flex-shrink-0" disabled={!zoomOk || !userSet} checked={checked} onChange={e => setChecked(e.target.checked)} />
          <span className="font-body-sm text-body-sm text-on-surface"><strong className="font-label-md text-label-md">The red pin is exactly on the patient's building / tower.</strong> The nurse's Google Maps will lead to this exact spot.</span>
        </label>
        {missing && !pinOutside && <p className="font-body-sm text-body-sm text-tertiary-container flex items-center gap-1"><Icon name="info" className="text-[16px]" />{missing}</p>}
        {pinOutside && <Waitlist />}
        <PrimaryButton onClick={confirmPin} disabled={pinOutside || !!missing}><Icon name="check_circle" className="text-[20px]" /><span>Confirm Exact Location</span></PrimaryButton>
      </div>
    )
  }

  return (
    <form onSubmit={save} className="flex flex-col gap-3 pt-1">
      <div className="flex items-center gap-2 font-label-md text-label-md text-outline">
        <span className="w-6 h-6 rounded-full bg-secondary text-on-secondary flex items-center justify-center"><Icon name="check" className="text-[16px]" /></span> Find your home
        <span className="flex-1 h-px bg-surface-container" />
        <span className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center">2</span> Flat details
      </div>
      <div className="rounded-lg bg-verified-emerald-light p-3 flex items-center gap-2">
        <Icon name="where_to_vote" fill className="text-[22px] text-secondary flex-shrink-0" />
        <div className="min-w-0 flex-1">
          <div className="font-label-md text-label-md text-secondary">Location pinned</div>
          <div className="font-body-sm text-body-sm text-on-surface-variant truncate">The nurse's Google Maps will lead to this exact pin</div>
        </div>
        <button type="button" onClick={() => { setChecked(false); setPinOk(false); setStep('pin') }} className="font-label-md text-label-md text-primary underline flex-shrink-0">Change pin</button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Flat / House no."><input className="field" value={f.line1} onChange={set('line1')} placeholder="C-402" required /></Field>
        <Field label="Sector">
          <select className="field" value={f.sector} onChange={set('sector')} required>
            <option value="">Choose</option>
            {SERVICE_SECTORS.map(s => <option key={s} value={s}>Sector {s}</option>)}
            <option value="0">Other area</option>
          </select>
        </Field>
      </div>
      {outside && <Waitlist />}
      <Field label="Society / Building / Street"><input className="field" value={f.line2} onChange={set('line2')} placeholder="Nirvana Country, Aspen Greens" required /></Field>
      <Field label="Landmark / directions for the nurse (optional)"><input className="field" value={f.landmark} onChange={set('landmark')} placeholder="Gate 2, tower B lift, near clubhouse" /></Field>
      <Field label="Save as (optional)"><input className="field" value={f.label} onChange={set('label')} placeholder="Parents' home" /></Field>
      <PrimaryButton type="submit" busy={busy}>Save address</PrimaryButton>
      {initial.id && <button type="button" onClick={del} className="font-label-md text-label-md text-error py-2">Remove address</button>}
    </form>
  )
}

function Waitlist() {
  return (
    <div className="rounded-lg bg-amber-warning-light p-3 flex flex-col gap-2">
      <p className="font-body-sm text-body-sm text-on-surface">{WAITLIST_MSG}</p>
      <a href={waLink(RAZANO_WHATSAPP, WAITLIST_WA_TEXT)} target="_blank" rel="noreferrer"
        className="h-10 rounded-lg bg-verified-emerald-light text-secondary flex items-center justify-center gap-1.5 font-label-md text-label-md">
        <Icon name="chat" className="text-[18px]" /> Join the waitlist on WhatsApp
      </a>
    </div>
  )
}
