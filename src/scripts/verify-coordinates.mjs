// src/scripts/verify-coordinates.mjs
//
// READ-ONLY check: for every destination, look the place up on OpenStreetMap
// (Nominatim) and compare the result with the latitude/longitude stored in
// Supabase. Nothing is written to your database. The result goes into a
// report file, coordinate-check.csv, in the folder you run the script from.
//
// Needs Node 18+ (built-in fetch). No npm packages required.
//
// Run from the project root:
//   node --env-file=.env src/scripts/verify-coordinates.mjs
// Try one state first:
//   node --env-file=.env src/scripts/verify-coordinates.mjs --state="Kerala"
//
// Credentials: SUPABASE_URL / SUPABASE_ANON_KEY, or VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY.

import { writeFileSync } from 'node:fs';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;

const OUT_FILE = 'coordinate-check.csv';
const PAUSE_MS = 1200;   // Nominatim allows about 1 request per second
const OK_KM = 15;        // up to this far apart: fine
const FAR_KM = 60;       // beyond this: very likely a wrong coordinate or a wrong match

const args = process.argv.slice(2);
const argValue = (name) => {
  const a = args.find((x) => x.startsWith(`--${name}=`));
  return a ? a.slice(name.length + 3) : null;
};
const ONLY_STATE = argValue('state');

