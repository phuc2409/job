import { Bookmark, Briefcase, ChartColumn, Info, Moon, Sun } from 'lucide-react';
import { config } from '../../config/index.js';
import { toggleTheme, useTheme } from '../lib/browser.js';
import { Link } from '../lib/router.jsx';
import { useShelf } from '../lib/shelf.js';
import { Logo } from './Logo.jsx';

const links = [
  { to: '/', page: 'jobs', label: 'Việc làm', Icon: Briefcase },
  { to: '/da-luu/', page: 'saved', label: 'Đã lưu', Icon: Bookmark },
  { to: '/thong-ke/', page: 'stats', label: 'Thống kê', Icon: ChartColumn },
  { to: '/gioi-thieu/', page: 'about', label: 'Giới thiệu', Icon: Info },
];

function Links({ page }) {
  const { saved } = useShelf();
  return links.map(({ to, page: target, label, Icon }) => (
    <Link key={to} to={to} aria-current={page === target ? 'page' : undefined}>
      <Icon className="nav-icon" size={22} strokeWidth={1.75} aria-hidden="true" />
      <span>{label}</span>
      {target === 'saved' && saved.length > 0 && (
        <span className="nav-count">
          {saved.length}
          <span className="visually-hidden"> việc</span>
        </span>
      )}
    </Link>
  ));
}

export function Header({ page }) {
  const dark = useTheme() === 'dark';
  const label = dark ? 'Chuyển sang nền sáng' : 'Chuyển sang nền tối';
  return (
    <header className="top">
      <div className="wrap top-row">
        <Link to="/" className="brand">
          <Logo />
          <span>{config.site.name}</span>
        </Link>
        <nav className="top-nav" aria-label="Các trang">
          <Links page={page} />
        </nav>
        <button type="button" className="icon-button on-band" onClick={toggleTheme} aria-label={label} title={label}>
          {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
        </button>
      </div>
    </header>
  );
}

/** Thanh chuyển trang ở cạnh dưới, chỉ hiện trên điện thoại. */
export function TabBar({ page }) {
  return (
    <nav className="tabbar" aria-label="Các trang">
      <Links page={page} />
    </nav>
  );
}
