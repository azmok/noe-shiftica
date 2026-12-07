import type { Plugin } from 'payload'

/**
 * brandGraphics：管理画面のロゴ・アイコン・ファビコンを Noe Shiftica のロゴ（09A Halftone N）にする。
 * サイト側のシンボルは BrandMark（同じフォルダ）を使う。
 */
export const brandGraphicsPlugin = (): Plugin => {
  return (config) => {
    config.admin = config.admin || {}
    config.admin.components = config.admin.components || {}
    config.admin.components.graphics = {
      ...(config.admin.components.graphics || {}),
      Icon: '@/plugins/brandGraphics/admin/Icon#BrandIcon',
      Logo: '@/plugins/brandGraphics/admin/Logo#BrandLogo',
    }
    config.admin.meta = {
      ...(config.admin.meta || {}),
      icons: [
        { rel: 'icon', type: 'image/svg+xml', url: '/icon.svg' },
        { rel: 'icon', type: 'image/x-icon', url: '/favicon.ico' },
        { rel: 'apple-touch-icon', url: '/apple-touch-icon.png' },
      ],
    }
    return config
  }
}
