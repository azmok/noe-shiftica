// Noe Shiftica のロゴ（09A Halftone N）の形。網点の大小だけで「N」を描く。
// 正本の SVG と作り方は docs/brand/logo/（source/gen.py の N_PTS・sym09 と同じ値）。

export type BrandMarkVariant = 'full' | 'small'

export type Dot = { x: number; y: number; r: number; inN: boolean }

/** 100×100 の箱の中の「N」の形（多角形） */
export const N_POLYGON: ReadonlyArray<readonly [number, number]> = [
  [10, 90], [10, 10], [30, 10], [72, 62], [72, 10],
  [90, 10], [90, 90], [70, 90], [28, 38], [28, 90],
]

export const BRAND_VIOLET = '#5B3DF5'
export const BRAND_PAPER = '#F2F0EB'

/** 点 (x, y) が多角形の中にあるか（偶奇の判定） */
export function inPolygon(x: number, y: number, pts: ReadonlyArray<readonly [number, number]> = N_POLYGON): boolean {
  let inside = false
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [x1, y1] = pts[i]
    const [x2, y2] = pts[j]
    if ((y1 > y) !== (y2 > y) && x < ((x2 - x1) * (y - y1)) / (y2 - y1) + x1) inside = !inside
  }
  return inside
}

/**
 * 網点の一覧。
 * - full：13×13。N の中は大きな点、外は左から右へ少しずつ大きくなる小さな点（48px 以上向け）
 * - small：7×7（cells=5 で 5×5）。N を縦2本と対角線で組んだ簡略版（ファビコン・ナビなど小さいサイズ向け）
 */
export function brandDots(variant: BrandMarkVariant = 'full', cells?: number): Dot[] {
  const dots: Dot[] = []
  if (variant === 'full') {
    const n = cells ?? 13
    const st = 100 / n
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        const x = st * (c + 0.5)
        const y = st * (r + 0.5)
        const inN = inPolygon(x, y)
        dots.push({ x, y, r: inN ? 3.25 : 0.45 + 1.25 * (x / 100), inN })
      }
    }
    return dots
  }
  const n = cells ?? 7
  const st = 100 / n
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      const x = st * (c + 0.5)
      const y = st * (r + 0.5)
      const inN = c === 0 || c === n - 1 || r === c
      dots.push({ x, y, r: inN ? st * 0.4 : st * (0.05 + 0.07 * (x / 100)), inN })
    }
  }
  return dots
}
