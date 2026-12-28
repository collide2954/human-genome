const stderr = (message) => process.stderr.write(`${message}\n`);
const warn = (message) => (process.env.GITHUB_ACTIONS ? process.stdout.write(`::warning::${message}\n`) : stderr(message));

export const pickSections = (sections, names) => {
  const unknown = names.filter((name) => !Object.hasOwn(sections, name));
  if (unknown.length) throw new Error(`Unknown section: ${unknown.join(', ')}. The sections are ${Object.keys(sections).join(', ')}.`);
  return names;
};

const MANY = 100;

export const emptied = (before, after, path = '') => {
  if (typeof before === 'number') return before >= MANY && after === 0 ? path : null;
  if (!before || !after || typeof before !== 'object' || typeof after !== 'object') return null;
  if (Object.keys(before).length > 2 && !Object.keys(after).length) return path;
  if (Array.isArray(before)) return null;
  for (const key of Object.keys(before)) {
    const found = emptied(before[key], after[key], path ? `${path}.${key}` : key);
    if (found !== null) return found;
  }
  return null;
};

export const runSections = async (sections, { now = new Date(), previous = {}, only = [], log = stderr, alert = warn } = {}) => {
  const stamp = now.toISOString();
  const out = { generated: stamp, asOf: {}, failed: [] };
  const keep = (key) => {
    out[key] = previous[key];
    out.asOf[key] = previous.asOf?.[key] ?? previous.generated;
  };
  for (const [key, build] of Object.entries(sections)) {
    if (only.length && !only.includes(key)) {
      if (key in previous) keep(key);
      continue;
    }
    log(key);
    try {
      const built = await build();
      const lost = emptied(previous[key], built);
      if (lost !== null) throw new Error(`${[key, lost].filter(Boolean).join('.')} had values last time and is empty now`);
      out[key] = built;
      out.asOf[key] = stamp;
    } catch (error) {
      if (!(key in previous)) throw new Error(`${key}: ${error.message}`, { cause: error });
      keep(key);
      out.failed.push({ section: key, error: error.message });
      alert(`${key} failed and keeps its values from ${out.asOf[key]}. ${error.message}`);
    }
  }
  return out;
};

export const diffCounts = (before, after) => {
  if (!before) return [];
  return Object.keys(after)
    .filter((key) => typeof before[key] === 'number' && before[key] !== after[key])
    .map((key) => ({ key, before: before[key], after: after[key], delta: after[key] - before[key] }))
    .sort((a, b) => Math.abs(b.delta / b.before) - Math.abs(a.delta / a.before));
};
