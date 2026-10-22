// 2D affine matrices in Flash order: [a, b, c, d, tx, ty]
// x' = a*x + c*y + tx ; y' = b*x + d*y + ty
export type Mat = [number, number, number, number, number, number];

export const IDENTITY: Mat = [1, 0, 0, 1, 0, 0];

/** Returns outer ∘ inner (apply inner first, then outer). */
export function concat(outer: Mat, inner: Mat): Mat {
  const [a1, b1, c1, d1, x1, y1] = outer;
  const [a2, b2, c2, d2, x2, y2] = inner;
  return [
    a1 * a2 + c1 * b2,
    b1 * a2 + d1 * b2,
    a1 * c2 + c1 * d2,
    b1 * c2 + d1 * d2,
    a1 * x2 + c1 * y2 + x1,
    b1 * x2 + d1 * y2 + y1,
  ];
}

export function apply(m: Mat, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

export function invert(m: Mat): Mat {
  const [a, b, c, d, tx, ty] = m;
  const det = a * d - b * c;
  if (det === 0) return [1, 0, 0, 1, -tx, -ty];
  const ia = d / det, ib = -b / det, ic = -c / det, id = a / det;
  return [ia, ib, ic, id, -(ia * tx + ic * ty), -(ib * tx + id * ty)];
}

export interface Rect {
  xMin: number;
  yMin: number;
  xMax: number;
  yMax: number;
}

export function rectFromArray(r: number[] | null | undefined): Rect | null {
  if (!r) return null;
  return { xMin: r[0], yMin: r[1], xMax: r[2], yMax: r[3] };
}

export function transformRect(m: Mat, r: Rect | null): Rect | null {
  if (!r) return null;
  const pts = [
    apply(m, r.xMin, r.yMin),
    apply(m, r.xMax, r.yMin),
    apply(m, r.xMax, r.yMax),
    apply(m, r.xMin, r.yMax),
  ];
  let xMin = Infinity, yMin = Infinity, xMax = -Infinity, yMax = -Infinity;
  for (const [x, y] of pts) {
    if (x < xMin) xMin = x;
    if (x > xMax) xMax = x;
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }
  return { xMin, yMin, xMax, yMax };
}

export function unionRect(a: Rect | null, b: Rect | null): Rect | null {
  if (!a) return b;
  if (!b) return a;
  return {
    xMin: Math.min(a.xMin, b.xMin),
    yMin: Math.min(a.yMin, b.yMin),
    xMax: Math.max(a.xMax, b.xMax),
    yMax: Math.max(a.yMax, b.yMax),
  };
}

/** Flash stores positions in twips; reading back always yields multiples of 0.05px. */
export function twips(v: number): number {
  return Math.round(v * 20) / 20;
}

export function cssMatrix(m: Mat): string {
  return `matrix(${m[0]},${m[1]},${m[2]},${m[3]},${m[4]},${m[5]})`;
}
