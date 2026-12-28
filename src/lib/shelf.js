import { createStore, useStore } from './store.js';
import { showToast } from './toast.js';

/**
 * Tin đã lưu, đã ứng tuyển và đã ẩn. Tất cả chỉ nằm trong trình duyệt của người dùng.
 * Mỗi mục giữ một bản chép của tin, nên vẫn xem lại được khi tin gốc đã đóng.
 */

const KEY = 'bv:shelf';
const EMPTY_SHELF = { saved: [], applied: [], hidden: [] };

function read() {
  try {
    const value = JSON.parse(localStorage.getItem(KEY)) ?? {};
    const list = (name) => (Array.isArray(value[name]) ? value[name].filter((item) => Array.isArray(item?.job?.keys)) : []);
    return { saved: list('saved'), applied: list('applied'), hidden: list('hidden') };
  } catch {
    return EMPTY_SHELF;
  }
}

const store = createStore(typeof window === 'undefined' ? EMPTY_SHELF : read());

if (typeof window !== 'undefined') {
  // Mở trang ở hai thẻ thì hai bên luôn giống nhau.
  window.addEventListener('storage', (event) => {
    if (event.key === KEY || event.key === null) store.set(read());
  });
}

function write(next) {
  store.set(next);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}

export const useShelf = () => useStore(store, EMPTY_SHELF);

/** Tin gộp từ nhiều nguồn có nhiều mã, trùng một mã bất kỳ là cùng một việc. */
const sameJob = (a, b) => a.keys.some((key) => b.keys.includes(key));

export const isOn = (list, job) => list.some((item) => sameJob(item.job, job));

export function toggle(name, job) {
  const shelf = store.get();
  const wasOn = isOn(shelf[name], job);
  const list = wasOn
    ? shelf[name].filter((item) => !sameJob(item.job, job))
    : [{ job, at: new Date().toISOString() }, ...shelf[name]];
  const kept = write({ ...shelf, [name]: list });

  if (!kept) showToast('Trình duyệt không cho lưu dữ liệu. Danh sách này sẽ mất khi bạn đóng trang.');
  else if (!wasOn) {
    const text = { saved: 'Đã lưu việc này.', applied: 'Đã đánh dấu ứng tuyển.', hidden: 'Đã ẩn việc này.' }[name];
    showToast(text, { label: 'Hoàn tác', run: () => toggle(name, job) });
  }
}
