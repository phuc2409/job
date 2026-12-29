import { ArrowUpRight, Bookmark, Briefcase, CircleCheck, Eye, EyeOff, MapPin } from 'lucide-react';
import { config } from '../../config/index.js';
import { postedOn } from '../../shared/filters.js';
import {
  describePlaces, formatDate, formatDeadline, formatExperience, formatFirstSeen, formatPosted, formatSalary, formatSalaryApprox, vnToday,
} from '../../shared/format.js';
import { joinVi } from '../../shared/text.js';
import { categoryIcons } from '../lib/icons.js';
import { isOn, toggle, useShelf } from '../lib/shelf.js';

const { categories, locations, sources } = config;
const MAX_SKILLS = 4;

const linkName = (link) => link.publisher ?? sources.find((source) => source.id === link.source)?.name ?? link.source;

/** Một tin VietnamWorks có thể đến bằng hai đường, đọc thẳng và qua Google Jobs. Chỉ hiện link đầu tiên. */
const distinctLinks = (links) => links.filter((link, index) => links.findIndex((other) => linkName(other) === linkName(link)) === index);

function Place({ job }) {
  const { names, details, others } = describePlaces(job, locations);
  const main = names.length ? joinVi(names) : 'Làm từ xa';
  const more = [details.join(', '), others.length ? `${names.length ? 'và ' : ''}${others.join(', ')}` : ''].filter(Boolean).join(' ');
  return (
    <p className="job-place">
      <MapPin size={16} aria-hidden="true" />
      <span>
        <strong>{main}</strong>
        {more && <span className="job-place-more">{more}</span>}
      </span>
    </p>
  );
}

function Salary({ salary }) {
  if (!salary) return <p className="job-salary is-empty">Chưa rõ lương</p>;
  const approx = formatSalaryApprox(salary);
  return (
    <p className="job-salary">
      <strong>{formatSalary(salary)}</strong>
      {approx && <span>{approx}</span>}
    </p>
  );
}

function Action({ name, job, on, label, activeLabel, Icon }) {
  const text = on ? activeLabel : label;
  return (
    <button type="button" className={`icon-button job-action is-${name}`} aria-pressed={on} aria-label={`${text}: ${job.title}`} title={text} onClick={() => toggle(name, job)}>
      <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
    </button>
  );
}

/** unseen: việc xuất hiện sau lần ghé trước.   closed: tin không còn trong danh sách đang tuyển. */
export function JobCard({ job, today, unseen = false, closed = false }) {
  const shelf = useShelf();
  const saved = isOn(shelf.saved, job);
  const hidden = isOn(shelf.hidden, job);
  const applied = shelf.applied.find((item) => isOn([item], job));

  const main = job.categories.find((category) => category.match === 'core') ?? job.categories[0];
  const category = categories.find((item) => item.id === main.id);
  const Icon = categoryIcons[category?.icon] ?? Briefcase;
  const deadline = closed ? null : formatDeadline(job.expiresAt, today);
  const facts = [formatExperience(job.experience), job.skills.slice(0, MAX_SKILLS).join(', ')].filter(Boolean);
  const [first, ...moreLinks] = distinctLinks(job.links);

  return (
    <article className={closed ? 'job is-closed' : 'job'}>
      <span className="job-icon" title={category?.name}>
        <Icon size={20} strokeWidth={1.75} aria-hidden="true" />
      </span>

      <div className="job-main">
        <h3>
          {unseen && (
            <span className="job-dot" title="Mới so với lần ghé trước">
              <span className="visually-hidden">Mới. </span>
            </span>
          )}
          <a href={first.url} target="_blank" rel="noopener" className="job-link">
            {job.title}
            <span className="visually-hidden"> (mở {linkName(first)} trong thẻ mới)</span>
          </a>
          {main.match === 'related' && <span className="tag">Liên quan</span>}
          {job.remote && job.locations.length > 0 && <span className="tag">Làm từ xa</span>}
          {closed && <span className="tag is-warn">{job.expiresAt && job.expiresAt < today ? 'Đã hết hạn' : 'Có thể đã đóng'}</span>}
          {applied && (
            <span className="tag is-done">
              <CircleCheck size={14} aria-hidden="true" />
              Đã ứng tuyển {formatDate(vnToday(Date.parse(applied.at)))}
            </span>
          )}
        </h3>
        {job.company && <p className="job-company">{job.company}</p>}
      </div>

      <div className="job-side">
        <Salary salary={job.salary} />
        <Place job={job} />
      </div>

      {facts.length > 0 && <p className="job-facts">{facts.join(' · ')}</p>}

      <div className="job-foot">
        <p className="job-meta">
          <span title={job.postedAt ? undefined : 'Tin gốc không ghi ngày đăng'}>
            {job.postedAt ? formatPosted(job.postedAt, today) : formatFirstSeen(postedOn(job), today)}
          </span>
          {deadline && <span className={deadline.urgent ? 'is-urgent' : undefined}>{deadline.text}</span>}
          <span>
            {linkName(first)}
            <ArrowUpRight size={14} aria-hidden="true" />
          </span>
          {moreLinks.map((link) => (
            <a key={link.url} href={link.url} target="_blank" rel="noopener">
              {linkName(link)}
              <ArrowUpRight size={14} aria-hidden="true" />
              <span className="visually-hidden"> (mở trong thẻ mới)</span>
            </a>
          ))}
        </p>
        <div className="job-actions">
          <Action name="saved" job={job} on={saved} label="Lưu việc này" activeLabel="Bỏ lưu" Icon={Bookmark} />
          <Action name="applied" job={job} on={Boolean(applied)} label="Đánh dấu đã ứng tuyển" activeLabel="Bỏ đánh dấu ứng tuyển" Icon={CircleCheck} />
          <Action name="hidden" job={job} on={hidden} label="Ẩn việc này" activeLabel="Hiện lại" Icon={hidden ? Eye : EyeOff} />
        </div>
      </div>
    </article>
  );
}
