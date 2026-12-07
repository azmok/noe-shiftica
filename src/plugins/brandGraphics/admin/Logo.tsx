import React from 'react'
import { BrandMark } from '../BrandMark'

/** 管理画面のログイン画面のロゴ（シンボル＋ワードマーク） */
export function BrandLogo() {
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
      <BrandMark size={64} variant="full" />
      <span
        style={{
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: '0.04em',
          color: 'var(--theme-text)',
          whiteSpace: 'nowrap',
        }}
      >
        NOE SHIFTICA
      </span>
    </div>
  )
}
