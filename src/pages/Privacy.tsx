import type { ReactNode } from 'react'
import { BackHeader } from '../components/AppShell'
import { Icon } from '../components/ui'
import { RAZANO_WHATSAPP } from '../lib/config'

const UPDATED = '2 December 2026'
const VERSION = '1.0'
const EMAIL = 'pratyaksh@razano.in'
const WA = `+${RAZANO_WHATSAPP.replace(/^(\d{2})(\d{5})(\d+)$/, '$1 $2 $3')}`

const KEY_POINTS: [string, string][] = [
  ['e911_emergency', 'Not an emergency service. In an emergency call 112 or go to the nearest hospital.'],
  ['payments', 'Pay by UPI before the visit. Unpaid slots are released after 20 minutes.'],
  ['schedule', 'The nurse may arrive up to 10 minutes before or after your slot.'],
  ['receipt_long', 'Injections and drips need a valid doctor’s prescription. We don’t sell or carry medicines.'],
  ['event_busy', 'Free cancellation up to 2 hours before the slot. After that, 50% refund. No refund if the visit can’t happen because of the family.'],
  ['shield_person', 'An adult family member or attendant must be present for the whole visit.'],
  ['lock', 'Health data is used only for care, shared only with your nurse, and never sold.'],
]

const SECTIONS: { id: string; title: string; body: ReactNode }[] = [
  {
    id: 'about', title: '1. Who we are and what these terms cover',
    body: <>
      <P>Razano Rapid (razanorapid.in) is operated by <B>Sevora Care Private Limited</B> (CIN U86201HR2026PTC143349), Gurugram, Haryana (“Razano”, “we”, “us”). These Terms & Conditions, the Cancellation & Refund Policy and the Privacy Policy on this page (together, the “Terms”) apply to every booking, visit, payment and use of this website and app.</P>
      <P>“You” means the person who creates the account or makes a booking. “Patient” means the person who receives care. When you book for someone else, such as a parent, you accept these Terms for yourself and on behalf of the patient, and you confirm you have their consent or are legally allowed to act for them.</P>
      <P>You must tick the consent box before every booking. That tick, and its date and time, are recorded and are your acceptance of the version of these Terms shown at that time. If you do not agree, please do not book.</P>
    </>,
  },
  {
    id: 'service', title: '2. The service',
    body: <>
      <P>We arrange home visits by qualified nurses (GNM / B.Sc Nursing) for the procedures listed in the app, such as vitals checks, injections, IV drips, dressing, catheter care and similar nursing procedures, in our current service area (Gurgaon Sectors 47–57).</P>
      <Ul items={[
        'Our nurses are not doctors. They do not diagnose, prescribe, change a dose or give medical opinions. Any advice they give is general nursing guidance, not a substitute for your doctor.',
        'We do not sell, carry or supply medicines. The family must arrange the prescribed medicine. The nurse brings sealed, single-use consumables (such as syringes, swabs and gloves) for the procedures booked.',
        'Each visit covers only the procedures booked and paid for. Additional work during the visit needs a fresh booking or an add-on approved and paid in the app.',
        'Visit length shown for each procedure is approximate. Some procedures (for example, those taking 45 minutes) block a full hour so the nurse can travel safely to the next visit.',
        '“Send Nearest Nurse Now” (instant visits) is currently not available. All visits are by scheduled time slot.',
      ]} />
    </>,
  },
  {
    id: 'emergency', title: '3. Not an emergency service',
    body: <>
      <P><B>Razano Rapid is not an ambulance, hospital or emergency service.</B> Do not book a visit for chest pain, breathlessness, stroke signs, heavy bleeding, unconsciousness, fits, severe allergic reaction, serious injury or any other emergency. Call <B>112</B> or go to the nearest hospital immediately.</P>
      <P>If during a visit the nurse feels the patient needs urgent medical care, the nurse will advise you to call 112 or go to a hospital, may stop the procedure, and may call emergency services. The decision and arrangements to take the patient to hospital remain with the family. Visit fees are not refunded in this case.</P>
    </>,
  },
  {
    id: 'prescription', title: '4. Prescriptions and medicines',
    body: <Ul items={[
      'Any injection, IV drip, IV medicine or other prescription procedure needs a valid prescription from a registered medical practitioner, showing the patient’s name, medicine, dose, route and frequency, dated and signed or digitally issued.',
      'The nurse checks the prescription and the medicine (name, strength, expiry date, seal and storage) before giving it. If anything is missing, unclear, expired or does not match, the nurse will not give the medicine. This counts as a completed visit for refund purposes.',
      'The nurse may decline to give the first-ever dose of a new injectable medicine at home unless the doctor has specifically advised home administration, because of the risk of a serious reaction.',
      'You are responsible for the medicine’s quality, source and correct storage. Razano is not responsible for side effects or reactions caused by the medicine itself or by the prescribed treatment.',
    ]} />,
  },
  {
    id: 'family', title: '5. What we need from you',
    body: <Ul items={[
      'Give true and complete details: the patient’s name, age, medical conditions, allergies, current medicines and any past reactions. Tell the nurse about infections (for example, TB, hepatitis, COVID) before the visit.',
      'An adult (18+) family member or attendant must be present at home for the whole visit. Nurses will not do a visit where only the patient, or only a minor, is present.',
      'The patient (or their legal guardian) must agree to the procedure. The nurse will not perform a procedure on a patient who refuses.',
      'Keep the home safe for the nurse: a clean, well-lit space for the procedure, pets secured, and access to water and a place to wash hands.',
      'Pin the exact location and give a correct address and phone number. Make sure someone can receive the nurse at the gate or reception.',
      'Treat nurses with respect. Abuse, threats, harassment of any kind (including sexual harassment), intoxication, or asking the nurse to do anything unsafe, illegal or outside the booking will end the visit immediately, without refund, and may lead to account suspension and a police complaint.',
      'For care below 18 years of age, a parent or legal guardian must book and be present.',
    ]} />,
  },
  {
    id: 'judgement', title: '6. The nurse’s professional judgement',
    body: <P>The nurse may refuse to start, or may stop, any procedure if, in their professional judgement, it is unsafe, not clinically suitable for home, not covered by the prescription, or if the patient’s condition, vitals or surroundings make it risky. In such cases the nurse will explain why and advise you to consult a doctor. This is for the patient’s safety and does not make Razano liable for any resulting delay in treatment.</P>,
  },
  {
    id: 'timing', title: '7. Slots and arrival time',
    body: <Ul items={[
      'You book a time slot. The nurse aims to arrive at the start of the slot but may arrive up to 10 minutes earlier or later because of traffic, weather, building entry or the previous visit. This is not a delay.',
      'If the nurse will be more than 10 minutes late beyond this window, we will inform you by call or WhatsApp. If the delay is more than 30 minutes and you no longer want the visit, you can cancel for a full refund.',
      'Each slot is given to one family only. A slot shown to you is held for you once you book, until the 20-minute payment window ends.',
      'If the nurse reaches your address and no one is available, the address is wrong or entry is not given, the nurse will try to contact you and wait for up to 15 minutes. After that the visit is treated as a no-show.',
      'Razano may reassign another qualified nurse or, in rare cases, reschedule a visit because of illness, emergencies or circumstances beyond our control. If the new time doesn’t suit you, you get a full refund.',
    ]} />,
  },
  {
    id: 'payment', title: '8. Prices and payment',
    body: <Ul items={[
      'Prices are shown in Indian Rupees in the app before you book and include the sterile consumables kit and the nurse’s travel within the service area. Taxes, if applicable, are included in the price shown.',
      'Payment is in advance only, by UPI to Razano’s official UPI ID shown in the app. We do not offer pay-after-visit.',
      'After booking, your slot is held for 20 minutes. If payment is not completed and confirmed within 20 minutes, the booking is cancelled automatically and the slot is released to other families.',
      'Payment is confirmed when it reaches Razano’s account. If you paid but the app shows the booking as cancelled, WhatsApp us your UPI reference number and we will restore the booking or refund you in full.',
      'Never pay cash, tips or any extra amount to the nurse. Nurses are not allowed to collect money. Please report any such request to us.',
      'Promotional or free visits (such as a free health check) are limited to one per family, are valid only on the dates shown, and may be changed or withdrawn by Razano at any time.',
      'We share a payment receipt on request. A GST invoice is issued where applicable.',
    ]} />,
  },
  {
    id: 'cancellation', title: '9. Cancellation, rescheduling and refunds',
    body: <>
      <Table rows={[
        ['You cancel 2 hours or more before the slot', 'Full refund'],
        ['You cancel less than 2 hours before the slot', '50% refund'],
        ['Nurse arrives but the visit can’t happen because of the family (no one home, wrong address, no prescription or medicine, patient refuses, unsafe conditions, misconduct)', 'No refund'],
        ['Razano cancels, or no nurse is available', 'Full refund'],
        ['Nurse is more than 30 mins late beyond the ±10 min window and you cancel', 'Full refund'],
        ['Nurse stops a procedure on clinical grounds after starting it', 'No refund for that procedure. Unstarted procedures in the same booking are refunded.'],
      ]} />
      <Ul items={[
        'You can reschedule for free once, up to 2 hours before the slot, by WhatsApp, subject to availability.',
        'To cancel, message us on WhatsApp or use the app. The time we receive your message is the cancellation time.',
        'Refunds go back to the original UPI account within 5–7 working days of approval. We do not refund in cash.',
        'A refund is the full extent of our responsibility for a cancelled or missed visit.',
      ]} />
    </>,
  },
  {
    id: 'liability', title: '10. Our responsibility and its limits',
    body: <>
      <P>We take care to engage qualified nurses, check their identity, registration and skills, and set clinical and hygiene protocols. Nurses are responsible for performing procedures with reasonable professional skill and care.</P>
      <P>To the fullest extent permitted by law:</P>
      <Ul items={[
        'Razano is not responsible for the patient’s underlying illness, the course of their disease, or the results of the treatment prescribed by their doctor.',
        'Razano is not responsible for harm caused by false, incomplete or hidden information given to us or the nurse, by the medicine supplied by the family, or by the family not following medical advice.',
        'Every procedure, even when done correctly, carries known risks (for example, pain, bruising, swelling, minor bleeding, infection, vein irritation, fainting or allergic reaction). By booking, you accept these normal risks of the procedure.',
        'Razano is not liable for indirect or consequential losses, such as loss of income, travel costs or costs of other treatment.',
        'Our total liability for any claim relating to a visit is limited to the amount you paid for that visit, unless the harm was caused by Razano’s or the nurse’s gross negligence or wilful misconduct, or where the law does not allow a limit.',
        'We are not responsible for delays or failures caused by events outside our reasonable control, such as extreme weather, traffic restrictions, strikes, epidemics, government orders or network outages.',
      ]} />
      <P>Nothing in these Terms takes away any right you have under the Consumer Protection Act, 2019 or other applicable law.</P>
    </>,
  },
  {
    id: 'conduct', title: '11. Respecting our nurses and our service',
    body: <Ul items={[
      'Hiring a Razano nurse directly for private work, or asking a nurse to visit outside the app, is not allowed for 12 months after their last Razano visit to you. It removes our ability to keep the patient safe and will lead to account suspension and a placement fee.',
      'You may have CCTV at home for safety. Do not record the nurse without their consent or post photos, videos or personal details of the nurse online.',
      'You agree to compensate Razano and its nurses for any loss, claim or legal cost caused by false information, misuse of the service, or harm or harassment caused to a nurse by you or anyone at the visit address.',
      'Do not misuse the app, book fake visits, or try to access other users’ data. We may suspend or close accounts that do so.',
    ]} />,
  },
  {
    id: 'account', title: '12. Your account',
    body: <P>You sign in with your mobile number and a password. Keep your password private; you are responsible for bookings made from your account. Tell us at once if you think someone else has used it. You must be 18 or older to create an account.</P>,
  },
  {
    id: 'privacy', title: '13. Privacy Policy — how we use your data',
    body: <>
      <P>We follow the Digital Personal Data Protection Act, 2023 and the Information Technology Act, 2000. By ticking the consent box you give us your consent to use the data below for the purposes below.</P>
      <H>What we collect</H>
      <Ul items={[
        'Your name, mobile number, address, pinned map location and password (stored only as a secure hash).',
        'Patient details: name, age, gender, relationship, medical conditions, allergies, prescriptions and photos of prescriptions, vitals and notes recorded by the nurse, and procedures done.',
        'Booking, payment reference (UPI reference, not your bank or card details), and messages with us.',
        'For nurses: their location while on duty or on the way to a visit, so families can track the visit.',
      ]} />
      <H>Why we use it</H>
      <Ul items={[
        'To arrange, route, perform and record your visit, and show you live tracking and the patient’s records.',
        'To contact you about your booking by call, SMS or WhatsApp, and to send reminders and receipts.',
        'For patient safety, quality checks, handling complaints, preventing fraud, and meeting legal and tax requirements.',
        'To share the patient’s records with a doctor only when you ask us to.',
      ]} />
      <H>Who sees it</H>
      <Ul items={[
        'The nurse assigned to your visit sees the patient’s details, address and prescription needed for that visit.',
        'Authorised Razano staff, for operations and quality.',
        'Our technology providers (such as secure cloud hosting) who process data only on our instructions.',
        'Government or law enforcement authorities, only when required by law.',
        'We never sell your data or share it for advertising.',
      ]} />
      <H>How long we keep it</H>
      <P>We keep booking and health records for as long as your account is active and for up to 3 years after your last visit (or longer if the law requires), so the care history is available and for legal and tax purposes. After that, we delete or anonymise it.</P>
      <H>Your rights</H>
      <P>You can ask to see, correct, update or delete your data, withdraw your consent, or nominate someone to act for you, by writing to the Grievance Officer below. If you withdraw consent, we may not be able to provide further visits; records already required by law may be kept for the required period. You may also complain to the Data Protection Board of India.</P>
      <H>Security</H>
      <P>Data is stored on secure cloud servers with access controls and encryption in transit. No system is 100% secure; if a breach affects your data, we will inform you and the authorities as required by law.</P>
    </>,
  },
  {
    id: 'grievance', title: '14. Complaints and Grievance Officer',
    body: <>
      <P>For any complaint about a visit, a nurse, a payment or your data, contact us first. We acknowledge complaints within 48 hours and aim to resolve them within 30 days.</P>
      <div className="bg-surface-container-low rounded-lg p-3 font-body-sm text-body-sm text-on-surface flex flex-col gap-0.5">
        <span><B>Grievance Officer:</B> Pratyaksh Pandey, Director</span>
        <span>Sevora Care Private Limited, Gurugram, Haryana</span>
        <span>Email: <a className="text-primary underline" href={`mailto:${EMAIL}`}>{EMAIL}</a></span>
        <span>WhatsApp: <a className="text-primary underline" href={`https://wa.me/${RAZANO_WHATSAPP}`} target="_blank" rel="noreferrer">{WA}</a></span>
      </div>
    </>,
  },
  {
    id: 'law', title: '15. Governing law and changes',
    body: <>
      <P>These Terms are governed by the laws of India. Subject to your rights before consumer commissions, courts at Gurugram, Haryana have jurisdiction.</P>
      <P>We may update these Terms from time to time. The version and date are shown at the top of this page. The version in force when you tick the consent box applies to that booking. If any part of these Terms is found unenforceable, the rest continues to apply.</P>
    </>,
  },
]

