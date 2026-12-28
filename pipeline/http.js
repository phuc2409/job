import { setTimeout as wait } from 'node:timers/promises';
import { parseRobots } from './robots.js';

/** Trang chặn truy cập tự động. Chương trình dừng ở đây, không tìm cách vượt qua. */
export class BlockedError extends Error {
  name = 'BlockedError';
}

/** robots.txt không cho phép đọc địa chỉ này. */
export class DisallowedError extends Error {
  name = 'DisallowedError';
}

export class HttpError extends Error {
  name = 'HttpError';
  constructor(status, url) {
    super(`HTTP ${status} tại ${url}`);
    this.status = status;
  }
}

const CHALLENGE = /just a moment|attention required|verify you are human|captcha/i;
// Có trang trả về mã 200 cho trang bắt nhập captcha, nên phải nhìn vào nội dung. Không dò chữ "captcha"
// ở đây vì nhiều trang bình thường cũng nhúng sẵn captcha cho ô đăng nhập.
const CHALLENGE_PAGE = /<title>[^<]*(?:just a moment|attention required|captcha|verify you are human)|\\"\(challenge\)\\"/i;
const MAX_WAIT_MS = 30_000;

/**
 * Trình truy cập web lịch sự: xưng tên thật, đọc robots.txt trước, và mỗi trang chỉ nhận một yêu cầu
 * tại một thời điểm, cách nhau delayMs. Các trang khác nhau thì chạy song song.
 */
export function createHttp({
  botName,
  delayMs = 1300,
  timeoutMs = 20_000,
  retries = 2,
  fetchImpl = fetch,
  sleep = wait,
}) {
  const userAgent = `Mozilla/5.0 (compatible; ${botName}/1.0)`;
  const hosts = new Map();

  function hostOf(origin) {
    if (!hosts.has(origin)) hosts.set(origin, { queue: Promise.resolve(), last: 0, robots: null, delayMs });
    return hosts.get(origin);
  }

  async function send(url, options) {
    const response = await fetchImpl(url, {
      ...options,
      headers: { 'user-agent': userAgent, 'accept-language': 'vi,en;q=0.7', ...options.headers },
      signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: response.status, headers: response.headers, body: await response.text() };
  }

  /** Xếp hàng theo từng trang để luôn giữ khoảng nghỉ. */
  function enqueue(host, task) {
    const run = host.queue.then(async () => {
      const pause = host.last + host.delayMs - Date.now();
      if (pause > 0) await sleep(pause);
      try {
        return await task();
      } finally {
        host.last = Date.now();
      }
    });
    host.queue = run.catch(() => {});
    return run;
  }

  function robotsFor(origin) {
    const host = hostOf(origin);
    host.robots ??= enqueue(host, async () => {
      const url = `${origin}/robots.txt`;
      const body = await attempt(url, {}, url).catch((error) => {
        // Không có tệp này nghĩa là không cấm gì. Máy chủ đang lỗi hoặc đang từ chối thì không được đoán.
        if (error.status < 500 && error.status !== 429) return '';
        throw error;
      });
      const robots = parseRobots(body, botName);
      host.delayMs = Math.min(MAX_WAIT_MS, Math.max(host.delayMs, robots.crawlDelayMs));
      return robots;
    });
    return host.robots;
  }

  async function attempt(url, options, label) {
    for (let tries = 0; ; tries += 1) {
      let response;
      try {
        response = await send(url, options);
      } catch (error) {
        if (tries >= retries) throw new Error(`Không kết nối được ${label}: ${error.cause?.code ?? error.name}`);
        await sleep(1000 * 2 ** tries);
        continue;
      }
      const { status, headers, body } = response;
      const challenged =
        headers.get('cf-mitigated') || ([403, 429, 503].includes(status) ? CHALLENGE.test(body.slice(0, 6000)) : CHALLENGE_PAGE.test(body));
      if (challenged) throw new BlockedError(`${new URL(url).host} chặn truy cập tự động`);
      if (status < 400) return body;
      const retryable = status === 429 || status >= 500;
      if (!retryable || tries >= retries) throw new HttpError(status, label);
      const asked = Number(headers.get('retry-after')) * 1000;
      if (asked > MAX_WAIT_MS) throw new HttpError(status, label);
      await sleep(asked || 1000 * 2 ** tries);
    }
  }

  async function request(url, { robots = true, label, ...options } = {}) {
    const { origin, host: hostName, pathname, search } = new URL(url);
    if (robots) {
      const rules = await robotsFor(origin);
      if (!rules.allows(pathname + search)) throw new DisallowedError(`robots.txt của ${hostName} không cho đọc ${pathname}`);
    }
    // label thay cho địa chỉ thật trong thông báo lỗi, để khoá API không lọt vào nhật ký.
    return enqueue(hostOf(origin), () => attempt(url, options, label ?? url));
  }

  return {
    userAgent,
    getText: (url, options) => request(url, options),
    async getJson(url, options) {
      return JSON.parse(await request(url, { ...options, headers: { accept: 'application/json', ...options?.headers } }));
    },
    async postJson(url, payload, options) {
      const body = await request(url, {
        ...options,
        method: 'POST',
        headers: { accept: 'application/json', 'content-type': 'application/json', ...options?.headers },
        body: JSON.stringify(payload),
      });
      return JSON.parse(body);
    },
  };
}
