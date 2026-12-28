import { normalize, phraseFinder, toPhrase } from '../shared/text.js';

/** Xếp tin vào các mảng trong config/categories.js: 'core' là đúng mảng, 'related' là liên quan. */
export function createClassifier(categories) {
  const compiled = categories.map((category) => {
    const words = (key) => (category.titles[key] ?? []).map(toPhrase);
    return {
      id: category.id,
      core: words('core'),
      generic: words('generic'),
      related: words('related'),
      demote: words('demote'),
      exclude: words('exclude'),
      proof: new Map((category.proofSkills ?? []).map((name) => [name, normalize(name)])),
    };
  });

  const skills = new Map();
  for (const category of categories) {
    for (const skill of category.skills ?? []) {
      const name = skill.name ?? skill;
      skills.set(name, [...(skills.get(name) ?? []), ...(skill.aliases ?? [skill]).map(toPhrase)]);
    }
  }

  function matchOne(rule, found, skillNames) {
    const has = (list) => list.some(found);
    if (has(rule.exclude)) return null;
    if (has(rule.core)) return has(rule.demote) ? 'related' : 'core';
    if (has(rule.related)) return 'related';
    const generic = rule.generic.filter(found);
    if (!generic.length) return null;
    // Kỹ năng làm chứng phải khác chính cụm từ đó: tên việc "Java/Kotlin Engineer" thì chữ Kotlin chưa nói thêm được gì.
    const proven = generic.some((phrase) => skillNames.some((name) => rule.proof.has(name) && rule.proof.get(name) !== phrase.plain));
    return proven && !has(rule.demote) ? 'core' : 'related';
  }

  return {
    /** → [{ id: 'android', match: 'core' }] */
    classify(title, skillNames = []) {
      const found = phraseFinder(title);
      return compiled.flatMap((rule) => {
        const match = matchOne(rule, found, skillNames);
        return match ? [{ id: rule.id, match }] : [];
      });
    },
    /** Các kỹ năng có nhắc tới trong tin, theo tên đã khai báo trong cấu hình. */
    findSkills(...texts) {
      const found = phraseFinder(texts.flat().filter(Boolean).join(' . '));
      return [...skills].filter(([, forms]) => forms.some(found)).map(([name]) => name);
    },
  };
}
