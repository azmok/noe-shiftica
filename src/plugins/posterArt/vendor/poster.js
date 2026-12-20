/* eslint-disable */
// Copied from azmok/design-catalog plugins/poster-kit/poster.js @ 06f571c by scripts/sync-poster-kit.mjs. Do not edit here.
/* Poster Kit v1.3 — 配色トークンで色が変わるポスター10種（クラやん・2026-12-06）
 * 依存：TextureKit（texture.js）。立体タイルだけ three.js（window.THREE があれば使う。なければ SVG で描く）。
 *
 *   const svg = await PosterKit.render('swiss-grid', tokens, { photo: { person, building, hero, plain }, texture: 'film' });
 *   el.innerHTML = svg;                 // 600×840 の SVG（文字列）
 *
 * tokens は Color Studio の generate() の結果（background・foreground・primary・secondary・tertiary・fourth・muted など）。
 * 写真は data URL か URL。無いときは仮の写真（建物は SVG で描いた外壁、人物は SVG の胸像）を使う。
 * 文字や構図は参考画像の写しではなく、このカタログ用に新しく組んだもの。
 */
(function (root) {
  'use strict';
  const W = 600, H = 840;
  const TK = () => root.TextureKit;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SANS = "'Inter Tight','Helvetica Neue',Helvetica,Arial,'Noto Sans JP',sans-serif";
  const MONO = "'IBM Plex Mono','SFMono-Regular',Menlo,'Courier New',monospace";
  const SERIF = "'Playfair Display','Bodoni 72',Didot,Georgia,serif";
  let uid = 0, CUR = {}; // CUR：render() の opts（背景のパターン・ノイズ）

  /* ---------- 色の補助 ---------- */
  const rgb = h => { const v = String(h).replace('#', ''); return [0, 2, 4].map(i => parseInt(v.slice(i, i + 2), 16)); };
  const hex = a => '#' + a.map(x => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('').toUpperCase();
  const mix = (a, b, t) => { const x = rgb(a), y = rgb(b); return hex(x.map((v, i) => v + (y[i] - v) * t)); };
  const luma = h => TK().luma(h);
  const chroma = h => { const [r, g, b] = rgb(h); return (Math.max(r, g, b) - Math.min(r, g, b)) / 255; };
  const onColor = (bg, a = '#FFFFFF', b = '#111111') => { const L = luma(bg); const cr = c => { const l = luma(c); return (Math.max(L, l) + 0.05) / (Math.min(L, l) + 0.05); }; return cr(a) >= cr(b) ? a : b; };
  function palette(g) {
    const paper = g.background || '#F3F1EC', ink = g.foreground || '#111111';
    const accent = g.primary || '#E2462F';
    const second = g.secondary && g.secondary !== accent ? g.secondary : (g.fourth || mix(accent, ink, 0.35));
    const vivid = CUR.amount != null ? accent : chroma(accent) >= 0.25 ? accent : [accent, second].sort((a, b) => chroma(b) - chroma(a))[0];
    return { paper, ink, accent, second, vivid, soft: g.tertiary || mix(paper, accent, 0.18), fourth: g.fourth || mix(accent, paper, 0.4), muted: g.muted || mix(ink, paper, 0.4) };
  }

  /* ---------- 文字の補助 ---------- */
  function text(x, y, s, opts = {}) { if (CUR.bare) return '';
    if (CUR.readable && opts.fill===CUR.surface) opts={...opts,fill:CUR.readable};
    return textRaw(x, y, s, opts); }
  function textRaw(x, y, s, { size = 14, weight = 400, fill = '#111', family = SANS, anchor = 'start', ls = 0, lh = 1.15, fit, italic } = {}) {
    const lines = String(s).split('\n');
    const fitAttr = fit ? ` textLength="${fit}" lengthAdjust="spacingAndGlyphs"` : '';
    return `<text x="${x}" y="${y}" font-family="${esc(family)}" font-size="${size}" font-weight="${weight}"${italic ? ' font-style="italic"' : ''} fill="${fill}" text-anchor="${anchor}" letter-spacing="${ls}">` +
      lines.map((l, i) => `<tspan x="${x}" dy="${i ? size * lh : 0}"${fit ? fitAttr : ''}>${esc(l)}</tspan>`).join('') + `</text>`;
  }
  const deco = s => CUR.bare ? '' : s; // 飾り（ロゴ・ピル・矢印・記号など）。bare（文字と飾りなし）では描かない
  const noiseLayer = (p, kind, opacity = 1) =>
    `<rect width="${W}" height="${H}" filter="url(#${p}-${kind})" opacity="${opacity}" style="pointer-events:none"/>`;
  const grainLayer = (p, kind = 'film', opacity = 1) =>
    !CUR.clear && (!CUR.noise || CUR.noise === 'default') ? noiseLayer(p, kind, opacity) : '';
  const selectedNoise = () => Object.hasOwn(TK().NOISE, CUR.noise) ? CUR.noise : null;
  // 背景のパターン（地の上・中身の下）。dots・grid・ruled・columns・cross・hatch
  function patternLayer(p, kind, ink) {
    if (!kind || kind === 'none') return '';
    const a = 0.16, id = `${p}-bgpat`;
    const cells = {
      dots: `<pattern id="${id}" width="18" height="18" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.1" fill="${ink}" fill-opacity="${a * 2}"/></pattern>`,
      grid: `<pattern id="${id}" width="24" height="24" patternUnits="userSpaceOnUse"><path d="M24 0H0V24" fill="none" stroke="${ink}" stroke-opacity="${a}" stroke-width="0.7"/></pattern>`,
      ruled: `<pattern id="${id}" width="${W}" height="8" patternUnits="userSpaceOnUse"><path d="M0 7.5H${W}" stroke="${ink}" stroke-opacity="${a * 0.8}" stroke-width="0.5"/></pattern>`,
      columns: `<pattern id="${id}" width="${W / 6}" height="${H}" patternUnits="userSpaceOnUse"><path d="M0.5 0V${H}" stroke="${ink}" stroke-opacity="${a}" stroke-width="0.7"/></pattern>`,
      cross: `<pattern id="${id}" width="60" height="60" patternUnits="userSpaceOnUse"><path d="M26 30h8M30 26v8" stroke="${ink}" stroke-opacity="${a * 2.4}" stroke-width="0.9"/></pattern>`,
      hatch: `<pattern id="${id}" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V8" stroke="${ink}" stroke-opacity="${a * 0.9}" stroke-width="0.6"/></pattern>`
    };
    return cells[kind] ? `<defs>${cells[kind]}</defs><rect width="${W}" height="${H}" fill="url(#${id})"/>` : '';
  }
  const frame = (p, body, g, { grain = 0.12, bg, compositeNoise } = {}) =>
    `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="ポスター" style="display:block;width:100%;height:auto;overflow:hidden">` +
    TK().defs(p, { grain, compositeNoise }) + (CUR.clear ? '' : `<rect width="${W}" height="${H}" fill="${bg || palette(g).paper}"/>` + patternLayer(p, CUR.pattern, palette(g).ink)) + body +
    (!CUR.clear && selectedNoise() ? noiseLayer(p, CUR.noise) : '') + `</svg>`;

  /* ---------- 仮の写真 ---------- */
  // 建物：左へ遠ざかる打ち放しの外壁（射影で正しく縮む柱と床）
  function buildingSVG() {
    const xR = 560, xL = 40, topR = 40, botR = 560, topL = 210, botL = 470, wR = 1, wL = (botL - topL) / (botR - topR);
    const at = s => { const d = (1 - s) * wR + s * wL; return { x: ((1 - s) * xR * wR + s * xL * wL) / d, t: ((1 - s) * topR * wR + s * topL * wL) / d, b: ((1 - s) * botR * wR + s * botL * wL) / d, k: ((1 - s) * wR + s * wL) }; };
    const piers = 11, floors = 3, parts = [];
    parts.push(`<defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#CFCFCF"/><stop offset="1" stop-color="#9C9C9C"/></linearGradient><linearGradient id="face" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8E8E8E"/><stop offset="1" stop-color="#D6D6D6"/></linearGradient><filter id="conc"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="3" seed="4"/><feColorMatrix values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.9 0 0 0 -0.35"/><feComposite in2="SourceGraphic" operator="in"/><feMerge><feMergeNode in="SourceGraphic"/><feMergeNode/></feMerge></filter></defs>`);
    parts.push(`<rect width="600" height="600" fill="url(#sky)"/>`);
    // 奥の暗い室内
    const A = at(0), B = at(1);
    parts.push(`<polygon points="${A.x},${A.t} ${B.x},${B.t} ${B.x},${B.b} ${A.x},${A.b}" fill="#2B2B2B"/>`);
    // 床（スラブ）
    for (let f = 0; f <= floors; f++) {
      const v = f / floors, th = 16;
      const p0 = at(0), p1 = at(1);
      const y0 = p0.t + (p0.b - p0.t) * v, y1 = p1.t + (p1.b - p1.t) * v;
      parts.push(`<polygon points="${p0.x},${y0 - th * p0.k} ${p1.x},${y1 - th * p1.k} ${p1.x},${y1 + th * p1.k * 0.4} ${p0.x},${y0 + th * p0.k * 0.4}" fill="#BDBDBD"/>`);
      parts.push(`<polygon points="${p0.x},${y0 + th * p0.k * 0.4} ${p1.x},${y1 + th * p1.k * 0.4} ${p1.x},${y1 + th * p1.k * 1.1} ${p0.x},${y0 + th * p0.k * 1.1}" fill="#5E5E5E"/>`);
    }
    // 柱（正面は明るく、横の面は暗く）
    for (let i = piers - 1; i >= 0; i--) {
      const s = i / (piers - 1), a = at(s), b = at(Math.min(1, s + 0.035)), depth = 26 * a.k;
      parts.push(`<polygon points="${b.x},${b.t} ${b.x - depth},${b.t + depth * 0.25} ${b.x - depth},${b.b + depth * 0.1} ${b.x},${b.b}" fill="#6F6F6F"/>`);
      parts.push(`<polygon points="${a.x},${a.t} ${b.x},${b.t} ${b.x},${b.b} ${a.x},${a.b}" fill="url(#face)"/>`);
    }
    parts.push(`<rect width="600" height="600" fill="#000" opacity="0.06" filter="url(#conc)"/>`);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600"><g filter="url(#conc)">${parts.join('')}</g></svg>`;
  }
  // 人物：胸像のシルエット（仮）。陰影はグラデーション
  function personSVG() {
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 720" width="600" height="720"><defs>` +
      `<radialGradient id="sk" cx="0.38" cy="0.35" r="0.75"><stop offset="0" stop-color="#E8E8E8"/><stop offset="0.6" stop-color="#9A9A9A"/><stop offset="1" stop-color="#3A3A3A"/></radialGradient>` +
      `<linearGradient id="hr" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2A2A2A"/><stop offset="1" stop-color="#050505"/></linearGradient>` +
      `<linearGradient id="sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#D9D9D9"/><stop offset="1" stop-color="#7A7A7A"/></linearGradient></defs>` +
      `<rect width="600" height="720" fill="#FFFFFF" fill-opacity="0"/>` +
      `<path d="M70 720 C90 590 190 545 300 540 C410 545 510 590 530 720 Z" fill="url(#sh)"/>` +
      `<path d="M255 470 L345 470 L355 560 L245 560 Z" fill="#8A8A8A"/>` +
      `<path d="M300 560 L262 640 L300 720 L338 640 Z" fill="#1A1A1A"/>` +
      `<ellipse cx="300" cy="330" rx="118" ry="150" fill="url(#sk)"/>` +
      `<path d="M168 360 C150 210 220 150 305 150 C400 150 455 215 438 365 C430 300 410 255 360 236 C330 270 250 280 195 262 C182 300 178 330 168 360 Z" fill="url(#hr)"/>` +
      `<path d="M168 360 C160 420 170 470 190 500 L210 420 Z M438 365 C446 420 438 470 418 500 L398 420 Z" fill="url(#hr)"/>` +
      `<ellipse cx="258" cy="335" rx="16" ry="7" fill="#2A2A2A"/><ellipse cx="342" cy="335" rx="16" ry="7" fill="#2A2A2A"/>` +
      `<path d="M300 345 L290 400 L306 404" fill="none" stroke="#555" stroke-width="5" stroke-linecap="round"/>` +
      `<path d="M270 432 Q300 446 330 432" fill="none" stroke="#3A3A3A" stroke-width="7" stroke-linecap="round"/></svg>`;
  }
  const svgURL = s => 'data:image/svg+xml,' + encodeURIComponent(s);

  /* ---------- 写真の加工（canvas） ---------- */
  function loadImage(src) {
    return new Promise((ok, ng) => { const im = new Image(); im.onload = () => ok(im); im.onerror = ng; im.crossOrigin = 'anonymous'; im.src = src; });
  }
  // 網点：明るさで点の大きさを変える（45°の格子）。黒い点の透過 PNG を返す
  async function halftone(src, { w = 600, h = 720, cell = 7, angle = 45, color = '#111', gamma = 1.1, contrast = 1.25 } = {}) {
    if (typeof document === 'undefined') return null;
    const im = await loadImage(src);
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); const r = Math.max(w / im.width, h / im.height);
    x.drawImage(im, (w - im.width * r) / 2, (h - im.height * r) / 2, im.width * r, im.height * r);
    const d = x.getImageData(0, 0, w, h).data;
    const out = document.createElement('canvas'); out.width = w * 2; out.height = h * 2;
    const o = out.getContext('2d'); o.fillStyle = color; o.scale(2, 2);
    const a = angle * Math.PI / 180, ca = Math.cos(a), sa = Math.sin(a), R = Math.hypot(w, h);
    for (let v = -R; v < R; v += cell) for (let u = -R; u < R; u += cell) {
      const px = u * ca - v * sa + w / 2, py = u * sa + v * ca + h / 2;
      if (px < 0 || py < 0 || px >= w || py >= h) continue;
      const i = (Math.floor(py) * w + Math.floor(px)) * 4; if (d[i + 3] < 20) continue;
      let L = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      L = Math.min(1, Math.max(0, (L - 0.5) * contrast + 0.5)) ** gamma;
      const rad = cell * 0.62 * Math.sqrt(1 - L); if (rad < 0.25) continue;
      o.beginPath(); o.arc(px, py, rad, 0, Math.PI * 2); o.fill();
    }
    return out.toDataURL('image/png');
  }

  /* ---------- 1. Swiss Grid（罫線の方眼と大きな小文字） ---------- */
  function swissGrid(g, o) {
    const p = 'pk' + (++uid), c = palette(g), m = 30, cols = 4, cw = (W - m * 2) / cols, rowH = 128;
    let b = '';
    // 細い横罫（行送り）と段・行の線
    b += `<g stroke="${c.ink}" stroke-opacity="0.09" stroke-width="0.5">` + Array.from({ length: Math.floor((H - 60) / 6) }, (_, i) => `<line x1="${m}" x2="${W - m}" y1="${30 + i * 6}" y2="${30 + i * 6}"/>`).join('') + `</g>`;
    b += `<g stroke="${c.accent}" stroke-opacity="0.55" stroke-width="0.8">` + Array.from({ length: cols + 1 }, (_, i) => `<line x1="${m + i * cw}" x2="${m + i * cw}" y1="30" y2="${H - 34}"/>`).join('') + Array.from({ length: 7 }, (_, i) => `<line x1="${m}" x2="${W - m}" y1="${30 + i * rowH}" y2="${30 + i * rowH}"/>`).join('') + `</g>`;
    // 上の段組の小さい文章
    const para = ['colour is never seen alone.', 'it changes with what sits', 'next to it, so the system', 'defines steps by contrast', 'to the paper, not by fixed', 'lightness values.'];
    const para2 = ['twelve steps are solved', 'for a target ratio against', 'the ground. the key colour', 'keeps its place on the', 'nearest step, and roles', 'pick steps by contrast.'];
    b += text(m + cw * 2 + 4, 42, para.join('\n'), { size: 7.6, fill: c.ink, lh: 1.28 });
    b += text(m + cw * 3 + 4, 42, para2.join('\n'), { size: 7.6, fill: c.ink, lh: 1.28 });
    b += text(m + 2, 30 + rowH + 40, 'colour study', { size: 27, weight: 400, fill: c.ink, ls: -0.6 });
    b += text(m + cw * 2 + 2, 30 + rowH + 40, 'tone scale', { size: 27, weight: 400, fill: c.ink, ls: -0.6 });
    b += text(m + cw * 2 + 2, 30 + rowH + 78, '1.05 – 13 : 1', { size: 33, weight: 400, fill: c.accent, ls: -0.8 });
    b += text(m - 2, 30 + rowH * 3 + 10, 'farbe\nsystem', { size: 104, weight: 400, fill: c.ink, ls: -5, lh: 0.84 });
    // 色の塊：下の2行ぶん、右下を残す
    const y0 = o.amount == null ? 552 : Math.max(533, 800 - o.amount*W*H/540);
    const areaPath = `M${m} ${y0}H${W - m}V${H - 34}H${m + cw * 2}V${o.amount == null ? y0 + rowH * 2 - 8 : 800}H${m}Z`;
    b += `<path d="${areaPath}" fill="${c.accent}"/>`;
    // Color Kit splits only this existing accent shape; outside callers retain the original.
    if (o.areaRoles && c.accent !== c.second && o.accentSplit < 1) {
      const split = m + (W - m * 2) * Math.max(0, Math.min(1, o.accentSplit));
      b += `<defs><clipPath id="${p}-area"><path d="${areaPath}"/></clipPath></defs><rect x="${split}" y="${y0}" width="${W-m-split}" height="${H-y0}" clip-path="url(#${p}-area)" fill="${c.second}"/>`;
    }
    b += `<g stroke="${mix(c.accent, c.ink, 0.25)}" stroke-opacity="0.45" stroke-width="0.6">` + Array.from({ length: cols - 1 }, (_, i) => `<line x1="${m + (i + 1) * cw}" x2="${m + (i + 1) * cw}" y1="${y0}" y2="${H - 34}"/>`).join('') + `</g>`;
    b += text(m, H - 18, 'design-catalog / color studio', { size: 6.5, fill: c.ink });
    b += text(m + cw, H - 18, 'sgcs engine v3', { size: 6.5, fill: c.ink });
    b += grainLayer(p, 'film', 0.7) + grainLayer(p, 'mottle', 0.5);
    return frame(p, b, g);
  }

  /* ---------- 2. Swiss Arcs（半円と四分円のモジュール） ---------- */
  function swissArcs(g, o) {
    const p = 'pk' + (++uid), c = palette(g), m = 34, gap = o.amount == null ? 8 : Math.max(6, 42-o.amount*108), cell = (W - m * 2 - gap * 3) / 4;
    const C = (i, j) => ({ x: m + i * (cell + gap), y: m + j * (cell + gap) });
    let f = c.accent; let b = '';
    // 1マス＝cell。形は各マスの中に収める（大きい四分円だけ2×2）
    const sh = {
      Q: (x, y, s, corner) => { const pts = { br: [x + s, y + s, `M${x + s} ${y + s}H${x}A${s} ${s} 0 0 1 ${x + s} ${y}Z`], tl: [x, y, `M${x} ${y}H${x + s}A${s} ${s} 0 0 1 ${x} ${y + s}Z`], tr: [x + s, y, `M${x + s} ${y}V${y + s}A${s} ${s} 0 0 1 ${x} ${y}Z`], bl: [x, y + s, `M${x} ${y + s}V${y}A${s} ${s} 0 0 1 ${x + s} ${y + s}Z`] }; return `<path d="${pts[corner][2]}" fill="${f}"/>`; },
      U: (x, y, s) => `<path d="M${x} ${y}H${x + s}V${y + s / 2}A${s / 2} ${s / 2} 0 0 1 ${x} ${y + s / 2}Z" fill="${f}"/>`,
      N: (x, y, s) => `<path d="M${x} ${y + s}H${x + s}V${y + s / 2}A${s / 2} ${s / 2} 0 0 0 ${x} ${y + s / 2}Z" fill="${f}"/>`,
      L: (x, y, s) => `<path d="M${x + s} ${y}H${x + s / 2}A${s / 2} ${s / 2} 0 0 0 ${x + s / 2} ${y + s}H${x + s}Z" fill="${f}"/>`,
      O: (x, y, s) => `<circle cx="${x + s / 2}" cy="${y + s / 2}" r="${s / 2}" fill="${f}"/>`,
      S: (x, y, s) => `<rect x="${x}" y="${y}" width="${s}" height="${s}" fill="${f}"/>`
    };
    const big = cell * 2 + gap, A = C(0, 0);
    b += sh.Q(A.x, A.y, big, 'br');
    [['N', 2, 0], ['S', 3, 0], ['O', 2, 1], ['L', 3, 1], ['U', 0, 2], ['U', 1, 2], ['Q', 2, 2, 'tr'], ['S', 2, 3], ['Q', 3, 3, 'tl']].forEach(([k, i, j, cn],index,shapes) => { const { x, y } = C(i, j); if(o.areaRoles && c.accent!==c.second)f=index>=Math.ceil(shapes.length*o.accentSplit)?c.second:c.accent; b += k === 'Q' ? sh.Q(x, y, cell, cn) : sh[k](x, y, cell); });
    f=o.areaRoles?c.ink:c.accent;
    const ty = m + (cell + gap) * 4 + 26;
    b += text(m, ty, 'Order in colour —\ncontrast first,\nhue second.', { size: 14.5, fill: f, lh: 1.12 });
    b += text(m + (cell + gap) * 2, ty, 'Farbe:', { size: 21, weight: 600, fill: f });
    b += text(m + (cell + gap) * 2, ty + 24, 'Kontrast', { size: 13, fill: f });
    b += text(m + (cell + gap) * 3, ty, 'Farbe:', { size: 21, weight: 600, fill: f });
    b += text(m + (cell + gap) * 3, ty + 24, 'Ton', { size: 13, fill: f });
    b += text(m - 4, H - 34, 'Farbe', { size: 196, weight: 400, fill: f, ls: -6, fit: W - m * 2 + 8 });
    b += grainLayer(p, 'film', 0.8);
    return frame(p, b, g);
  }

  /* ---------- 3. Swiss Photo（写真と赤い面の組） ---------- */
  function swissPhoto(g, o) {
    const p = 'pk' + (++uid), c = palette(g), m = 30, img = (o.photo && o.photo.building) || svgURL(buildingSVG());
    let b = '';
    b += text(m, 46, 'Internationale\nFarbgestaltung\nStudie', { size: 10.5, fill: c.ink, lh: 1.25 });
    b += text(150, 46, 'Kyoto\nJapan\n2026', { size: 10.5, fill: c.ink, lh: 1.25 });
    b += text(290, 46, 'A colour scale built from contrast\nto the paper: twelve steps, each\nsolved for a target ratio.', { size: 8.6, fill: c.ink, lh: 1.32 });
    b += text(W - m, 76, '12', { size: 54, weight: 700, fill: c.accent, anchor: 'end', ls: -2 });
    b += text(m - 3, 210, 'Colour\nscale', { size: 112, weight: 700, fill: c.ink, ls: -5, lh: 0.86 });
    // 右の色の面
    b += `<rect x="${570-(o.amount == null ? 132 : Math.min(168,132+o.amount*96))}" y="120" width="${o.amount == null ? 132 : Math.min(168,132+o.amount*96)}" height="318" fill="${c.accent}"/>`;
    b += text(450, 384, 'Contrast\nTone\nOrder', { size: 13, weight: 500, fill: onColor(c.accent, '#FFFFFF', c.ink), lh: 1.2 });
    // 写真（白黒に）
    b += `<defs><filter id="${p}-bw" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer><feFuncR type="linear" slope="1.15" intercept="-0.06"/><feFuncG type="linear" slope="1.15" intercept="-0.06"/><feFuncB type="linear" slope="1.15" intercept="-0.06"/></feComponentTransfer></filter><clipPath id="${p}-ph"><rect x="188" y="438" width="250" height="250"/></clipPath></defs>`;
    b += `<g clip-path="url(#${p}-ph)"><image href="${img}" x="188" y="438" width="250" height="250" preserveAspectRatio="xMidYMid slice" filter="url(#${p}-bw)"/></g>`;
    b += text(m, 470, 'Steps', { size: 11.5, weight: 500, fill: c.accent }) + text(m, 486, '1.05 Paper\n1.45 Surface\n3.0 Edge\n4.6 Text\n8.0 Strong', { size: 11.5, fill: c.ink, lh: 1.36 });
    b += text(452, 470, 'A scale that keeps\nits ratios on any\npalette.', { size: 11, fill: c.ink, lh: 1.32 });
    b += deco(`<path d="M470 552h44M492 530v44" stroke="${c.ink}" stroke-width="9"/>`);
    b += deco(`<rect x="452" y="600" width="118" height="94" fill="url(#${p}-dots)" fill-opacity="0.55" style="color:${c.ink}"/>`);
    b += `<rect x="${m}" y="688" width="118" height="118" fill="${c.accent}"/>`;
    b += text(160, 742, 'Kyoto', { size: 52, weight: 700, fill: c.ink, ls: -2 });
    const cols = [['Design Catalog', 'Color Studio', 'Engine v3'], ['WCAG 2 AA', 'APCA guide'], ['12 steps', '1.05 – 13 : 1', 'OKLCH']];
    cols.forEach((t, i) => { const x = 160 + i * 140; if (i) b += deco(`<line x1="${x - 10}" x2="${x - 10}" y1="764" y2="808" stroke="${c.ink}" stroke-width="0.8"/>`); b += text(x, 776, t.join('\n'), { size: 9.6, fill: c.ink, lh: 1.3 }); });
    b += grainLayer(p, 'film', 0.7) + grainLayer(p, 'mottle', 0.45);
    return frame(p, b.replace(`fill="url(#${p}-dots)"`, `fill="url(#${p}-dots)"`), g).replace(`<pattern id="${p}-dots" width="16" height="16" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.3"/>`, `<pattern id="${p}-dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.25" fill="${c.ink}"/>`);
  }

  /* ---------- 4. Tiles（立体タイル：three.js、なければ SVG） ---------- */
  const TILE_MAP = (() => { // 8×9 の高さの地図（0＝平ら、1〜3＝飛び出す）。左上は Primary、右下は Primary の面に白い箱
    const rows = [
      '22001000', '22101000', '00200010', '00011001', '11020100', '00121010', '01002001', '00010000', '00000000'];
    return rows.map(r => r.split('').map(Number));
  })();
  async function tilesImage(c) {
    const THREE = root.THREE; if (!THREE || typeof document === 'undefined') return null;
    try {
      const w = 1200, h = 1680, cvs = document.createElement('canvas'); cvs.width = w; cvs.height = h;
      const r = new THREE.WebGLRenderer({ canvas: cvs, antialias: true, preserveDrawingBuffer: true, alpha: false });
      r.setSize(w, h, false); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
      if ('outputEncoding' in r) r.outputEncoding = THREE.sRGBEncoding;
      const scene = new THREE.Scene(); scene.background = new THREE.Color(c.paper); if (scene.background.convertSRGBToLinear) scene.background.convertSRGBToLinear();
      const cols = 8, rows = 9, s = 1;
      const cam = new THREE.OrthographicCamera(-cols / 2 - 0.1, cols / 2 + 0.1, rows / 2 + 0.1, -rows / 2 - 0.1, 0.1, 100);
      cam.position.set(0.6, -0.9, 20); cam.lookAt(0, 0, 0);
      scene.add(new THREE.HemisphereLight(0xffffff, 0xb8b8b8, 0.78));
      const sun = new THREE.DirectionalLight(0xffffff, 0.62); sun.position.set(7, 10, 13); sun.castShadow = true;
      sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 }); sun.shadow.radius = 6; sun.shadow.bias = -0.0006;
      scene.add(sun);
      const col = h => { const c3 = new THREE.Color(h); return c3.convertSRGBToLinear ? c3.convertSRGBToLinear() : c3; }; // 色を sRGB から線形へ（出力で sRGB に戻す）
      const mat = h => new THREE.MeshStandardMaterial({ color: col(h), roughness: 0.82, metalness: 0 });
      const white = mix(c.paper, '#FFFFFF', 0.6), A = mat(c.vivid), Wm = mat(white);
      // 床：左上は白、斜めの境目から下は Primary
      for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
        const lower = j + i * 0.35 > (CUR.amount == null ? 4.6 : 8-10*CUR.amount);
        const hgt = TILE_MAP[j][i];
        const isBox = hgt > 0;
        const color = isBox ? (lower ? Wm : A) : (lower ? A : Wm);
        const g = new THREE.BoxGeometry(s * 0.985, s * 0.985, 0.2 + hgt * 0.45);
        const m = new THREE.Mesh(g, color); m.position.set(i - cols / 2 + 0.5, rows / 2 - j - 0.5, (0.2 + hgt * 0.45) / 2);
        m.castShadow = true; m.receiveShadow = true; scene.add(m);
        if (isBox && (i + j) % 2 === 0) { // 小さい箱を足して、参考の「段差」の感じを出す
          const sg = new THREE.BoxGeometry(0.42, 0.42, 0.3); const sm = new THREE.Mesh(sg, Wm);
          sm.position.set(m.position.x + 0.45, m.position.y - 0.45, 0.2 + hgt * 0.45 + 0.15); sm.castShadow = true; sm.receiveShadow = true; scene.add(sm);
        }
      }
      r.render(scene, cam);
      const url = cvs.toDataURL('image/jpeg', 0.9); r.dispose(); return url;
    } catch (e) { return null; }
  }
  function tilesSVG(c) { // three.js が無いときの代わり：上からの光と、左下へ落ちる影
    const cols = 8, rows = 9, cw = W / cols, ch = H / rows, out = [];
    const white = mix(c.paper, '#FFFFFF', 0.6);
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const lower = j + i * 0.35 > (CUR.amount == null ? 4.6 : 8-10*CUR.amount), hgt = TILE_MAP[j][i], x = i * cw, y = j * ch;
      const base = lower ? c.vivid : white;
      out.push(`<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${base}" stroke="${mix(base, '#000', 0.12)}" stroke-width="0.6"/>`);
      if (hgt) {
        const top = hgt ? (lower ? white : ((i + j) % 3 === 0 ? white : c.vivid)) : base, d = 6 + hgt * 7;
        out.push(`<rect x="${x - d * 0.8}" y="${y + d}" width="${cw}" height="${ch}" fill="#000" opacity="0.22" filter="url(#SHADOW)"/>`);
        out.push(`<polygon points="${x},${y + ch} ${x + d * 0.3},${y + ch + d * 0.5} ${x + cw + d * 0.3},${y + ch + d * 0.5} ${x + cw},${y + ch}" fill="${mix(top, '#000', 0.28)}"/>`);
        out.push(`<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="${top}"/>`);
        out.push(`<rect x="${x}" y="${y}" width="${cw}" height="${ch}" fill="url(#TOPLIGHT)"/>`);
      }
    }
    return `<defs><filter id="SHADOW" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter><linearGradient id="TOPLIGHT" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.35"/><stop offset="1" stop-color="#000" stop-opacity="0.06"/></linearGradient></defs>` + out.join('');
  }
  function tiles(g, o, shot) {
    const p = 'pk' + (++uid), c = palette(g);
    let b = shot ? `<image href="${shot}" width="${W}" height="${H}" preserveAspectRatio="none"/>` : tilesSVG(c);
    const lab = onColor(c.paper, c.vivid, c.ink);
    b += text(40, 34, 'KYOTO', { size: 7.5, fill: lab, ls: 1.5 }) + text(190, 34, 'STUDIO', { size: 7.5, fill: lab, ls: 1.5 }) + text(320, 34, '“ Contrast-first colour ”', { size: 11, fill: lab, weight: 500 }) + text(530, 34, 'STEPS', { size: 7.5, fill: lab, ls: 1.5 });
    b += deco(`<line x1="236" x2="460" y1="246" y2="246" stroke="${c.vivid}" stroke-width="1"/>`) + text(236, 268, 'TWELVE STEPS · RATIO TO PAPER', { size: 6.8, fill: lab, ls: 1 });
    b += text(470, 150, '››››', { size: 26, fill: c.vivid, weight: 700, ls: -2 });
    const dots = (x0, y0, f) => Array.from({ length: 14 }, (_, k) => `<rect x="${x0 + (k % 4) * 16 + (k > 9 ? 8 : 0)}" y="${y0 + Math.floor(k / 4) * 16}" width="8" height="8" fill="${f}"/>`).join('');
    b += deco(dots(470, 330, mix(c.paper, '#FFFFFF', 0.7)) + dots(40, 660, mix(c.paper, '#FFFFFF', 0.85)));
    b += text(560, 803, 'TONE CHAIN', { size: 48, weight: 800, fill: onColor(c.vivid, '#FFFFFF', c.ink), anchor: 'end', ls: 0.5 });
    b += grainLayer(p, 'film', 0.55);
    return frame(p, b, g);
  }

  /* ---------- 5. Glass Tiles（すりガラスの角丸タイルと色の場） ---------- */
  function glass(g, o) {
    const p = 'pk' + (++uid), c = palette(g), cell = 100, gap = 8, x0 = -10, y0 = 230;
    let b = `<defs><radialGradient id="${p}-field" cx="0.6" cy="0.72" r="${o.amount == null ? .62 : .42+o.amount}"><stop offset="0" stop-color="${c.accent}"/><stop offset="0.45" stop-color="${c.fourth}"/><stop offset="1" stop-color="${c.paper}" stop-opacity="0"/></radialGradient>` +
      `<radialGradient id="${p}-field2" cx="0.85" cy="0.85" r="0.45"><stop offset="0" stop-color="${c.second}" stop-opacity="0.85"/><stop offset="1" stop-color="${c.second}" stop-opacity="0"/></radialGradient>` +
      `<linearGradient id="${p}-hl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0.75"/><stop offset="0.35" stop-color="#fff" stop-opacity="0.1"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>` +
      `<filter id="${p}-blur" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="22"/></filter>` +
      `<clipPath id="${p}-tiles">` + Array.from({ length: 7 * 6 }, (_, k) => { const i = k % 6, j = Math.floor(k / 6); return `<rect x="${x0 + i * (cell + gap)}" y="${y0 + j * (cell + gap)}" width="${cell}" height="${cell}" rx="22"/>`; }).join('') + `</clipPath></defs>`;
    // 外の淡い格子
    b += `<g fill="none" stroke="${mix(c.paper, c.ink, 0.08)}" stroke-width="1">` + Array.from({ length: 9 * 6 }, (_, k) => { const i = k % 6, j = Math.floor(k / 6); return `<rect x="${x0 + i * (cell + gap)}" y="${-200 + y0 % (cell + gap) + j * (cell + gap)}" width="${cell}" height="${cell}" rx="22"/>`; }).join('') + `</g>`;
    // タイルの中だけ色の場をぼかして見せる
    b += `<g clip-path="url(#${p}-tiles)"><rect width="${W}" height="${H}" fill="${c.paper}"/><g filter="url(#${p}-blur)"><rect width="${W}" height="${H}" fill="url(#${p}-field)"/><rect width="${W}" height="${H}" fill="url(#${p}-field2)"/></g></g>`;
    b += `<g fill="none" stroke="url(#${p}-hl)" stroke-width="2.2">` + Array.from({ length: 7 * 6 }, (_, k) => { const i = k % 6, j = Math.floor(k / 6); return `<rect x="${x0 + i * (cell + gap) + 1.5}" y="${y0 + j * (cell + gap) + 1.5}" width="${cell - 3}" height="${cell - 3}" rx="20.5"/>`; }).join('') + `</g>`;
    // 文字
    b += deco(`<rect x="48" y="58" width="22" height="22" rx="5" fill="${c.ink}"/>`) + text(80, 76, 'Studio', { size: 20, weight: 600, fill: c.ink });
    b += deco(`<rect x="520" y="0" width="56" height="230" rx="6" fill="${c.accent}"/>` + `<text x="548" y="200" transform="rotate(-90 548 200)" font-family="${esc(SANS)}" font-size="16" font-weight="700" fill="${onColor(c.accent)}">sgcs.studio</text>`);
    b += text(290, 360, 'Tone\nthat reads', { size: 66, weight: 500, fill: c.ink, ls: -2.6, lh: 0.98 });
    b += text(292, 470, 'Contrast-first colour', { size: 20, weight: 400, fill: c.ink });
    const pill = (y, t) => `<rect x="292" y="${y}" width="${24 + t.length * 11}" height="40" rx="20" fill="#FFFFFF" fill-opacity="0.92"/>` + text(304, y + 26, t, { size: 18, fill: c.ink });
    b += deco(pill(510, 'Paper') + pill(560, 'Steps') + pill(610, 'Accent'));
    b += deco(`<path d="M60 780h22v26l-11-8-11 8z" fill="${c.accent}"/>`) + text(250, 802, 'design-catalog', { size: 15, fill: c.ink }) + text(400, 802, 'Kyoto', { size: 15, fill: c.ink }) + text(470, 802, '12 steps', { size: 15, fill: c.ink });
    b += grainLayer(p, 'film', 0.35);
    return frame(p, b, g, { bg: mix(c.paper, '#FFFFFF', 0.5) });
  }

  /* ---------- 6. Reeded（縦縞ガラスのグラデーション） ---------- */
  function reeded(g, o) {
    const p = 'pk' + (++uid), c = palette(g);
    const deep = mix(c.accent, '#000000', 0.55), glow = mix(c.fourth, '#FFFFFF', 0.25);
    // 縦の縞の変位マップ：赤の濃さを 0→1 の鋸歯にした 24px 周期の縞
    const stripe = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><defs><linearGradient id="s" x1="0" x2="1"><stop offset="0" stop-color="rgb(0,128,0)"/><stop offset="1" stop-color="rgb(255,128,0)"/></linearGradient><pattern id="p" width="24" height="${H}" patternUnits="userSpaceOnUse"><rect width="24" height="${H}" fill="url(#s)"/></pattern></defs><rect width="${W}" height="${H}" fill="url(#p)"/></svg>`;
    let b = `<defs><filter id="${p}-soft" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="55"/></filter>` +
      `<filter id="${p}-reed" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feImage href="${svgURL(stripe)}" x="0" y="0" width="${W}" height="${H}" result="m" preserveAspectRatio="none"/><feDisplacementMap in="SourceGraphic" in2="m" scale="46" xChannelSelector="R" yChannelSelector="G"/></filter>` +
      `<linearGradient id="${p}-edge" x1="0" x2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset="0.86" stop-color="#fff" stop-opacity="0.0"/><stop offset="0.93" stop-color="#fff" stop-opacity="0.28"/><stop offset="1" stop-color="#000" stop-opacity="0.18"/></linearGradient>` +
      `<pattern id="${p}-ribs" width="24" height="${H}" patternUnits="userSpaceOnUse"><rect width="24" height="${H}" fill="url(#${p}-edge)"/></pattern></defs>`;
    b += `<g filter="url(#${p}-reed)"><g filter="url(#${p}-soft)"><rect x="-80" y="-80" width="${W + 160}" height="${H + 160}" fill="${deep}"/>` +
      `<ellipse cx="160" cy="300" rx="${o.amount == null ? 210 : 110+o.amount*350}" ry="260" fill="${c.accent}"/><ellipse cx="420" cy="230" rx="170" ry="210" fill="${glow}"/>` +
      `<ellipse cx="380" cy="600" rx="220" ry="150" fill="${c.second}" opacity="0.85"/><ellipse cx="120" cy="720" rx="200" ry="120" fill="${mix(c.ink, '#000', 0.4)}"/></g></g>`;
    b += `<rect width="${W}" height="${H}" fill="url(#${p}-ribs)"/>`;
    const fg = '#FFFFFF';
    b += deco(`<rect x="36" y="34" width="112" height="28" rx="14" fill="none" stroke="${fg}" stroke-opacity="0.85"/>`) + text(92, 53, '600 × 840', { size: 11, fill: fg, anchor: 'middle' });
    b += deco(`<path d="M418 48h28m-7-6 7 6-7 6" stroke="${fg}" fill="none" stroke-width="1.4"/>`) + text(458, 53, 'SGCS ENGINE V3', { size: 11, fill: fg, ls: 0.6 });
    b += text(W / 2, 382, 'COLOUR\nDEPTH', { size: 84, weight: 200, fill: fg, anchor: 'middle', ls: -1, lh: 0.98 });
    b += deco(`<rect x="186" y="480" width="228" height="34" rx="17" fill="none" stroke="${fg}" stroke-opacity="0.8"/>`) + text(W / 2, 502, 'REEDED GLASS FIELD', { size: 12, fill: fg, anchor: 'middle', ls: 1.2 });
    const cols = [['PAPER', 'The ground every step is\nmeasured against'], ['STEPS', 'Twelve ratios from\n1.05 to 13'], ['ACCENT', 'Placed on the nearest\nstep, untouched']];
    cols.forEach(([h, t], i) => { const x = 36 + i * 186; b += text(x, 742, h, { size: 11.5, weight: 500, fill: fg, ls: 0.6 }); b += deco(`<line x1="${x}" x2="${x + 160}" y1="756" y2="756" stroke="${fg}" stroke-opacity="0.5"/>`); b += text(x, 776, t, { size: 10, fill: fg, lh: 1.35 }); });
    b += grainLayer(p, 'filmlight', 0.7) + grainLayer(p, 'film', 0.5);
    return frame(p, b, g, { bg: deep });
  }

  /* ---------- 7. Halftone Collage（網点の人物とスキャンの質感） ---------- */
  function loadHalftone(g, o) {
    const src = o.photo?.person || svgURL(personSVG());
    return halftone(src, { w: 600, h: 720, cell: 6.2, color: '#0E0E0E' }).catch(() => null);
  }
  function collage(g, o, dots) {
    const p = 'pk' + (++uid), c = palette(g);
    const card = c.vivid, paper = o.amount == null ? mix(c.paper, '#BDBDBD', 0.45) : c.paper;
    let b = '';
    b += `<rect width="${W}" height="${H}" filter="url(#${p}-paper)" opacity="${o.amount == null ? .9 : .22}"/>`;
    // 上の黒い帯（独自の記号）
    b += deco(`<path d="M0 0H${W}V36H330l-10 8H0Z" fill="#111"/>`) + text(14, 24, 'SGCS · TONE-TYPE →', { size: 12, fill: '#EDEDED', family: MONO, ls: 1 });
    b += deco(`<g fill="none" stroke="#EDEDED" stroke-width="1.2"><path d="M300 12h18v14h-18zM330 19h14"/><circle cx="360" cy="19" r="6"/></g>`);
    b += deco(`<g>` + Array.from({ length: 16 }, (_, i) => `<path d="M${400 + i * 10} 30l10-20h5l-10 20z" fill="#EDEDED"/>`).join('') + `</g>`) + text(588, 24, '12×', { size: 12, fill: '#EDEDED', family: MONO, anchor: 'end' });
    // 色の札と白抜きの大きい字
    b += `<rect x="64" y="70" width="474" height="${o.amount == null ? 640 : Math.min(660,450+o.amount*580)}" rx="18" fill="${card}"/>`;
    b += text(84, 300, 'TONE', { size: 236, weight: 900, fill: o.amount == null ? '#FFFFFF' : onColor(card,'#FFFFFF','#000000'), fit: 434, ls: -8 });
    const ink = onColor(card, '#FFFFFF', '#111111');
    b += text(408, 140, 'KYOTO DESIGN\nCATALOG\nCOLOUR STUDY', { size: 11, fill: ink, family: MONO, lh: 1.25, weight: 700 });
    b += text(90, 410, 'DESIGN CATALOG\nCOLOUR STUDIO\nENGINE V3', { size: 10, fill: ink, family: MONO, lh: 1.3, weight: 700 });
    b += text(470, 560, '06 DEC\n2026', { size: 22, fill: ink, family: MONO, lh: 1.15, weight: 700, anchor: 'middle' });
    // 網点の人物
    if (dots) b += `<image href="${dots}" x="40" y="96" width="520" height="624" preserveAspectRatio="xMidYMid meet"/>`;
    b += text(206, 486, 'Ton', { size: 54, weight: 900, fill: '#FFFFFF', family: SERIF, italic: true });
    // 破れた紙の下端
    let edge = `M0 ${H}V700`; for (let x = 0; x <= W; x += 12) edge += `L${x} ${700 + ((x * 7919) % 23) - 11}`; edge += `V${H}Z`;
    b += `<path d="${edge}" fill="#141414"/>` + `<path d="${edge}" fill="#fff" filter="url(#${p}-dust)" opacity="0.5"/>`;
    b += text(560, 800, 'ANTI', { size: 92, weight: 900, fill: card, anchor: 'end', ls: -2 });
    b += grainLayer(p, 'film', 1) + grainLayer(p, 'dust', 0.35);
    return frame(p, b, g, { bg: paper, grain: 0.16 });
  }

  /* ---------- 8. Duotone（2色刷りの人物と大きい字） ---------- */
  /* 写真を白黒にして「濃い色→Primary→地」の3段に置き換えるフィルター。duotone とアップロード画像のみ（plain-photo）で共有（クラやん 2026-12-11） */
  function duoFilter(p, c) {
    /* 明るい側はいつも「地と墨の明るい方」。ダークでは地が暗くなるので、地をそのまま使うと写真の明暗が逆になる（あずま 2026-12-20） */
    const light = luma(c.paper) >= luma(c.ink) ? c.paper : c.ink;
    const tone = c.accent, dk = rgb(mix(tone, '#000000', 0.55)).map(v => v / 255), rr = rgb(tone).map(v => v / 255), pp = rgb(light).map(v => v / 255);
    return `<defs><filter id="${p}-duo" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer>` +
      ['R', 'G', 'B'].map((ch, i) => `<feFunc${ch} type="table" tableValues="${dk[i].toFixed(3)} ${rr[i].toFixed(3)} ${pp[i].toFixed(3)}"/>`).join('') + `</feComponentTransfer></filter></defs>`;
  }
  function duotone(g, o) {
    const p = 'pk' + (++uid), c = palette(g), src = (o.photo && o.photo.person) || svgURL(personSVG());
    const tone = c.accent, letter = c.second;
    let b = duoFilter(p, c);
    b += deco(`<rect x="30" y="30" width="96" height="96" fill="${tone}"/>`) + text(40, 58, 'CCCC\nSSSS\n////\n1212', { size: 15, weight: 800, fill: onColor(tone), lh: 1.05, ls: 1 });
    b += text(142, 52, 'COLOUR STUDIO\nOF TODAY', { size: 22, weight: 800, fill: tone, lh: 1.05 });
    b += text(142, 106, 'DIRECTION · CONTRAST FIRST', { size: 8, weight: 700, fill: tone, ls: 0.6 });
    b += text(570, 52, 'ISSUE', { size: 22, weight: 800, fill: tone, anchor: 'end' }) + text(570, 78, '12/26', { size: 22, weight: 800, fill: tone, anchor: 'end' });
    b += text(28, 330, 'TO\nNE', { size: 210, weight: 800, fill: letter, lh: 0.84, ls: -6 });
    b += text(30, 760, '1', { size: 210, weight: 800, fill: letter }) + text(330, 760, '2', { size: 210, weight: 800, fill: letter });
    // 表紙用の透過版でも、人物の透明度を保ったまま画像にノイズを重ねる。
    const compositeNoise = CUR.clear && selectedNoise();
    const portrait = `<image href="${src}" x="120" y="150" width="${o.amount == null ? 420 : Math.min(450,290+o.amount*420)}" height="504" preserveAspectRatio="xMidYMid meet" filter="url(#${p}-duo)"/>`;
    b += compositeNoise ? `<g filter="url(#${p}-${compositeNoise})">${portrait}</g>` : portrait;
    b += `<path d="M150 560 L470 560 L560 760 L60 760 Z" fill="${tone}" opacity="0.0"/>`;
    b += deco(`<rect x="456" y="610" width="114" height="116" fill="${tone}"/>`) + text(466, 632, 'COLOUR STUDIO\n— SGCS V3\nKYOTO\n12 STEPS', { size: 8.4, weight: 700, fill: onColor(tone), lh: 1.3 });
    b += text(30, 796, 'PARTNERS', { size: 6, weight: 700, fill: tone, ls: 0.8 });
    ['design-catalog', 'color studio', 'texture kit', 'poster kit'].forEach((t, i) => { b += text(30 + i * 120, 818, t, { size: 12, weight: 800, fill: c.ink }); });
    b += grainLayer(p, 'film', 0.6);
    return frame(p, b, g, { compositeNoise });
  }

  /* ---------- 9. 記事のヒーロー画像（モノトーン。クラやん 2026-12-09） ----------
   * 写真は o.photo.hero（記事のヒーロー画像の data URL か URL）。無いときは仮の建物。
   * プライマリーの一番濃い段〜一番淡い段の2色に置き換える（o.mono）。横長の画像も切らずに入れる（xMidYMid meet）。
   * bare（記事の先頭）は地を透かすので、画像の外はページの地になる。 */
  function heroPhoto(g, o) {
    const p = 'pk' + (++uid), c = palette(g), src = (o.photo && o.photo.hero) || svgURL(buildingSVG());
    /* プライマリーの濃淡のモノトーン（あずま 2026-12-09）：o.mono＝[一番濃い段, 一番淡い段]。無ければプライマリーを黒・白へ寄せて作る */
    const ok = h => typeof h === 'string' && /^#[0-9a-f]{6}$/i.test(h), m = Array.isArray(o.mono) && ok(o.mono[0]) && ok(o.mono[1]) ? o.mono : [mix(c.accent, '#000000', 0.72), mix(c.accent, '#ffffff', 0.9)];
    const lo = rgb(m[0]).map(v => v / 255), hi = rgb(m[1]).map(v => v / 255);
    let b = `<defs><filter id="${p}-mono" color-interpolation-filters="sRGB"><feColorMatrix type="saturate" values="0"/><feComponentTransfer>` +
      ['R', 'G', 'B'].map((ch, i) => `<feFunc${ch} type="table" tableValues="${lo[i].toFixed(3)} ${hi[i].toFixed(3)}"/>`).join('') + `</feComponentTransfer></filter></defs>`;
    /* 画像だけ（あずま 2026-12-20：上と下の文字は消す）。横いっぱい・縦横とも中央（meet）。16:9 なら上下に地が残り、記事では 16:9 の枠で切り出す */
    b += `<image href="${src}" x="0" y="0" width="${W}" height="${H}" preserveAspectRatio="xMidYMid meet" filter="url(#${p}-mono)"/>`;
    b += grainLayer(p, 'film', 0.35);
    return frame(p, b, g);
  }

  function plainPhoto(g, o) {
    /* 2色刷りの人物と大きい字と同じ「濃い色→Primary→地」のモノトーン。縦横比と透明度は保つ（あずま 2026-12-11） */
    const src = o.photo?.plain, p = 'pk' + (++uid);
    if (o.original && src) {
      const size = Math.min(1, .66 + (o.amount ?? .34));
      return frame(p, `<image href="${esc(src)}" x="${W*(1-size)/2}" y="${H*(1-size)/2}" width="${W*size}" height="${H*size}" preserveAspectRatio="xMidYMid meet"/>`, g);
    }
    const image = src ? duoFilter(p, palette(g)) + `<image href="${esc(src)}" width="${W}" height="${H}" preserveAspectRatio="xMidYMid meet" filter="url(#${p}-duo)"/>` : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" aria-label="アップロード画像のみ" style="display:block;width:100%;height:auto">${image}</svg>`;
  }

  const TYPES = {
    'swiss-grid':  { label: 'スイス：罫線の方眼と大きな文字', render: swissGrid },
    'swiss-arcs':  { label: 'スイス：半円のモジュール', render: swissArcs },
    'swiss-photo': { label: 'スイス：写真と色の面（建物）', render: swissPhoto, photo: 'building' },
    'tiles':       { label: '立体タイルと影（three.js）', render: tiles, prepare: (g, o) => o.three === false ? null : tilesImage(palette(g)) },
    'glass':       { label: 'すりガラスのタイル', render: glass },
    'reeded':      { label: '縦縞ガラスのグラデーション', render: reeded },
    'collage':     { label: '網点の人物コラージュ', render: collage, photo: 'person', prepare: loadHalftone },
    'duotone':     { label: '2色刷りの人物と大きい字', render: duotone, photo: 'person' },
    'hero-photo':  { label: '記事のヒーロー画像（モノトーン）', render: heroPhoto, photo: 'hero' },
    'plain-photo': { label: 'アップロード画像のみ', render: plainPhoto, photo: 'plain' }
  };
  // 地を透かせる型（自分の地の色を持たない型）。bare のときだけ透かす
  const CLEAR = { 'swiss-grid': 1, 'swiss-arcs': 1, 'swiss-photo': 1, duotone: 1, 'hero-photo': 1 };
  /* opts.bare：文字と飾りを描かない（記事の先頭・図版用）。地を透かせる型は地の色・パターン・背景のノイズを描かない（opts.clear:false で地を残す） */
  async function render(type, tokens, opts = {}) {
    const t = TYPES[type] || TYPES['swiss-grid'];
    const g = tokens || {}, o = { ...opts };
    const prepared = t.prepare ? await t.prepare(g, o) : undefined;
    // 描画中だけ設定を共有する。画像の読み込みで他の型の描画をまたがない。
    CUR = o; CUR.clear = !!(o.bare && o.clear !== false && CLEAR[TYPES[type] ? type : 'swiss-grid']);
    try { return t.render(g, o, prepared); } finally { CUR = {}; }
  }
  // 型ごとの、絵の主な地の色（題の色を選ぶ目安。透かす型はページの地）
  function field(type, tokens = {}, { bare = false } = {}) {
    const c = palette(tokens);
    if (bare && CLEAR[type]) return c.paper;
    return { glass: mix(c.paper, '#FFFFFF', 0.5), reeded: mix(c.accent, '#000000', 0.55), collage: mix(c.paper, '#BDBDBD', 0.45), tiles: mix(c.paper, '#FFFFFF', 0.6) }[type] || c.paper;
  }
  root.PosterKit = { version: '1.2', W, H, TYPES, render, field, CLEAR, halftone, placeholders: { building: () => svgURL(buildingSVG()), person: () => svgURL(personSVG()) } };
})(typeof window !== 'undefined' ? window : globalThis);
