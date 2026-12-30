/**
 * Các nguồn hiện ra với người xem. Trang có tin đi qua một nguồn khác, như TopCV qua Google Jobs, được khai
 * báo trong mục sites của nguồn đó và cũng hiện thành một nguồn riêng. Những trang còn lại gộp chung (rest).
 */
export function listSources(sources) {
  return sources.flatMap(({ sites = [], ...source }) => [
    ...sites.map((site) => ({ ...site, through: source.id, enabled: source.enabled && site.enabled })),
    sites.length ? { ...source, name: `Trang khác (${source.name})`, rest: true } : source,
  ]);
}

const hostOf = (url) => new URL(url).hostname;

/** Trả về hàm tìm xem một địa chỉ thuộc nguồn nào. "https://jobs.vn.indeed.com/1" thuộc Indeed. */
export function createSiteFinder(sources) {
  const sites = listSources(sources).map((site) => ({ site, domain: hostOf(site.homepage).replace(/^(www|vn)\./, '') }));
  return (url) => {
    const host = hostOf(url);
    return sites.find(({ domain }) => host === domain || host.endsWith(`.${domain}`))?.site ?? null;
  };
}
