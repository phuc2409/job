import { useEffect } from 'react';
import { useApp } from './context.js';
import { base } from './router.jsx';
import { createStore, useStore } from './store.js';

const REFRESH_AFTER = 15 * 60_000;

/** Một tệp dữ liệu của trang. Đang tải lại thì vẫn giữ bản cũ để màn hình không bị trống. */
function createResource(path) {
  const store = createStore({ data: null, failed: false });
  let pending = null;
  let loadedAt = 0;

  async function request() {
    try {
      const response = await fetch(`${base}/${path}`);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const data = await response.json();
      loadedAt = Date.now();
      store.set({ data, failed: false });
    } catch {
      store.set((current) => ({ ...current, failed: true }));
    } finally {
      pending = null;
    }
  }

  const load = () => (pending ??= request());
  return { store, load, refresh: () => (Date.now() - loadedAt > REFRESH_AFTER ? load() : null) };
}

export const EMPTY = { data: null, failed: false };
export const jobsFile = createResource('data/jobs.json');
export const statsFile = createResource('data/stats.json');

/** Các nguồn đang dùng. Khi chạy `npm run dev` thì không có dữ liệu dựng sẵn, phải chờ tệp dữ liệu. */
export function useSources() {
  const { boot } = useApp();
  const { data } = useStore(jobsFile.store, EMPTY);
  useEffect(() => {
    if (!boot.sources.length) jobsFile.load();
  }, [boot]);
  return data?.sources ?? boot.sources;
}
