import { useState } from 'react'
import { RAZANO_WHATSAPP } from '../lib/config'
import { waLink } from '../lib/format'
import { HERO_IMG } from '../lib/services'
import { Icon, Logo } from './ui'
import { WhatsAppIcon } from './WhatsAppIcon'

/**
 * Pre-launch page shown to the public while VITE_PRELAUNCH=true.
 * Team access: open razanorapid.in/?preview=<VITE_PREVIEW_KEY> once on a phone (remembered),
 * or log in as admin / nurse via /admin or /nurse.
 */
export const PRELAUNCH = import.meta.env.VITE_PRELAUNCH === 'true'
const PREVIEW_KEY = (import.meta.env.VITE_PREVIEW_KEY as string | undefined) || 'razano-team'
const LAUNCH_TEXT = (import.meta.env.VITE_LAUNCH_TEXT as string | undefined) || 'Launching 8 December'

export function hasPreviewAccess(): boolean {
  try {
    const q = new URLSearchParams(window.location.search).get('preview')
    if (q !== null) {
      if (q === PREVIEW_KEY) localStorage.setItem('rr_preview', '1')
      else if (q === 'off') localStorage.removeItem('rr_preview')
    }
    return localStorage.getItem('rr_preview') === '1'
  } catch { return false }
}

const SERVICES: [string, string, string][] = [
  ['vaccines', 'Injections', 'IM / SC, as prescribed'],
  ['glucose', 'Insulin & sugar', 'Dose + sugar log'],
  ['healing', 'Dressings', 'Post-op, bedsores'],
  ['monitor_heart', 'Vitals check', 'BP, sugar, SpO2'],
  ['content_cut', 'Stitch removal', 'Sterile instruments'],
  ['home_health', 'After discharge', 'First visit home'],
]

const STEPS: [string, string][] = [
  ['calendar_month', 'Pick a time slot'],
  ['lock', 'Pay securely online'],
  ['share_location', 'Track the nurse live'],
]

export function ComingSoon() {
  const [img, setImg] = useState('/hero.jpg')
  const wa = waLink(RAZANO_WHATSAPP, 'Hi Razano Rapid, please let me know when you launch. I’d like to book a nurse visit 🙏')

  return (
    <div className="min-h-dvh bg-background">
      <header className="max-w-[560px] mx-auto px-margin-mobile pt-3 flex items-center justify-between">
        <Logo className="h-[60px] w-auto -ml-1" />
        <a href={`tel:+${RAZANO_WHATSAPP}`} aria-label="Call Razano Rapid"
          className="w-11 h-11 rounded-full bg-primary text-on-primary flex items-center justify-center shadow-sm active:scale-95">
          <Icon name="call" className="text-[20px]" />
        </a>
      </header>

      <main className="max-w-[560px] mx-auto px-margin-mobile pt-3 pb-10 flex flex-col gap-4">
        {/* Hero */}
        <section className="relative rounded-2xl overflow-hidden shadow-md bg-surface-container h-56">
          <img src={img} onError={() => img !== HERO_IMG && setImg(HERO_IMG)} alt="Razano nurse checking a senior's heartbeat at home"
            className="w-full h-full object-cover object-[center_30%]" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/45 via-transparent to-transparent" />
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/95 shadow-sm font-label-md text-label-md text-primary font-bold">
            <span className="relative flex h-2 w-2"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-secondary opacity-75" /><span className="relative inline-flex rounded-full h-2 w-2 bg-secondary" /></span>
            {LAUNCH_TEXT}
          </span>
          <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#97F3E2] font-label-md text-label-md text-[#1A2332] font-bold">
            <Icon name="location_on" className="text-[15px]" /> Gurgaon Sectors 47–57
          </span>
        </section>

        <div>
          <h1 className="text-[28px] leading-[1.15] font-extrabold text-on-surface tracking-tight">A registered nurse at your parents’ door</h1>
          <p className="mt-2 font-body-md text-body-md text-on-surface-variant">
            Injections, insulin, dressings and health checks at home — by qualified nurses, booked in a minute. Starting <strong className="text-primary">₹249</strong>.
          </p>
        </div>

        {/* How it works */}
        <div className="grid grid-cols-3 gap-2">
          {STEPS.map(([icon, label], i) => (
            <div key={label} className="bg-surface-container-lowest rounded-xl shadow-sm p-3 flex flex-col items-center text-center gap-1.5">
              <div className="w-9 h-9 rounded-full bg-[#F0F7FF] flex items-center justify-center"><Icon name={icon} className="text-[20px] text-primary" /></div>
              <span className="font-label-sm text-label-sm text-outline">Step {i + 1}</span>
              <span className="font-label-md text-label-md text-on-surface leading-tight">{label}</span>
            </div>
          ))}
        </div>

        {/* Services */}
        <section className="bg-surface-container-lowest rounded-2xl shadow-sm p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">What our nurses do</h2>
            <span className="font-label-md text-label-md text-secondary bg-verified-emerald-light px-2 py-0.5 rounded-full">From ₹249</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SERVICES.map(([icon, name, sub]) => (
              <div key={name} className="flex items-center gap-2.5 rounded-xl bg-surface-container-low p-2.5">
                <div className="w-9 h-9 rounded-lg bg-surface-container-lowest flex items-center justify-center flex-shrink-0"><Icon name={icon} className="text-[20px] text-primary" /></div>
                <div className="min-w-0">
                  <div className="font-label-md text-label-md text-on-surface leading-tight">{name}</div>
                  <div className="font-body-sm text-[12px] text-on-surface-variant leading-tight">{sub}</div>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Trust */}
        <div className="flex flex-col gap-2 px-1">
          {['Registered GNM / B.Sc nurses with council registration', 'Sealed, single-use sterile kit on every visit', 'Prescription check before every injection'].map(t => (
            <div key={t} className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface">
              <Icon name="verified" className="text-[18px] text-secondary" fill /> {t}
            </div>
          ))}
        </div>

        {/* CTA */}
        <section className="rounded-2xl border-2 border-primary-container bg-[#F0F7FF] p-4 flex flex-col gap-2.5">
          <div>
            <div className="font-label-lg text-label-lg text-on-surface">Be the first to book</div>
            <p className="font-body-sm text-body-sm text-on-surface-variant">Send us a message and we’ll WhatsApp you the moment bookings open.</p>
          </div>
          <a href={wa} target="_blank" rel="noreferrer"
            className="h-[52px] rounded-xl bg-[#25D366] text-white font-label-lg text-label-lg flex items-center justify-center gap-2 shadow-sm active:scale-[0.98]">
            <WhatsAppIcon className="w-5 h-5" color="#fff" /> Notify me on WhatsApp
          </a>
          <a href={`tel:+${RAZANO_WHATSAPP}`}
            className="h-12 rounded-xl border border-primary text-primary bg-surface-container-lowest font-label-lg text-label-lg flex items-center justify-center gap-2 active:scale-[0.98]">
            <Icon name="call" className="text-[20px]" /> Call us
          </a>
        </section>

        <footer className="text-center flex flex-col gap-1 pt-1">
          <p className="font-body-sm text-body-sm text-on-surface-variant">Medical emergency? Call <a href="tel:112" className="underline font-bold text-vital-red">112</a>. Razano Rapid is not an emergency service.</p>
          <p className="font-body-sm text-body-sm text-outline">© Sevora Care Private Limited · <a href="/privacy" className="underline">Terms & Privacy</a></p>
        </footer>
      </main>
    </div>
  )
}
