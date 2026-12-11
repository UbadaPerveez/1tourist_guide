// src/scripts/find-images.mjs
//
// Finds a real, openly licensed photo for each destination that still has a
// placeholder image, using Wikipedia + Wikimedia Commons. It NEVER writes to
// your database. It creates two files in the folder you run it from:
//   image-check.csv    - every result, with links so you can look before you decide
//   image-updates.sql  - UPDATE statements you can run in the Supabase SQL Editor
//
// How it avoids the wrong place: a Wikipedia article is accepted only if its
// coordinates are within MAX_KM of your stored coordinates AND its title shares a
// distinctive word with the place name (spelling variants are tolerated). Articles
// about railway stations, districts, schools, films and similar are skipped.
//
// Which photo it picks, in this order:
//   1. the article's main picture, if it is a good landscape photo
//   2. another picture inside the same article
//   3. the same two steps again, this time allowing close-ups of animals
// Maps, logos, flags, small (<800 px) and portrait pictures are skipped, and so are
// pictures whose licence is not open. If the search finds no article, it also looks
// for Wikipedia articles near your coordinates.
//
// Needs Node 18+. No npm packages.
//
// Run from the project root:
//   node --env-file=.env src/scripts/find-images.mjs --state="Kerala"   (try one state first)
//   node --env-file=.env src/scripts/find-images.mjs                     (everything)
// Options:
//   --include-pexels   also replace the Pexels links (unchecked, often reused)
//
// Credentials: SUPABASE_URL / SUPABASE_ANON_KEY (or the VITE_ names).
// Optional: add CONTACT_EMAIL=you@example.com to .env (Wikimedia asks for a contact).

import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const SUPABASE_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_ANON_KEY;
const CONTACT = process.env.CONTACT_EMAIL || 'no-contact-given';
const UA = `HiddenGemsTouristGuide/1.0 (student project; ${CONTACT})`;

const WIKI = 'https://en.wikipedia.org/w/api.php';
const COMMONS = 'https://commons.wikimedia.org/w/api.php';
const PAUSE_MS = 350;
const MAX_KM = 40;          // article must be this close to your stored coordinates
const MIN_WIDTH = 800;      // smaller pictures look blurry in the full-width hero banner
const GEO_RADIUS_M = 10000; // "articles near these coordinates" search

const args = process.argv.slice(2);
const argValue = (n) => {
  const a = args.find((x) => x.startsWith(`--${n}=`));
  return a ? a.slice(n.length + 3) : null;
};
const ONLY_STATE = argValue('state');
const INCLUDE_PEXELS = args.includes('--include-pexels');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function haversineKm(lat1, lon1, lat2, lon2) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(lat2 - lat1), dLon = rad(lon2 - lon1);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

const norm = (s) =>
  String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

async function fetchDestinations() {
  let url = `${SUPABASE_URL}/rest/v1/destinations?select=id,name,district,state,latitude,longitude,image_url&order=state,name`;
  if (ONLY_STATE) url += `&state=eq.${encodeURIComponent(ONLY_STATE)}`;
  const res = await fetch(url, { headers: { apikey: SUPABASE_KEY, Authorization: `Bearer ${SUPABASE_KEY}` } });
  if (!res.ok) throw new Error(`Reading destinations failed: ${res.status} ${await res.text()}`);
  const all = await res.json();
  return all.filter((d) => {
    const u = d.image_url || '';
    return !u || u.startsWith('https://placehold.co') || (INCLUDE_PEXELS && u.startsWith('https://images.pexels.com'));
  });
}

async function api(base, params) {
  const url = `${base}?${new URLSearchParams({ format: 'json', formatversion: '2', ...params })}`;
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers: { 'User-Agent': UA, 'Accept-Language': 'en' } });
      if (res.status === 429 || res.status >= 500) { await sleep(attempt * 4000); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      if (attempt === 3) throw err;
      await sleep(attempt * 2000);
    }
  }
  return null;
}

// ---------- name and file rules ----------

const GENERIC = new Set(('national park wildlife sanctuary fort temple temples valley lake lakes falls waterfall beach island islands ' +
  'hill hills cave caves palace reserve tiger forest village dam river wetland museum garden gardens complex old new the and of ' +
  'sacred heritage pass bay point region circuit centre center').split(' '));

