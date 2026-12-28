import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App.jsx';
import { base } from './lib/router.jsx';
import './styles/index.css';

const root = document.getElementById('app');
const embedded = document.getElementById('boot');
const path = window.location.pathname.slice(base.length);

// Khi chạy `npm run dev` thì chưa có dữ liệu dựng sẵn, trang sẽ tự tải.
const boot = embedded
  ? JSON.parse(embedded.textContent)
  : { url: path + window.location.search, now: Date.now(), generatedAt: null, sources: [], view: null, stats: null };

const app = (
  <StrictMode>
    <App boot={boot} />
  </StrictMode>
);

// Trang báo lỗi 404 dùng chung cho mọi địa chỉ sai nên HTML dựng sẵn có thể không khớp, khi đó vẽ lại từ đầu.
if (embedded && boot.url === path) hydrateRoot(root, app);
else {
  root.replaceChildren();
  createRoot(root).render(app);
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register(`${base}/sw.js`).catch(() => {}));
}
