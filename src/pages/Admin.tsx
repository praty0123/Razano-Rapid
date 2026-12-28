import { useCallback, useEffect, useState } from 'react'
import { toast } from 'sonner'
import { BackHeader } from '../components/AppShell'
import { Avatar, EmptyCard, Field, Icon, PrimaryButton, Sheet, Spinner, StatusPill } from '../components/ui'
import { rpc } from '../lib/api'
import { useSession } from '../lib/session'
import { usePoll } from '../lib/useInterval'
import { compressImage } from '../lib/image'
import { addressLine, agoLabel, dateTimeLabel, rupees, waLink } from '../lib/format'
import type { Booking, User } from '../lib/types'
import { itemsSummary, reminderText } from '../lib/items'
import { PushAlerts } from '../components/PushAlerts'

type AdminUser = User & { visits: number; rating_avg: number | null; loc_at: string | null; created_at: string }
interface AdminItem { id: string; code: string; name: string; mrp: number; cost: number; stock: number; reserved: number; low_stock_at: number; active: boolean; low: boolean; available: boolean }
interface Stats { today_visits: number; today_revenue: number; month_visits: number; month_revenue: number; active: number; waiting: number; unpaid: number; customers: number; nurses_on_duty: number }

export default function Admin() {
  const { user, ready, requireAuth } = useSession()
  if (ready && (!user || user.role !== 'admin')) {
    return (<>
      <BackHeader title="Admin" />
      <main className="pt-20 px-margin-mobile max-w-[560px] mx-auto">
        <EmptyCard icon="admin_panel_settings" title="Admin only" text={user ? 'This account is not an admin.' : 'Log in with the admin account.'}
          action={!user ? <PrimaryButton onClick={() => requireAuth().catch(() => {})}>Log in</PrimaryButton> : undefined} />
      </main>
    </>)
  }
  if (!user) return null
  return <AdminHome />
}

