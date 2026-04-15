/**
 * layouts.js
 * ──────────
 * All layout draw functions. Each layout:
 *   - Receives (ctx, canvas, W, options, hiRes)
 *   - Sets canvas size if !hiRes
 *   - Fills background
 *   - Calls this.drawImg() for each image
 *   - Returns { H: number, cells: Array<{x,y,w,h,idx}> }
 *
 * `cells` is used by Renderer for hit-testing (reposition mode).
 *
 * OPTIONS OBJECT (built by Renderer.getOptions):
 * {
 *   cols:     number       — column count from slider
 *   gap:      number       — gap in px (already scaled for hi-res)
 *   bg:       string       — CSS color for background
 *   lastMode: string       — 'center' | 'stretch' | 'left'
 *   radius:   number       — corner radius in px (already scaled)
 *   shadow:   string       — 'none' | 'soft' | 'medium' | 'hard'
 *   border:   string       — 'none' | 'thin-white' | 'thick-white' | 'dark'
 *   cappos:   string       — 'none' | 'below' | 'overlay-bot' | 'overlay-top'
 *   'cap-tc': string       — caption text color
 *   'cap-bc': string       — caption background color
 *   scale:    number       — 1 for preview, 2/3/4 for export
 * }
 *
 * TO ADD A NEW LAYOUT:
 *   1. Add a method to LayoutEngine below.
 *   2. Register it in Config.layouts (config.js) with the same id.
 *   3. Add a thumbSVGs entry in Config.thumbSVGs (config.js).
 */

import { ImageStore } from './store.js';

