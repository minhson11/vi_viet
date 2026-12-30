export interface GeocodeResult {
  latitude: number;
  longitude: number;
  displayName: string;
}

async function queryNominatim(q: string): Promise<GeocodeResult | null> {
  const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=vn&accept-language=vi&q=${encodeURIComponent(
    q,
  )}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  if (!Array.isArray(data) || data.length === 0) return null;

  const first = data[0];
  const latitude = Number(first.lat);
  const longitude = Number(first.lon);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  return {
    latitude,
    longitude,
    displayName: String(first.display_name || q),
  };
}

async function queryPhoton(q: string): Promise<GeocodeResult | null> {
  const url = `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=5`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  const features = Array.isArray(data?.features) ? data.features : [];
  const vnFeature =
    features.find(
      (f: { properties?: { countrycode?: string } }) =>
        String(f?.properties?.countrycode || "").toUpperCase() === "VN",
    ) || features[0];
  if (!vnFeature?.geometry?.coordinates) return null;

  const [longitude, latitude] = vnFeature.geometry.coordinates.map(Number);
  if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;

  const props = vnFeature.properties || {};
  const parts = [props.name, props.street, props.district, props.city, props.country]
    .filter(Boolean)
    .join(", ");

  return {
    latitude,
    longitude,
    displayName: parts || q,
  };
}

export async function geocodeAddress(query: string): Promise<GeocodeResult | null> {
  const q = query.trim();
  if (!q) return null;

  const exact = await queryNominatim(q).catch(() => null);
  if (exact) return exact;

  const fuzzy = await queryPhoton(q).catch(() => null);
  if (fuzzy) return fuzzy;

  const segments = q
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  for (let i = 1; i < segments.length; i++) {
    const broader = segments.slice(i).join(", ");
    const hit =
      (await queryNominatim(broader).catch(() => null)) ||
      (await queryPhoton(broader).catch(() => null));
    if (hit) return hit;
  }

  return null;
}

export async function reverseGeocodeCoords(
  latitude: number,
  longitude: number,
): Promise<string | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=json&accept-language=vi&lat=${encodeURIComponent(
    latitude,
  )}&lon=${encodeURIComponent(longitude)}`;
  const res = await fetch(url);
  if (!res.ok) return null;
  const data = await res.json();
  return typeof data?.display_name === "string" ? data.display_name : null;
}

export function buildOsmEmbedUrl(latitude: number, longitude: number): string {
  const delta = 0.008;
  const left = (longitude - delta).toFixed(6);
  const bottom = (latitude - delta).toFixed(6);
  const right = (longitude + delta).toFixed(6);
  const top = (latitude + delta).toFixed(6);
  return `https://www.openstreetmap.org/export/embed.html?bbox=${left}%2C${bottom}%2C${right}%2C${top}&layer=mapnik&marker=${latitude.toFixed(
    6,
  )}%2C${longitude.toFixed(6)}`;
}
