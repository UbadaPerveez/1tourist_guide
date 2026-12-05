// Generates one CSV per Indian state/UT under data-exports/csv/, excluding
// Karnataka, Kerala, Uttarakhand, Andhra Pradesh, Himachal Pradesh, Lakshadweep.
import { records as karnataka } from './karnataka.mjs';
import { records as north } from './states-north.mjs';
import { records as westEast } from './states-west-east.mjs';
import { records as southEast } from './states-south-east.mjs';
import { writeStateCsvs } from './lib.mjs';

const EXCLUDED = new Set([
  'Karnataka',
  'Kerala',
  'Uttarakhand',
  'Andhra Pradesh',
  'Himachal Pradesh',
  'Lakshadweep',
]);

const all = [...karnataka, ...north, ...westEast, ...southEast].filter(
  (r) => !EXCLUDED.has(r.state)
);

const written = writeStateCsvs(all, 'csv');
console.log(`Generated ${written.length} state CSVs from ${all.length} records:\n`);
for (const line of written) console.log('  ' + line);
