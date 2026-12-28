import { MAP_CENTER } from './config'
import { kmBetween } from './format'

/** Map pin must be within this distance of Sector 50 (same rule as the server, rr_config.service_radius_km). */
export const SERVICE_RADIUS_KM = 6

export function inServiceRadius(lat: number | null | undefined, lng: number | null | undefined) {
  if (lat == null || lng == null) return false
  return kmBetween(MAP_CENTER, [lat, lng]) <= SERVICE_RADIUS_KM
}

export const WAITLIST_MSG = 'We currently serve Gurgaon Sectors 47–57. Send us your name and area on WhatsApp and we’ll tell you as soon as we start there.'
export const WAITLIST_WA_TEXT = 'Hi Razano Rapid, please add me to the waitlist. My name and area: '