function nameParts(d) {
  const clean = d.name.replace(/\s*\([^)]*\)/g, '').trim();
  const first = clean.split(/\s*&\s*/)[0].trim();
  const tokens = norm(first).split(' ').filter((t) => t.length >= 4);
  const distinctive = tokens.filter((t) => !GENERIC.has(t));
  return { clean, first, keys: distinctive.length ? distinctive : tokens };
}

// Spelling-tolerant match, so "Marayoor" finds the article "Marayur" and
// "Nelliyampathy" finds "Nelliyampathi", without letting "Barang" match "Baratang".
const commonPrefix = (a, b) => {
  let i = 0;
  while (i < a.length && i < b.length && a[i] === b[i]) i++;
  return i;
};
export function keyMatchesTitle(key, normTitle) {
  return normTitle.split(' ').some((w) => {
    if (w.includes(key)) return true;
    const shorter = Math.min(key.length, w.length);
    return shorter >= 6 && commonPrefix(key, w) >= Math.max(5, Math.ceil(0.7 * shorter));
  });
}

// Articles about these things are not the place itself (skipped unless the place's own name has the word)
const BAD_TITLE = /\b(railway|station|junction|airport|school|college|university|constituency|assembly|district|taluk|tehsil|mandal|disambiguation|film|language|dialect|surname|cricket|football)\b/i;

const BAD_FILE = /(\bmap\b|locator|location|flag|logo|seal|emblem|coat of|symbol|diagram|\bplan\b|chart|poster|signature|icon|commons|wikimedia|ambox|stub|increase|decrease|steady|question|edit |padlock|portrait|crop)/i;
const ANIMAL = /\b(bird|birds|tiger|leopard|deer|elephant|rhino|rhinoceros|monkey|langur|macaque|gibbon|butterfly|snake|crocodile|gharial|owl|eagle|dolphin|bison|gaur|sambar|chital|peacock|hornbill|stork|lion|bear|fox|otter|frog|lizard|spider|beetle|moth|dragonfly|antelope|blackbuck|buffalo|horse|pony|yak|goat|sheep)\b/i;
const GOOD_EXT = /\.(jpe?g|png|webp)$/i;
const OPEN_LICENCE = /^(CC[ -]?BY|CC0|Public domain|PD|GFDL|Attribution)/i;

const fileOk = (name, allowAnimals) =>
  GOOD_EXT.test(name) && !BAD_FILE.test(name) && (allowAnimals || !ANIMAL.test(name));

