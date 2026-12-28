import { createStore } from './store.js';

/** Dòng thông báo ngắn ở cuối màn hình. */
export const toastStore = createStore(null);

let counter = 0;
let timer;

export function showToast(text, action = null) {
  clearTimeout(timer);
  counter += 1;
  toastStore.set({ id: counter, text, action });
  timer = setTimeout(hideToast, 6000);
}

export function hideToast() {
  clearTimeout(timer);
  toastStore.set(null);
}
