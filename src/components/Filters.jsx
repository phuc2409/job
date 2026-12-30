import { ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { useEffect, useId, useRef, useState } from 'react';
import { config } from '../../config/index.js';
import { countActive, daysOptions, defaultFilters, experienceOptions, salaryOptions } from '../../shared/filters.js';
import { listSources } from '../../shared/sources.js';
import { useSources } from '../lib/data.js';

const { categories } = config;

const cleared = {
  related: false, remote: false, salary: '', experience: [], days: 0, sources: [],
};

export function Select({ label, value, options, onChange, inline = false }) {
  const id = useId();
  return (
    <div className={inline ? 'field is-inline' : 'field'}>
      <label htmlFor={id}>{label}</label>
      <span className="select">
        <select id={id} value={value} onChange={(event) => onChange(options.find((option) => String(option.value) === event.target.value).value)}>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown size={18} aria-hidden="true" />
      </span>
    </div>
  );
}

function Switch({ label, hint, count, checked, onChange }) {
  const id = useId();
  return (
    <label className="switch">
      <input type="checkbox" role="switch" checked={checked} aria-describedby={id} onChange={(event) => onChange(event.target.checked)} />
      <span className="switch-text">
        <span className="switch-label">
          {label} <span className="count">+{count}</span>
        </span>
        <span className="hint" id={id}>
          {hint}
        </span>
      </span>
      <span className="switch-track" aria-hidden="true" />
    </label>
  );
}

function CheckList({ legend, options, selected, counts, onChange }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map(({ value, label }) => (
        <label key={value} className="check">
          <input
            type="checkbox"
            checked={selected.includes(value)}
            onChange={(event) => onChange(event.target.checked ? [...selected, value] : selected.filter((item) => item !== value))}
          />
          <span>{label}</span>
          <span className="count">{counts[value]}</span>
        </label>
      ))}
    </fieldset>
  );
}

function relatedHint(selected) {
  const chosen = categories.filter((category) => !selected.length || selected.includes(category.id));
  const examples = chosen.flatMap((category) => (category.keywords.related ?? []).slice(0, chosen.length > 2 ? 1 : 2));
  return examples.length ? `Ví dụ: ${examples.slice(0, 4).join(', ')}` : 'Nghề gần với mảng đang xem';
}

export function FilterFields({ filters, counts, onChange }) {
  // Nguồn chưa có tin nào thì bấm vào cũng không ra gì, nên không liệt kê.
  const sources = useSources().filter((source) => source.jobs !== 0 || filters.sources.includes(source.id));
  return (
    <div className="filters">
      <div className="filter-group">
        <Switch
          label="Việc liên quan"
          hint={relatedHint(filters.categories)}
          count={counts.related}
          checked={filters.related}
          onChange={(related) => onChange({ related })}
        />
        <Switch
          label="Làm từ xa"
          hint="Gồm cả việc ở nơi khác nhưng cho làm từ xa"
          count={counts.remote}
          checked={filters.remote}
          onChange={(remote) => onChange({ remote })}
        />
      </div>
      <Select label="Mức lương" value={filters.salary} options={salaryOptions} onChange={(salary) => onChange({ salary })} />
      <Select label="Ngày đăng" value={filters.days} options={daysOptions} onChange={(days) => onChange({ days })} />
      <CheckList
        legend="Kinh nghiệm"
        options={experienceOptions}
        selected={filters.experience}
        counts={counts.experience}
        onChange={(experience) => onChange({ experience })}
      />
      {sources.length > 1 && (
        <CheckList
          legend="Nguồn tin"
          options={sources.map((source) => ({ value: source.id, label: source.name }))}
          selected={filters.sources}
          counts={counts.sources}
          onChange={(ids) => onChange({ sources: ids })}
        />
      )}
    </div>
  );
}

/** Bộ lọc trượt lên từ cạnh dưới, dùng trên điện thoại và máy tính bảng. */
export function FilterSheet({ total, ...props }) {
  const [open, setOpen] = useState(false);
  const dialog = useRef(null);
  const active = countActive(props.filters);

  useEffect(() => {
    if (!open) return undefined;
    dialog.current.showModal();
    document.documentElement.classList.add('is-locked');
    return () => document.documentElement.classList.remove('is-locked');
  }, [open]);

  const close = () => dialog.current.close();
  return (
    <>
      <button type="button" className="button filter-open" onClick={() => setOpen(true)}>
        <SlidersHorizontal size={18} aria-hidden="true" />
        Bộ lọc
        {active > 0 && (
          <span className="badge">
            {active}
            <span className="visually-hidden"> điều kiện đang bật</span>
          </span>
        )}
      </button>
      {open && (
        <dialog
          ref={dialog}
          className="sheet"
          aria-labelledby="sheet-title"
          onClose={() => setOpen(false)}
          onClick={(event) => event.target === dialog.current && close()}
        >
          <div className="sheet-head">
            <h2 id="sheet-title">Bộ lọc</h2>
            <button type="button" className="icon-button" aria-label="Đóng bộ lọc" onClick={close}>
              <X size={20} aria-hidden="true" />
            </button>
          </div>
          <div className="sheet-body">
            <FilterFields {...props} />
          </div>
          <div className="sheet-foot">
            <button type="button" className="button" disabled={!active} onClick={() => props.onChange(cleared)}>
              Xoá bộ lọc
            </button>
            <button type="button" className="button is-primary" onClick={close}>
              Xem {total} việc
            </button>
          </div>
        </dialog>
      )}
    </>
  );
}

/** Các điều kiện đang bật, bấm vào để bỏ từng cái. */
export function ActiveFilters({ filters, onChange }) {
  const labelOf = (options, value) => options.find((option) => option.value === value).label;
  const without = (list, value) => list.filter((item) => item !== value);
  const items = [
    filters.related && { label: 'Việc liên quan', change: { related: false } },
    filters.remote && { label: 'Làm từ xa', change: { remote: false } },
    filters.salary && { label: labelOf(salaryOptions, filters.salary), change: { salary: '' } },
    filters.days > 0 && { label: labelOf(daysOptions, filters.days), change: { days: 0 } },
    ...filters.experience.map((value) => ({
      label: value === 'none' ? 'Không ghi kinh nghiệm' : `${labelOf(experienceOptions, value)} kinh nghiệm`,
      change: { experience: without(filters.experience, value) },
    })),
    ...listSources(config.sources)
      .filter((source) => filters.sources.includes(source.id))
      .map((source) => ({ label: source.name, change: { sources: without(filters.sources, source.id) } })),
  ].filter(Boolean);
  if (!items.length) return null;

  return (
    <ul className="active-filters" aria-label="Điều kiện đang bật">
      {items.map(({ label, change }) => (
        <li key={label}>
          <button type="button" className="tag-button" onClick={() => onChange(change)}>
            {label}
            <X size={14} aria-hidden="true" />
            <span className="visually-hidden">, bỏ điều kiện này</span>
          </button>
        </li>
      ))}
      <li>
        <button type="button" className="text-button" onClick={() => onChange({ ...cleared, q: defaultFilters.q })}>
          Xoá tất cả
        </button>
      </li>
    </ul>
  );
}
