/* Razano Rapid service worker: shows booking alerts on the phone, even when the site is closed. */
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()))

self.addEventListener('push', e => {
  let d = {}
  try { d = e.data ? e.data.json() : {} } catch { d = { body: e.data && e.data.text() } }
  const urgent = !!d.urgent
  e.waitUntil(self.registration.showNotification(d.title || 'Razano Rapid', {
    body: d.body || '',
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    tag: d.tag || undefined,
    renotify: !!d.tag,
    requireInteraction: urgent,          // stays on screen until tapped
    vibrate: urgent ? [400, 150, 400, 150, 800] : [200],
    data: { url: d.url || '/' },
  }))
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = new URL((e.notification.data && e.notification.data.url) || '/', self.location.origin).href
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(list => {
    for (const c of list) {
      if (c.url.startsWith(self.location.origin)) {
        if ('navigate' in c) c.navigate(url).catch(() => {})
        return c.focus()
      }
    }
    return self.clients.openWindow(url)
  }))
})
