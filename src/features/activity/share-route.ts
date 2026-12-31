import type { TrackPoint } from './model';

const MAP_SIZE = 640;
/** How far, in image units, a point may sit from the line before it is kept: smaller detail is GPS jitter. */
const SIMPLIFY_TOLERANCE = 5;

type ProjectedPoint = { x: number; y: number; segment: number };

function distanceToSegment(point: ProjectedPoint, start: ProjectedPoint, end: ProjectedPoint) {
  const dx = end.x - start.x, dy = end.y - start.y;
  if (dx === 0 && dy === 0) return Math.hypot(point.x - start.x, point.y - start.y);
  const position = Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.y - start.y) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(point.x - (start.x + position * dx), point.y - (start.y + position * dy));
}

/** Drop GPS jitter, then round retained corners without overshooting them. */
function simplifyAndCurve(points: ProjectedPoint[]) {
  if (points.length < 3) return points.length ? `M${points[0].x.toFixed(1)},${points[0].y.toFixed(1)}${points.length > 1 ? ` L${points[1].x.toFixed(1)},${points[1].y.toFixed(1)}` : ''}` : '';
  const keep = new Set([0, points.length - 1]);
  const stack: [number, number][] = [[0, points.length - 1]];
  while (stack.length) {
    const [start, end] = stack.pop()!;
    let greatest = SIMPLIFY_TOLERANCE, index = -1;
    for (let i = start + 1; i < end; i++) {
      const distance = distanceToSegment(points[i], points[start], points[end]);
      if (distance > greatest) { greatest = distance; index = i; }
    }
    if (index !== -1) {
      keep.add(index);
      stack.push([start, index], [index, end]);
    }
  }
  const retained = [...keep].sort((a, b) => a - b).map(index => points[index]);
  if (retained.length < 3) return `M${retained[0].x.toFixed(1)},${retained[0].y.toFixed(1)} L${retained.at(-1)!.x.toFixed(1)},${retained.at(-1)!.y.toFixed(1)}`;
  let path = `M${retained[0].x.toFixed(1)},${retained[0].y.toFixed(1)}`;
  for (let i = 1; i < retained.length - 1; i++) {
    const current = retained[i], next = retained[i + 1];
    path += ` Q${current.x.toFixed(1)},${current.y.toFixed(1)} ${((current.x + next.x) / 2).toFixed(1)},${((current.y + next.y) / 2).toFixed(1)}`;
  }
  const last = retained.at(-1)!;
  return `${path} L${last.x.toFixed(1)},${last.y.toFixed(1)}`;
}

/** The whole route as an SVG path for the shared image, centred in a square of MAP_SIZE. Empty without a route to draw. */
export function shareRoutePath(points: TrackPoint[]) {
  if (points.length < 2) return '';

  const sampleStep = Math.max(1, Math.ceil(points.length / 700));
  const sampled = points.filter((point, index) => index === 0 || index === points.length - 1 || point.segment !== points[index - 1].segment || point.segment !== points[index + 1]?.segment || index % sampleStep === 0);
  const latitudeScale = Math.cos(sampled.reduce((sum, point) => sum + point.latitude, 0) / sampled.length * Math.PI / 180);
  const coords = sampled.map(point => ({ x: point.longitude * latitudeScale, y: point.latitude, segment: point.segment }));
  const minX = Math.min(...coords.map(point => point.x)), maxX = Math.max(...coords.map(point => point.x));
  const minY = Math.min(...coords.map(point => point.y)), maxY = Math.max(...coords.map(point => point.y));
  const spanX = Math.max(maxX - minX, 0.00001), spanY = Math.max(maxY - minY, 0.00001);
  const scale = (MAP_SIZE - 48) / Math.max(spanX, spanY);
  const route = coords.map(point => ({
    x: MAP_SIZE / 2 + (point.x - (minX + maxX) / 2) * scale,
    y: MAP_SIZE / 2 - (point.y - (minY + maxY) / 2) * scale,
    segment: point.segment,
  }));
  const segments: ProjectedPoint[][] = [];
  route.forEach(point => {
    if (!segments.length || segments.at(-1)!.at(-1)!.segment !== point.segment) segments.push([]);
    segments.at(-1)!.push(point);
  });
  return segments.filter(segment => segment.length > 1).map(simplifyAndCurve).join(' ');
}
