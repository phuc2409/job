import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

export const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

export const paths = {
  store: join(root, 'data', 'store.json'),
  state: join(root, 'data', 'state.json'),
  jobs: join(root, 'public', 'data', 'jobs.json'),
  stats: join(root, 'public', 'data', 'stats.json'),
};

export async function readJson(path, fallback) {
  let text;
  try {
    text = await readFile(path, 'utf8');
  } catch (error) {
    if (error.code === 'ENOENT') return fallback;
    throw error;
  }
  try {
    return JSON.parse(text);
  } catch {
    // Không tự thay bằng dữ liệu rỗng: ghi đè lên tệp hỏng sẽ làm mất toàn bộ lịch sử.
    throw new Error(`Tệp ${path} bị hỏng, không đọc được JSON. Hãy khôi phục từ bản trước.`);
  }
}

/** Ghi ra tệp tạm rồi đổi tên, để không bao giờ để lại tệp dở dang. */
export async function writeText(path, text) {
  await mkdir(dirname(path), { recursive: true });
  const temporary = `${path}.${process.pid}.tmp`;
  await writeFile(temporary, text);
  await rename(temporary, path);
}

export const writeJson = (path, value) => writeText(path, `${JSON.stringify(value, null, 2)}\n`);

/** Nạp khoá API từ tệp .env khi chạy trên máy. Trên GitHub Actions thì khoá nằm trong Secrets. */
export function loadEnv() {
  try {
    process.loadEnvFile(join(root, '.env'));
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}