if (!SUPABASE_URL || !SUPABASE_KEY) {
  console.error(
    'Missing Supabase credentials. Set SUPABASE_URL / SUPABASE_ANON_KEY ' +
      '(or VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY).'
  );
  process.exit(1);
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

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
  let url =
    `${SUPABASE_URL}/rest/v1/destinations` +
    `?select=id,name,district,state,latitude,longitude&order=state,name`;
  if (ONLY_STATE) url += `&state=eq.${encodeURIComponent(ONLY_STATE)}`;
  const res = await fetch(url, {
    headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` },
  });
  if (!res.ok) throw new Error(`Reading destinations failed: ${res.status} ${await res.text()}`);
  return res.json();
}

async function nominatim(q) {
  const url =
    'https://nominatim.openstreetmap.org/search?' +
    new URLSearchParams({ q, format: 'jsonv2', limit: '1', countrycodes: 'in' });

  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': 'hidden-gems-tourist-guide-student-project/1.0',
          'Accept-Language': 'en',
        },
      });
      if (res.status === 429 || res.status >= 500) {
        await sleep(attempt * 5000);
        continue;
      }
      if (!res.ok) throw new Error(`Nominatim ${res.status}`);
      const data = await res.json();
      return data[0] || null;
    } catch (err) {
      if (attempt === 3) throw err;
      await sleep(attempt * 3000);
    }
  }
  return null;
}

// Several ways of asking, from most to least specific.
function queriesFor(d) {
  const clean = d.name.replace(/\s*\([^)]*\)/g, '').trim();
  const first = clean.split(/\s*&\s*/)[0].trim();
  // Last resort: drop generic words ("Valley", "Temple", "Lake"...) that OpenStreetMap
  // often does not have in the place's name, e.g. "Yumthang Valley" -> "Yumthang".
  const stripped = first
    .replace(
      /\b(valley|lakes?|falls|temples?|ruins|university|sanctuary|safari|plateau|backwaters|region|national park|tiger reserve|gangetic|dolphin|lion|hills?)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
  const list = [
    `${d.name}, ${d.district}, ${d.state}`,
    `${clean}, ${d.state}`,
    `${first}, ${d.district}, ${d.state}`,
    `${first}, ${d.state}`,
  ];
  if (stripped && stripped !== first) {
    list.push(`${stripped}, ${d.district}, ${d.state}`, `${stripped}, ${d.state}`);
  }
  return [...new Set(list)];
}

const mapLink = (lat, lon) => `https://www.google.com/maps?q=${lat},${lon}`;

function csvCell(v) {
  const s = v == null ? '' : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

async function main() {
  const destinations = await fetchDestinations();
  console.log(
    `Found ${destinations.length} destinations${ONLY_STATE ? ` in ${ONLY_STATE}` : ''}. ` +
      `Looking each one up (about ${Math.ceil((destinations.length * PAUSE_MS) / 60000)}+ minutes)...\n`
  );

  const results = [];

  for (let i = 0; i < destinations.length; i++) {
    const d = destinations[i];
    const label = `[${i + 1}/${destinations.length}] ${d.state} / ${d.name}`;
    const row = {
      state: d.state,
      name: d.name,
      district: d.district,
      db_lat: d.latitude,
      db_lon: d.longitude,
      found_lat: '',
      found_lon: '',
      distance_km: '',
      status: '',
      matched_query: '',
      osm_name: '',
      osm_type: '',
    };

    try {
      if (d.latitude == null || d.longitude == null) {
        row.status = 'NO COORDINATES';
      } else {
        let hit = null;
        for (const q of queriesFor(d)) {
          hit = await nominatim(q);
          await sleep(PAUSE_MS);
          if (hit) {
            row.matched_query = q;
            break;
          }
        }
        if (!hit) {
          row.status = 'NOT FOUND';
        } else {
          row.found_lat = Number(hit.lat).toFixed(5);
          row.found_lon = Number(hit.lon).toFixed(5);
          row.osm_name = hit.display_name;
          row.osm_type = `${hit.category || ''}/${hit.type || ''}`;
          const km = haversineKm(d.latitude, d.longitude, Number(hit.lat), Number(hit.lon));
          row.distance_km = km.toFixed(1);
          row.status = km <= OK_KM ? 'OK' : km <= FAR_KM ? 'CHECK' : 'FAR';
        }
      }
    } catch (err) {
      row.status = 'ERROR';
      row.osm_name = String(err.message || err);
    }

    console.log(`${label}: ${row.status}${row.distance_km ? ` (${row.distance_km} km)` : ''}`);
    results.push(row);
  }

  // Worst first, so the places to look at are at the top of the report
  const order = { FAR: 0, 'NOT FOUND': 1, ERROR: 2, 'NO COORDINATES': 3, CHECK: 4, OK: 5 };
  results.sort(
    (a, b) =>
      order[a.status] - order[b.status] ||
      Number(b.distance_km || 0) - Number(a.distance_km || 0)
  );

  const header = [
    'status', 'state', 'name', 'district', 'distance_km',
    'db_lat', 'db_lon', 'found_lat', 'found_lon',
    'map_your_coordinates', 'map_osm_match', 'osm_name', 'osm_type', 'matched_query',
  ];
  const lines = [header.map(csvCell).join(',')];
  for (const r of results) {
    lines.push(
      [
        r.status, r.state, r.name, r.district, r.distance_km,
        r.db_lat, r.db_lon, r.found_lat, r.found_lon,
        r.db_lat != null ? mapLink(r.db_lat, r.db_lon) : '',
        r.found_lat ? mapLink(r.found_lat, r.found_lon) : '',
        r.osm_name, r.osm_type, r.matched_query,
      ].map(csvCell).join(',')
    );
  }
  writeFileSync(OUT_FILE, '\uFEFF' + lines.join('\r\n'), 'utf8'); // BOM so Excel reads it correctly

  const counts = {};
  results.forEach((r) => (counts[r.status] = (counts[r.status] || 0) + 1));
  console.log('\nSummary:', counts);

  const flagged = results.filter((r) => ['FAR', 'NOT FOUND', 'ERROR', 'NO COORDINATES'].includes(r.status));
  if (flagged.length) {
    console.log('\nLook at these first:');
    flagged.forEach((r) =>
      console.log(`  [${r.status}] ${r.state} / ${r.name}${r.distance_km ? ` - ${r.distance_km} km from the match` : ''}`)
    );
  }
  console.log(`\nFull report saved to ${OUT_FILE}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});