export const LayoutEngine = {

  /* ─────────────────────────────────────────
     SHARED DRAWING HELPERS
  ───────────────────────────────────────── */

  /** Rounded-rect path. r can be a number or [tl, tr, br, bl]. */
  rr(c, x, y, w, h, r = 0) {
    let [tl, tr, br, bl] = Array.isArray(r) ? r : [r, r, r, r];
    [tl, tr, br, bl] = [tl, tr, br, bl].map(v => Math.min(v, w / 2, h / 2));
    c.beginPath();
    c.moveTo(x + tl, y);
    c.lineTo(x + w - tr, y); c.arcTo(x + w, y, x + w, y + tr, tr);
    c.lineTo(x + w, y + h - br); c.arcTo(x + w, y + h, x + w - br, y + h, br);
    c.lineTo(x + bl, y + h); c.arcTo(x, y + h, x, y + h - bl, bl);
    c.lineTo(x, y + tl); c.arcTo(x, y, x + tl, y, tl);
    c.closePath();
  },

  setShadow(c, { shadow, scale = 1 }) {
    if (!shadow || shadow === 'none') { this.clearShadow(c); return; }
    const b = { soft: 8, medium: 16, hard: 28 }[shadow] * scale;
    const o = { soft: 2, medium: 4,  hard: 8  }[shadow] * scale;
    c.shadowColor = 'rgba(0,0,0,0.32)';
    c.shadowBlur = b; c.shadowOffsetX = o; c.shadowOffsetY = o;
  },

  clearShadow(c) {
    c.shadowColor = 'transparent';
    c.shadowBlur = c.shadowOffsetX = c.shadowOffsetY = 0;
  },

  drawBorder(c, x, y, w, h, r, { border, scale = 1 }) {
    if (!border || border === 'none') return;
    const lw  = border === 'thick-white' ? 6 * scale : 2 * scale;
    const col = border === 'dark' ? 'rgba(0,0,0,0.65)' : 'rgba(255,255,255,0.92)';
    c.save(); c.strokeStyle = col; c.lineWidth = lw;
    this.rr(c, x, y, w, h, r); c.stroke(); c.restore();
  },

  drawCaption(c, im, x, y, w, h, o) {
    const { cappos, scale = 1 } = o;
    if (cappos === 'none' || !im.caption) return;
    const fs = 13 * scale, pad = 6 * scale, capH = fs + pad * 2;
    c.save();
    c.font = `${fs}px DM Sans,system-ui,sans-serif`;
    if (cappos === 'below') {
      c.fillStyle = o['cap-tc'] || '#222';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(im.caption, x + w / 2, y + h + capH / 2, w - pad * 2);
    } else {
      const ty  = cappos === 'overlay-bot' ? y + h - capH : y;
      const rad = cappos === 'overlay-bot'
        ? [0, 0, Math.min(4 * scale, w / 2), Math.min(4 * scale, h / 2)]
        : [Math.min(4 * scale, w / 2), Math.min(4 * scale, h / 2), 0, 0];
      this.rr(c, x, ty, w, capH, rad);
      c.fillStyle = o['cap-bc'] || '#000'; c.globalAlpha = 0.55; c.fill();
      c.globalAlpha = 1;
      c.fillStyle = o['cap-tc'] || '#fff';
      c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(im.caption, x + w / 2, ty + capH / 2, w - pad * 2);
    }
    c.restore();
  },

  /** Extra height needed below a cell when captions are set to 'below' */
  capH(im, o) {
    return (o.cappos === 'below' && im?.caption) ? (13 + 12) * (o.scale || 1) : 0;
  },

  /**
   * Draw one image into a rect, respecting pan offset (im.ox, im.oy).
   * ox/oy are 0..1: fraction of the "overflow" that is cropped on the left/top.
   */
  drawImg(c, im, x, y, w, h, o) {
    if (w <= 0 || h <= 0) return;
    const r = o.radius || 0;
    c.save();
    this.setShadow(c, o);
    this.rr(c, x, y, w, h, r); c.fillStyle = o.bg || '#fff'; c.fill();
    this.clearShadow(c);
    this.rr(c, x, y, w, h, r); c.clip();

    const img = im.img;
    const iR = img.naturalWidth / img.naturalHeight;
    const cR = w / h;
    let sx, sy, sw, sh;
    if (iR > cR) {
      sh = img.naturalHeight; sw = sh * cR;
      sx = (img.naturalWidth - sw) * (im.ox ?? 0.5); sy = 0;
    } else {
      sw = img.naturalWidth; sh = sw / cR;
      sx = 0; sy = (img.naturalHeight - sh) * (im.oy ?? 0.5);
    }
    c.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    c.restore();
    this.drawBorder(c, x, y, w, h, r, o);
    this.drawCaption(c, im, x, y, w, h, o);
  },

  /* ─────────────────────────────────────────
     LAST-ROW HELPERS (for grid-like layouts)
  ───────────────────────────────────────── */

  lrX(i, count, cols, cellW, gap, W, mode) {
    const rem = count % cols || cols;
    const isLast = i >= count - rem;
    const pos = i - (count - rem);
    if (!isLast) return gap + (i % cols) * (cellW + gap);
    if (mode === 'stretch') return gap + pos * (Math.floor((W - gap * (rem + 1)) / rem) + gap);
    if (mode === 'center')  return Math.floor((W - (rem * cellW + (rem - 1) * gap)) / 2) + pos * (cellW + gap);
    return gap + pos * (cellW + gap); // left
  },

  lrW(i, count, cols, cellW, gap, W, mode) {
    const rem = count % cols || cols;
    if (i < count - rem || mode !== 'stretch') return cellW;
    return Math.floor((W - gap * (rem + 1)) / rem);
  },

  /* ─────────────────────────────────────────
     LAYOUT IMPLEMENTATIONS
  ───────────────────────────────────────── */

  grid(c, cvs, W, o, hi) {
    const { cols, gap, bg, lastMode } = o;
    const imgs = ImageStore.list;
    const cellW = Math.floor((W - gap * (cols + 1)) / cols);
    const cellH = Math.floor(cellW * 0.72);
    const rows  = Math.ceil(imgs.length / cols);
    const maxCH = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    const H     = gap + rows * (cellH + maxCH + gap);
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    imgs.forEach((im, i) => {
      const row = Math.floor(i / cols);
      const y   = gap + row * (cellH + maxCH + gap);
      const x   = this.lrX(i, imgs.length, cols, cellW, gap, W, lastMode);
      const w   = this.lrW(i, imgs.length, cols, cellW, gap, W, lastMode);
      this.drawImg(c, im, x, y, w, cellH, o);
      cells.push({ x, y, w, h: cellH, idx: i });
    });
    return { H, cells };
  },

  masonry(c, cvs, W, o, hi) {
    const { cols, gap, bg } = o;
    const imgs  = ImageStore.list;
    const cellW = Math.floor((W - gap * (cols + 1)) / cols);
    const colH  = Array(cols).fill(gap);
    imgs.forEach(im => {
      const col = colH.indexOf(Math.min(...colH));
      colH[col] += Math.floor(cellW * im.h / im.w) + this.capH(im, o) + gap;
    });
    const H = Math.max(...colH);
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const colH2 = Array(cols).fill(gap);
    const cells = [];
    imgs.forEach((im, idx) => {
      const col = colH2.indexOf(Math.min(...colH2));
      const x   = gap + col * (cellW + gap);
      const y   = colH2[col];
      const h   = Math.floor(cellW * im.h / im.w);
      this.drawImg(c, im, x, y, cellW, h, o);
      cells.push({ x, y, w: cellW, h, idx });
      colH2[col] += h + this.capH(im, o) + gap;
    });
    return { H, cells };
  },

  featured(c, cvs, W, o, hi) {
    const { gap, bg, cols } = o;
    const imgs  = ImageStore.list;
    const featW = Math.floor(W * 0.57) - gap;
    const featH = Math.floor(featW * 0.66);
    const sideW = W - featW - gap * 3;
    const rest  = imgs.slice(1);
    const sc    = Math.min(rest.length, 5);
    const thumbH = sc > 0 ? Math.floor((featH - gap * (sc - 1)) / sc) : featH;
    const extra  = imgs.slice(1 + sc);
    const eCols  = Math.min(extra.length, cols || 3) || 1;
    const eCW    = Math.floor((W - gap * (eCols + 1)) / eCols);
    const eCH    = Math.floor(eCW * 0.72);
    const capH   = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    const eRows  = Math.ceil(extra.length / eCols);
    const H      = gap + featH + capH + gap + (eRows > 0 ? eRows * (eCH + capH + gap) : 0);
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    if (imgs[0]) {
      this.drawImg(c, imgs[0], gap, gap, featW, featH, o);
      cells.push({ x: gap, y: gap, w: featW, h: featH, idx: 0 });
    }
    for (let i = 0; i < sc; i++) {
      const y = gap + i * (thumbH + (sc > 1 ? gap : 0));
      this.drawImg(c, rest[i], gap + featW + gap, y, sideW, thumbH, o);
      cells.push({ x: gap + featW + gap, y, w: sideW, h: thumbH, idx: i + 1 });
    }
    extra.forEach((im, i) => {
      const row = Math.floor(i / eCols), col = i % eCols;
      const x   = gap + col * (eCW + gap);
      const y   = gap + featH + capH + gap + row * (eCH + capH + gap);
      this.drawImg(c, im, x, y, eCW, eCH, o);
      cells.push({ x, y, w: eCW, h: eCH, idx: 1 + sc + i });
    });
    return { H, cells };
  },

  hstrip(c, cvs, W, o, hi) {
    const { gap, bg } = o;
    const imgs  = ImageStore.list;
    const n     = Math.max(imgs.length, 1);
    const cH    = 220;
    const cellW = Math.floor((W - gap * (n + 1)) / n);
    const capH  = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    const H     = gap * 2 + cH + capH;
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    imgs.forEach((im, i) => {
      const x = gap + i * (cellW + gap);
      this.drawImg(c, im, x, gap, cellW, cH, o);
      cells.push({ x, y: gap, w: cellW, h: cH, idx: i });
    });
    return { H, cells };
  },

  freeform(c, cvs, W, o, hi) {
    const H    = 580;
    const imgs = ImageStore.list;
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = o.bg; c.fillRect(0, 0, W, H);
    const cells = [];
    imgs.forEach((im, i) => {
      const p = ImageStore.freePos[i] || { x: 20, y: 20, w: 200, h: 150, rot: 0 };
      c.save();
      c.translate(p.x + p.w / 2, p.y + p.h / 2);
      c.rotate(p.rot * Math.PI / 180);
      this.drawImg(c, im, -p.w / 2, -p.h / 2, p.w, p.h, { ...o, radius: Math.max(o.radius || 0, 4) });
      c.restore();
      cells.push({ x: p.x, y: p.y, w: p.w, h: p.h, idx: i });
    });
    return { H, cells };
  },

  '2col'(c, cvs, W, o, hi) {
    const { gap, bg } = o;
    const imgs  = ImageStore.list;
    const lW    = Math.floor(W * 0.5) - gap;
    const rW    = W - lW - gap * 3;
    const rest  = imgs.slice(1);
    const n     = rest.length || 1;
    const capH  = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    const tH    = Math.max(60, Math.floor((560 - gap * (n + 1) - capH * n) / n));
    const H     = gap + Math.max(560, n * (tH + capH + gap)) + gap;
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    if (imgs[0]) {
      this.drawImg(c, imgs[0], gap, gap, lW, H - gap * 2, o);
      cells.push({ x: gap, y: gap, w: lW, h: H - gap * 2, idx: 0 });
    }
    rest.forEach((im, i) => {
      const y = gap + i * (tH + capH + gap);
      this.drawImg(c, im, gap + lW + gap, y, rW, tH, o);
      cells.push({ x: gap + lW + gap, y, w: rW, h: tH, idx: i + 1 });
    });
    return { H, cells };
  },

  '3top1bot'(c, cvs, W, o, hi) {
    const { cols, gap, bg } = o;
    const imgs  = ImageStore.list;
    const tW    = Math.floor((W - gap * 4) / 3);
    const tH    = Math.floor(tW * 0.72);
    const bot   = imgs.slice(3);
    const eCols = Math.min(bot.length, cols || 3) || 1;
    const eCW   = Math.floor((W - gap * (eCols + 1)) / eCols);
    const eCH   = Math.floor(eCW * 0.72);
    const capH  = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    const bRows = Math.ceil(bot.length / eCols);
    const H     = gap + tH + capH + gap + (bRows > 0 ? bRows * (eCH + capH + gap) : 0);
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    imgs.slice(0, 3).forEach((im, i) => {
      const x = gap + i * (tW + gap);
      this.drawImg(c, im, x, gap, tW, tH, o);
      cells.push({ x, y: gap, w: tW, h: tH, idx: i });
    });
    bot.forEach((im, i) => {
      const row = Math.floor(i / eCols), col = i % eCols;
      const x   = gap + col * (eCW + gap);
      const y   = gap + tH + capH + gap + row * (eCH + capH + gap);
      this.drawImg(c, im, x, y, eCW, eCH, o);
      cells.push({ x, y, w: eCW, h: eCH, idx: 3 + i });
    });
    return { H, cells };
  },

  '1top3bot'(c, cvs, W, o, hi) {
    const { cols, gap, bg } = o;
    const imgs  = ImageStore.list;
    const tH    = Math.floor(W * 0.38);
    const bot   = imgs.slice(1);
    const eCols = Math.min(bot.length, cols || 3) || 1;
    const eCW   = Math.floor((W - gap * (eCols + 1)) / eCols);
    const eCH   = Math.floor(eCW * 0.72);
    const capH  = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    const bRows = Math.ceil(bot.length / eCols);
    const H     = gap + tH + capH + gap + (bRows > 0 ? bRows * (eCH + capH + gap) : 0);
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    if (imgs[0]) {
      this.drawImg(c, imgs[0], gap, gap, W - gap * 2, tH, o);
      cells.push({ x: gap, y: gap, w: W - gap * 2, h: tH, idx: 0 });
    }
    bot.forEach((im, i) => {
      const row = Math.floor(i / eCols), col = i % eCols;
      const x   = gap + col * (eCW + gap);
      const y   = gap + tH + capH + gap + row * (eCH + capH + gap);
      this.drawImg(c, im, x, y, eCW, eCH, o);
      cells.push({ x, y, w: eCW, h: eCH, idx: 1 + i });
    });
    return { H, cells };
  },

  brick(c, cvs, W, o, hi) {
    const { cols, gap, bg } = o;
    const imgs  = ImageStore.list;
    const cellW = Math.floor((W - gap * (cols + 1)) / cols);
    const cellH = Math.floor(cellW * 0.72);
    const rows  = Math.ceil(imgs.length / cols);
    const capH  = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    const H     = gap + rows * (cellH + capH + gap);
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    imgs.forEach((im, i) => {
      const row    = Math.floor(i / cols), col = i % cols;
      const offset = row % 2 === 1 ? Math.floor(cellW / 2) : 0;
      const x      = gap + col * (cellW + gap) + offset;
      const y      = gap + row * (cellH + capH + gap);
      this.drawImg(c, im, x, y, cellW, cellH, o);
      cells.push({ x, y, w: cellW, h: cellH, idx: i });
    });
    return { H, cells };
  },

  mosaic5(c, cvs, W, o, hi) {
    const { gap, bg } = o;
    const imgs   = ImageStore.list;
    const groups = Math.ceil(imgs.length / 5);
    const bW     = Math.floor(W * 0.55) - gap;
    const bH     = Math.floor(W * 0.35);
    const sW     = W - bW - gap * 3;
    const sH     = Math.floor((bH * 2 - gap) / 3);
    const capH   = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    const H      = gap + groups * (bH * 2 + capH * 2 + gap * 3);
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    for (let g = 0; g < groups; g++) {
      const base  = g * (bH * 2 + capH * 2 + gap * 3) + gap;
      const chunk = imgs.slice(g * 5, (g + 1) * 5);
      if (chunk[0]) { this.drawImg(c, chunk[0], gap, base, bW, bH, o); cells.push({ x: gap, y: base, w: bW, h: bH, idx: g * 5 }); }
      if (chunk[1]) { this.drawImg(c, chunk[1], gap, base + bH + capH + gap, bW, bH, o); cells.push({ x: gap, y: base + bH + capH + gap, w: bW, h: bH, idx: g * 5 + 1 }); }
      for (let s = 0; s < 3; s++) {
        if (chunk[2 + s]) {
          const y = base + s * (sH + gap);
          this.drawImg(c, chunk[2 + s], gap + bW + gap, y, sW, sH, o);
          cells.push({ x: gap + bW + gap, y, w: sW, h: sH, idx: g * 5 + 2 + s });
        }
      }
    }
    return { H, cells };
  },

  panorama(c, cvs, W, o, hi) {
    const { cols, gap, bg } = o;
    const imgs   = ImageStore.list;
    const panoH  = Math.floor(W * 0.32);
    const thumbH = Math.floor(W * 0.16);
    const capH   = imgs.reduce((m, im) => Math.max(m, this.capH(im, o)), 0);
    let idx = 0;
    const rows = [];
    while (idx < imgs.length) {
      rows.push({ type: 'pano', idx }); idx++;
      if (idx < imgs.length) {
        const n = Math.min(cols || 3, imgs.length - idx);
        rows.push({ type: 'thumbs', idx, n }); idx += n;
      }
    }
    const H = gap + rows.reduce((acc, r) => acc + (r.type === 'pano' ? panoH : thumbH) + capH + gap, 0);
    if (!hi) { cvs.width = W; cvs.height = H; }
    c.fillStyle = bg; c.fillRect(0, 0, W, H);
    const cells = [];
    let y = gap;
    rows.forEach(r => {
      if (r.type === 'pano') {
        this.drawImg(c, imgs[r.idx], gap, y, W - gap * 2, panoH, o);
        cells.push({ x: gap, y, w: W - gap * 2, h: panoH, idx: r.idx });
        y += panoH + capH + gap;
      } else {
        const n  = r.n;
        const cw = Math.floor((W - gap * (n + 1)) / n);
        for (let k = 0; k < n; k++) {
          const x = gap + k * (cw + gap);
          this.drawImg(c, imgs[r.idx + k], x, y, cw, thumbH, o);
          cells.push({ x, y, w: cw, h: thumbH, idx: r.idx + k });
        }
        y += thumbH + capH + gap;
      }
    });
    return { H, cells };
  },
};
