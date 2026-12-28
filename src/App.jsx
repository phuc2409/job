import { WifiOff } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { config } from '../config/index.js';
import { vnToday } from '../shared/format.js';
import { jobsHeading, pageMeta, parsePath, readFilters } from '../shared/routes.js';
import { Footer } from './components/Footer.jsx';
import { Header, TabBar } from './components/Header.jsx';
import { Toaster } from './components/Toaster.jsx';
import { useNow, useOnline } from './lib/browser.js';
import { AppContext } from './lib/context.js';
import { useUrl } from './lib/router.jsx';
import { AboutPage } from './pages/AboutPage.jsx';
import { JobsPage } from './pages/JobsPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';
import { SavedPage } from './pages/SavedPage.jsx';
import { StatsPage } from './pages/StatsPage.jsx';

const pages = { jobs: JobsPage, saved: SavedPage, stats: StatsPage, about: AboutPage, 'not-found': NotFoundPage };

function documentTitle(url, page) {
  if (page === 'jobs') return `${jobsHeading(readFilters(url, config), config)} | ${config.site.name}`;
  return pageMeta(url, { config }).title;
}

/** boot: dữ liệu dựng sẵn của trang này, xem scripts/build.js. */
export function App({ boot }) {
  const url = useUrl(boot.url);
  const now = useNow(boot.now);
  const online = useOnline();
  const main = useRef(null);
  const { page } = parsePath(url.split('?')[0], config);
  const previousPage = useRef(page);
  const Page = pages[page];

  useEffect(() => {
    document.title = documentTitle(url, page);
  }, [url, page]);

  // Chuyển trang mà không tải lại thì đưa tiêu điểm về nội dung mới, để trình đọc màn hình biết.
  useEffect(() => {
    if (previousPage.current === page) return;
    previousPage.current = page;
    main.current.focus({ preventScroll: true });
  }, [page]);

  const context = useMemo(() => ({ boot, now, today: vnToday(now) }), [boot, now]);
  return (
    <AppContext value={context}>
      <a className="skip" href="#noi-dung">
        Tới nội dung chính
      </a>
      <Header page={page} />
      {!online && (
        <p className="offline" role="status">
          <WifiOff size={16} aria-hidden="true" />
          Bạn đang mất mạng. Trang hiện dữ liệu của lần mở gần nhất.
        </p>
      )}
      <main id="noi-dung" ref={main} tabIndex={-1}>
        <Page url={url} />
      </main>
      <Footer />
      <TabBar page={page} />
      <Toaster />
    </AppContext>
  );
}
