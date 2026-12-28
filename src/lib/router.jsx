import { useSyncExternalStore } from 'react';

/** Điều hướng trong trang mà không phải tải lại. Mỗi địa chỉ vẫn có tệp HTML riêng khi mở trực tiếp. */

const CHANGED = 'bv:navigate';

/** Thư mục chứa trang, không có "/" ở cuối. Rỗng khi trang nằm ngay ở gốc tên miền. */
export const base = import.meta.env.BASE_URL.replace(/\/$/, '');

const read = () => window.location.pathname.slice(base.length) + window.location.search;

function subscribe(listener) {
  window.addEventListener('popstate', listener);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener(CHANGED, listener);
  };
}

export function useUrl(initial) {
  return useSyncExternalStore(subscribe, read, () => initial);
}

export function navigate(url, { replace = false, keepScroll = false } = {}) {
  if (url === read()) return;
  window.history[replace ? 'replaceState' : 'pushState'](null, '', base + url);
  window.dispatchEvent(new Event(CHANGED));
  if (!keepScroll) window.scrollTo(0, 0);
}

export function Link({ to, onClick, ...props }) {
  const go = (event) => {
    onClick?.(event);
    const opensElsewhere = event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (event.defaultPrevented || opensElsewhere) return;
    event.preventDefault();
    navigate(to);
  };
  return <a href={base + to} onClick={go} {...props} />;
}
