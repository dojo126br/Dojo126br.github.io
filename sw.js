const CACHE = 'dojo126-v2'
const ASSETS = ['/', '/index.html', '/manifest.webmanifest', '/logo-dojo126.svg', '/icone-hexagono.svg']

self.addEventListener('install', (event) => {
  // Um asset faltando não pode impedir o service worker (e o push) de ativar.
  event.waitUntil(
    caches.open(CACHE).then((cache) =>
      Promise.allSettled(ASSETS.map((asset) => cache.add(asset))),
    ),
  )
  self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key))),
    ),
  )
  self.clients.claim()
})

self.addEventListener('fetch', (event) => {
  const { request } = event
  if (request.method !== 'GET') return
  const url = new URL(request.url)
  // Nunca cachear chamadas ao Supabase (dados pessoais/financeiros).
  if (url.hostname.endsWith('.supabase.co')) return
  event.respondWith(
    fetch(request)
      .then((response) => {
        const copy = response.clone()
        caches.open(CACHE).then((cache) => cache.put(request, copy))
        return response
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match('/index.html'))),
  )
})

// Notificação push: mostra título, mensagem e o hexágono do Dojo 126.
self.addEventListener('push', (event) => {
  let data = {}
  try {
    data = event.data ? event.data.json() : {}
  } catch {
    data = { body: event.data ? event.data.text() : '' }
  }
  const title = data.title || 'Dojo 126/martial arts'
  const options = {
    body: data.body || 'Você tem um aviso novo do Dojo 126.',
    icon: '/icone-hexagono.svg',
    badge: '/icone-hexagono.svg',
    lang: 'pt-BR',
    data: { url: data.url || '/' },
  }
  event.waitUntil(self.registration.showNotification(title, options))
})

// Tocar na notificação abre (ou traz para a frente) o aplicativo.
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = (event.notification.data && event.notification.data.url) || '/'
  const url = new URL(target, self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ('focus' in client) {
          if ('navigate' in client) client.navigate(url).catch(() => undefined)
          return client.focus()
        }
      }
      return self.clients.openWindow(url)
    }),
  )
})