export function Privacy() {
  return (
    <>
      <BackHeader title="Terms" />
      <main className="pt-[76px] pb-12 px-margin-mobile max-w-[560px] mx-auto flex flex-col gap-3">
        <div>
          <h1 className="font-headline-md text-headline-md text-on-surface tracking-tight">Terms & Conditions, Cancellation & Privacy Policy</h1>
          <p className="font-body-sm text-body-sm text-outline mt-0.5">Razano Rapid • Version {VERSION} • Last updated {UPDATED}</p>
        </div>

        <div className="bg-[#F0F7FF] rounded-xl p-3.5 flex flex-col gap-2 border border-primary-fixed">
          <span className="font-label-lg text-label-lg uppercase tracking-wider text-primary">Key points</span>
          {KEY_POINTS.map(([icon, text]) => (
            <div key={icon} className="flex items-start gap-2">
              <Icon name={icon} className="text-[18px] text-primary flex-shrink-0 mt-[1px]" />
              <span className="font-body-sm text-body-sm text-on-surface">{text}</span>
            </div>
          ))}
          <span className="font-body-sm text-body-sm text-on-surface-variant">The full terms below apply. Please read them before booking.</span>
        </div>

        <nav className="flex flex-wrap gap-1.5">
          {SECTIONS.map(s => (
            <a key={s.id} href={`#${s.id}`} className="px-2.5 py-1 rounded-full bg-surface-container-low font-label-sm text-label-sm text-on-surface-variant">
              {s.title.replace(/^\d+\.\s*/, '').split(' — ')[0]}
            </a>
          ))}
        </nav>

        {SECTIONS.map(s => (
          <section key={s.id} id={s.id} className="scroll-mt-20 bg-surface-container-lowest rounded-xl p-3.5 shadow-sm flex flex-col gap-2">
            <h2 className="font-headline-sm text-headline-sm text-on-surface">{s.title}</h2>
            {s.body}
          </section>
        ))}

        <p className="font-body-sm text-body-sm text-outline text-center pt-1">Emergency? Call <a href="tel:112" className="underline font-bold">112</a> · © Sevora Care Private Limited</p>
      </main>
    </>
  )
}

