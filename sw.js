/* sw.js — Service Worker для DevTools-тренажёра QA с нуля
   Перехватывает запросы к /api/* и возвращает настроенный ответ.
   Сценарий (баг/не баг) задаётся через postMessage перед запросом. */

let scenario = {};

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(clients.claim()));
self.addEventListener('message', (e) => { scenario = e.data || {}; });

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (!url.pathname.startsWith('/api/')) return;
  e.respondWith(mock(e.request, url));
});

async function mock(req, url) {
  const s = scenario;
  const h = new Headers({ 'Content-Type': 'application/json' });
  const j = (obj, status, statusText, headers) =>
    new Response(JSON.stringify(obj, null, 2), { status: status || 200, statusText: statusText || 'OK', headers: headers || h });

  switch (s.task) {

    /* 1 — метод запроса: баг в запросе (GET вместо POST), ответ всегда 200 */
    case 'method':
      return j({ success: true, token: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9.eyJ1c2VyIjoiaXZhbi5wZXRyb3YifQ' });

    /* 2 — статус ответа */
    case 'status': {
      if (s.bug) return j({ error: s.statusText }, s.statusCode, s.statusText);
      return j({ balance: 48230.50, currency: 'RUB' });
    }

    /* 3 — JSON запроса: баг в запросе, ответ всегда 200 */
    case 'json-request':
      return j({ success: true, cartId: 'cart_9182' });

    /* 4 — JSON ответа */
    case 'json-response': {
      if (s.bug) {
        return j({ transactions: [
          { id: 8801, amount: -1450, date: '2026-06-28', status: 'completed' },
          { id: 8802, amount: -320, date: '2026-06-27' }
        ]});
      }
      return j({ transactions: [
        { id: 8801, amount: -1450, date: '2026-06-28', status: 'completed' },
        { id: 8802, amount: -320, date: '2026-06-27', status: 'completed' }
      ]});
    }

    /* 5 — заголовок Authorization: баг в запросе (нет заголовка) → 401 */
    case 'auth-header': {
      const auth = req.headers.get('Authorization');
      if (!auth) return j({ error: 'Unauthorized' }, 401, 'Unauthorized');
      return j({ orders: [
        { id: 1024, total: 7990, item: 'Кроссовки Salomon XT-6' },
        { id: 1019, total: 2490, item: 'Футболка Nike Dri-FIT' }
      ]});
    }

    /* 6 — Cache-Control */
    case 'cache-control': {
      const rh = new Headers(h);
      rh.set('Cache-Control', s.bug ? 'max-age=86400' : 'no-cache');
      return j({ bannerUrl: '/static/banner-summer.png', campaign: 'Летняя распродажа 2026' }, 200, 'OK', rh);
    }

    /* 7 — query-параметры: баг в запросе, ответ всегда 200 */
    case 'query-params':
      return j({ products: [], total: 0, filters_applied: true });

    /* 8 — Content-Type */
    case 'content-type': {
      const rh = new Headers();
      rh.set('Content-Type', s.bug ? 'text/plain; charset=utf-8' : 'application/json; charset=utf-8');
      return j({ name: 'Кроссовки Salomon XT-6', price: 7990, currency: 'RUB', inStock: true }, 200, 'OK', rh);
    }

    default:
      return j({ ok: true });
  }
}
