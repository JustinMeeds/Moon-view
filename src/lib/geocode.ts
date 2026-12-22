import type { Location } from "./moon";

/**
 * Look a place name up with OpenStreetMap's Nominatim (no API key).
 * Resolves to null when nothing matches; throws when the lookup itself fails,
 * so callers can tell "no such place" from "no connection".
 */
export async function geocode(query: string): Promise<Location | null> {
  const res = await fetch(
    `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(query)}&limit=1`,
    { headers: { "Accept-Language": "en" } }
  );
  if (!res.ok) throw new Error(`Place lookup failed: ${res.status}`);
  const data = await res.json();
  if (!data.length) return null;
  const r = data[0];
  return {
    lat: parseFloat(r.lat),
    lng: parseFloat(r.lon),
    label: r.display_name.split(",").slice(0, 2).join(", "),
  };
}

export const PLACE_NOT_FOUND = "We couldn't find that place. Try a nearby town.";
export const PLACE_LOOKUP_FAILED = "The search didn't go through. Check your connection and try again.";
