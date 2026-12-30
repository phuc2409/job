import { createHash } from 'node:crypto';
import { readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { config } from '../config/index.js';
import { root, writeText } from '../pipeline/files.js';
import { publish } from '../pipeline/publish.js';
import { buildView } from '../shared/filters.js';
import { vnToday } from '../shared/format.js';
import { allPaths, pageMeta, parsePath, readFilters } from '../shared/routes.js';
import { basePath, siteUrl } from './site-url.js';

/**
 * Xuất bản trang ra thư mục dist/: dựng dữ liệu từ kho tin, đóng gói giao diện, rồi dựng sẵn HTML cho
 * từng trang để mở nhanh và để máy tìm kiếm đọc được nội dung.
 */

const { site } = config;
const out = join(root, 'dist');
const serverOut = join(root, 'node_modules', '.cache', 'ben-viec-server');
const THEME_COLOR = '#0a5560';

const { jobs, stats } = await publish();

await Promise.all([
  build({ root, logLevel: 'warn', build: { outDir: out, emptyOutDir: true } }),
  build({
    root,
    logLevel: 'warn',
    build: { outDir: serverOut, emptyOutDir: true, ssr: 'src/entry-server.jsx', copyPublicDir: false, manifest: false },
  }),
]);

const { render } = await import(pathToFileURL(join(serverOut, 'entry-server.js')).href);
const template = await readFile(join(out, 'index.html'), 'utf8');
const bundle = Object.values(JSON.parse(await readFile(join(out, '.vite', 'manifest.json'), 'utf8')));
await rm(join(out, '.vite'), { recursive: true });

const assets = [...new Set(bundle.flatMap((entry) => [entry.file, ...(entry.css ?? []), ...(entry.assets ?? [])]))];
// Hai bộ chữ mà trang nào cũng cần. Các bộ còn lại chỉ tải khi gặp ký tự lạ.
const fonts = assets.filter((file) => /archivo-(latin|vietnamese)-wght/.test(file));

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** JSON nằm trong thẻ script: không để "</script>" trong tên việc cắt ngang trang. */
const embedJson = (value) => JSON.stringify(value).replace(/</g, '\\u003c');

const now = Date.parse(jobs.generatedAt) || Date.now();
const context = { config, today: vnToday(now) };
// Mô tả trang chỉ kể tên những nguồn đang thật sự có tin.
const namedSources = jobs.sources.filter((source) => source.jobs && !source.rest);

function bootFor(path) {
  const { page } = parsePath(path, config);
  const boot = { url: path, now, generatedAt: jobs.generatedAt, sources: jobs.sources, view: null, stats: null };
  if (page === 'stats') boot.stats = stats;
  if (page === 'jobs') {
    const view = buildView(jobs.jobs, readFilters(path, config), context);
    boot.view = { ...view, jobs: view.jobs.slice(0, site.pageSize) };
  }
  return boot;
}

function breadcrumb(path, title) {
  const item = (position, name, url) => ({ '@type': 'ListItem', position, name, item: siteUrl + url });
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [item(1, site.name, '/'), item(2, title.replace(` | ${site.name}`, ''), path)],
  };
}

function headFor(path, meta) {
  const { page } = parsePath(path, config);
  const tags = [
    `<title>${escapeHtml(meta.title)}</title>`,
    meta.description && `<meta name="description" content="${escapeHtml(meta.description)}" />`,
    meta.noindex && '<meta name="robots" content="noindex" />',
    `<link rel="manifest" href="${basePath}manifest.webmanifest" />`,
    ...fonts.map((file) => `<link rel="preload" as="font" type="font/woff2" crossorigin href="${basePath}${file}" />`),
    page === 'jobs' && `<link rel="preload" as="fetch" crossorigin href="${basePath}data/jobs.json" />`,
    '<meta property="og:type" content="website" />',
    '<meta property="og:locale" content="vi_VN" />',
    `<meta property="og:site_name" content="${escapeHtml(site.name)}" />`,
    `<meta property="og:title" content="${escapeHtml(meta.title)}" />`,
    meta.description && `<meta property="og:description" content="${escapeHtml(meta.description)}" />`,
  ];
  if (siteUrl && page !== 'not-found') {
    tags.push(
      `<link rel="canonical" href="${siteUrl}${path}" />`,
      `<meta property="og:url" content="${siteUrl}${path}" />`,
      `<meta property="og:image" content="${siteUrl}/icons/og.png" />`,
      '<meta property="og:image:width" content="1200" />',
      '<meta property="og:image:height" content="630" />',
      '<meta name="twitter:card" content="summary_large_image" />',
      path !== '/' && `<script type="application/ld+json">${embedJson(breadcrumb(path, meta.title))}</script>`,
    );
  }
  return tags.filter(Boolean).join('\n    ');
}

