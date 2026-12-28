import { config } from '../config/index.js';

/**
 * Địa chỉ đầy đủ của trang, ví dụ "https://ten-ban.github.io/viec-lam". GitHub Actions điền sẵn vào
 * SITE_URL; chạy ở nơi khác thì lấy từ config/site.js. Chuỗi rỗng nghĩa là chưa biết địa chỉ.
 */
export const siteUrl = (process.env.SITE_URL || config.site.url).trim().replace(/\/+$/, '');

/** Thư mục chứa trang, luôn bắt đầu và kết thúc bằng "/". */
export const basePath = siteUrl ? `${new URL(siteUrl).pathname.replace(/\/+$/, '')}/` : '/';
