/** Chiếc cặp đi làm hoá thành con thuyền cập bến. */
export function Logo({ size = 30 }) {
  return (
    <svg className="logo" width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path d="M12 9V7.6A2.6 2.6 0 0 1 14.6 5h2.8A2.6 2.6 0 0 1 20 7.6V9" stroke="currentColor" strokeWidth="2.4" />
      <path d="M3.4 9h25.2a1 1 0 0 1 1 1.2l-1.9 9.1A3.4 3.4 0 0 1 24.4 22H7.6a3.4 3.4 0 0 1-3.3-2.7L2.4 10.2a1 1 0 0 1 1-1.2Z" fill="currentColor" />
      <rect x="13.4" y="13" width="5.2" height="4.4" rx="1.2" className="logo-lock" />
      <path d="M2 27.4c2.4 0 2.4-1.8 4.7-1.8s2.3 1.8 4.6 1.8 2.4-1.8 4.7-1.8 2.4 1.8 4.7 1.8 2.3-1.8 4.6-1.8 2.4 1.8 4.7 1.8" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}
