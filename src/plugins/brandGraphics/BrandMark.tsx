import React from 'react'
import { BRAND_PAPER, BRAND_VIOLET, brandDots, type BrandMarkVariant } from './geometry'

type Props = {
  /** 一辺の大きさ（px か CSS の長さ） */
  size?: number | string
  /** full＝13×13（大きいサイズ向け）、small＝7×7（32px 前後まで） */
  variant?: BrandMarkVariant
  /** 角の丸み（0〜50。100×100 の箱に対する値） */
  radius?: number
  /** 読み上げ用の名前。無ければ飾りとして読み上げない */
  title?: string
  className?: string
  style?: React.CSSProperties
}

const round = (v: number) => Math.round(v * 100) / 100

/** Noe Shiftica のシンボル（09A Halftone N）。インラインの SVG なので、どの大きさでもくっきり出る。 */
export function BrandMark({ size = 24, variant = 'small', radius = 0, title, className, style }: Props) {
  const dots = brandDots(variant)
  const a11y = title ? { role: 'img' as const, 'aria-label': title } : { 'aria-hidden': true as const }
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      style={{ display: 'block', flex: 'none', ...style }}
      focusable="false"
      {...a11y}
    >
      <rect width="100" height="100" rx={radius} fill={BRAND_VIOLET} />
      {dots.map((d, i) => (
        <circle key={i} cx={round(d.x)} cy={round(d.y)} r={round(d.r)} fill={BRAND_PAPER} />
      ))}
    </svg>
  )
}
