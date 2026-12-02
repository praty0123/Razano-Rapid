import { MAP_CENTER } from './config'
import { kmBetween } from './format'

/** Map pin must be within this distance of Sector 50 (same rule as the server, rr_config.service_radius_km). */
export const SERVICE_RADIUS_KM = 6

export function inServiceRadius(lat: number | null | undefined, lng: number | null | undefined) {
  if (lat == null || lng == null) return false
  return kmBetween(MAP_CENTER, [lat, lng]) <= SERVICE_RADIUS_KM
}

export const WAITLIST_MSG = 'Abhi hum Sectors 47–57 mein hain. Aapke area ke liye WhatsApp par naam bhejein, jaise hi shuru karenge hum batayenge.'
export const WAITLIST_WA_TEXT = 'Namaste, mujhe Razano Rapid ki waitlist mein add karein. Mera naam aur area: '
