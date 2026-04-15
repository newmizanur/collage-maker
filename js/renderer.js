/**
 * renderer.js
 * ───────────
 * Owns the canvas element. Responsible for:
 *   - Reading current options from DOM controls
 *   - Calling the active layout draw function
 *   - Storing cell positions for hit-testing (reposition mode)
 *   - Drawing the selection highlight overlay
 *   - Providing exportRender() for high-res PNG output
 */

import { Config } from './config.js';
import { ImageStore } from './store.js';
import { LayoutEngine } from './layouts.js';

export const Renderer = {
  canvas: null,
  ctx: null,

  /** Currently selected layout id */
  activeLayout: 'grid',

  /**
   * Cell hit-test map from last render.
   * Array of { x, y, w, h, idx } in canvas-space pixels.
   * Rebuilt on every render() call.
   */
  cells: [],

  /** Index of the currently selected cell (-1 = none). Set by RepoMode. */
  selectedCell: -1,

  init() {
    this.canvas = document.getElementById('cvs');
    this.ctx    = this.canvas.getContext('2d');
  },

  /**
   * Build the options object passed to every layout draw function.
   * @param {number} scale — 1 for preview, 2/3/4 for export
   */
  getOptions(scale = 1) {
    return {
      cols:     parseInt(document.getElementById('cols').value),
      gap:      parseInt(document.getElementById('gap').value) * scale,
      bg:       document.getElementById('bg').value,
      lastMode: document.getElementById('lastrow').value,
      radius:   parseInt(document.getElementById('radius').value) * scale,
      shadow:   document.getElementById('shadow').value,
      border:   document.getElementById('border').value,
      cappos:   document.getElementById('cappos').value,
      'cap-tc': document.getElementById('cap-tc').value,
      'cap-bc': document.getElementById('cap-bc').value,
      scale,
    };
  },

  /** Re-render the preview canvas. Called after any state change. */
  render() {
    const imgs = ImageStore.list;
    if (!imgs.length) {
      this.canvas.width  = Config.W;
      this.canvas.height = 400;
      this.ctx.clearRect(0, 0, Config.W, 400);
      this.cells = [];
      return;
    }

    const fn = LayoutEngine[this.activeLayout];
    if (!fn) return;

    const o      = this.getOptions(1);
    const result = fn.call(LayoutEngine, this.ctx, this.canvas, Config.W, o, false);
    this.cells   = result.cells || [];

    // Draw selection highlight in reposition mode
    if (this.selectedCell >= 0) {
      const cell = this.cells.find(c => c.idx === this.selectedCell);
      if (cell) {
        this.ctx.save();
        this.ctx.strokeStyle = '#e8ff47';
        this.ctx.lineWidth   = 2;
        this.ctx.setLineDash([4, 3]);
        this.ctx.strokeRect(cell.x + 1, cell.y + 1, cell.w - 2, cell.h - 2);
        this.ctx.restore();
      }
    }
  },

  /**
   * Hit-test canvas coordinates against last rendered cells.
   * @param {number} mx — canvas x in CSS pixels (already scaled)
   * @param {number} my — canvas y in CSS pixels
   * @returns {number} image index, or -1 if no hit
   */
  hitTest(mx, my) {
    for (let i = this.cells.length - 1; i >= 0; i--) {
      const c = this.cells[i];
      if (mx >= c.x && mx <= c.x + c.w && my >= c.y && my <= c.y + c.h) {
        return c.idx;
      }
    }
    return -1;
  },

  /**
   * Render at export scale onto an offscreen canvas.
   * @param {number} scale — pixel density multiplier
   * @returns {HTMLCanvasElement|null}
   */
  exportRender(scale) {
    const imgs = ImageStore.list;
    if (!imgs.length) return null;
    const fn = LayoutEngine[this.activeLayout];
    if (!fn) return null;

    const W   = Config.W * scale;
    const o   = this.getOptions(scale);
    const off = document.createElement('canvas');
    off.width = W; off.height = W * 2; // generous initial height
    const oc = off.getContext('2d');

    // First pass: get real height
    const { H } = fn.call(LayoutEngine, oc, off, W, o, true);
    // Second pass: render at correct height
    off.height = H;
    fn.call(LayoutEngine, oc, off, W, o, true);
    return off;
  },
};
