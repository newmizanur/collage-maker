/**
 * store.js
 * ────────
 * Single source of truth for all image data.
 * No DOM access. No canvas. Pure state.
 *
 * Each image entry shape:
 * {
 *   img:     HTMLImageElement   — loaded image element
 *   w:       number             — natural width
 *   h:       number             — natural height
 *   url:     string             — object URL (revoke on remove/clear)
 *   caption: string             — optional caption text
 *   ox:      number 0..1        — pan X offset (0=left, 0.5=center, 1=right)
 *   oy:      number 0..1        — pan Y offset (0=top,  0.5=center, 1=bottom)
 * }
 *
 * freePos entries (parallel array for Freeform layout):
 * { x, y, w, h, rot }  — canvas-space position & rotation in degrees
 */

export const ImageStore = {
  /** @type {Array<{img:HTMLImageElement, w:number, h:number, url:string, caption:string, ox:number, oy:number}>} */
  list: [],

  /** Parallel position array used only by the Freeform layout */
  freePos: [],

  /**
   * Add pre-loaded image objects.
   * @param {Array<{img, w, h, url}>} items
   */
  add(items) {
    this.list.push(...items.map(it => ({
      ...it,
      caption: '',
      ox: 0.5,
      oy: 0.5,
    })));
    this._rebuildFree();
  },

  /**
   * Remove image at index i. Revokes its object URL.
   * @param {number} i
   */
  remove(i) {
    const [removed] = this.list.splice(i, 1);
    if (removed?.url) URL.revokeObjectURL(removed.url);
    this._rebuildFree();
  },

  /**
   * Reorder: move image from index `from` to index `to`.
   * @param {number} from
   * @param {number} to
   */
  move(from, to) {
    const [item] = this.list.splice(from, 1);
    this.list.splice(to, 0, item);
    this._rebuildFree();
  },

  /** Remove all images and revoke object URLs. */
  clear() {
    this.list.forEach(im => { if (im.url) URL.revokeObjectURL(im.url); });
    this.list = [];
    this.freePos = [];
  },

  /** Rebuild freePos array after any mutation. Preserves existing positions. */
  _rebuildFree() {
    this.freePos = this.list.map((_, i) => this.freePos[i] ?? {
      x:   30 + (i * 85) % 430,
      y:   30 + (i * 65) % 220,
      w:   160 + (i * 15) % 100,
      h:   120 + (i * 13) % 70,
      rot: (i % 2 ? 1 : -1) * ((3 + i * 2.7) % 14),
    });
  },
};
