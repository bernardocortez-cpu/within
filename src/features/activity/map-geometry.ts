import type { TrackPoint } from './model';

/** A GPS activity needs two distinct fixes before its route can be drawn. */
export function needsDisplayTrackRefresh(localCount: number, expectedCount: number, routeExpected: boolean) {
  return localCount < Math.max(expectedCount, routeExpected ? 2 : 0);
}

/** Prefer the fuller remote route if stale metadata understated its point count. */
export function chooseDisplayTrack(local: TrackPoint[], remote: TrackPoint[], expectedCount: number, routeExpected: boolean) {
  const minimumCount = Math.max(expectedCount, routeExpected ? 2 : 0);
  return remote.length >= minimumCount && remote.length >= local.length ? remote : local;
}

/** Decimate only the display, preserving both ends of every uninterrupted segment. */
export function routeGeometry(points: TrackPoint[]) {
  const segments: number[][][] = [];
  const stride = Math.max(1, Math.ceil(points.length / 2000));
  for (let i = 0; i < points.length; i++) {
    const point = points[i];
    const first = i === 0 || point.segment !== points[i - 1].segment;
    const last = i === points.length - 1 || point.segment !== points[i + 1].segment;
    if (first) segments.push([]);
    if (first || last || i % stride === 0) segments.at(-1)!.push([point.longitude, point.latitude]);
  }
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'MultiLineString' as const, coordinates: segments.filter(segment => segment.length > 1) } };
}

export function routeBounds(points: TrackPoint[]): [number, number, number, number] {
  let west = Infinity, south = Infinity, east = -Infinity, north = -Infinity;
  for (const point of points) {
    west = Math.min(west, point.longitude); east = Math.max(east, point.longitude);
    south = Math.min(south, point.latitude); north = Math.max(north, point.latitude);
  }
  // A single fix still needs useful street context. Avoid spreading long tracks on the JS stack.
  return points.length ? [west - 0.0004, south - 0.0004, east + 0.0004, north + 0.0004] : [-180, -85, 180, 85];
}

/** Geodesic accuracy footprint in metres, rather than a decorative fixed-pixel halo. */
export function accuracyGeometry(point: TrackPoint) {
  const radius = Number.isFinite(point.accuracy) ? Math.max(0, point.accuracy) : 0;
  const angular = radius / 6371008.8;
  const lat = point.latitude * Math.PI / 180, lng = point.longitude * Math.PI / 180;
  const coordinates: number[][] = [];
  for (let i = 0; i < 48; i++) {
    const bearing = i * 2 * Math.PI / 48;
    const y = Math.asin(Math.sin(lat) * Math.cos(angular) + Math.cos(lat) * Math.sin(angular) * Math.cos(bearing));
    const x = lng + Math.atan2(Math.sin(bearing) * Math.sin(angular) * Math.cos(lat), Math.cos(angular) - Math.sin(lat) * Math.sin(y));
    coordinates.push([((x * 180 / Math.PI + 540) % 360) - 180, y * 180 / Math.PI]);
  }
  coordinates.push([...coordinates[0]]);
  return { type: 'Feature' as const, properties: {}, geometry: { type: 'Polygon' as const, coordinates: [coordinates] } };
}
