/** Plain-language detail for each procedure, shown when a family taps a service card. */
export interface ServiceInfo {
  what: string
  nurse: string[]
  family: string[]
  note?: string
}

export const SERVICE_INFO: Record<string, ServiceInfo> = {
  free_check: {
    what: 'A free basic health check at home for seniors, to see how we work. One per family.',
    nurse: [
      'Checks blood pressure, pulse, oxygen (SpO2) and temperature',
      'Checks blood sugar with a finger-prick test using a new sterile lancet',
      'Records every reading in the app so the whole family can see it',
      'Tells you if any reading needs a doctor’s attention',
    ],
    family: [
      'Patient seated and resting for 5 minutes before the nurse arrives',
      'Tell the nurse if the patient is fasting or has just eaten',
      'List of current medicines, if any',
    ],
    note: 'This is a check, not a diagnosis. The nurse does not prescribe or change medicines.',
  },
  vitals: {
    what: 'A complete check of the main health readings at home, useful for regular monitoring or when a parent feels unwell.',
    nurse: [
      'Checks blood pressure, pulse, oxygen (SpO2) and temperature',
      'Checks blood sugar with a finger-prick test using a new sterile lancet',
      'Records every reading in the app so the whole family can see it',
      'Tells you if any reading needs a doctor’s attention',
    ],
    family: [
      'Patient seated and resting for 5 minutes before the nurse arrives',
      'Tell the nurse if the patient is fasting or has just eaten',
      'List of current medicines and the last doctor’s file, if any',
    ],
    note: 'This is a check, not a diagnosis. The nurse does not prescribe or change medicines.',
  },
  nebulisation: {
    what: 'A nebuliser session to deliver breathing medicine as mist, as prescribed by the doctor.',
    nurse: [
      'Checks the prescription, medicine and dose',
      'Checks oxygen (SpO2) and breathing before starting',
      'Sets up your nebuliser with the patient’s mask and runs the 10–15 minute session',
      'Checks breathing again after, cleans the cup and shows the family how to do it',
    ],
    family: [
      'Doctor’s prescription with the medicine and dose',
      'The nebuliser medicine (respules / solution), unopened and in date',
      'Your nebuliser machine and mask. No mask? Choose “Nurse brings” when booking (charged at MRP)',
    ],
    note: 'If the patient is very breathless or their lips look blue, don’t book. Call 112.',
  },
  injection: {
    what: 'An injection into the muscle (IM) or under the skin (SC) at home, exactly as your doctor prescribed.',
    nurse: [
      'Runs a 5-point check: right patient, medicine, dose, route and time',
      'Checks the medicine’s name, expiry date and seal',
      'Gives the injection with a new sterile syringe and swab',
      'Watches the patient for 10–15 minutes for any reaction',
      'Disposes of the needle safely and logs the dose in the app',
    ],
    family: [
      'Valid doctor’s prescription with medicine, dose and route',
      'The medicine, bought and stored as written on the box (some need the fridge)',
      'Tell us about any allergy or past reaction to medicines',
    ],
    note: 'IV (into the vein) injections are not part of this service. The nurse may decline the first-ever dose of a new injectable medicine unless your doctor advised giving it at home.',
  },
  insulin: {
    what: 'A blood sugar check followed by the prescribed insulin dose, logged for the family and doctor.',
    nurse: [
      'Checks blood sugar with a finger-prick test',
      'Gives insulin exactly as written on the prescription (fixed dose or sugar-based scale)',
      'Changes the injection site each time to protect the skin',
      'Logs the sugar reading and dose in the app',
    ],
    family: [
      'Doctor’s prescription with the insulin name and dose',
      'Insulin pen or vial, stored in the fridge and in date',
      'Pen needles or insulin syringes. Don’t have them? Choose “Nurse brings” when booking (charged at MRP)',
      'Food ready as the doctor advised (most insulin is given just before a meal)',
    ],
    note: 'The nurse never changes the insulin dose. If sugar is too low or too high, the nurse will hold the dose and advise you to call the doctor.',
  },
  dressing: {
    what: 'A clean, sterile dressing for minor wounds such as small cuts, scrapes or early (stage 1) bedsores.',
    nurse: [
      'Checks the wound for size, redness, swelling or pus',
      'Cleans it with sterile saline',
      'Applies a sterile gauze dressing',
      'Explains how to keep it clean and when to change it',
    ],
    family: [
      'Any cream or ointment the doctor has prescribed',
      'Tell the nurse if the patient is diabetic',
    ],
    note: 'For surgery wounds, deep bedsores or diabetic foot wounds, choose “Post-Op / Diabetic Foot Dressing”.',
  },
  pillbox: {
    what: 'Sorting all medicines into a 7-day pill box with a simple chart, or training the family to use an insulin pen.',
    nurse: [
      'Reads every current prescription',
      'Sorts the week’s tablets into a 7-day morning / afternoon / night pill box',
      'Makes a simple medicine chart for the family',
      'For insulin pen training: shows the family step by step and watches them do it',
    ],
    family: [
      'All current prescriptions',
      'All medicines the patient is taking',
      'A 7-day pill box. Don’t have one? Choose “Nurse brings” when booking (charged at MRP)',
    ],
    note: 'The nurse sorts medicines only as prescribed. They don’t add, stop or change any medicine.',
  },
  wound: {
    what: 'Cleaning and sterile dressing of a surgery wound, bedsore or diabetic foot wound, following the surgeon’s or doctor’s advice.',
    nurse: [
      'Removes the old dressing and checks the wound for signs of infection',
      'Cleans the wound with sterile saline using a sterile technique',
      'Applies the dressing as advised by the doctor',
      'Takes a wound photo for the record (with your permission) to track healing',
      'Tells you if the wound needs a doctor to see it',
    ],
    family: [
      'Discharge summary or doctor’s dressing instructions',
      'Any special dressing or ointment the doctor prescribed (for example, a silver dressing)',
      'Tell the nurse if the patient is diabetic or has a fever',
    ],
  },
  catheter: {
    what: 'Care for a urinary catheter or colostomy bag, done cleanly to prevent infection.',
    nurse: [
      'Cleans around the catheter or stoma using a sterile technique',
      'Changes the urine bag or colostomy pouch',
      'Checks for blockage, leakage, skin redness or signs of infection',
      'Shows the family how to empty the bag and keep the area clean',
    ],
    family: [
      'A new urine bag or colostomy pouch of the patient’s size (we don’t stock these)',
      'Discharge summary or doctor’s notes about the catheter or stoma',
    ],
    note: 'Putting in or replacing a catheter is a separate service: book “Catheter Change”.',
  },
  sutures: {
    what: 'Removing stitches or staples once the wound has healed, on the date your doctor advised.',
    nurse: [
      'Checks that the wound has healed well',
      'Removes the stitches or staples with sterile instruments',
      'Cleans the area and applies a strip or dressing if needed',
      'Tells you what to watch for over the next few days',
    ],
    family: [
      'The doctor’s advice on when to remove them (usually 7–14 days after surgery)',
      'Discharge summary, if available',
    ],
    note: 'If the wound looks open or infected, the nurse will not remove the stitches and will advise you to see your doctor.',
  },
  catheter_change: {
    what: 'Changing a urinary (Foley) catheter at home, as ordered by the patient’s doctor, using sterile technique.',
    nurse: [
      'Checks the doctor’s order for catheter type and size',
      'Removes the old catheter and checks the area for redness or discharge',
      'Inserts the new catheter using a fully sterile technique',
      'Connects and secures the urine bag, and checks urine is draining',
      'Logs the change date so the family knows when the next one is due',
    ],
    family: [
      'Doctor’s order / prescription for the catheter change (type and size)',
      'Foley catheter of the right size, urine bag and fixation strap. Don’t have them? Choose “Nurse brings” when booking (charged at MRP)',
      'Tell us about any bleeding, pain or fever with the current catheter',
    ],
    note: 'If there is fresh bleeding, severe pain or no urine for several hours, call the doctor or 112 instead of booking.',
  },
  b12d3: {
    what: 'A Vitamin B12 or Vitamin D3 injection at home, exactly as your doctor prescribed.',
    nurse: [
      'Runs the 5-point prescription check',
      'Checks the injection’s name, strength, expiry date and seal',
      'Gives the injection with a new sterile syringe and swab',
      'Watches the patient for 10–15 minutes for any reaction and logs the dose',
    ],
    family: [
      'Valid doctor’s prescription for the B12 / D3 injection',
      'The injection, bought from a chemist and stored as written on the box',
      'Tell us about any allergy or past reaction',
    ],
    note: 'We don’t sell or carry medicines or injections.',
  },
  vaccine: {
    what: 'A flu, pneumonia or shingles vaccine for seniors at home, as prescribed by the doctor.',
    nurse: [
      'Checks the prescription and the vaccine’s name, batch, expiry and cold storage',
      'Asks about fever, allergies and past vaccine reactions before giving it',
      'Gives the vaccine with a new sterile syringe',
      'Watches the patient for 15–30 minutes after the dose and records the batch number',
    ],
    family: [
      'Doctor’s prescription for the vaccine',
      'The vaccine, kept in the fridge (2–8 °C, never frozen) until the nurse arrives',
      'Any earlier vaccination record',
    ],
    note: 'If the patient has a fever on the day, the nurse may advise postponing the vaccine.',
  },
  discharge: {
    what: 'The first nurse visit at home after a hospital stay, to make sure recovery starts safely.',
    nurse: [
      'Checks all vitals: BP, pulse, oxygen, temperature and blood sugar',
      'Goes through the discharge summary with the family',
      'Sorts the new medicines into a clear daily schedule',
      'Checks any wound, drain, catheter or line',
      'Explains the warning signs that mean you should call the doctor',
    ],
    family: [
      'The hospital discharge summary',
      'All medicines given or prescribed at discharge',
      'Any follow-up appointment details',
    ],
    note: 'Any dressing or injection during this visit needs to be added as its own procedure.',
  },
}
