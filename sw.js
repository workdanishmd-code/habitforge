/* ============================================================
   HabitForge Service Worker v1.0
   Handles: Offline caching, Background Notifications
   ============================================================ */

const CACHE_NAME = 'habitforge-v1.0';
const ASSETS = ['./', './index.html'];

// ── INSTALL ──────────────────────────────────────────────────
self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE_NAME)
      .then(c => c.addAll(ASSETS))
      .then(() => self.skipWaiting())
  );
});

// ── ACTIVATE ─────────────────────────────────────────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(
        keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

// ── FETCH (Cache-First with Network Fallback) ─────────────────
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  if (e.request.url.startsWith('chrome-extension')) return;

  e.respondWith(
    caches.match(e.request).then(cached => {
      if (cached) return cached;
      return fetch(e.request).then(res => {
        if (!res || res.status !== 200 || res.type === 'opaque') return res;
        const clone = res.clone();
        caches.open(CACHE_NAME).then(c => c.put(e.request, clone));
        return res;
      }).catch(() => cached || new Response('Offline', { status: 503 }));
    })
  );
});

// ── NOTIFICATION CLICK ────────────────────────────────────────
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const action = e.action;
  const data   = e.notification.data || {};

  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(wins => {
      if (wins.length > 0) return wins[0].focus();
      return clients.openWindow('./');
    })
  );
});

// ── MESSAGE HANDLER ───────────────────────────────────────────
self.addEventListener('message', e => {
  const { type, payload } = e.data || {};

  if (type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (type === 'SHOW_NOTIFICATION') {
    const { title, body, tag, icon, badge, data } = payload;
    e.waitUntil(
      self.registration.showNotification(title, {
        body,
        tag:     tag     || 'habitforge',
        icon:    icon    || './icon.svg',
        badge:   badge   || './icon.svg',
        vibrate: [200, 100, 200, 100, 200],
        data:    data    || {},
        actions: [
          { action: 'open',    title: '✓ Open App' },
          { action: 'dismiss', title: '✕ Dismiss'  }
        ]
      })
    );
  }

  if (type === 'CACHE_URLS') {
    const urls = payload?.urls || [];
    e.waitUntil(
      caches.open(CACHE_NAME).then(c => c.addAll(urls))
    );
  }
});

// ── PUSH (if future push server added) ───────────────────────
self.addEventListener('push', e => {
  if (!e.data) return;
  try {
    const data = e.data.json();
    e.waitUntil(
      self.registration.showNotification(data.title || 'HabitForge', {
        body:    data.body    || '',
        icon:    './icon.svg',
        vibrate: [200, 100, 200]
      })
    );
  } catch (_) {}
});
