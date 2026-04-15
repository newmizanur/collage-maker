/**
 * export.js
 * ─────────
 * Handles high-resolution PNG export.
 * Renders offscreen at the chosen scale, then triggers a browser download.
 *
 * Future extension ideas:
 *   - exportJPEG(quality)     — use toDataURL('image/jpeg', quality)
 *   - exportWebP()            — use toDataURL('image/webp')
 *   - exportToClipboard()     — use canvas.toBlob() + navigator.clipboard.write()
 *   - shareToDevice()         — use Web Share API with canvas.toBlob()
 */

import { Renderer } from './renderer.js';

export const ExportService = {
  /**
   * Export the current collage as a PNG download.
   * Scale is read from the #res select element.
   */
  exportPNG() {
    // On mobile, read from m-res-sel; fall back to desktop #res
    const mResSel = document.getElementById('m-res-sel');
    const dRes    = document.getElementById('res');
    if (mResSel && window.innerWidth <= 640) dRes.value = mResSel.value;
    const scale = parseInt(dRes.value);
    const off   = Renderer.exportRender(scale);

    if (!off) {
      alert('Add some photos first.');
      return;
    }

    const filename = `collage_${Renderer.activeLayout}_${scale}x_${Date.now()}.png`;
    const a        = document.createElement('a');
    a.download     = filename;
    a.href         = off.toDataURL('image/png');
    a.click();

    return { width: off.width, height: off.height, filename };
  },
};
