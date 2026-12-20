// A named border crossing pins the item on the crossing itself.
// Owner-ordered 20 Dec 2026 after post 2270 (Arida crossing reopened) was pinned on Tartous city, the
// governorate capital, because «العريضة» is not a Tartous locality in data/places.json.
// Strict matching only: the text must carry a full name from CROSSINGS in server/borders.js — either after a
// crossing word (معبر / منفذ / معبري / المعبر), or on its own when the name is not also a town in
// data/places.json (so «تل أبيض» and «رأس العين» still need the crossing word). No name, an unknown name,
// or two crossings in one text return null and the caller keeps its old location behaviour.
import { CROSSINGS } from './borders.js';
import { normalizeArabic, places, locationFrom } from './places.js';

const N = normalizeArabic;
const MARKERS = ['معبر', 'منفذ', 'معبري', 'المعبر'];
const PLACE_NAMES = new Set(places.map((p) => N(p.ar)));
// A name that is also a town, or a single word, only counts behind a crossing word.
const needsMarker = (name) => !name.includes(' ');
const hasPhrase = (text, phrase) => [` ${phrase} `, ` و${phrase} `].some((p) => ` ${text} `.includes(p));

// «طرطوس (العريضة)» is named for the crossing it serves: the crossing itself is العريضة.
const labelOf = (c) => {
  const inner = String(c.ar).match(/\(([^)]+)\)/);
  return (inner ? inner[1] : c.ar).trim();
};

function namesOf(c) {
  return [...new Set([c.ar, c.other, ...(c.kw || [])].map((k) => N(k).replace(/^معبر /, '').trim()))].filter((k) => k.length >= 3);
}

export function crossingPin(text, crossings = CROSSINGS) {
  const t = N(text);
  if (!t) return null;
  const hits = [];
  for (const c of crossings) {
    const hit = namesOf(c).some((name) => MARKERS.some((m) => hasPhrase(t, `${m} ${name}`)) || (!needsMarker(name) && hasPhrase(t, name)));
    if (hit) hits.push(c);
  }
  if (hits.length !== 1) return null;
  const c = hits[0];
  return { id: c.id, country: c.country, name_ar: labelOf(c), name_en: c.en, latitude: c.lat, longitude: c.lon };
}

// The caller keeps its own resolution whenever the text named something finer than the governorate.
export function crossingLocation(text, locs = []) {
  if (locs.some((l) => l.scope === 'place' || l.scope === 'district')) return null;
  const pin = crossingPin(text);
  if (!pin) return null;
  const loc = locationFrom({ lat: pin.latitude, lon: pin.longitude, label: pin.name_ar });
  return loc ? { ...loc, name_en: pin.name_en } : null;
}