const stripHtml = (s) =>
  String(s || '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();

// ---------- Wikipedia / Commons lookups ----------

const ARTICLE_PROPS = {
  prop: 'coordinates|pageimages|info', coprimary: 'primary', colimit: '10',
  piprop: 'name|thumbnail', pithumbsize: '1000', pilimit: '10', inprop: 'url',
};

async function searchArticles(q) {
  const data = await api(WIKI, { action: 'query', generator: 'search', gsrsearch: q, gsrlimit: '6', ...ARTICLE_PROPS });
  await sleep(PAUSE_MS);
  return (data?.query?.pages || []).sort((a, b) => (a.index || 0) - (b.index || 0));
}

async function geoArticles(lat, lon) {
  const data = await api(WIKI, {
    action: 'query', generator: 'geosearch', ggscoord: `${lat}|${lon}`, ggsradius: String(GEO_RADIUS_M), ggslimit: '10',
    ...ARTICLE_PROPS,
  });
  await sleep(PAUSE_MS);
  return (data?.query?.pages || []).sort((a, b) => (a.index || 0) - (b.index || 0));
}

// Articles that plausibly are the place: near its coordinates, similar title, not a station/district/etc.
export async function gatherArticles(d) {
  const { clean, first, keys } = nameParts(d);
  const lat = Number(d.latitude), lon = Number(d.longitude);
  const queries = [...new Set([`${first} ${d.state}`, `${clean} ${d.state}`, `${first} ${d.district}`])];
  const articles = [], seen = new Set();

  const consider = (pages) => {
    for (const p of pages) {
      if (seen.has(p.pageid) || !p.coordinates?.length) continue;
      const km = Math.min(...p.coordinates.map((c) => haversineKm(lat, lon, c.lat, c.lon)));
      if (km > MAX_KM) continue;
      if (!keys.some((k) => keyMatchesTitle(k, norm(p.title)))) continue;
      const bad = p.title.match(BAD_TITLE);
      if (bad && !norm(d.name).includes(norm(bad[0]))) continue;
      seen.add(p.pageid);
      articles.push({ p, km });
    }
  };

  for (const q of queries) {
    consider(await searchArticles(q));
    if (articles.length >= 2) break;
  }
  if (!articles.length) consider(await geoArticles(lat, lon));
  return articles;
}

// Check a list of Wikipedia file names against Commons: size, licence, photographer.
async function pickFromFiles(fileNames, usedFiles, allowAnimals) {
  const names = [...new Set(fileNames.map((f) => f.replace(/^File:/i, '').replace(/_/g, ' ')))]
    .filter((f) => fileOk(f, allowAnimals) && !usedFiles.has(f))
    .slice(0, 16);
  if (!names.length) return null;

  const meta = await api(COMMONS, {
    action: 'query', titles: names.map((n) => `File:${n}`).join('|'), prop: 'imageinfo',
    iiprop: 'url|size|extmetadata', iiurlwidth: '1000', iiextmetadatafilter: 'Artist|LicenseShortName',
  });
  await sleep(PAUSE_MS);

  const info = new Map();
  for (const pg of meta?.query?.pages || []) {
    const ii = pg.imageinfo?.[0];
    if (ii) info.set(norm(pg.title.replace(/^File:/i, '')), ii);
  }

  for (const name of names) {
    const ii = info.get(norm(name));
    if (!ii || !ii.extmetadata) continue; // not on Commons: licence unknown, skip
    if (!ii.width || ii.width < MIN_WIDTH || ii.width < ii.height) continue;
    const licence = stripHtml(ii.extmetadata.LicenseShortName?.value);
    if (!OPEN_LICENCE.test(licence) || /\b(NC|ND)\b/.test(licence)) continue;
    let artist = stripHtml(ii.extmetadata.Artist?.value);
    if (!artist || /^unknown/i.test(artist)) artist = 'Unknown author';
    if (artist.length > 90) artist = artist.slice(0, 87) + '...';
    return {
      file: name,
      imageUrl: (ii.thumburl || ii.url).split('?')[0],
      width: ii.thumbwidth || ii.width,
      height: ii.thumbheight || ii.height,
      licence, artist,
      credit: `Photo: ${artist}, ${licence}, via Wikimedia Commons`,
      commonsUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(name.replace(/ /g, '_'))}`,
    };
  }
  return null;
}

const imagesCache = new Map();
async function articleImages(p) {
  if (imagesCache.has(p.pageid)) return imagesCache.get(p.pageid);
  const data = await api(WIKI, { action: 'query', titles: p.title, prop: 'images', imlimit: '80' });
  await sleep(PAUSE_MS);
  const files = (data?.query?.pages?.[0]?.images || []).map((i) => i.title);
  imagesCache.set(p.pageid, files);
  return files;
}

export async function findPhoto(d, usedFiles) {
  const articles = await gatherArticles(d);
  const finish = (a, hit, how, allowAnimals) => ({
    ...hit, title: a.p.title, pageUrl: a.p.fullurl, km: a.km.toFixed(1), how,
    animal: allowAnimals && ANIMAL.test(hit.file),
  });

  for (const allowAnimals of [false, true]) {
    for (const a of articles) {
      const hit = await pickFromFiles(a.p.pageimage ? [a.p.pageimage] : [], usedFiles, allowAnimals);
      if (hit) return finish(a, hit, 'main picture of the article', allowAnimals);
    }
    for (const a of articles.slice(0, 3)) {
      const hit = await pickFromFiles(await articleImages(a.p), usedFiles, allowAnimals);
      if (hit) return finish(a, hit, 'another picture in the article', allowAnimals);
    }
  }
  return null;
}

// ---------- report ----------

const cell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const sq = (v) => `'${String(v).replace(/'/g, "''")}'`;

function hintFor(hit) {
  const h = [];
  if (Number(hit.km) > 10) h.push('article is far from your coordinates');
  if (hit.how !== 'main picture of the article') h.push('not the main picture');
  if (hit.animal) h.push('photo may be an animal');
  if (/\b(district|national park|wildlife)\b/i.test(hit.title) && Number(hit.km) > 5) h.push('large area');
  return h.join('; ');
}

async function main() {
  if (!SUPABASE_URL || !SUPABASE_KEY) {
    console.error('Missing Supabase credentials (SUPABASE_URL / SUPABASE_ANON_KEY or the VITE_ names).');
    process.exit(1);
  }
  const targets = await fetchDestinations();
  console.log(
    `${targets.length} destinations need a photo${ONLY_STATE ? ` in ${ONLY_STATE}` : ''}. ` +
      `This takes roughly ${Math.ceil((targets.length * 5 * PAUSE_MS) / 60000)}-${Math.ceil((targets.length * 9 * PAUSE_MS) / 60000)} minutes...\n`
  );

  const usedFiles = new Set();
  const results = [];

  for (let i = 0; i < targets.length; i++) {
    const d = targets[i];
    const label = `[${i + 1}/${targets.length}] ${d.state} / ${d.name}`;
    let hit = null, error = '';
    try {
      hit = await findPhoto(d, usedFiles);
      if (hit) usedFiles.add(hit.file);
    } catch (err) {
      error = String(err.message || err);
    }
    console.log(`${label}: ${hit ? `FOUND "${hit.title}" (${hit.km} km)${hit.how === 'main picture of the article' ? '' : ' [other picture]'}` : error ? `ERROR ${error}` : 'no match'}`);
    results.push({ d, hit, error });
  }

  const header = ['status', 'state', 'name', 'matched_article', 'km_from_your_coordinates', 'look_at_this',
    'which_picture', 'licence', 'photographer', 'width', 'height', 'image_url', 'article_url', 'photo_page_url'];
  const lines = [header.map(cell).join(',')];
  for (const { d, hit, error } of results) {
    lines.push([
      hit ? 'FOUND' : error ? 'ERROR' : 'NO MATCH', d.state, d.name,
      hit?.title, hit?.km, hit ? hintFor(hit) : error, hit?.how, hit?.licence, hit?.artist, hit?.width, hit?.height,
      hit?.imageUrl, hit?.pageUrl, hit?.commonsUrl,
    ].map(cell).join(','));
  }
  writeFileSync('image-check.csv', '\uFEFF' + lines.join('\r\n'), 'utf8');

  const found = results.filter((r) => r.hit);
  const sql = [
    '-- Review image-check.csv first. Delete any UPDATE line whose photo looks wrong.',
    '-- Step 1 adds one empty text column for the photographer credit (changes no existing data).',
    'alter table public.destinations add column if not exists image_credit text;',
    '',
    ...found.map(({ d, hit }) => {
      const hint = hintFor(hit);
      return `update public.destinations set image_url = ${sq(hit.imageUrl)}, image_credit = ${sq(hit.credit)} ` +
        `where id = ${sq(d.id)} and image_url = ${sq(d.image_url)}; -- ${d.state} / ${d.name}${hint ? `  [CHECK: ${hint}]` : ''}`;
    }),
    '',
  ].join('\n');
  writeFileSync('image-updates.sql', sql, 'utf8');

  const noMatch = results.filter((r) => !r.hit);
  const flagged = found.filter((r) => hintFor(r.hit));
  console.log(`\nFound photos for ${found.length} of ${results.length}.`);
  console.log(`${flagged.length} of them are marked "look_at_this" in the report: check those photos by eye first.`);
  if (noMatch.length) {
    console.log(`No photo found for ${noMatch.length} (they keep the green placeholder):`);
    noMatch.forEach(({ d }) => console.log(`  ${d.state} / ${d.name}`));
  }
  console.log('\nSaved: image-check.csv and image-updates.sql');
}

// Run only when started from the command line (so the checks can be tested without a network)
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}