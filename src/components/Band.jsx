import { Check, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { config } from '../../config/index.js';
import { jobsHeading } from '../../shared/routes.js';
import { categoryIcons } from '../lib/icons.js';
import { useReveal } from '../lib/reveal.js';
import { Scene } from './Scene.jsx';

const { categories, locations } = config;

/** Giữ nguyên cụm tên riêng khi xuống dòng, để "Hải Dương" không bị cắt làm đôi. */
const keepNames = (text) => locations.reduce((result, { name }) => result.replaceAll(name, name.replaceAll(' ', '\u00a0')), text);

const toggleId = (selected, id) => (selected.includes(id) ? selected.filter((item) => item !== id) : [...selected, id]);

function SearchBox({ value, onChange }) {
  const [text, setText] = useState(value);
  const applied = useRef(value);
  const input = useRef(null);

  // Từ khoá đổi từ nơi khác, ví dụ bấm nút quay lại.
  useEffect(() => {
    if (value === applied.current) return;
    applied.current = value;
    setText(value);
  }, [value]);

  // Chờ người dùng ngừng gõ một chút rồi mới lọc.
  useEffect(() => {
    if (text === applied.current) return undefined;
    const timer = setTimeout(() => {
      applied.current = text;
      onChange(text);
    }, 180);
    return () => clearTimeout(timer);
  }, [text, onChange]);

  return (
    <form
      className="search"
      role="search"
      onSubmit={(event) => {
        event.preventDefault();
        input.current.blur();
      }}
    >
      <Search className="search-icon" size={20} aria-hidden="true" />
      <input
        ref={input}
        type="search"
        enterKeyHint="search"
        autoComplete="off"
        maxLength={80}
        aria-label="Tìm theo tên việc, công ty hoặc kỹ năng"
        placeholder="Tên việc, công ty, kỹ năng"
        value={text}
        onChange={(event) => setText(event.target.value)}
      />
      {text && (
        <button
          type="button"
          className="icon-button"
          aria-label="Xoá từ khoá"
          onClick={() => {
            setText('');
            input.current.focus();
          }}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
    </form>
  );
}

function CategoryChips({ selected, counts, onChange }) {
  const row = useReveal(selected);
  return (
    <div ref={row} className="chips" role="group" aria-label="Mảng việc làm">
      <button type="button" className="chip" aria-pressed={!selected.length} onClick={() => onChange([])}>
        Tất cả
      </button>
      {categories.map(({ id, shortName, icon }) => {
        const Icon = categoryIcons[icon];
        const on = selected.includes(id);
        return (
          <button key={id} type="button" className="chip" aria-pressed={on} onClick={() => onChange(toggleId(selected, id))}>
            {on ? <Check size={17} aria-hidden="true" /> : <Icon size={17} aria-hidden="true" />}
            {shortName}
            <span className="chip-count">
              {counts[id]}
              <span className="visually-hidden"> việc</span>
            </span>
          </button>
        );
      })}
    </div>
  );
}

/** Các địa điểm nằm trên một tuyến đường, bấm vào bến nào thì chỉ xem việc ở bến đó. */
function RouteStops({ selected, counts, onChange }) {
  const row = useReveal(selected);
  return (
    <div ref={row} className="route" role="group" aria-label="Nơi làm việc">
      <ul className="stops">
        {locations.map(({ id, name }) => {
          const pressed = selected.includes(id);
          const lit = pressed || !selected.length;
          return (
            <li key={id}>
              <button type="button" className={lit ? 'stop is-lit' : 'stop'} aria-pressed={pressed} onClick={() => onChange(toggleId(selected, id))}>
                <Scene id={id} />
                <span className="stop-track">
                  <span className="stop-dot">{pressed && <Check size={14} strokeWidth={3.2} aria-hidden="true" />}</span>
                </span>
                <span className="stop-name">{name}</span>
                <span className="stop-count">{counts[id]} việc</span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function Band({ filters, counts, onChange, onSearch }) {
  return (
    <section className="band" aria-label="Tìm việc">
      <div className="wrap band-grid">
        <div className="band-main">
          <h1>{keepNames(jobsHeading(filters, config))}</h1>
          <SearchBox value={filters.q} onChange={onSearch} />
          <CategoryChips selected={filters.categories} counts={counts.categories} onChange={(ids) => onChange({ categories: ids })} />
        </div>
        <RouteStops selected={filters.locations} counts={counts.locations} onChange={(ids) => onChange({ locations: ids })} />
      </div>
    </section>
  );
}
