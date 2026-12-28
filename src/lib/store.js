import { useSyncExternalStore } from 'react';

/** Kho trạng thái nhỏ, dùng chung được giữa nhiều thành phần giao diện. */
export function createStore(initial) {
  let value = initial;
  const listeners = new Set();
  return {
    get: () => value,
    set(next) {
      value = typeof next === 'function' ? next(value) : next;
      for (const listener of listeners) listener();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

/**
 * initial là giá trị lúc dựng sẵn trang. Lần vẽ đầu tiên trên trình duyệt cũng phải dùng giá trị này
 * để khớp với HTML có sẵn, sau đó mới chuyển sang giá trị thật.
 */
export function useStore(store, initial) {
  return useSyncExternalStore(store.subscribe, store.get, () => initial);
}
