import { createClassifier } from './classify.js';
import { BlockedError, DisallowedError, HttpError } from './http.js';
import { vnDate } from './normalize/date.js';
import { createLocator } from './normalize/location.js';
import { isRemoteJob } from './normalize/remote.js';
import { planPlaceQueries, planQueries } from './queries.js';
import { toRecord } from './record.js';
import { closeRecords, mergeRecords } from './store.js';

/** Thôi đọc một nguồn sau số lỗi liên tiếp này, hoặc sau số phút này. */
const MAX_FAILURES = 3;
const MAX_MINUTES = 20;

const loadSource = (id) => import(`./sources/${id}.js`);

/** Trang nguồn từ chối phục vụ, khác với trục trặc nhất thời. */
const isRefusal = (error) =>
  error instanceof BlockedError || error instanceof DisallowedError || [401, 403, 429].includes(error.status);

/**
 * Canh lỗi của một nguồn trong một lần chạy. Lỗi lẻ tẻ thì bỏ qua trang đó rồi đi tiếp. Bị từ chối, lỗi
 * liên tiếp hoặc quá lâu thì thôi không gửi thêm yêu cầu nào.
 */
function createGuard(started) {
  let failures = 0;
  const guard = {
    error: null,
    stopped: false,
    /**
     * Gửi một yêu cầu. Lỗi thì ghi nhận rồi trả về null, nhờ vậy những tin đã đọc được không bị mất.
     * harmless: lỗi ở đây không làm sót tin nào, ví dụ khi mở trang chi tiết.
     */
    async attempt(request, { harmless = false } = {}) {
      if (!guard.stopped && Date.now() - started > MAX_MINUTES * 60_000) {
        guard.stopped = true;
        guard.error ??= new Error(`Chưa đọc xong sau ${MAX_MINUTES} phút`);
      }
      if (guard.stopped) return null;
      try {
        const result = await request();
        failures = 0;
        return result;
      } catch (error) {
        failures += 1;
        guard.stopped = isRefusal(error) || failures >= MAX_FAILURES;
        if (isRefusal(error) || (!guard.error && (!harmless || guard.stopped))) guard.error = error;
        return null;
      }
    },
  };
  return guard;
}

function explain(error, source) {
  if (source.via === 'api' && error instanceof HttpError) {
    if ([401, 403].includes(error.status)) return `Khoá ${source.env} không đúng hoặc đã bị thu hồi`;
    if (error.status === 429) return 'Đã hết lượt gọi miễn phí của hôm nay hoặc tháng này';
  }
  return error.message;
}

/** Lượt gọi còn được dùng trong lần chạy này của một nguồn API. */
function budgetFor(source, usage, runsPerDay) {
  const left = Math.max(0, source.requestsPerDay - usage.used);
  return source.oncePerDay ? left : Math.min(left, Math.ceil(source.requestsPerDay / runsPerDay));
}

/**
 * Chạy mọi nguồn đang bật, song song vì mỗi nguồn là một trang khác nhau. Một nguồn hỏng không ảnh
 * hưởng tới nguồn khác, và những tin đã lấy được trước khi hỏng vẫn được giữ.
 */
