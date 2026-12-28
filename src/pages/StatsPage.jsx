import { useEffect } from 'react';
import { config } from '../../config/index.js';
import { daysBetween, formatDate, formatNumber } from '../../shared/format.js';
import { inSentence } from '../../shared/routes.js';
import { joinVi } from '../../shared/text.js';
import { BarList, ColumnChart, DataTable } from '../components/charts.jsx';
import { useApp } from '../lib/context.js';
import { EMPTY, statsFile } from '../lib/data.js';
import { useReveal } from '../lib/reveal.js';
import { Link } from '../lib/router.jsx';
import { useStore } from '../lib/store.js';

const { categories, locations } = config;
const MIN_WEEKS = 3;

/** value là null khi số liệu còn quá ít để kết luận. */
function Tile({ label, value, note }) {
  return (
    <div className="tile">
      <dt>{label}</dt>
      <dd>
        {value === null ? <strong className="is-empty">Chưa đủ số liệu</strong> : <strong>{formatNumber(value)}</strong>}
        {note && <span>{note}</span>}
      </dd>
    </div>
  );
}

function Panel({ title, note, children }) {
  return (
    <section className="panel" aria-label={title}>
      <h2>{title}</h2>
      {note && <p className="panel-note">{note}</p>}
      {children}
    </section>
  );
}

const addDays = (date, days) => new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);

function WeeklyPanel({ weekly, trackingSince, today }) {
  const title = 'Số việc đăng theo tuần';
  if (weekly.length < MIN_WEEKS) {
    return (
      <Panel title={title}>
        <p className="panel-empty">
          Trang bắt đầu theo dõi từ {formatDate(trackingSince, { year: true })}. Biểu đồ sẽ hiện khi có đủ {MIN_WEEKS} tuần số liệu.
        </p>
      </Panel>
    );
  }
  // Nhiều tuần thì chỉ ghi nhãn cách quãng để chữ không chồng lên nhau.
  const every = Math.ceil(weekly.length / 6);
  const data = weekly.map(({ week, count }, index) => {
    const current = daysBetween(week, today) < 7;
    return {
      key: week,
      label: (weekly.length - 1 - index) % every === 0 ? formatDate(week) : '',
      title: current ? 'Tuần này, chưa hết tuần' : `Tuần ${formatDate(week)} đến ${formatDate(addDays(week, 6))}`,
      value: count,
      valueText: `${formatNumber(count)} việc`,
      muted: current,
    };
  });
  return (
    <Panel title={title} note="Tính theo ngày đăng, gồm cả việc đã đóng. Cột nhạt là tuần này, chưa hết tuần.">
      <ColumnChart label={title} data={data} axisTitle="Ngày đầu tuần" />
      <DataTable columns={['Tuần bắt đầu', 'Số việc']} rows={data.map((entry) => [formatDate(entry.key, { year: true }), entry.value]).reverse()} />
    </Panel>
  );
}

function bandLabel({ from, to }) {
  if (from === 0) return `Dưới ${to}`;
  return to === null ? `Từ ${from}` : `${from} đến ${to}`;
}

/** Dạng rút gọn để đủ chỗ dưới trục biểu đồ trên điện thoại. */
function bandTick({ from, to }) {
  if (from === 0) return `<${to}`;
  return to === null ? `${from}+` : `${from}–${to}`;
}

function SalaryPanel({ salary, minSample }) {
  const title = 'Mức lương';
  if (salary.disclosed < minSample) {
    return (
      <Panel title={title}>
        <p className="panel-empty">
          {salary.disclosed ? `Mới có ${salary.disclosed} việc ghi lương.` : 'Chưa có việc nào ghi lương.'} Cần ít nhất {minSample} việc để biểu đồ đáng tin.
        </p>
      </Panel>
    );
  }
  const data = salary.bands.map((band) => ({
    key: band.from,
    label: bandTick(band),
    name: bandLabel(band),
    title: `${bandLabel(band)} triệu mỗi tháng`,
    value: band.count,
    valueText: `${formatNumber(band.count)} việc`,
  }));
  return (
    <Panel title={title} note={`${salary.disclosed} trong ${salary.total} việc có ghi lương. Việc ghi khoảng lương thì lấy điểm giữa.`}>
      <ColumnChart label={title} data={data} axisTitle="Triệu đồng mỗi tháng" />
      <DataTable columns={['Triệu đồng mỗi tháng', 'Số việc']} rows={data.map((entry) => [entry.name, entry.value])} />
    </Panel>
  );
}

