import { useSyncExternalStore } from 'react';
import { createStore, useStore } from './store.js';

/** Những thứ phụ thuộc vào trình duyệt: giờ hiện tại, mạng, chế độ tối, cài ứng dụng, lần ghé trước. */

const inBrowser = typeof window !== 'undefined';
const MINUTE = 60_000;

function everyMinute(listener) {
  const timer = setInterval(listener, MINUTE);
  return () => clearInterval(timer);
}

export function useNow(initial) {
  return useSyncExternalStore(everyMinute, () => Math.floor(Date.now() / MINUTE) * MINUTE, () => initial);
}

function onConnection(listener) {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

export const useOnline = () => useSyncExternalStore(onConnection, () => navigator.onLine, () => true);

/* Chế độ sáng, tối */

const systemDark = inBrowser ? window.matchMedia('(prefers-color-scheme: dark)') : null;
const themeStore = createStore(inBrowser ? document.documentElement.dataset.theme : 'light');

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeStore.set(theme);
}

systemDark?.addEventListener('change', () => {
  if (!readItem('bv:theme')) applyTheme(systemDark.matches ? 'dark' : 'light');
});

export const useTheme = () => useStore(themeStore, 'light');

export function toggleTheme() {
  const theme = themeStore.get() === 'dark' ? 'light' : 'dark';
  writeItem('bv:theme', theme);
  applyTheme(theme);
}

/* Lần ghé trước: nhờ mốc này mà đánh dấu được những việc bạn chưa thấy */

function readItem(key, storage = 'localStorage') {
  try {
    return window[storage].getItem(key);
  } catch {
    return null;
  }
}

function writeItem(key, value, storage = 'localStorage') {
  try {
    window[storage].setItem(key, value);
  } catch {
    // Trình duyệt chặn lưu trữ thì chỉ mất phần ghi nhớ này, trang vẫn dùng bình thường.
  }
}

function rememberVisit() {
  // Trong cùng một phiên thì giữ nguyên mốc cũ, để tải lại trang không làm mất dấu "mới".
  const known = readItem('bv:previous-visit', 'sessionStorage');
  const previous = known ?? readItem('bv:last-visit') ?? '';
  if (known === null) writeItem('bv:previous-visit', previous, 'sessionStorage');
  writeItem('bv:last-visit', new Date().toISOString());
  return previous;
}

const previousVisit = createStore(inBrowser ? rememberVisit() : '');
export const usePreviousVisit = () => useStore(previousVisit, '');

/* Cài lên màn hình chính */

const installStore = createStore(null);

if (inBrowser) {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    installStore.set(event);
  });
  window.addEventListener('appinstalled', () => installStore.set(null));
}

/** Trả về hàm mở hộp thoại cài đặt, hoặc null khi trình duyệt không hỗ trợ hay đã cài rồi. */
export function useInstall() {
  const event = useStore(installStore, null);
  if (!event) return null;
  return async () => {
    installStore.set(null);
    await event.prompt();
  };
}