export async function collectAll({ config, store, state, env = {}, http, now = Date.now(), only, load = loadSource }) {
  const { categories, locations, sources, collecting } = config;
  const nowIso = new Date(now).toISOString();
  const today = vnDate(now);
  const classifier = createClassifier(categories);
  const locator = createLocator(locations);
  const queries = planQueries(categories);
  const known = new Map(store.records.map((record) => [record.key, record]));
  const quota = { ...state.quota };

  const active = sources.filter((source) => source.enabled && (!only || only.includes(source.id)));

  const results = await Promise.all(
    active.map(async (source) => {
      const started = Date.now();
      const records = new Map();
      const stats = { scanned: 0, dropped: 0 };
      const guard = createGuard(started);
      const apiKey = source.env ? env[source.env]?.trim() : undefined;
      const finish = (status, message = '') => ({
        source,
        status,
        // Thông báo được lưu vào data/ và in ra nhật ký, nên không được chứa khoá API.
        message: apiKey ? message.replaceAll(apiKey, '***') : message,
        stats,
        records: [...records.values()],
        seconds: (Date.now() - started) / 1000,
      });
      const finishWith = (error) => {
        if (error instanceof DisallowedError) return finish('disallowed', error.message);
        if (error instanceof BlockedError) return finish('blocked', error.message);
        if (source.via === 'web' && isRefusal(error)) return finish('blocked', `${source.name} từ chối truy cập (HTTP ${error.status})`);
        // Vẫn lấy được một phần tin thì nguồn này còn hoạt động.
        return finish(records.size ? 'partial' : 'error', explain(error, source));
      };

      if (source.via === 'api' && !apiKey) return finish('missing-key', `Chưa có khoá ${source.env}`);

      const last = quota[source.id];
      const usage = { day: today, used: last?.day === today ? last.used : 0, history: last?.history ?? {} };
      const usedBefore = usage.used;
      let allowance = Infinity;
      if (source.via === 'api') {
        allowance = budgetFor(source, usage, collecting.runsPerDay);
        if (source.oncePerDay && usage.used > 0) return finish('skipped', 'Hôm nay đã chạy, chờ tới ngày mai');
        if (!allowance) return finish('skipped', 'Đã dùng hết lượt gọi hôm nay');
      }

      const keep = (record) => records.set(record.key, { ...record, lastSeenAt: nowIso });
      const ctx = {
        queries, locations, sources, http, classifier, locator, collecting, known, stats, apiKey, nowIso, today, keep,
        /** Lần gần nhất nguồn này đọc được, null nếu chưa bao giờ. */
        lastOkAt: store.sources[source.id]?.lastOkAt ?? null,
        add(item) {
          const record = toRecord(source.id, item, { classifier, nowIso });
          if (record) records.set(record.key, record);
          else stats.dropped += 1;
        },
        /** Dùng cho nguồn trả về đủ thông tin ngay: đúng mảng hoặc liên quan, và ở gần hoặc làm từ xa. */
        isWanted(item) {
          const skills = classifier.findSkills(item.title, item.skills, item.description);
          if (!classifier.classify(item.title, skills).length) return false;
          return locator.locate(item.places, item.title).length > 0 || item.remote === true || isRemoteJob(item);
        },
        /** Nhận những tin phù hợp trong một trang kết quả, trả về số tin nằm ở đúng địa điểm đang hỏi. */
        addWanted(items, location) {
          stats.scanned += items.length;
          const wanted = items.filter(ctx.isWanted);
          wanted.forEach(ctx.add);
          return wanted.filter((item) => locator.locate(item.places, item.title).includes(location.id)).length;
        },
        /**
         * Lần lượt đưa ra câu cần hỏi cho tới khi hết lượt. Nguồn ghi số tin tìm được ở địa điểm đó vào
         * query.found, để trống nghĩa là chưa hỏi được và lần sau sẽ hỏi lại.
         */
        *placeQueries() {
          const plan = planPlaceQueries({ categories, locations, history: usage.history, now });
          usage.history = Object.fromEntries(plan.map(({ key, at, found }) => [key, { at, found }]));
          for (const { key, keyword, location, tier } of plan) {
            if (allowance <= 0 || guard.stopped) return;
            const query = { keyword, location, tier };
            yield query;
            if (query.found !== undefined) usage.history[key] = { at: nowIso, found: query.found };
          }
        },
        /** Số lượt còn được gọi trong lần chạy này. Nguồn biết con số chính xác hơn thì đặt lại bằng allow(). */
        left: () => allowance,
        allow(count) {
          allowance = count;
        },
        spend() {
          usage.used += 1;
          allowance -= 1;
        },
        attempt: guard.attempt,
        isStopped: () => guard.stopped,
      };

      try {
        const { collect } = await load(source.id);
        await collect(ctx);
        if (guard.error) return finishWith(guard.error);
        if (source.via === 'api' && usage.used === usedBefore) return finish('skipped', 'Đã hết lượt gọi miễn phí');
        // Trang tuyển dụng lớn không thể không có tin nào. Coi là lỗi để tin cũ không bị đóng oan.
        if (source.via === 'web' && !stats.scanned && !records.size) {
          return finish('error', 'Không đọc được tin nào, có thể trang này vừa chặn hoặc đổi cấu trúc');
        }
        return finish('ok');
      } catch (error) {
        return finishWith(error);
      } finally {
        if (source.via === 'api') quota[source.id] = usage;
      }
    }),
  );

  const statuses = Object.fromEntries(results.map((result) => [result.source.id, result.status]));
  const merged = mergeRecords(store.records, results.flatMap((result) => result.records), nowIso);
  const records = closeRecords(merged.records, { today, sources, statuses, collecting });

  const sourceInfo = { ...store.sources };
  for (const { source, status, message } of results) {
    // Lần bỏ qua vì hết lượt không phải là lỗi, giữ nguyên trạng thái của lần chạy gần nhất.
    if (status === 'skipped' && sourceInfo[source.id]) continue;
    const previous = sourceInfo[source.id];
    sourceInfo[source.id] = {
      status, message, checkedAt: nowIso, lastOkAt: ['ok', 'partial'].includes(status) ? nowIso : (previous?.lastOkAt ?? null),
    };
  }

  const succeeded = results.some((result) => result.status === 'ok' || result.records.length > 0);
  return {
    store: { ...store, updatedAt: succeeded ? nowIso : store.updatedAt, sources: sourceInfo, records },
    state: { ...state, quota },
    report: { results, added: merged.added, succeeded },
  };
}
