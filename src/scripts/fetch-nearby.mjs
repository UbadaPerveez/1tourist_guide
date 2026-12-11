// scripts/fetch-nearby.mjs
//
// One-time script: for every destination that has coordinates, find nearby
// hotels and restaurants on OpenStreetMap (Overpass API) and save them into
// the `nearby_recommendations` table.
//
// Needs Node 18+ (built-in fetch). No npm packages required.
//
// Preview only (writes nothing):   node scripts/fetch-nearby.mjs --dry
// Real run:                        node scripts/fetch-nearby.mjs
//
// Credentials are read from environment variables. Either naming works:
//   SUPABASE_URL  or  VITE_SUPABASE_URL
//   SUPABASE_ANON_KEY  or  VITE_SUPABASE_ANON_KEY
// With Node 20.6+ you can load your .env file directly:
//   node --env-file=.env scripts/fetch-nearby.mjs --dry

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const RADIUS_M = 10000;        // search radius around each destination
const PER_CATEGORY = 5;        // keep the nearest N hotels and N restaurants
const PAUSE_MS = 5000;         // pause between destinations (be polite to Overpass)
const OVERPASS_URL = 'https://overpass-api.de/api/interpreter';
const DRY = process.argv.includes('--dry');

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    'Missing Supabase credentials. Set SUPABASE_URL / SUPABASE_ANON_KEY ' +
      '(or VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).'
  );
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const sbHeaders = {
  apikey: SUPABASE_KEY,
  Authorization: `Bearer ${SUPABASE_KEY}`,
  'Content-Type': 'application/json',
};

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371;
  const rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1);
  const dLon = rad(lon2 - lon1);
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

async function fetchDestinations() {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/destinations?select=id,name,latitude,longitude&order=name`,
    { headers: sbHeaders }
  );
  if (!res.ok) throw new Error(`Reading destinations failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function fetchExisting(destinationId) {
  const res = await fetch(
    `${SUPABASE_URL}/rest/v1/nearby_recommendations?select=category,name&destination_id=eq.${destinationId}`,
    { headers: sbHeaders }
  );
  if (!res.ok) throw new Error(`Reading existing rows failed: ${res.status} ${await res.text()}`);
  const rows = await res.json();
  return new Set(rows.map((r) => `${r.category}|${r.name.toLowerCase()}`));
}

async function queryOverpass(lat, lon) {
  const query = `
[out:json][timeout:60];
(
  nwr(around:${RADIUS_M},${lat},${lon})["tourism"~"^(hotel|guest_house|hostel|resort|motel|apartment)$"]["name"];
  nwr(around:${RADIUS_M},${lat},${lon})["amenity"="restaurant"]["name"];
);
out center tags;`;

  for (let attempt = 1; attempt <= 4; attempt++) {
    const res = await fetch(OVERPASS_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'User-Agent': 'hidden-gems-karnataka-student-project/1.0',
      },
      body: 'data=' + encodeURIComponent(query),
    });
    if (res.ok) return (await res.json()).elements || [];
    if ([429, 502, 503, 504].includes(res.status) && attempt < 4) {
      console.log(`   Overpass busy (${res.status}), retrying in ${attempt * 15}s...`);
      await sleep(attempt * 15000);
      continue;
    }
    throw new Error(`Overpass failed: ${res.status}`);
  }
  return [];
}

function buildTags(category, t) {
  const parts = [];
  if (category === 'restaurant') {
    if (t.cuisine) parts.push(t.cuisine.split(';').map((s) => s.trim().replace(/_/g, ' ')).join(', '));
  } else {
    if (t.tourism) parts.push(t.tourism.replace(/_/g, ' '));
    if (t.stars) parts.push(`${t.stars} star`);
    if (t.brand) parts.push(t.brand);
  }
  return parts.length ? parts.join(' · ') : null;
}

function buildRows(destination, elements) {
  const seen = new Set();
  const all = [];

  for (const el of elements) {
    const t = el.tags || {};
    const lat = el.lat ?? el.center?.lat;
    const lon = el.lon ?? el.center?.lon;
    if (!t.name || lat == null || lon == null) continue;

    const category = t.amenity === 'restaurant' ? 'restaurant' : 'hotel';
    const key = `${category}|${t.name.toLowerCase()}`;
    if (seen.has(key)) continue;
    seen.add(key);

    all.push({
      destination_id: destination.id,
      category,
      name: t.name,
      tags: buildTags(category, t),
      latitude: lat,
      longitude: lon,
      distance_km: Math.round(haversineKm(destination.latitude, destination.longitude, lat, lon) * 10) / 10,
      maps_url: `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(t.name)}%20${lat},${lon}`,
    });
  }

  const nearest = (cat) =>
    all
      .filter((r) => r.category === cat)
      .sort((a, b) => a.distance_km - b.distance_km)
      .slice(0, PER_CATEGORY);

  return [...nearest('hotel'), ...nearest('restaurant')];
}

async function insertRows(rows) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/nearby_recommendations`, {
    method: 'POST',
    headers: { ...sbHeaders, Prefer: 'return=minimal' },
    body: JSON.stringify(rows),
  });
  if (!res.ok) throw new Error(`Insert failed: ${res.status} ${await res.text()}`);
}

async function main() {
  console.log(DRY ? 'DRY RUN: nothing will be saved.\n' : 'LIVE RUN: rows will be saved.\n');

  const destinations = await fetchDestinations();
  console.log(`Found ${destinations.length} destinations.\n`);

  let totalNew = 0;
  const thin = [];

  for (let i = 0; i < destinations.length; i++) {
    const d = destinations[i];
    if (d.latitude == null || d.longitude == null) {
      console.log(`[${i + 1}/${destinations.length}] ${d.name}: no coordinates, skipped`);
      continue;
    }

    try {
      const elements = await queryOverpass(d.latitude, d.longitude);
      const rows = buildRows(d, elements);
      const existing = await fetchExisting(d.id);
      const fresh = rows.filter((r) => !existing.has(`${r.category}|${r.name.toLowerCase()}`));

      const hotels = fresh.filter((r) => r.category === 'hotel').length;
      const restaurants = fresh.filter((r) => r.category === 'restaurant').length;
      console.log(
        `[${i + 1}/${destinations.length}] ${d.name}: ${hotels} hotels, ${restaurants} restaurants` +
          (fresh.length < rows.length ? ` (${rows.length - fresh.length} already saved)` : '')
      );
      if (hotels < 2 || restaurants < 2) thin.push(d.name);

      if (DRY) {
        fresh.forEach((r) => console.log(`      ${r.category.padEnd(10)} ${r.distance_km} km  ${r.name}${r.tags ? '  [' + r.tags + ']' : ''}`));
      } else if (fresh.length) {
        await insertRows(fresh);
      }
      totalNew += fresh.length;
    } catch (err) {
      console.error(`[${i + 1}/${destinations.length}] ${d.name}: ERROR ${err.message}`);
    }

    if (i < destinations.length - 1) await sleep(PAUSE_MS);
  }

  console.log(`\nDone. ${DRY ? 'Would save' : 'Saved'} ${totalNew} new rows.`);
  if (thin.length) {
    console.log(`Thin results (fewer than 2 hotels or restaurants): ${thin.join(', ')}`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});