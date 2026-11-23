import { geocoders } from 'leaflet-control-geocoder';
import { loadLiberiaPlaces, searchPlaces } from './liberia-places';

// Approximate Liberia bounds (west,north,east,south) — keeps Nominatim inside the country.
export const LIBERIA_VIEWBOX = '-11.6,8.6,-7.3,4.3';

/**
 * Liberia custom — geocoder that returns matching Liberian counties/districts
 * from the local shapefile index first, then country-restricted Nominatim
 * results. Implements leaflet-control-geocoder's IGeocoder.
 */
export function liberiaGeocoder(): any {
  const nominatim = geocoders.nominatim({
    geocodingQueryParams: { countrycodes: 'lr', viewbox: LIBERIA_VIEWBOX, bounded: 1 },
  });

  const geocode = (query: string, cb: (results: any[]) => void, context?: any) => {
    Promise.all([
      loadLiberiaPlaces(),
      new Promise<any[]>((resolve) => nominatim.geocode(query, resolve, undefined)),
    ]).then(([places, remote]) => {
      const local = searchPlaces(places, query).map((p) => ({
        name: p.label,
        html: p.label,
        center: p.center,
        bbox: p.bbox,
        properties: { liberiaPlace: true },
      }));
      const seen = new Set(local.map((r) => r.name.toLowerCase()));
      const merged = [
        ...local,
        ...(remote || []).filter((r: any) => !seen.has((r.name || '').toLowerCase())),
      ];
      cb.call(context, merged);
    });
  };

  return { geocode, suggest: geocode };
}
