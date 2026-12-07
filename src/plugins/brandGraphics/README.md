# brandGraphics

Noe Shiftica のロゴ（09A Halftone N）を、サイトと管理画面に出すプラグイン。

- `geometry.ts`：網点の形。`full`（13×13、48px 以上）と `small`（7×7、32px 前後まで）。
- `BrandMark.tsx`：シンボルを出す React の部品（インライン SVG）。サイトのナビとフッターが使う。
- `admin/`：管理画面のナビのアイコン（`Icon`）とログイン画面のロゴ（`Logo`）。
- `index.ts`：管理画面の `graphics` とファビコン（`meta.icons`）を差し替える。

ロゴの正本（SVG・色・考え方）は `docs/brand/logo/`。サイトの静的なファイル（`public/icon.svg`・`favicon.ico`・`apple-touch-icon*.png`・`assets/NS_logo_09A.png`・`og/noe-shiftica-default.png`）は、そこの作り方で書き出したもの。
