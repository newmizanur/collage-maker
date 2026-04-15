/**
 * repoMode.js
 * ───────────
 * Reposition mode: click/tap a photo cell → drag/swipe to pan the image
 * within its cell. Works on both mouse (desktop) and touch (mobile).
 *
 * Touch events are bound in app.js and call the same onMouseDown /
 * onMouseMove / onMouseUp methods — no change needed here.
 *
 * Pan state: ImageStore.list[i].ox / .oy  (0..1)
 *   ox=0 → left,  ox=1 → right
 *   oy=0 → top,   oy=1 → bottom
 */

import { ImageStore } from './store.js';
import { Renderer   } from './renderer.js';
import { TrayUI     } from './trayUI.js';

export const RepoMode = {
  active:       false,
  selectedCell: -1,
  dragging:     false,
  lastMx:       0,
  lastMy:       0,

  toggle() {
    this.active       = !this.active;
    this.selectedCell = -1;
    this.dragging     = false;
    Renderer.selectedCell = -1;

    // Desktop badge
    const badge = document.getElementById('mode-badge');
    if (badge) {
      badge.textContent = this.active ? 'ON' : 'OFF';
      badge.className   = 'mode-badge ' + (this.active ? 'repo' : 'norm');
    }

    // Canvas cursor (desktop)
    const cvs = document.getElementById('cvs');
    if (cvs) cvs.style.cursor = this.active ? 'crosshair' : 'default';

    // Floating hint
    const hint = document.getElementById('repo-hint');
    if (hint) hint.classList.toggle('show', this.active);

    Renderer.render();
  },

  onMouseDown(e, mx, my) {
    if (!this.active) return false;

    const idx = Renderer.hitTest(mx, my);
    if (idx >= 0) {
      this.selectedCell     = idx;
      this.dragging         = true;
      this.lastMx           = mx;
      this.lastMy           = my;
      Renderer.selectedCell = idx;
      const cvs = document.getElementById('cvs');
      if (cvs) cvs.style.cursor = 'grabbing';
      Renderer.render();
    } else {
      this.selectedCell     = -1;
      Renderer.selectedCell = -1;
      Renderer.render();
    }
    return true;
  },

  onMouseMove(e, mx, my) {
    if (!this.active || !this.dragging || this.selectedCell < 0) return;

    const dx = mx - this.lastMx;
    const dy = my - this.lastMy;
    this.lastMx = mx;
    this.lastMy = my;

    const im   = ImageStore.list[this.selectedCell];
    const cell = Renderer.cells.find(c => c.idx === this.selectedCell);
    if (!im || !cell) return;

    const img = im.img;
    const iR  = img.naturalWidth / img.naturalHeight;
    const cR  = cell.w / cell.h;

    let excessW = 0, excessH = 0;
    if (iR > cR) {
      const sh = img.naturalHeight, sw = sh * cR;
      excessW = img.naturalWidth - sw;
    } else {
      const sw = img.naturalWidth, sh = sw / cR;
      excessH = img.naturalHeight - sh;
    }

    if (excessW > 0) {
      const scaleX = img.naturalWidth / cell.w;
      im.ox = Math.max(0, Math.min(1, im.ox - (dx * scaleX) / excessW));
    }
    if (excessH > 0) {
      const scaleY = img.naturalHeight / cell.h;
      im.oy = Math.max(0, Math.min(1, im.oy - (dy * scaleY) / excessH));
    }

    TrayUI.updateRepoDot(this.selectedCell);
    Renderer.render();
  },

  onMouseUp() {
    this.dragging = false;
    if (this.active) {
      const cvs = document.getElementById('cvs');
      if (cvs) cvs.style.cursor = 'crosshair';
    }
  },
};
