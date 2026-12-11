import fs from 'fs';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
const supabaseKey = process.env.VITE_SUPABASE_ANON_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY;
const contactEmail = process.env.CONTACT_EMAIL || 'admin@example.com';

if (!supabaseUrl || !supabaseKey) {
  console.error('Missing SUPABASE_URL or SUPABASE_KEY in .env');
  process.exit(1);
}

const supabase = createClient(supabaseUrl, supabaseKey);

// Removed 'category' so it matches your actual database columns
const { data: allRows, error } = await supabase
  .from('destinations')
  .select('id, name, district, state, image_url')
  .order('id', { ascending: true });

if (error) {
  console.error('Supabase read error:', error);
  process.exit(1);
}

const usedUrls = new Set();
const rowsToFix = [];
const placeholderPatterns = ['placehold', 'dummyimage', 'placeholder', 'https://unsplash.com', '.svg'];

for (const row of allRows) {
  const url = (row.image_url || '').trim();
  const isPlaceholder = !url || !url.startsWith('http') || placeholderPatterns.some((p) => url.toLowerCase().includes(p));

  if (isPlaceholder) {
    rowsToFix.push({ ...row, reason: 'Placeholder/Missing' });
  } else if (usedUrls.has(url)) {
    rowsToFix.push({ ...row, reason: 'Duplicate Image' });
  } else {
    usedUrls.add(url);
  }
}

console.log(`Total places: ${allRows.length}`);
console.log(`Good photos kept safe: ${usedUrls.size}`);
console.log(`Places queued for new photos: ${rowsToFix.length}\n`);

async function searchWikimedia(query) {
  const baseUrl = 'https://commons.' + 'wikimedia.org/w/api.php';
  const params = new URLSearchParams({
    action: 'query',
    generator: 'search',
    gsrsearch: query,
    gsrnamespace: '6',
    gsrlimit: '10',
    prop: 'imageinfo',
    iiprop: 'url|size',
    iiurlwidth: '1200',
    format: 'json',
    origin: '*'
  });

  const res = await fetch(`${baseUrl}?${params.toString()}`, {
    headers: { 'User-Agent': `DestinationImageFinder/1.0 (${contactEmail})` }
  });
  if (!res.ok) return [];
  const json = await res.json();
  const pages = Object.values(json?.query?.pages || {});

  return pages
    .map((p) => p.imageinfo?.[0])
    .filter((info) => {
      if (!info?.thumburl) return false;
      const lower = info.thumburl.toLowerCase();
      if (lower.endsWith('.svg') || lower.endsWith('.pdf') || lower.includes('map') || lower.includes('logo')) return false;
      return info.width > info.height;
    })
    .map((info) => info.thumburl);
}

const sqlStatements = [];

for (const place of rowsToFix) {
  const queries = [
    `${place.name} ${place.state || ''}`.trim(),
    `${place.district || place.state || 'India'} tourism`.trim()
  ];

  let chosenUrl = null;

  for (const q of queries) {
    const urls = await searchWikimedia(q);
    const uniqueUrl = urls.find((u) => !usedUrls.has(u));
    if (uniqueUrl) {
      chosenUrl = uniqueUrl;
      usedUrls.add(chosenUrl);
      break;
    }
  }

  if (chosenUrl) {
    console.log(`[${place.reason}] ${place.name} -> ${chosenUrl}`);
    sqlStatements.push(
      `-- ${place.reason}: ${place.name}\nUPDATE destinations SET image_url = '${chosenUrl.replace(/'/g, "''")}' WHERE id = '${place.id}';`
    );
  } else {
    console.log(`[Skipped] ${place.name}`);
  }

  await new Promise((r) => setTimeout(r, 800));
}

fs.writeFileSync('safe-image-updates.sql', sqlStatements.join('\n\n'), 'utf8');
console.log(`\nFinished! Generated ${sqlStatements.length} updates in safe-image-updates.sql`);