function AdminHome() {
  const [tab, setTab] = useState<'bookings' | 'nurses' | 'customers' | 'items'>('bookings')
  const [items, setItems] = useState<AdminItem[]>([])
  const [fee, setFee] = useState(0)
  const [tomorrow, setTomorrow] = useState<Booking[]>([])
  const [remindOpen, setRemindOpen] = useState(false)
  const [addFor, setAddFor] = useState<Booking | null>(null)
  const [scope, setScope] = useState<'active' | 'today' | 'unpaid' | 'all'>('active')
  const [stats, setStats] = useState<Stats | null>(null)
  const [rows, setRows] = useState<Booking[] | null>(null)
  const [nurses, setNurses] = useState<AdminUser[]>([])
  const [customers, setCustomers] = useState<AdminUser[]>([])
  const [edit, setEdit] = useState<Partial<AdminUser> | null>(null)
  const [rxImg, setRxImg] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const [s, b, n] = await Promise.all([
        rpc<Stats>('rr_admin_stats'), rpc<Booking[]>('rr_admin_bookings', { p_scope: scope }), rpc<AdminUser[]>('rr_admin_users', { p_role: 'nurse' }),
      ])
      setStats(s); setRows(b); setNurses(n)
      rpc<{ fee: number; items: AdminItem[] }>('rr_admin_items').then(r => { setItems(r.items || []); setFee(Number(r.fee) || 0) }).catch(() => {})
      rpc<Booking[]>('rr_admin_tomorrow').then(setTomorrow).catch(() => {})
      if (tab === 'customers') setCustomers(await rpc<AdminUser[]>('rr_admin_users', { p_role: 'customer' }))
    } catch (e) { toast.error((e as Error).message) }
  }, [scope, tab])
  usePoll(load, 15000)

  const update = async (b: Booking, p: Record<string, unknown>) => {
    try { await rpc('rr_admin_booking_update', { p_id: b.id, p }); toast.success('Updated'); load() } catch (e) { toast.error((e as Error).message) }
  }
  const cancel = async (b: Booking) => {
    const reason = prompt('Reason for cancelling?', 'Cancelled by Razano')
    if (reason === null) return
    try { await rpc('rr_cancel', { p_id: b.id, p_reason: reason }); load() } catch (e) { toast.error((e as Error).message) }
  }
  const viewRx = async (b: Booking) => {
    try { const r = await rpc<{ image: string } | null>('rr_rx_get', { p_id: b.id }); r?.image ? setRxImg(r.image) : toast('No prescription photo yet') }
    catch (e) { toast.error((e as Error).message) }
  }
  const resetPw = async (u: AdminUser) => {
    const pw = prompt(`New password for ${u.name} (min 6 characters)`)
    if (!pw) return
    try { await rpc('rr_admin_reset_password', { p_user: u.id, p_password: pw }); toast.success('Password reset. Share it with them on WhatsApp.') } catch (e) { toast.error((e as Error).message) }
  }

  const lowItems = items.filter(i => i.active && i.low)
  const tomorrowIds = new Set(tomorrow.map(t => t.id))
  const removeItem = async (rowId: string) => { try { await rpc('rr_booking_item_remove', { p_row: rowId }); load() } catch (e) { toast.error((e as Error).message) } }
  const collect = async (b: Booking, via: string) => { try { await rpc('rr_items_collect', { p_booking: b.id, p_via: via }); toast.success('Updated'); load() } catch (e) { toast.error((e as Error).message) } }
  const chip = (on: boolean) => `px-3 h-9 rounded-full font-label-md text-label-md border flex-shrink-0 ${on ? 'bg-primary-container text-on-primary border-primary-container' : 'bg-surface-container-lowest border-[#E2E8F0] text-on-surface'}`

  return (
    <>
      <BackHeader title="Razano Rapid Admin" />
      <main className="pt-20 pb-10 px-margin-mobile max-w-[560px] mx-auto flex flex-col gap-space-md">
        <PushAlerts who="admin" />
        {stats && (
          <div className="grid grid-cols-3 gap-2">
            <Stat label="Today" value={`${stats.today_visits} • ${rupees(stats.today_revenue)}`} />
            <Stat label="This month" value={`${stats.month_visits} • ${rupees(stats.month_revenue)}`} />
            <Stat label="Unpaid" value={rupees(stats.unpaid)} warn={stats.unpaid > 0} />
            <Stat label="Live visits" value={String(stats.active)} />
            <Stat label="Waiting" value={String(stats.waiting)} warn={stats.waiting > 0} />
            <Stat label="On duty" value={`${stats.nurses_on_duty} nurse${stats.nurses_on_duty === 1 ? '' : 's'}`} warn={stats.nurses_on_duty === 0} />
          </div>
        )}
        {lowItems.length > 0 && (
          <button type="button" onClick={() => setTab('items')} className="rounded-lg bg-error-container text-on-error-container p-3 flex items-start gap-2 text-left">
            <Icon name="inventory" className="text-[20px] flex-shrink-0" />
            <span className="font-label-md text-label-md">Low stock: {lowItems.map(i => `${i.name} (${i.stock} left)`).join(', ')}</span>
          </button>
        )}
        <div className="grid grid-cols-4 gap-1 p-1 bg-surface-container-low rounded-lg">
          {(['bookings', 'nurses', 'customers', 'items'] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} className={`relative py-2.5 rounded font-label-md text-label-md capitalize ${tab === t ? 'bg-primary text-on-primary shadow-sm' : 'text-on-surface-variant'}`}>
              {t}{t === 'items' && lowItems.length > 0 && <span className="absolute -top-1 right-0.5 min-w-4 h-4 px-1 rounded-full bg-vital-red text-white text-[10px] leading-4 font-bold">{lowItems.length}</span>}
            </button>
          ))}
        </div>

        {tab === 'bookings' && (<>
          {tomorrow.length > 0 && (
            <button type="button" onClick={() => setRemindOpen(true)} className="rounded-lg bg-verified-emerald-light text-secondary p-3 flex items-center justify-between gap-2">
              <span className="font-label-md text-label-md flex items-center gap-1.5"><Icon name="notifications" className="text-[18px]" />Tomorrow: {tomorrow.length} visit{tomorrow.length === 1 ? '' : 's'}</span>
              <span className="font-label-md text-label-md underline">Send all reminders</span>
            </button>
          )}
          <div className="flex gap-1.5 overflow-x-auto">
            {([['active', 'Live'], ['today', 'Today'], ['unpaid', 'Payments'], ['all', 'All']] as const).map(([k, l]) => (
              <button key={k} className={chip(scope === k)} onClick={() => { setScope(k); setRows(null) }}>{l}</button>
            ))}
          </div>
          {rows === null ? <div className="flex justify-center py-8 text-primary"><Spinner className="text-[28px]" /></div>
            : rows.length === 0 ? <p className="text-center font-body-md text-body-md text-on-surface-variant py-6">Nothing here.</p>
            : rows.map(b => (
              <div key={b.id} className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="font-label-lg text-label-lg">{b.ref} • {b.mode === 'now' ? 'Rapid' : 'Scheduled'}</div>
                  <StatusPill status={b.status} />
                </div>
                <div className="font-body-sm text-body-sm text-on-surface-variant">{dateTimeLabel(b.scheduled_at)} • booked {agoLabel(b.created_at)}</div>
                <div className="font-label-lg text-label-lg text-on-surface">{b.patient.name} ({b.patient.age}{b.patient.gender ? ' ' + b.patient.gender : ''}){b.patient.notes ? ` — ${b.patient.notes}` : ''}</div>
                <div className="font-body-sm text-body-sm text-on-surface">{addressLine(b.address)}{b.address.landmark ? ` • ${b.address.landmark}` : ''}
                  {b.lat != null && b.lng != null && <> • <a className="text-primary underline" target="_blank" rel="noreferrer" href={`https://www.google.com/maps/search/?api=1&query=${b.lat},${b.lng}`}>Exact pin</a></>}</div>
                <div className="flex flex-wrap gap-1">
                  {b.services.map(s => <span key={s.code} className="px-2 py-0.5 rounded-full bg-surface-container-low font-label-md text-label-md text-on-surface">{s.name}</span>)}
                  <span className="px-2 py-0.5 font-label-md text-label-md text-on-surface">• <strong>{rupees(b.total)}</strong>{itemsSummary(b).due > 0 ? ` + ${rupees(itemsSummary(b).due)} after visit` : ''}</span>
                </div>
                <AdminItemsRow b={b} onRemove={removeItem} onAdd={() => setAddFor(b)} onCollect={via => collect(b, via)} />
                <div className="flex items-center gap-2 flex-wrap">
                  <span className={`font-label-sm text-label-sm px-2 py-0.5 rounded-full ${b.pay_status === 'paid' ? 'bg-verified-emerald-light text-secondary' : 'bg-amber-warning-light text-tertiary-container'}`}>
                    {b.pay_status === 'paid' ? `PAID ${b.paid_via?.toUpperCase() || ''}` : b.pay_status === 'claimed' ? `CLAIMED${b.pay_ref ? ' • ' + b.pay_ref : ''}` : `UNPAID (${b.pay_method === 'now' ? 'pay now' : 'pay after'})`}
                  </span>
                  {b.needs_rx && <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed">Rx: {b.rx?.status || 'none'}{b.rx?.doctor_name ? ` (${b.rx.doctor_name})` : ''}</span>}
                  {b.rating && <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-tertiary-fixed text-on-tertiary-fixed">★ {b.rating}</span>}
                </div>
                {b.customer && (
                  <div className="flex items-center gap-2 font-body-sm text-body-sm">
                    <span>Family: {b.customer.name}</span>
                    <span className="text-on-surface-variant">{b.customer.phone}</span>
                    <a className="text-secondary underline" target="_blank" rel="noreferrer" href={waLink(b.customer.phone, `Hello ${b.customer.name.split(' ')[0]}, this is Razano Rapid about visit ${b.ref}.`)}>WhatsApp</a>
                  </div>
                )}
                {!['completed', 'cancelled'].includes(b.status) && (
                  <Field label="Nurse">
                    <select className="field" value={b.nurse_id || ''} onChange={e => update(b, { nurse_id: e.target.value })}>
                      <option value="">— Unassigned (waiting) —</option>
                      {nurses.filter(n => n.active).map(n => <option key={n.id} value={n.id}>{n.name}{n.on_duty ? ' (on duty)' : ''}</option>)}
                    </select>
                  </Field>
                )}
                {['completed', 'cancelled'].includes(b.status) && b.nurse_name && <div className="font-body-sm text-body-sm text-on-surface-variant">Nurse: {b.nurse_name}</div>}
                {b.procedure_note && <div className="font-body-sm text-body-sm bg-surface-container-low rounded p-2">{b.procedure_note}{b.nurse_notes ? ` — ${b.nurse_notes}` : ''}</div>}
                <div className="flex gap-2 flex-wrap pt-1">
                  {b.pay_status !== 'paid' && b.status !== 'cancelled' && (<>
                    <button onClick={() => update(b, { pay_status: 'paid', paid_via: 'upi' })} className="px-3 h-9 rounded-lg bg-verified-emerald-light text-secondary font-label-md text-label-md">Mark paid (UPI)</button>
                    <button onClick={() => update(b, { pay_status: 'paid', paid_via: 'cash' })} className="px-3 h-9 rounded-lg bg-surface-container text-on-surface font-label-md text-label-md">Cash</button>
                  </>)}
                  {b.rx?.has_image && <button onClick={() => viewRx(b)} className="px-3 h-9 rounded-lg bg-primary-fixed text-on-primary-fixed font-label-md text-label-md">View Rx</button>}
                  <a href={`/visit/${b.id}`} className="px-3 h-9 rounded-lg bg-surface-container text-primary font-label-md text-label-md flex items-center">Report</a>
                  {tomorrowIds.has(b.id) && b.customer && (
                    <a href={waLink(b.customer.phone, reminderText(b))} target="_blank" rel="noreferrer" className="px-3 h-9 rounded-lg bg-verified-emerald-light text-secondary font-label-md text-label-md flex items-center gap-1"><Icon name="chat" className="text-[16px]" />Send reminder</a>
                  )}
                  {!['completed', 'cancelled'].includes(b.status) && <button onClick={() => cancel(b)} className="px-3 h-9 rounded-lg bg-error-container text-on-error-container font-label-md text-label-md">Cancel</button>}
                </div>
              </div>
            ))}
        </>)}

        {tab === 'nurses' && (<>
          <PrimaryButton onClick={() => setEdit({ verified: false, active: true })}><Icon name="person_add" className="text-[20px]" />Add nurse</PrimaryButton>
          {nurses.length === 0 && <p className="text-center font-body-md text-body-md text-on-surface-variant">No nurses yet. Add your first nurse.</p>}
          {nurses.map(n => (
            <div key={n.id} className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center gap-3">
              <Avatar name={n.name} photo={n.photo} className="w-12 h-12" />
              <div className="min-w-0 flex-1">
                <div className="font-label-lg text-label-lg flex items-center gap-1.5">{n.name}
                  {n.verified && <Icon name="verified" className="text-[16px] text-secondary" />}
                  {!n.active && <span className="font-label-sm text-label-sm text-error">DISABLED</span>}
                </div>
                <div className="font-body-sm text-body-sm text-on-surface-variant">{n.phone} • {n.qualification || '—'} • {n.visits} visits{n.rating_avg ? ` • ★${n.rating_avg}` : ''}</div>
                <div className="font-body-sm text-body-sm">{n.on_duty ? <span className="text-secondary font-bold">On duty</span> : <span className="text-outline">Off duty</span>}{n.loc_at ? ` • GPS ${agoLabel(n.loc_at)}` : ''}</div>
              </div>
              <div className="flex flex-col gap-1">
                <button onClick={() => setEdit(n)} className="px-3 h-8 rounded bg-surface-container text-primary font-label-md text-label-md">Edit</button>
                <button onClick={() => resetPw(n)} className="px-3 h-8 rounded bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Password</button>
              </div>
            </div>
          ))}
        </>)}

        {tab === 'items' && <ItemsTab items={items} fee={fee} onChanged={load} />}

        {tab === 'customers' && (customers.length === 0 ? <p className="text-center font-body-md text-body-md text-on-surface-variant py-6">No customers yet.</p> :
          customers.map(c => (
            <div key={c.id} className="bg-surface-container-lowest rounded-xl p-3 shadow-sm flex items-center justify-between gap-2">
              <div className="min-w-0">
                <div className="font-label-lg text-label-lg">{c.name}</div>
                <div className="font-body-sm text-body-sm text-on-surface-variant">{c.phone} • {c.visits} visits • joined {dateTimeLabel(c.created_at).split(',')[0]}</div>
              </div>
              <div className="flex gap-1">
                <a href={waLink(c.phone, `Hello ${c.name.split(' ')[0]}, this is Razano Rapid.`)} target="_blank" rel="noreferrer" className="px-2 h-8 rounded bg-verified-emerald-light text-secondary font-label-sm text-label-sm flex items-center">WA</a>
                <button onClick={() => resetPw(c)} className="px-2 h-8 rounded bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Reset PW</button>
              </div>
            </div>
          )))}
      </main>
      <ReminderSheet open={remindOpen} onClose={() => setRemindOpen(false)} list={tomorrow} />
      <AddItemSheet b={addFor} items={items} onClose={() => setAddFor(null)} onDone={() => { setAddFor(null); load() }} />
      <NurseForm initial={edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); load() }} />
      <Sheet open={!!rxImg} onClose={() => setRxImg(null)} title="Prescription">
        {rxImg && <img src={rxImg} alt="Prescription" className="w-full rounded-lg" />}
      </Sheet>
    </>
  )
}