export default Privacy

function P({ children }: { children: ReactNode }) {
  return <p className="font-body-sm text-body-sm text-on-surface leading-relaxed">{children}</p>
}
function B({ children }: { children: ReactNode }) {
  return <strong className="font-bold">{children}</strong>
}
function H({ children }: { children: ReactNode }) {
  return <h3 className="font-label-lg text-label-lg text-on-surface mt-1">{children}</h3>
}
function Ul({ items }: { items: ReactNode[] }) {
  return (
    <ul className="flex flex-col gap-1.5">
      {items.map((t, i) => (
        <li key={i} className="flex items-start gap-2 font-body-sm text-body-sm text-on-surface leading-relaxed">
          <span className="w-1.5 h-1.5 rounded-full bg-primary flex-shrink-0 mt-[7px]" />
          <span>{t}</span>
        </li>
      ))}
    </ul>
  )
}
function Table({ rows }: { rows: [string, string][] }) {
  return (
    <div className="rounded-lg overflow-hidden border border-[#E2E8F0]">
      {rows.map(([a, b], i) => (
        <div key={i} className={`grid grid-cols-[1fr_auto] gap-3 p-2.5 font-body-sm text-body-sm ${i % 2 ? 'bg-surface-container-lowest' : 'bg-surface-container-low'}`}>
          <span className="text-on-surface">{a}</span>
          <span className="font-bold text-primary text-right max-w-[9rem]">{b}</span>
        </div>
      ))}
    </div>
  )
}
