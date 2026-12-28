import { Send } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { config } from '../../config/index.js';
import { buildView, groupByAge, sortOptions, suggestChanges } from '../../shared/filters.js';
import { formatAgo } from '../../shared/format.js';
import { inSentence, jobsUrl, readFilters } from '../../shared/routes.js';
import { joinVi } from '../../shared/text.js';
import { Band } from '../components/Band.jsx';
import { ActiveFilters, FilterFields, FilterSheet, Select } from '../components/Filters.jsx';
import { JobCard } from '../components/JobCard.jsx';
import { SearchElsewhere } from '../components/SearchElsewhere.jsx';
import { usePreviousVisit } from '../lib/browser.js';
import { useApp } from '../lib/context.js';
import { EMPTY, jobsFile } from '../lib/data.js';
import { navigate } from '../lib/router.jsx';
import { useShelf } from '../lib/shelf.js';
import { useStore } from '../lib/store.js';

const { site, collecting, categories, locations } = config;

const zeros = (items) => Object.fromEntries(items.map(({ id }) => [id, 0]));
const EMPTY_VIEW = {
  jobs: [],
  total: 0,
  counts: {
    categories: zeros(categories),
    locations: zeros(locations),
    experience: {},
    sources: {},
    related: 0,
    remote: 0,
  },
};

function JobList({ jobs, sort, today, previousVisit }) {
  const groups = sort === 'newest' ? groupByAge(jobs, today) : [{ label: null, jobs }];
  return groups.map(({ label, jobs: items }) => (
    <section key={label ?? 'all'} className="job-group" aria-label={label ?? 'Danh sách việc'}>
      {label && <h2>{label}</h2>}
      <ul className="jobs">
        {items.map((job) => (
          <li key={job.id}>
            <JobCard job={job} today={today} unseen={previousVisit !== '' && job.firstSeenAt > previousVisit} />
          </li>
        ))}
      </ul>
    </section>
  ));
}

