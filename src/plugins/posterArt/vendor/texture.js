/* eslint-disable */
// Copied from azmok/design-catalog plugins/texture-kit/texture.js @ 06f571c by scripts/sync-poster-kit.mjs. Do not edit here.
/* Texture Kit v1 — ノイズと背景パターン（クラやん・2026-12-06）
 * 依存なし。ブラウザでも Node でも動く（DOM を使わない。文字列を返すだけ）。
 *
 * 使い方（CSS の背景）：
 *   const s = TextureKit.surface({ bg:'#F3F1EC', noise:'film', pattern:'dots', color:'#111' });
 *   Object.assign(el.style, s);            // backgroundColor・backgroundImage・backgroundSize などが入る
 * 使い方（SVG の中）：
 *   svg の先頭に TextureKit.defs('p') を入れ、<rect filter="url(#p-film)" .../> を最前面に重ねる
 *
 * ノイズは SVG の feTurbulence（パーリンノイズ）で作る。色は持たず、透明度だけを持つ黒か白の粒なので、
 * どんな地の色に重ねても色相が変わらない。タイルは stitchTiles で継ぎ目を消している。
 */
(function (root) {
  'use strict';
  const enc = s => 'data:image/svg+xml,' + encodeURIComponent(s).replace(/'/g, '%27').replace(/"/g, '%22');
  const num = (x, d = 3) => +(+x).toFixed(d);

  /* ノイズの種類。f＝細かさ（baseFrequency）、o＝重ねる回数（numOctaves）、type＝fractalNoise か turbulence、
     k＝濃さの倍率、post＝粒を間引く処理（discrete＝点々にする、sparse＝ほこりのようにまばらにする） */
  const NOISE = {
    film:   { label: '細かい粒（フィルム）', f: '0.9',        o: 4, type: 'fractalNoise', k: 1.0, tile: 220 },
    grain:  { label: '中くらいの粒',         f: '0.62',       o: 3, type: 'fractalNoise', k: 1.0, tile: 260 },
    riso:   { label: '粗い粒（リソグラフ）', f: '0.8',        o: 2, type: 'fractalNoise', k: 1.2, tile: 300, post: 'threshold', thr: 0.6, sharp: 20, level: 2.4 },
    paper:  { label: '紙の繊維',             f: '0.012 0.42', o: 3, type: 'turbulence',   k: 0.7, tile: 320, c: 0.29 },
    dust:   { label: 'ほこり（スキャン）',   f: '0.5',        o: 3, type: 'fractalNoise', k: 1.0, tile: 360, post: 'threshold', thr: 0.73, sharp: 25, level: 6 },
    mottle: { label: 'むら（大きな濃淡）',   f: '0.009',      o: 2, type: 'fractalNoise', k: 0.7, tile: 600 }
  };

  /* 繰り返しのパターン。CSS の gradient だけで作る（画像なし） */
  const PATTERN = {
    dots:    { label: 'ドット方眼' },
    grid:    { label: '方眼' },
    ruled:   { label: '罫線（横）' },
    columns: { label: '段の線（縦）' },
    cross:   { label: '十字（トンボ）' },
    hatch:   { label: '斜線' },
    halftone:{ label: '網点（だんだん薄く）' }
  };

  /* 粒の SVG。tone＝'dark'（黒い粒）・'light'（白い粒）、opacity＝濃さ（0〜1、目安 0.06〜0.25） */
  function noiseSVG(kind = 'film', { opacity = 0.14, tone = 'dark', seed = 3, tile } = {}) {
    const n = NOISE[kind] || NOISE.film, size = tile || n.tile, c = tone === 'light' ? 1 : 0;
    let a, post = '';
    if (n.post === 'threshold') {
      // 粗い粒・ほこり：ノイズの値がしきい値を超えた所だけ、縁のはっきりした粒にする（dark は高い側、light は低い側）
      const t = tone === 'light' ? 1 - n.thr : n.thr, sh = n.sharp;
      a = tone === 'light' ? `${num(-sh)} 0 0 0 ${num(sh * t)}` : `${num(sh)} 0 0 0 ${num(-sh * t)}`;
      post = `<feComponentTransfer><feFuncA type="linear" slope="${num(Math.min(1, opacity * n.level))}"/></feComponentTransfer>`;
    } else {
      // 細かい粒など：中心の値からのずれを透明度にする。turbulence は値の中心が低い（約 0.29）ので c で合わせる
      const k = n.k * opacity * 6, mid = n.c || 0.5;
      a = tone === 'light' ? `${num(-k)} 0 0 0 ${num(k * mid)}` : `${num(k)} 0 0 0 ${num(-k * mid)}`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">` +
      `<filter id="n" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">` +
      `<feTurbulence type="${n.type}" baseFrequency="${n.f}" numOctaves="${n.o}" seed="${seed}" stitchTiles="stitch"/>` +
      `<feColorMatrix values="0 0 0 0 ${c}  0 0 0 0 ${c}  0 0 0 0 ${c}  ${a}"/>${post}</filter>` +
      `<rect width="100%" height="100%" filter="url(#n)"/></svg>`;
  }
  const noiseURL = (kind, opts) => enc(noiseSVG(kind, opts));

  /* パターンの CSS（background-image と background-size の組）。color は線や点の色、alpha は濃さ */
  function patternLayer(kind, { color = '#000', alpha = 0.18, size = 24 } = {}) {
    const c = mixAlpha(color, alpha), s = size;
    switch (kind) {
      case 'dots': return { image: `radial-gradient(circle at 1px 1px, ${c} 1px, transparent 1.6px)`, size: `${s}px ${s}px` };
      case 'grid': return { image: `linear-gradient(${c} 1px, transparent 1px), linear-gradient(90deg, ${c} 1px, transparent 1px)`, size: `${s}px ${s}px, ${s}px ${s}px` };
      case 'ruled': return { image: `linear-gradient(${c} 1px, transparent 1px)`, size: `100% ${Math.round(s / 2)}px` };
      case 'columns': return { image: `linear-gradient(90deg, ${c} 1px, transparent 1px)`, size: `${s * 6}px 100%` };
      case 'cross': {
        const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${s * 4}" height="${s * 4}"><path d="M${s * 2 - 4} ${s * 2}h8M${s * 2} ${s * 2 - 4}v8" stroke="${color}" stroke-opacity="${alpha * 2}" stroke-width="1"/></svg>`;
        return { image: `url("${enc(svg)}")`, size: `${s * 4}px ${s * 4}px` };
      }
      case 'hatch': return { image: `repeating-linear-gradient(45deg, ${c} 0 1px, transparent 1px ${Math.round(s / 3)}px)`, size: 'auto' };
      case 'halftone': return { image: `radial-gradient(circle, ${c} 32%, transparent 34%)`, size: `${Math.round(s / 2)}px ${Math.round(s / 2)}px`, mask: 'linear-gradient(160deg, #000, transparent 75%)' };
      default: return null;
    }
  }

  /* 地＋パターン＋ノイズをまとめて、要素の style に入れられる形で返す。
     noise と pattern は省略可。noiseTone を省くと、地の明るさで黒い粒か白い粒かを選ぶ */
  function surface({ bg = '#F4F2EE', noise = 'film', noiseOpacity = 0.12, noiseTone, pattern = null, color, patternAlpha = 0.16, size = 24 } = {}) {
    const tone = noiseTone || (luma(bg) < 0.45 ? 'light' : 'dark');
    const ink = color || (tone === 'light' ? '#FFFFFF' : '#000000');
    const images = [], sizes = [];
    if (noise && NOISE[noise]) { images.push(`url("${noiseURL(noise, { opacity: noiseOpacity, tone })}")`); sizes.push(`${NOISE[noise].tile}px ${NOISE[noise].tile}px`); }
    const p = pattern && patternLayer(pattern, { color: ink, alpha: patternAlpha, size });
    if (p) { images.push(p.image); sizes.push(p.size); }
    return { backgroundColor: bg, backgroundImage: images.join(', ') || 'none', backgroundSize: sizes.join(', ') || 'auto', backgroundRepeat: 'repeat' };
  }

  /* SVG の中で使う <defs>。p は id の頭（同じページに複数の SVG があってもぶつからないように） */
  function defs(p = 'tx', { grain = 0.12, compositeNoise = null } = {}) {
    // source-atop は元の画像のアルファを保ったまま粒を重ねる。
    const atop = kind => kind === compositeNoise ? '<feComposite in2="SourceGraphic" operator="atop"/>' : '';
    const g = num(grain * 6);
    return `<defs>` +
      `<filter id="${p}-film" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="4" seed="7" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${g} 0 0 0 ${num(-g * 0.5)}"/>${atop('film')}</filter>` +
      `<filter id="${p}-filmlight" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="4" seed="11" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  ${num(-g)} 0 0 0 ${num(g * 0.5)}"/></filter>` +
      `<filter id="${p}-grain" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.62" numOctaves="3" seed="9" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${g} 0 0 0 ${num(-g * 0.5)}"/>${atop('grain')}</filter>` +
      `<filter id="${p}-riso" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="2" seed="13" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  20 0 0 0 -12"/><feComponentTransfer><feFuncA type="linear" slope="${num(Math.min(1, grain * 2.2))}"/></feComponentTransfer>${atop('riso')}</filter>` +
      `<filter id="${p}-paper" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="turbulence" baseFrequency="0.012 0.42" numOctaves="3" seed="5" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${num(g * 1.3)} 0 0 0 ${num(-g * 1.3 * 0.29)}"/>${atop('paper')}</filter>` +
      `<filter id="${p}-dust" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.5" numOctaves="3" seed="21" stitchTiles="stitch"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  25 0 0 0 -18.25"/><feComponentTransfer><feFuncA type="linear" slope="0.85"/></feComponentTransfer>${atop('dust')}</filter>` +
      `<filter id="${p}-mottle" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency="0.006" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  ${num(g * 0.22)} 0 0 0 ${num(-g * 0.1)}"/>${atop('mottle')}</filter>` +
      `<filter id="${p}-shadow" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur in="SourceAlpha" stdDeviation="9"/><feOffset dx="-10" dy="12"/><feComponentTransfer><feFuncA type="linear" slope="0.32"/></feComponentTransfer><feMerge><feMergeNode/><feMergeNode in="SourceGraphic"/></feMerge></filter>` +
      `<pattern id="${p}-dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3"/></pattern>` +
      `</defs>`;
  }

  /* 補助：#RRGGBB と濃さから rgba を作る／明るさ（sRGB の輝度） */
  function mixAlpha(hex, a) { const [r, g, b] = rgb(hex); return `rgba(${r},${g},${b},${num(a, 3)})`; }
  function rgb(hex) { const h = String(hex).replace('#', ''); const v = h.length === 3 ? h.split('').map(x => x + x).join('') : h; return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16)); }
  function luma(hex) { const [r, g, b] = rgb(hex).map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }

  root.TextureKit = { version: '1', NOISE, PATTERN, noiseSVG, noiseURL, patternLayer, surface, defs, luma };
})(typeof window !== 'undefined' ? window : globalThis);