function pageHtml(path) {
  const boot = bootFor(path);
  const meta = pageMeta(path, { config, sources: namedSources, total: boot.view?.total, generatedAt: jobs.generatedAt });
  const parts = {
    head: headFor(path, meta),
    app: render(boot),
    boot: `<script type="application/json" id="boot">${embedJson(boot)}</script>`,
  };
  const html = template
    .replace(/<!--head-->[\s\S]*<!--\/head-->/, () => parts.head)
    .replace('<!--app-->', () => parts.app)
    .replace('<!--boot-->', () => parts.boot);
  return { html, meta };
}

const pages = allPaths(config).map((path) => ({ path, ...pageHtml(path) }));
await Promise.all([
  ...pages.map(({ path, html }) => writeText(join(out, path, 'index.html'), html)),
  writeText(join(out, '404.html'), pageHtml('/404.html').html),
]);

const icon = (file, size, purpose) => ({ src: `icons/${file}`, sizes: `${size}x${size}`, type: 'image/png', purpose });
const manifest = {
  id: './',
  name: site.name,
  short_name: site.name,
  description: site.tagline,
  lang: 'vi',
  start_url: './',
  scope: './',
  display: 'standalone',
  background_color: THEME_COLOR,
  theme_color: THEME_COLOR,
  icons: [icon('icon-192.png', 192, 'any'), icon('icon-512.png', 512, 'any'), icon('maskable-512.png', 512, 'maskable')],
  shortcuts: [
    { name: 'Đã lưu', url: './da-luu/' },
    { name: 'Thống kê', url: './thong-ke/' },
  ],
};

const worker = await readFile(join(root, 'src', 'service-worker.js'), 'utf8');
const offline = ['', 'da-luu/', 'thong-ke/', 'gioi-thieu/', 'data/jobs.json', 'data/stats.json', 'icons/icon.svg'];
const files = [...offline, ...assets.filter((file) => /\.(js|css)$/.test(file)), ...fonts].map((file) => basePath + file);
// Mã phiên bản chỉ đổi khi giao diện đổi, không đổi theo mỗi lần cập nhật tin.
const version = createHash('sha256').update(worker + files.join()).digest('hex').slice(0, 10);

const extras = [
  writeText(join(out, 'manifest.webmanifest'), JSON.stringify(manifest, null, 2)),
  writeText(join(out, 'sw.js'), worker.replace('__VERSION__', version).replace("['__FILES__']", () => JSON.stringify(files))),
  writeText(join(out, 'robots.txt'), `User-agent: *\nAllow: /\n${siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ''}`),
];
if (siteUrl) {
  const urls = pages
    .filter(({ meta }) => !meta.noindex)
    .map(({ path }) => `  <url><loc>${siteUrl}${path}</loc><lastmod>${new Date(now).toISOString()}</lastmod></url>`);
  extras.push(
    writeText(
      join(out, 'sitemap.xml'),
      `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`,
    ),
  );
}
await Promise.all(extras);

console.log(`Đã xuất ${pages.length} trang, ${jobs.jobs.length} việc ra thư mục dist/.`);
if (!siteUrl) console.log('Chưa có địa chỉ trang (SITE_URL hoặc config/site.js) nên bỏ qua sitemap và link chính thức.');