function SkillsPanel({ skills, skillsFrom }) {
  const title = 'Kỹ năng được nhắc nhiều nhất';
  if (!skills.length) {
    return (
      <Panel title={title}>
        <p className="panel-empty">Chưa có việc nào nêu kỹ năng cụ thể.</p>
      </Panel>
    );
  }
  const share = (count) => `${Math.round((count / skillsFrom) * 100)}%`;
  const data = skills.map(({ name, count }) => ({
    key: name, name, value: count, valueText: `${count} việc`, title: `${share(count)} số việc có nêu kỹ năng`,
  }));
  return (
    <Panel title={title} note={`Đếm trong ${skillsFrom} việc có nêu kỹ năng.`}>
      <BarList label={title} data={data} />
      <DataTable columns={['Kỹ năng', 'Số việc', 'Tỉ lệ']} rows={data.map((entry) => [entry.name, entry.value, share(entry.value)])} />
    </Panel>
  );
}

function PlacesPanel({ group, category }) {
  return (
    <Panel title="Theo địa điểm" note="Số việc đang tuyển.">
      <table className="places-table">
        <thead>
          <tr>
            <th scope="col">Địa điểm</th>
            <th scope="col">Đúng mảng</th>
            <th scope="col">Liên quan</th>
          </tr>
        </thead>
        <tbody>
          {locations.map(({ id, name }) => (
            <tr key={id}>
              <th scope="row">
                <Link to={category ? `/viec-lam/${category.id}/${id}/` : `/tai/${id}/`}>{name}</Link>
              </th>
              <td>{group.locations[id]?.core ?? 0}</td>
              <td>{group.locations[id]?.related ?? 0}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

export function StatsPage({ url }) {
  const { boot, today } = useApp();
  const { data, failed } = useStore(statsFile.store, EMPTY);
  useEffect(() => {
    statsFile.load();
  }, []);

  const stats = data ?? boot.stats;
  const wanted = new URLSearchParams(url.split('?')[1]).get('mang');
  const category = categories.find((item) => item.id === wanted);
  const tabRow = useReveal([category?.id]);
  const group = stats?.groups[category?.id ?? 'all'];
  const tabs = [{ to: '/thong-ke/', label: 'Tất cả', on: !category }].concat(
    categories.map(({ id, shortName }) => ({ to: `/thong-ke/?mang=${id}`, label: shortName, on: category?.id === id })),
  );
  const where = joinVi(locations.map((location) => location.name));

  return (
    <div className="wrap page">
      <h1>Thống kê việc làm</h1>
      <p className="lead">
        Số liệu của {category ? `việc ${inSentence(category.name)}` : 'các việc đúng mảng'} tại {where}, tính từ những tin mà trang này thu thập được.
      </p>
      <nav ref={tabRow} className="segments" aria-label="Chọn mảng">
        {tabs.map(({ to, label, on }) => (
          <Link key={to} to={to} aria-current={on ? 'true' : undefined}>
            {label}
          </Link>
        ))}
      </nav>

      {!group && <p className="panel-empty" role="status">{failed ? 'Không tải được số liệu. Kiểm tra mạng rồi mở lại trang.' : 'Đang tải số liệu…'}</p>}
      {group && (
        <>
          <dl className="tiles">
            <Tile label="Đang tuyển" value={group.open} note="việc" />
            <Tile label="Mới trong 7 ngày" value={group.newThisWeek} note="việc" />
            <Tile label="Có ghi lương" value={group.withSalary} note={`trong ${formatNumber(group.open)} việc`} />
            <Tile
              label="Lương ở giữa"
              value={group.salary.median}
              note={group.salary.median === null ? `Cần ít nhất ${stats.minSample} việc ghi lương` : 'triệu mỗi tháng'}
            />
          </dl>
          <div className="panels">
            <WeeklyPanel weekly={group.weekly} trackingSince={stats.trackingSince} today={today} />
            <SalaryPanel salary={group.salary} minSample={stats.minSample} />
            <SkillsPanel skills={group.skills} skillsFrom={group.skillsFrom} />
            <PlacesPanel group={group} category={category} />
          </div>
          <p className="page-note">
            Mức lương và kỹ năng tính trên việc đang tuyển và việc đã đóng trong {stats.windowDays} ngày gần nhất. Một việc đăng ở nhiều trang chỉ tính một lần. Tin không ghi ngày đăng thì tính theo ngày trang này thấy lần đầu.
            Lương ở giữa nghĩa là một nửa số việc trả cao hơn mức này, một nửa trả thấp hơn.
          </p>
        </>
      )}
    </div>
  );
}
