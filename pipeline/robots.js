/** Đọc robots.txt theo RFC 9309: gộp nhóm trùng tên, luật dài nhất thắng, bằng nhau thì Allow thắng. */

function toPattern(path) {
  const anchored = path.endsWith('$');
  const body = (anchored ? path.slice(0, -1) : path)
    .split('*')
    .map((part) => part.replace(/[.+?^${}()|[\]\\]/g, '\\$&'))
    .join('.*');
  return new RegExp(`^${body}${anchored ? '$' : ''}`);
}

export function parseRobots(text, botName) {
  const groups = [];
  let current = null;
  let readingAgents = false;

  for (const line of String(text).split(/\r?\n/)) {
    const match = line.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!match) continue;
    const key = match[1].toLowerCase();
    const value = match[2];
    if (key === 'user-agent') {
      if (!readingAgents) groups.push((current = { agents: [], rules: [], delay: 0 }));
      current.agents.push(value.toLowerCase());
      readingAgents = true;
      continue;
    }
    readingAgents = false;
    if (!current) continue;
    if (key === 'allow' || key === 'disallow') {
      if (value) current.rules.push({ allow: key === 'allow', length: value.length, pattern: toPattern(value) });
    } else if (key === 'crawl-delay') current.delay = Math.max(current.delay, Number(value) || 0);
  }

  const bot = botName.toLowerCase();
  const own = groups.filter((group) => group.agents.some((agent) => agent !== '*' && bot.includes(agent)));
  const applied = own.length ? own : groups.filter((group) => group.agents.includes('*'));
  const rules = applied.flatMap((group) => group.rules);

  return {
    crawlDelayMs: Math.max(0, ...applied.map((group) => group.delay)) * 1000,
    allows(path) {
      let best = null;
      for (const rule of rules) {
        if (!rule.pattern.test(path)) continue;
        if (!best || rule.length > best.length || (rule.length === best.length && rule.allow)) best = rule;
      }
      return best ? best.allow : true;
    },
  };
}
