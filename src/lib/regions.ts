import type { Destination } from '@/types';

// Display names for regions whose stored value differs from what users should see.
// "Malnad (Western Ghats)" is mapped back to "Malnad" by filterByRegion in ranking.ts.
const REGION_LABELS: Record<string, string> = {
  Malnad: 'Malnad (Western Ghats)',
};

/**
 * The region choices for the preference form: "Surprise me" plus every
 * distinct region found in the chosen state's destinations.
 */
export function buildRegionOptions(destinations: Destination[]): string[] {
  const regions = Array.from(
    new Set(destinations.map((d) => d.region).filter(Boolean))
  ).sort();
  return ['Surprise me', ...regions.map((r) => REGION_LABELS[r] ?? r)];
}