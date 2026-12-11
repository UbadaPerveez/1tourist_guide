import { mkdirSync, writeFileSync } from 'node:fs';

// Shared CSV generation helpers for destination exports.
// Compact record shape used by data files:
// { state, n(name), d(district), r(region), desc, img, tags[], tier, pop, q, sus,
//   mcp[12], best[], lat, lng, cost, alts[[name, reason]] }

const HEADERS = [
  'name', 'district', 'region', 'description', 'image_url', 'experience_tags',
  'cost_tier', 'popularity_score', 'quality_score', 'sustainability_score',
  'monthly_crowd_pressure', 'best_months', 'latitude', 'longitude',
  'estimated_daily_cost', 'nearby_alternatives',
];

function csvEscape(value) {
  const s = String(value);
  return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}

function jsonCell(value) {
  return csvEscape(JSON.stringify(value));
}

function expand(rec) {
  return {
    name: rec.n,
    district: rec.d,
    region: rec.r,
    description: rec.desc,
    image_url: rec.img,
    experience_tags: rec.tags,
    cost_tier: rec.tier,
    popularity_score: rec.pop,
    quality_score: rec.q,
    sustainability_score: rec.sus,
    monthly_crowd_pressure: Object.fromEntries(rec.mcp.map((v, i) => [String(i + 1), v])),
    best_months: rec.best.map(String),
    latitude: rec.lat,
    longitude: rec.lng,
    estimated_daily_cost: rec.cost,
    nearby_alternatives: rec.alts.map(([name, reason]) => ({ name, reason })),
  };
}

export function recordsToCsv(records) {
  const rows = records.map((rec) => {
    const d = expand(rec);
    return HEADERS.map((h) => {
      const v = d[h];
      if (Array.isArray(v) || (v && typeof v === 'object')) return jsonCell(v);
      return csvEscape(v);
    }).join(',');
  });
  return [HEADERS.join(','), ...rows].join('\n') + '\n';
}

function slugify(s) {
  return s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}

export function writeStateCsvs(allRecords, outDir) {
  mkdirSync(outDir, { recursive: true });
  const byState = new Map();
  for (const rec of allRecords) {
    if (!byState.has(rec.state)) byState.set(rec.state, []);
    byState.get(rec.state).push(rec);
  }
  const written = [];
  for (const [state, recs] of byState) {
    const file = `${outDir}/${slugify(state)}.csv`;
    writeFileSync(file, recordsToCsv(recs));
    written.push(`${file} (${recs.length} records)`);
  }
  return written.sort();
}
