import { createContext, use } from 'react';

/** Dữ liệu chung cho mọi trang: { boot, now, today }. */
export const AppContext = createContext(null);
export const useApp = () => use(AppContext);