function AdminItemsRow({ b, onRemove, onAdd, onCollect }: { b: Booking; onRemove: (id: string) => void; onAdd: () => void; onCollect: (via: string) => void }) {
  const it = itemsSummary(b)
  const open = !['completed', 'cancelled'].includes(b.status)
  if (!it.items.length && !open) return null
  return (
    <div className="rounded-lg bg-surface-container-low p-2 flex flex-col gap-1 font-body-sm text-body-sm">
      <div className="flex items-center justify-between">
        <span className="font-label-md text-label-md flex items-center gap-1"><Icon name="inventory_2" className="text-[16px] text-primary" />Patient items</span>
        {open && <button type="button" onClick={onAdd} className="font-label-sm text-label-sm text-primary font-bold underline">+ Add item</button>}
      </div>
      {it.items.length === 0 ? <span className="text-on-surface-variant">None • family has everything{(b.have_items?.length ?? 0) ? `: ${b.have_items!.join(', ')}` : ''}</span> : it.items.map(i => (
        <div key={i.id} className="flex items-center justify-between gap-2">
          <span>{i.name} × {i.qty} • {rupees(Number(i.mrp))} • {i.pay_mode === 'online' ? 'paid online' : 'after visit'} <span className="text-outline">• by {i.added_by_name || i.added_role}, {agoLabel(i.added_at)}</span></span>
          {open && !(i.pay_mode === 'online' && b.pay_status === 'paid') && <button type="button" onClick={() => onRemove(i.id)} aria-label={`Remove ${i.name}`} className="text-error"><Icon name="close" className="text-[16px]" /></button>}
        </div>
      ))}
      {it.fee > 0 && <span className="text-on-surface-variant">Supplies arranged fee {rupees(it.fee)} ({b.supplies_fee_mode === 'online' ? 'online' : 'after visit'})</span>}
      {it.due > 0 && (
        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
          <span className={`font-label-sm text-label-sm px-2 py-0.5 rounded-full ${it.dueLeft > 0 ? 'bg-amber-warning-light text-tertiary-container' : 'bg-verified-emerald-light text-secondary'}`}>
            {it.dueLeft > 0 ? `ITEMS DUE ${rupees(it.dueLeft)}` : `ITEMS PAID ${b.items_due_via?.toUpperCase() || ''}`}
          </span>
          {it.dueLeft > 0 ? (<>
            <button type="button" onClick={() => onCollect('upi')} className="px-2 h-7 rounded bg-verified-emerald-light text-secondary font-label-sm text-label-sm">Collected UPI</button>
            <button type="button" onClick={() => onCollect('cash')} className="px-2 h-7 rounded bg-surface-container text-on-surface font-label-sm text-label-sm">Cash</button>
            <button type="button" onClick={() => onCollect('waived')} className="px-2 h-7 rounded bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Waive</button>
          </>) : <button type="button" onClick={() => onCollect('pending')} className="px-2 h-7 rounded bg-surface-container text-on-surface-variant font-label-sm text-label-sm">Undo</button>}
        </div>
      )}
    </div>
  )
}

