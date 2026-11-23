import { geoJSON, latLng, LatLng, latLngBounds, LatLngBounds } from 'leaflet';
import * as shp from 'shpjs';

/**
 * Liberia custom — local index of Liberian counties and districts, built from
 * the same administrative-levels.zip the map's boundary layers use (every
 * polygon in County2 is a district carrying its county in FIRST_CCNA). Nominatim
 * tags these inconsistently, so the location search consults this first.
 * See ushahidi-client/LIBERIA_CUSTOM.md.
 */

const LIBERIA_BOUNDARIES_URI = 'assets/shapefiles/liberia/administrative-levels.zip';
const BOUNDARY_SHAPEFILE_NAME = 'County2';

export interface LiberiaPlace {
  name: string;
  county: string;
  type: 'county' | 'district';
  label: string;
  key: string;
  center: LatLng;
  bbox: LatLngBounds;
}

/** Spellings people use that fuzzy matching alone won't bridge (normalized form -> normalized shapefile form). */
const ALIASES: Record<string, string> = {
  dewoin: 'dowein',
  quardugboni: 'quarduboundi',
  quardugbondi: 'quarduboundi',
  jaedepo: 'jeadepo',
};

/** Lower-case, drop district/county words, accents and punctuation: "Karluway District #1" -> "karluway1". */
export function normalizePlaceName(value: string): string {
  const key = (value || '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\b(district|dist|county|city)\b/g, ' ')
    .replace(/[^a-z0-9]/g, '');
  return ALIASES[key] ?? key;
}

function editDistance(a: string, b: string, max: number): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

/** Lower score = better match; undefined = no match. */
export function scorePlaceMatch(queryKey: string, place: LiberiaPlace): number | undefined {
  if (!queryKey) return undefined;
  const key = place.key;
  let score: number | undefined;
  if (key === queryKey) score = 0;
  else if (key.startsWith(queryKey)) score = 1;
  else if (queryKey.length >= 3 && key.includes(queryKey)) score = 2;
  else if (queryKey.length >= 5) {
    const max = queryKey.length >= 8 ? 3 : 2;
    const distance = Math.min(
      editDistance(queryKey, key, max),
      editDistance(queryKey, key.slice(0, queryKey.length), max),
    );
    if (distance <= max) score = 3 + distance;
  }
  if (score === undefined) return undefined;
  // Counties beat districts of the same score, e.g. "Bomi".
  return score * 2 + (place.type === 'county' ? 0 : 1);
}

export function searchPlaces(places: LiberiaPlace[], query: string, limit = 5): LiberiaPlace[] {
  const queryKey = normalizePlaceName(query);
  return places
    .map((place) => ({ place, score: scorePlaceMatch(queryKey, place) }))
    .filter((m): m is { place: LiberiaPlace; score: number } => m.score !== undefined)
    .sort((a, b) => a.score - b.score || a.place.label.localeCompare(b.place.label))
    .slice(0, limit)
    .map((m) => m.place);
}

let placesPromise: Promise<LiberiaPlace[]> | undefined;

export function loadLiberiaPlaces(): Promise<LiberiaPlace[]> {
  if (!placesPromise) {
    placesPromise = shp(LIBERIA_BOUNDARIES_URI)
      .then((data: any) => {
        const collections = Array.isArray(data) ? data : [data];
        const collection = collections.find((c: any) => c.fileName === BOUNDARY_SHAPEFILE_NAME);
        const places: LiberiaPlace[] = [];
        const countyBounds = new Map<string, LatLngBounds>();

        (collection?.features ?? []).forEach((feature: any) => {
          const name = (feature?.properties?.DNAME ?? '').trim();
          const county = (feature?.properties?.FIRST_CCNA ?? '').trim();
          if (!name) return;
          const bbox = geoJSON(feature).getBounds();
          if (!bbox.isValid()) return;
          places.push({
            name,
            county,
            type: 'district',
            label: /dist|\d/i.test(name)
              ? `${name}, ${county} County`
              : `${name} District, ${county} County`,
            key: normalizePlaceName(name),
            center: bbox.getCenter(),
            bbox,
          });
          const existing = countyBounds.get(county);
          if (existing) existing.extend(bbox);
          else countyBounds.set(county, latLngBounds(bbox.getSouthWest(), bbox.getNorthEast()));
        });

        countyBounds.forEach((bbox, county) => {
          places.push({
            name: county,
            county,
            type: 'county',
            label: `${county} County`,
            key: normalizePlaceName(county),
            center: latLng(bbox.getCenter()),
            bbox,
          });
        });
        return places;
      })
      .catch(() => {
        placesPromise = undefined; // allow retry; Nominatim results still work meanwhile
        return [];
      });
  }
  return placesPromise as Promise<LiberiaPlace[]>;
}
