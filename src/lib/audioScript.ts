import type { Destination, ExperienceType } from '@/types';
import { EXPERIENCE_LABELS, MONTH_NAMES } from '@/types';

// About 45 seconds of energetic speech is roughly 110-120 words.
const MAX_WORDS = 118;

/** "Mysore Palace" -> "mysore-palace" */
export function slugify(name: string): string {
  const slug = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'destination';
}

/** Makes a name easy for a voice to read: drops brackets, turns & into "and". */
function speakable(text: string): string {
  return text
    .replace(/\s*\([^)]*\)/g, '')
    .replace(/&/g, 'and')
    .replace(/\s*\/\s*/g, ' and ')
    .replace(/\s+/g, ' ')
    .trim();
}

const wordCount = (s: string) => s.trim().split(/\s+/).filter(Boolean).length;

function joinNatural(items: string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

function hookFor(tags: string[], name: string): string {
  const openers: Record<string, string> = {
    adventure: `Ready for an adrenaline rush? Lace up your boots, because ${name} is calling!`,
    wildlife: `Listen closely. That's the call of the wild, and it's waiting for you at ${name}!`,
    beach: `Sun, sand and sea breeze! ${name} is ready for you!`,
    heritage: `Step back in time! ${name} has stories that will give you goosebumps!`,
    scenic: `Get your camera ready, because the views at ${name} will stop you in your tracks!`,
    spiritual: `Looking for a calm that stays with you? ${name} is waiting.`,
    resort: `Time to slow down and recharge. ${name} was made for it!`,
  };
  const priority: ExperienceType[] = [
    'adventure', 'wildlife', 'beach', 'heritage', 'scenic', 'spiritual', 'resort',
  ];
  const match = priority.find((p) => tags.includes(p));
  return match ? openers[match] : `Hold on, you have to hear about ${name}!`;
}

/** First one or two sentences of the stored description, capped in length. */
function shortDescription(description: string, maxWords: number): string {
  const sentences = description
    .replace(/\s+/g, ' ')
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!sentences.length) return '';
  let out = sentences[0];
  if (sentences[1] && wordCount(out) < 20) out += ' ' + sentences[1];
  const words = out.split(/\s+/);
  if (words.length > maxWords) out = words.slice(0, maxWords).join(' ').replace(/[,;:]$/, '') + '.';
  return speakable(out);
}

/**
 * Builds the spoken script ONLY from facts already stored for the destination
 * (description, experience tags, best months, alternatives, nearby restaurants).
 * It never invents sports, nightlife or other details we do not have data for.
 * The script depends only on the destination, so the same audio can be reused.
 */
export function buildOverviewScript(dest: Destination, restaurantNames: string[]): string {
  const name = speakable(dest.name);
  const tags = dest.experience_tags || [];

  const labels = tags
    .slice(0, 3)
    .map((t) => EXPERIENCE_LABELS[t as ExperienceType])
    .filter(Boolean)
    .map((l) => speakable(l));

  const months = (dest.best_months || [])
    .map((m) => MONTH_NAMES[Number(m) - 1])
    .filter(Boolean);

  const alt = dest.nearby_alternatives?.[0]?.name;
  const food = restaurantNames.map(speakable).filter(Boolean).slice(0, 2);

  const parts: { key: string; text: string; droppable: boolean }[] = [
    { key: 'hook', text: hookFor(tags, name), droppable: false },
    { key: 'where', text: `${name} is in ${dest.district}, ${dest.state}.`, droppable: false },
    { key: 'desc', text: shortDescription(dest.description || '', 34), droppable: false },
  ];

  if (labels.length) {
    parts.push({
      key: 'exp',
      text: `Love ${joinNatural(labels).toLowerCase()}? There is something here for you!`,
      droppable: true,
    });
  }
  if (food.length) {
    parts.push({
      key: 'food',
      text: `Feeling hungry? Nearby spots include ${joinNatural(food)}.`,
      droppable: true,
    });
  }
  if (months.length) {
    parts.push({
      key: 'best',
      text: `The best time to go is ${joinNatural(months)}.`,
      droppable: true,
    });
  }
  if (alt) {
    parts.push({
      key: 'alt',
      text: `Want fewer crowds? Check out ${speakable(alt)} nearby.`,
      droppable: true,
    });
  }
  parts.push({
    key: 'outro',
    text: `So what are you waiting for? Pack your bags and let ${name} surprise you!`,
    droppable: false,
  });

  // Stay within roughly 45 seconds: drop optional lines, least important first.
  const dropOrder = ['alt', 'best', 'exp', 'food'];
  const build = () => parts.filter((p) => p.text).map((p) => p.text).join(' ');
  for (const key of dropOrder) {
    if (wordCount(build()) <= MAX_WORDS) break;
    const i = parts.findIndex((p) => p.key === key && p.droppable);
    if (i >= 0) parts.splice(i, 1);
  }
  return build();
}