function AddItemSheet({ b, items, onClose, onDone }: { b: Booking | null; items: AdminItem[]; onClose: () => void; onDone: () => void }) {
  const [busy, setBusy] = useState(false)
  const add = async (i: AdminItem) => {
    if (!b) return
    const q = Number(prompt(`Quantity of ${i.name}?`, '1'))
    if (!q) return
    setBusy(true)
    try { await rpc('rr_booking_item_add', { p_booking: b.id, p_item: i.id, p_qty: q }); toast.success('Item added'); onDone() } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <Sheet open={!!b} onClose={onClose} title={b ? `Add item to ${b.ref}` : 'Add item'}>
      <div className="flex flex-col gap-2">
        <p className="font-body-sm text-body-sm text-on-surface-variant">Charged at MRP, paid to the nurse after the visit. The ₹ supplies fee is added once per booking.</p>
        {items.filter(i => i.active).map(i => (
          <button key={i.id} type="button" disabled={busy || i.stock - i.reserved <= 0} onClick={() => add(i)}
            className="rounded-lg p-3 flex items-center justify-between border border-[#E2E8F0] bg-surface-container-lowest text-left disabled:opacity-50">
            <span className="font-label-lg text-label-lg">{i.name}</span>
            <span className="font-label-md text-label-md">{rupees(i.mrp)} • {i.stock - i.reserved} free</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

function ReminderSheet({ open, onClose, list }: { open: boolean; onClose: () => void; list: Booking[] }) {
  const [sent, setSent] = useState<string[]>([])
  const next = list.find(b => !sent.includes(b.id) && b.customer)
  const send = (b: Booking) => { window.open(waLink(b.customer!.phone, reminderText(b)), '_blank'); setSent(s => [...s, b.id]) }
  return (
    <Sheet open={open} onClose={onClose} title="Tomorrow's reminders"
      footer={next ? <PrimaryButton onClick={() => send(next)}><Icon name="send" className="text-[20px]" />Send next ({sent.length + 1}/{list.length}) • {next.patient.name}</PrimaryButton>
        : <PrimaryButton onClick={onClose}>All sent ✓</PrimaryButton>}>
      <div className="flex flex-col gap-2">
        <p className="font-body-sm text-body-sm text-on-surface-variant">Each tap opens WhatsApp with the message ready. Send it, come back here, tap again for the next family.</p>
        {list.map(b => (
          <div key={b.id} className="rounded-lg bg-surface-container-low p-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="font-label-lg text-label-lg truncate">{b.patient.name} • {dateTimeLabel(b.scheduled_at)}</div>
              <div className="font-body-sm text-body-sm text-on-surface-variant truncate">{b.services.map(s => s.name).join(' + ')}</div>
            </div>
            {b.customer && <button type="button" onClick={() => send(b)} className={`px-3 h-8 rounded font-label-sm text-label-sm flex-shrink-0 ${sent.includes(b.id) ? 'bg-verified-emerald-light text-secondary' : 'bg-primary text-on-primary'}`}>{sent.includes(b.id) ? 'Sent ✓' : 'Send'}</button>}
          </div>
        ))}
      </div>
    </Sheet>
  )
}

function ItemsTab({ items, fee, onChanged }: { items: AdminItem[]; fee: number; onChanged: () => void }) {
  const [draft, setDraft] = useState<Record<string, Partial<AdminItem>>>({})
  const [adding, setAdding] = useState(false)
  const [nw, setNw] = useState({ name: '', mrp: '', cost: '', stock: '' })
  const set = (id: string, k: keyof AdminItem, v: string | boolean) => setDraft(d => ({ ...d, [id]: { ...d[id], [k]: v } }))
  const save = async (i: AdminItem) => {
    const d = draft[i.id]; if (!d) return
    try { await rpc('rr_admin_item_save', { p: { id: i.id, ...d } }); setDraft(x => { const y = { ...x }; delete y[i.id]; return y }); toast.success('Saved'); onChanged() } catch (e) { toast.error((e as Error).message) }
  }
  const addStock = async (i: AdminItem) => {
    const q = Number(prompt(`Add how many ${i.name}? (use a minus number to correct)`, '10'))
    if (!q) return
    try { await rpc('rr_admin_item_add_stock', { p_item: i.id, p_qty: q }); toast.success('Stock updated'); onChanged() } catch (e) { toast.error((e as Error).message) }
  }
  const create = async () => {
    try { await rpc('rr_admin_item_save', { p: { ...nw, active: true } }); setNw({ name: '', mrp: '', cost: '', stock: '' }); setAdding(false); toast.success('Item added'); onChanged() } catch (e) { toast.error((e as Error).message) }
  }
  const val = (i: AdminItem, k: keyof AdminItem) => String(draft[i.id]?.[k] ?? i[k] ?? '')
  return (<>
    <p className="font-body-sm text-body-sm text-on-surface-variant">Sold at MRP only (never above). Supplies arranged fee: <strong>{rupees(fee)}</strong> once per booking (change it in Supabase: rr_config → supplies_fee).</p>
    {items.map(i => (
      <div key={i.id} className="bg-surface-container-lowest rounded-xl p-3 shadow-sm flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2">
          <input className="field font-label-lg text-label-lg" value={val(i, 'name')} onChange={e => set(i.id, 'name', e.target.value)} />
          {i.low && i.active && <span className="font-label-sm text-label-sm px-2 py-0.5 rounded-full bg-error-container text-on-error-container flex-shrink-0">LOW</span>}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Field label="MRP ₹"><input className="field" inputMode="numeric" value={val(i, 'mrp')} onChange={e => set(i.id, 'mrp', e.target.value)} /></Field>
          <Field label="Cost ₹"><input className="field" inputMode="numeric" value={val(i, 'cost')} onChange={e => set(i.id, 'cost', e.target.value)} /></Field>
          <Field label="Stock"><input className="field" inputMode="numeric" value={val(i, 'stock')} onChange={e => set(i.id, 'stock', e.target.value)} /></Field>
        </div>
        <div className="flex items-center justify-between gap-2 flex-wrap font-body-sm text-body-sm">
          <span className="text-on-surface-variant">{i.reserved} reserved • {Math.max(0, i.stock - i.reserved)} free • alert at {i.low_stock_at}</span>
          <label className="flex items-center gap-1.5"><input type="checkbox" className="w-4 h-4 accent-primary" checked={draft[i.id]?.active ?? i.active} onChange={e => set(i.id, 'active', e.target.checked)} />Active</label>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => addStock(i)} className="px-3 h-9 rounded-lg bg-surface-container text-primary font-label-md text-label-md">+ Add stock</button>
          {draft[i.id] && <button type="button" onClick={() => save(i)} className="px-3 h-9 rounded-lg bg-primary text-on-primary font-label-md text-label-md">Save</button>}
        </div>
      </div>
    ))}
    {adding ? (
      <div className="bg-surface-container-lowest rounded-xl p-3 shadow-sm flex flex-col gap-2">
        <Field label="Item name"><input className="field" value={nw.name} onChange={e => setNw({ ...nw, name: e.target.value })} placeholder="e.g. Colostomy pouch" /></Field>
        <div className="grid grid-cols-3 gap-2">
          <Field label="MRP ₹"><input className="field" inputMode="numeric" value={nw.mrp} onChange={e => setNw({ ...nw, mrp: e.target.value })} /></Field>
          <Field label="Cost ₹"><input className="field" inputMode="numeric" value={nw.cost} onChange={e => setNw({ ...nw, cost: e.target.value })} /></Field>
          <Field label="Stock"><input className="field" inputMode="numeric" value={nw.stock} onChange={e => setNw({ ...nw, stock: e.target.value })} /></Field>
        </div>
        <p className="font-body-sm text-body-sm text-outline">New items can be added to a visit by the nurse or admin. To offer one at booking for a service, link it in Supabase (rr_service_items).</p>
        <PrimaryButton onClick={create}>Add item</PrimaryButton>
      </div>
    ) : <button type="button" onClick={() => setAdding(true)} className="h-11 rounded-lg border-[1.5px] border-primary-container text-primary-container font-label-lg text-label-lg">+ New item</button>}
  </>)
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <div className={`rounded-xl p-2.5 shadow-sm ${warn ? 'bg-amber-warning-light' : 'bg-surface-container-lowest'}`}>
      <div className="font-label-sm text-label-sm text-outline uppercase">{label}</div>
      <div className="font-label-lg text-label-lg text-on-surface">{value}</div>
    </div>
  )
}

function NurseForm({ initial, onClose, onSaved }: { initial: Partial<AdminUser> | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState<Record<string, any>>({})
  const [busy, setBusy] = useState(false)
  useEffect(() => {
    if (initial) setF({ ...initial, password: '', sectors: (initial.sectors || []).join(', ') })
  }, [initial])
  const set = (k: string) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value })
  const photo = async (file: File) => { try { setF({ ...f, photo: await compressImage(file, 320, 0.8) }) } catch (e) { toast.error((e as Error).message) } }
  const save = async () => {
    setBusy(true)
    try {
      const sectors = String(f.sectors || '').split(/[,\s]+/).map(Number).filter(Boolean)
      const saved = await rpc<{ id: string }>('rr_admin_save_nurse', { p: { ...f, sectors } })
      await rpc('rr_admin_set_off', { p_user: saved.id, p_dow: f.weekly_off === '' || f.weekly_off == null ? null : Number(f.weekly_off) })
      toast.success('Nurse saved'); onSaved()
    } catch (e) { toast.error((e as Error).message) } finally { setBusy(false) }
  }
  return (
    <Sheet open={!!initial} onClose={onClose} title={initial?.id ? 'Edit nurse' : 'Add nurse'} tall
      footer={<PrimaryButton busy={busy} onClick={save}>Save nurse</PrimaryButton>}>
      <div className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={f.name} photo={f.photo} className="w-16 h-16" />
          <label className="px-3 h-10 rounded-lg bg-surface-container text-primary font-label-md text-label-md flex items-center cursor-pointer">
            Upload photo<input type="file" accept="image/*" className="hidden" onChange={e => e.target.files?.[0] && photo(e.target.files[0])} />
          </label>
        </div>
        <Field label="Full name"><input className="field" value={f.name || ''} onChange={set('name')} /></Field>
        <Field label="Mobile (login)"><input className="field" inputMode="tel" value={f.phone || ''} onChange={set('phone')} /></Field>
        <Field label="Email (optional)"><input className="field" value={f.email || ''} onChange={set('email')} /></Field>
        <Field label={initial?.id ? 'New password (leave blank to keep)' : 'Password (min 6)'}><input className="field" value={f.password || ''} onChange={set('password')} /></Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Qualification"><input className="field" value={f.qualification || ''} onChange={set('qualification')} placeholder="GNM" /></Field>
          <Field label="Nursing reg. no."><input className="field" value={f.reg_no || ''} onChange={set('reg_no')} placeholder="HNC-..." /></Field>
        </div>
        <Field label="Bike (shown to family)"><input className="field" value={f.vehicle || ''} onChange={set('vehicle')} placeholder="Honda Activa • HR-26-XX-0000" /></Field>
        <Field label="Weekly off day (no visits booked that day)">
          <select className="field" value={f.weekly_off ?? ''} onChange={e => setF({ ...f, weekly_off: e.target.value })}>
            <option value="">No fixed off day</option>
            {['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'].map((d, i) => <option key={d} value={i}>{d}</option>)}
          </select>
        </Field>
        <Field label="Sectors covered (blank = all 47–57)"><input className="field" value={f.sectors || ''} onChange={set('sectors')} placeholder="47, 48, 49, 50" /></Field>
        <label className="flex items-center gap-2 font-label-lg text-label-lg"><input type="checkbox" className="w-5 h-5 accent-primary" checked={!!f.verified} onChange={set('verified')} />
          Verified (registration + police check done)</label>
        <label className="flex items-center gap-2 font-label-lg text-label-lg"><input type="checkbox" className="w-5 h-5 accent-primary" checked={f.active !== false} onChange={set('active')} />
          Account active</label>
      </div>
    </Sheet>
  )
}
