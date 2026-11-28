// Service worker: lưu toàn bộ app trên máy, MỞ BẢN ĐÃ LƯU NGAY (không chờ mạng).
// Bản mới chỉ được nhận khi đổi số trong CACHE: khi đó tải trọn bộ file rồi app tự tải lại.
const CACHE = 'dongtien-v12';
const FILES = [
  './', './index.html', './style.css', './app.js', './manifest.webmanifest',
  './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(FILES.map(async f => {
    // thêm ?v= để không lấy nhầm bản cũ còn đệm ở trình duyệt hay máy chủ trung gian
    const res = await fetch(f + '?v=' + CACHE, { cache: 'reload' });
    if (!res.ok) throw new Error(f + ' ' + res.status);
    await c.put(f, res);
  }))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  // chỉ lo file của app; bảng giá vàng lấy thẳng từ mạng
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(hit =>
      hit || fetch(e.request).catch(() => (e.request.mode === 'navigate' ? c.match('./index.html') : Response.error()))))
  );
});
