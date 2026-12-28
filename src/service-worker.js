/*
 * Giúp trang xem lại được danh sách gần nhất khi mất mạng.
 * scripts/build.js điền danh sách tệp và mã phiên bản vào hai dòng dưới đây.
 */
const VERSION = '__VERSION__';
const FILES = ['__FILES__'];

// Các trang khác trên cùng tên miền github.io dùng chung kho lưu này, nên tên kho phải kèm địa chỉ của trang.
const PREFIX = `ben-viec:${self.registration.scope}:`;
const CACHE = PREFIX + VERSION;
const PATIENCE = 4000;
// Nhiều máy chủ gửi kèm "Vary: Origin". Không bỏ qua mục này thì tệp JS và phông chữ đã lưu bị coi là không khớp.
const MATCH = { ignoreVary: true };

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      .then((cache) => cache.addAll(FILES))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name.startsWith(PREFIX) && name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

/** Tệp trong assets/ có mã trong tên nên không bao giờ đổi nội dung, dùng luôn bản đã lưu. */
async function savedFirst(request) {
  const cache = await caches.open(CACHE);
  const saved = await cache.match(request, MATCH);
  if (saved) return saved;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

/** Trang, dữ liệu và biểu tượng thì ưu tiên bản mới trên mạng, mạng hỏng hoặc quá chậm mới dùng bản đã lưu. */
async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  // Bỏ phần bộ lọc để mọi cách lọc của một trang dùng chung một bản lưu.
  const key = request.url.split(/[?#]/)[0];
  const network = fetch(request).then((response) => {
    if (response.ok) cache.put(key, response.clone());
    return response;
  });
  const saved = await cache.match(key, MATCH);
  if (!saved) {
    if (request.mode !== 'navigate') return network;
    return network.catch(() => cache.match(self.registration.scope, MATCH));
  }
  const slow = new Promise((resolve) => {
    setTimeout(() => resolve(saved.clone()), PATIENCE);
  });
  return Promise.race([network, slow]).catch(() => saved);
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(self.registration.scope)) return;
  const path = request.url.slice(self.registration.scope.length);
  if (path.startsWith('assets/')) event.respondWith(savedFirst(request));
  else if (request.mode === 'navigate' || /^(data|icons)\//.test(path)) event.respondWith(networkFirst(request));
});
