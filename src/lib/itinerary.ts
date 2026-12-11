import type { Destination, ExperienceType, RankedDestination, TripPreferences } from '@/types';
import { EXPERIENCE_LABELS, MONTH_NAMES } from '@/types';

export interface ItineraryDay {
  day: number;
  stops: RankedDestination[];
  travelNote: string;
  roadKmFromPrevious: number; // 0 on day 1
  estimated: boolean;         // true if any distance used a district/region fallback
}

const MAX_PAIR_KM = 60;   // only put two places on one day if they're this close
const ROAD_FACTOR = 1.3;  // straight-line -> rough road distance
const AVG_KMH = 45;       // Karnataka hill/coastal roads are slow; tune as needed

function hasCoords(d: Destination): boolean {
  return d.latitude != null && d.longitude != null;
}

function distanceKm(a: Destination, b: Destination): { km: number; estimated: boolean } {
  if (hasCoords(a) && hasCoords(b)) {
    const R = 6371;
    const rad = (x: number) => (x * Math.PI) / 180;
    const dLat = rad(b.latitude! - a.latitude!);
    const dLon = rad(b.longitude! - a.longitude!);
    const h =
      Math.sin(dLat / 2) ** 2 +
      Math.cos(rad(a.latitude!)) * Math.cos(rad(b.latitude!)) * Math.sin(dLon / 2) ** 2;
    return { km: 2 * R * Math.asin(Math.sqrt(h)), estimated: false };
  }
  // Fallbacks when coordinates are missing
  if (a.district === b.district) return { km: 25, estimated: true };
  if (a.region === b.region) return { km: 150, estimated: true };
  return { km: 400, estimated: true };
}

const roadKm = (km: number) => Math.round(km * ROAD_FACTOR);

function driveTime(km: number): string {
  const mins = Math.round(((km * ROAD_FACTOR) / AVG_KMH) * 60);
  return mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

/** Short "why it's picked" lines built from data you already have. */
export function whyPicked(item: RankedDestination, prefs: TripPreferences): string[] {
  const { destination: d, scores } = item;
  const reasons: string[] = [];

  const matched = d.experience_tags.filter((t) =>
    prefs.experiences.includes(t as ExperienceType)
  );
  if (matched.length) {
    reasons.push(
      `Matches your interest in ${matched
        .map((t) => EXPERIENCE_LABELS[t as ExperienceType] ?? t)
        .join(', ')}`
    );
  }
  if (scores.badge === 'Hidden Gem') reasons.push('Hidden gem: high quality, under-visited');
  if (scores.crowd_level === 'Low') {
    reasons.push(`Low crowds in ${MONTH_NAMES[prefs.travelMonth - 1]}`);
  }
  if (scores.cost_fit) reasons.push('Fits your daily budget');
  return reasons;
}

export function planItinerary(ranked: RankedDestination[], durationDays: number): ItineraryDay[] {
  if (!ranked.length || durationDays < 1) return [];

  // 1. Candidate pool: top ~1.5 places per day
  const n = Math.min(ranked.length, Math.ceil(durationDays * 1.5));
  const pool = [...ranked]
    .sort((a, b) => b.scores.final_score - a.scores.final_score)
    .slice(0, n);

  // 2. Greedy grouping: best unassigned place anchors a day and pulls in
  //    its nearest neighbour if close enough (same region preferred).
  const remaining = [...pool];
  const groups: RankedDestination[][] = [];
  while (remaining.length) {
    const anchor = remaining.shift()!;
    const group = [anchor];
    let bestIdx = -1;
    let bestDist = Infinity;
    remaining.forEach((p, i) => {
      const { km } = distanceKm(anchor.destination, p.destination);
      const weighted = km * (p.destination.region === anchor.destination.region ? 0.7 : 1);
      if (km <= MAX_PAIR_KM && weighted < bestDist) {
        bestDist = weighted;
        bestIdx = i;
      }
    });
    if (bestIdx >= 0) group.push(remaining.splice(bestIdx, 1)[0]);
    groups.push(group);
  }

  // 3. If there are more groups than days, keep the best-scoring ones
  const groupScore = (g: RankedDestination[]) => Math.max(...g.map((p) => p.scores.final_score));
  const kept = [...groups]
    .sort((a, b) => groupScore(b) - groupScore(a))
    .slice(0, durationDays);

  // 4. Order days by nearest-neighbour, starting from the best group, to limit backtracking
  const ordered: RankedDestination[][] = [kept.shift()!];
  while (kept.length) {
    const last = ordered[ordered.length - 1].slice(-1)[0].destination;
    let bi = 0;
    let bd = Infinity;
    kept.forEach((g, i) => {
      const { km } = distanceKm(last, g[0].destination);
      if (km < bd) {
        bd = km;
        bi = i;
      }
    });
    ordered.push(kept.splice(bi, 1)[0]);
  }

  // 5. Order stops within a day, then build travel notes
  return ordered.map((group, i) => {
    let stops = group;
    const prev = i > 0 ? ordered[i - 1].slice(-1)[0].destination : null;

    if (prev && stops.length === 2) {
      const d0 = distanceKm(prev, stops[0].destination).km;
      const d1 = distanceKm(prev, stops[1].destination).km;
      if (d1 < d0) stops = [stops[1], stops[0]];
    }

    let estimated = false;
    const parts: string[] = [];
    let kmFromPrev = 0;

    if (prev) {
      const d = distanceKm(prev, stops[0].destination);
      estimated ||= d.estimated;
      kmFromPrev = roadKm(d.km);
      parts.push(`~${kmFromPrev} km (${driveTime(d.km)}) from ${prev.name}`);
    } else {
      parts.push(`Start your trip in ${stops[0].destination.district}`);
    }

    if (stops.length === 2) {
      const d = distanceKm(stops[0].destination, stops[1].destination);
      estimated ||= d.estimated;
      parts.push(
        `then ~${roadKm(d.km)} km (${driveTime(d.km)}) to ${stops[1].destination.name}`
      );
    }

    return {
      day: i + 1,
      stops,
      roadKmFromPrevious: kmFromPrev,
      estimated,
      travelNote: parts.join(', ') + (estimated ? ' (estimated)' : ''),
    };
  });
}