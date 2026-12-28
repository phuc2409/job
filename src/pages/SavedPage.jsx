import { useEffect, useState } from 'react';
import { JobCard } from '../components/JobCard.jsx';
import { useApp } from '../lib/context.js';
import { EMPTY, jobsFile } from '../lib/data.js';
import { Link } from '../lib/router.jsx';
import { useShelf } from '../lib/shelf.js';
import { useStore } from '../lib/store.js';

const tabs = [
  { id: 'saved', label: 'Đã lưu', empty: 'Bấm biểu tượng dấu trang trên một việc để lưu lại và xem ở đây.' },
  { id: 'applied', label: 'Đã ứng tuyển', empty: 'Đánh dấu việc đã nộp hồ sơ để không nộp trùng và dễ theo dõi.' },
  { id: 'hidden', label: 'Đã ẩn', empty: 'Việc bạn ẩn khỏi danh sách nằm ở đây, có thể hiện lại bất cứ lúc nào.' },
];

export function SavedPage() {
  const { today } = useApp();
  const shelf = useShelf();
  const { data } = useStore(jobsFile.store, EMPTY);
  const [tab, setTab] = useState('saved');
  useEffect(() => {
    jobsFile.load();
  }, []);

  const { empty } = tabs.find((item) => item.id === tab);
  const items = shelf[tab].map(({ job }) => {
    // Tin còn đang tuyển thì hiện bản mới nhất, không thì hiện bản đã chép lúc lưu.
    const live = data?.jobs.find((candidate) => candidate.keys.some((key) => job.keys.includes(key)));
    return { job: live ?? job, closed: Boolean(data) && !live };
  });

  return (
    <div className="wrap page is-narrow">
      <h1>Việc của bạn</h1>
      <p className="lead">Danh sách chỉ nằm trong trình duyệt này, không gửi đi đâu. Xoá dữ liệu trình duyệt thì danh sách cũng mất.</p>
      <div className="segments" role="group" aria-label="Chọn danh sách">
        {tabs.map(({ id, label }) => (
          <button key={id} type="button" aria-pressed={tab === id} onClick={() => setTab(id)}>
            {label}
            <span className="count">{shelf[id].length}</span>
          </button>
        ))}
      </div>
      {items.length ? (
        <ul className="jobs">
          {items.map(({ job, closed }) => (
            <li key={job.id}>
              <JobCard job={job} today={today} closed={closed} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="empty">
          <p>{empty}</p>
          <Link to="/" className="button">
            Xem danh sách việc
          </Link>
        </div>
      )}
    </div>
  );
}