function EmptyState({ filters, suggestions, onChange }) {
  const chosen = categories.filter(({ id }) => filters.categories.includes(id));
  const places = locations.filter(({ id }) => filters.locations.includes(id));
  const subject = chosen.length ? ` ${joinVi(chosen.map(({ name }) => inSentence(name)), 'hoặc')}` : '';
  const where = places.length ? ` tại ${joinVi(places.map(({ name }) => name), 'hoặc')}` : '';
  return (
    <div className="empty">
      <h2>{filters.q ? `Không có việc nào khớp “${filters.q}”` : `Chưa có việc${subject} nào${where}`}</h2>
      {suggestions.length > 0 ? (
        <>
          <p>Thử cách khác:</p>
          <ul>
            {suggestions.map(({ id, label, change, count }) => (
              <li key={id}>
                <button type="button" className="button" onClick={() => onChange(change)}>
                  {label}
                  <span className="count">{count}</span>
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p>Trang tự cập nhật {collecting.runsPerDay} lần mỗi ngày. Trong lúc chờ, bạn có thể tìm tiếp ở các trang bên dưới.</p>
      )}
    </div>
  );
}

export function JobsPage({ url }) {
  const { boot, now, today } = useApp();
  const { data, failed } = useStore(jobsFile.store, EMPTY);
  const { hidden } = useShelf();
  const previousVisit = usePreviousVisit();
  const results = useRef(null);
  const filters = useMemo(() => readFilters(url, config), [url]);
  const [shown, setShown] = useState({ url, count: site.pageSize });
  const limit = shown.url === url ? shown.count : site.pageSize;

  const jobs = useMemo(() => {
    if (!data) return null;
    const hiddenKeys = new Set(hidden.flatMap((item) => item.job.keys));
    return data.jobs.filter((job) => !job.keys.some((key) => hiddenKeys.has(key)));
  }, [data, hidden]);

  const context = useMemo(() => ({ config, today }), [today]);
  const view = useMemo(() => (jobs ? buildView(jobs, filters, context) : null), [jobs, filters, context]);

  // Dữ liệu đầy đủ chưa về thì dùng phần đã dựng sẵn trong HTML.
  const ready = view ?? (url === boot.url ? boot.view : null);
  const current = ready ?? boot.view ?? EMPTY_VIEW;
  const generatedAt = data?.generatedAt ?? boot.generatedAt;

  useEffect(() => {
    jobsFile.load();
    const onVisible = () => document.visibilityState === 'visible' && jobsFile.refresh();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  const update = useCallback(
    (change, options) => {
      navigate(jobsUrl({ ...filters, ...change }, config), { keepScroll: true, ...options });
      // Đang cuộn sâu mà đổi bộ lọc thì đưa về đầu danh sách, để thấy ngay kết quả mới.
      if (results.current.getBoundingClientRect().top < 0) results.current.scrollIntoView({ block: 'start' });
    },
    [filters],
  );
  const search = useCallback((q) => update({ q }, { replace: true }), [update]);

  const visible = current.jobs.slice(0, limit);
  const remaining = current.total - visible.length;
  const unseen = previousVisit ? current.jobs.filter((job) => job.firstSeenAt > previousVisit).length : 0;
  const fields = { filters, counts: current.counts, onChange: update };
  const pending = !ready;

  return (
    <>
      <Band filters={filters} counts={current.counts} onChange={update} onSearch={search} />
      <div className="wrap columns">
        <aside className="sidebar" aria-label="Bộ lọc">
          <FilterFields {...fields} />
        </aside>

        <section className="results" aria-label="Kết quả" aria-busy={pending} ref={results}>
          <div className="toolbar">
            <p className="toolbar-count" role="status">
              {pending ? (failed ? 'Không tải được danh sách việc' : 'Đang tải danh sách việc…') : (
                <>
                  <strong>{current.total} việc</strong> <span className="is-extra">đang tuyển</span>
                </>
              )}
            </p>
            <FilterSheet total={current.total} {...fields} />
            <Select inline label="Xếp theo" value={filters.sort} options={sortOptions} onChange={(sort) => update({ sort })} />
          </div>
          <p className="freshness">
            {generatedAt ? `Cập nhật ${formatAgo(generatedAt, now)}` : 'Chưa lấy tin lần nào'}
            {unseen > 0 && (
              <span className="unseen">
                <span className="job-dot" aria-hidden="true" />
                {unseen} việc mới so với lần bạn ghé trước
              </span>
            )}
          </p>
          <ActiveFilters filters={filters} onChange={update} />

          {pending && failed && (
            <div className="empty">
              <p>Kiểm tra kết nối mạng rồi thử lại.</p>
              <button type="button" className="button is-primary" onClick={jobsFile.load}>
                Thử lại
              </button>
            </div>
          )}

          <div className={pending ? 'is-pending' : undefined}>
            <JobList jobs={visible} sort={filters.sort} today={today} previousVisit={previousVisit} />
          </div>

          {ready && current.total === 0 && (
            <EmptyState filters={filters} suggestions={jobs ? suggestChanges(jobs, filters, context) : []} onChange={update} />
          )}
          {remaining > 0 && (
            <button type="button" className="button is-wide" onClick={() => setShown({ url, count: limit + site.pageSize })}>
              Xem thêm {Math.min(remaining, site.pageSize)} việc
            </button>
          )}
          {ready && remaining === 0 && current.total > 0 && !filters.related && current.counts.related > 0 && (
            <p className="more-related">
              Còn {current.counts.related} việc liên quan chưa hiện.
              <button type="button" className="text-button" onClick={() => update({ related: true })}>
                Hiện cả việc liên quan
              </button>
            </p>
          )}

          <SearchElsewhere key={`${filters.categories[0]}|${filters.locations[0]}`} categoryId={filters.categories[0]} locationId={filters.locations[0]} />

          {site.telegram && (
            <a className="telegram" href={site.telegram} target="_blank" rel="noopener">
              <Send size={20} aria-hidden="true" />
              <span>
                <strong>Nhận việc mới qua Telegram</strong>
                Kênh tự gửi tin mỗi khi có việc mới, không cần mở trang.
              </span>
            </a>
          )}
        </section>
      </div>
    </>
  );
}
