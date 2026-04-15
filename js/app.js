/**
 * app.js — orchestrator (desktop + mobile)
 *
 * Mobile differences:
 *   - Separate canvas element: #m-cvs (mirrors #cvs via renderMobile)
 *   - Separate tray: #m-tray
 *   - No settings sheet — controls always visible
 *   - Export reads #m-res on mobile
 *   - Tray toggle works independently on each breakpoint
 */

import { ImageStore   } from './store.js';
import { Renderer     } from './renderer.js';
import { LayoutEngine } from './layouts.js';
import { RepoMode     } from './repoMode.js';
import { TrayUI       } from './trayUI.js';
import { SidebarUI    } from './sidebarUI.js';
import { ExportService } from './export.js';

const isMobile = () => window.innerWidth <= 640;

const App = {
  _trayOpenD: true,
  _trayOpenM: true,

  init() {
    Renderer.init();
    SidebarUI.build();
    SidebarUI.buildMobileStrip();
    this.onCapPosChange();
    this._bindCanvasEvents();
    this._bindDropZone();
    this.setStatus('Ready — add photos to start');
  },

  /* ── File loading ── */
  loadFiles(files) {
    const promises = Array.from(files)
      .filter(f => f.type.startsWith('image/'))
      .map(f => new Promise(res => {
        const img = new Image();
        const url = URL.createObjectURL(f);
        img.onload  = () => res({ img, w: img.naturalWidth, h: img.naturalHeight, url });
        img.onerror = () => res(null);
        img.src = url;
      }));

    Promise.all(promises).then(items => {
      const valid = items.filter(Boolean);
      if (!valid.length) return;
      ImageStore.add(valid);

      // Hide drop hints
      document.getElementById('drop-hint')?.classList.add('hide');
      document.getElementById('m-drop-hint')?.classList.add('hide');

      TrayUI.build();
      Renderer.render();
      this._renderMobile();

      const n = ImageStore.list.length;
      this.setStatus(`${n} photo${n !== 1 ? 's' : ''} loaded`);
      this._updateMobilePhotoCount();
    });
  },

  removeImage(i) {
    ImageStore.remove(i);
    if (TrayUI.selectedThumb === i)    TrayUI.deselect();
    else if (TrayUI.selectedThumb > i) TrayUI.selectedThumb--;
    if (RepoMode.selectedCell === i) {
      RepoMode.selectedCell = -1;
      Renderer.selectedCell = -1;
    }
    if (!ImageStore.list.length) {
      document.getElementById('drop-hint')?.classList.remove('hide');
      document.getElementById('m-drop-hint')?.classList.remove('hide');
    }
    TrayUI.build();
    Renderer.render();
    this._renderMobile();
    const n = ImageStore.list.length;
    this.setStatus(n ? `${n} photo${n !== 1 ? 's' : ''} loaded` : 'All photos removed');
    this._updateMobilePhotoCount();
  },

  clearAll() {
    if (!ImageStore.list.length) return;
    if (!confirm('Clear all photos?')) return;
    ImageStore.clear();
    TrayUI.deselect();
    TrayUI.build();
    RepoMode.selectedCell = -1;
    Renderer.selectedCell = -1;
    document.getElementById('drop-hint')?.classList.remove('hide');
    document.getElementById('m-drop-hint')?.classList.remove('hide');
    Renderer.render();
    this._renderMobile();
    this.setStatus('Cleared');
    this._updateMobilePhotoCount();
  },

  /* ── Mobile canvas mirror ── */
  _renderMobile() {
    if (!ImageStore.list.length) return;
    const mCvs = document.getElementById('m-cvs');
    if (!mCvs) return;

    // Use the offscreen render from the desktop canvas
    const src = document.getElementById('cvs');
    if (!src || !src.width) return;

    mCvs.style.display = 'block';
    // Scale to fit container width
    const containerW = mCvs.parentElement.clientWidth || window.innerWidth;
    mCvs.width  = src.width;
    mCvs.height = src.height;
    const mCtx = mCvs.getContext('2d');
    mCtx.drawImage(src, 0, 0);
  },

  _updateMobilePhotoCount() {
    const el = document.getElementById('m-photo-count');
    if (el) el.textContent = ImageStore.list.length ? `(${ImageStore.list.length})` : '';
  },

  /* ── Tray toggle ── */
  toggleTray(which) {
    if (which === 'm') {
      this._trayOpenM = !this._trayOpenM;
      const body = document.getElementById('m-tray-body');
      const icon = document.getElementById('m-tray-toggle');
      if (body) body.classList.toggle('collapsed', !this._trayOpenM);
      if (icon) icon.textContent = this._trayOpenM ? '▼' : '▲';
    } else {
      this._trayOpenD = !this._trayOpenD;
      const body = document.getElementById('tray-body-d');
      const icon = document.getElementById('tray-toggle-d');
      if (body) body.classList.toggle('collapsed', !this._trayOpenD);
      if (icon) icon.textContent = this._trayOpenD ? '▼' : '▲';
    }
  },

  /* ── Toast (mobile layout change) ── */
  showLayoutToast(label) {
    ['layout-toast', 'm-layout-toast'].forEach(id => {
      const el = document.getElementById(id);
      if (!el) return;
      el.textContent = label;
      el.classList.add('show');
      clearTimeout(el._timer);
      el._timer = setTimeout(() => el.classList.remove('show'), 1600);
    });
  },

  /* ── Reposition mode ── */
  toggleRepoMode() {
    RepoMode.toggle();
    const mBtn = document.getElementById('m-repo-btn');
    if (mBtn) mBtn.classList.toggle('active', RepoMode.active);
  },

  /* ── Render + sync mobile ── */
  render() {
    Renderer.render();
    // Slight delay so desktop canvas is fully painted before mirroring
    requestAnimationFrame(() => this._renderMobile());
  },

  onCapPosChange() {
    SidebarUI.onCapPosChange();
    const v  = document.getElementById('cappos')?.value || 'none';
    const mc = document.getElementById('m-cap-colors');
    const showCap = v === 'overlay-bot' || v === 'overlay-top';
    if (mc) mc.style.display = showCap ? 'flex' : 'none';
  },

  setCaption(val) { TrayUI.setCaption(val); },
  deselect()      { TrayUI.deselect(); },

  exportPNG() {
    // On mobile read from m-res, sync to desktop res, then export
    if (isMobile()) {
      const mRes = document.getElementById('m-res-sel') || document.getElementById('m-res');
      const dRes = document.getElementById('res');
      if (mRes && dRes) dRes.value = mRes.value;
    }
    const result = ExportService.exportPNG();
    if (result) this.setStatus(`Exported ${result.width}×${result.height}px`);
  },

  setStatus(msg) {
    const d = document.getElementById('statusbar');
    const m = document.getElementById('m-statusbar');
    if (d) d.textContent = msg;
    if (m) m.textContent = msg;
  },

  /* ── Canvas events (mouse + touch → both canvases) ── */
  _bindCanvasEvents() {
    ['cvs', 'm-cvs'].forEach(id => {
      const cvs = document.getElementById(id);
      if (!cvs) return;

      const toCanvas = (clientX, clientY) => {
        // Always hit-test against the desktop canvas coordinate space
        const src   = document.getElementById('cvs');
        const r     = cvs.getBoundingClientRect();
        const scaleX = src.width  / r.width;
        const scaleY = src.height / r.height;
        return {
          mx: (clientX - r.left) * scaleX,
          my: (clientY - r.top)  * scaleY,
        };
      };

      cvs.addEventListener('mousedown', e => {
        const { mx, my } = toCanvas(e.clientX, e.clientY);
        RepoMode.onMouseDown(e, mx, my);
      });
      cvs.addEventListener('mousemove', e => {
        const { mx, my } = toCanvas(e.clientX, e.clientY);
        RepoMode.onMouseMove(e, mx, my);
        if (RepoMode.active && !RepoMode.dragging)
          cvs.style.cursor = Renderer.hitTest(mx, my) >= 0 ? 'grab' : 'crosshair';
      });
      cvs.addEventListener('mouseup',    () => RepoMode.onMouseUp());
      cvs.addEventListener('mouseleave', () => RepoMode.onMouseUp());

      cvs.addEventListener('touchstart', e => {
        if (!RepoMode.active) return;
        e.preventDefault();
        const t = e.touches[0];
        const { mx, my } = toCanvas(t.clientX, t.clientY);
        RepoMode.onMouseDown(e, mx, my);
      }, { passive: false });

      cvs.addEventListener('touchmove', e => {
        if (!RepoMode.active || !RepoMode.dragging) return;
        e.preventDefault();
        const t = e.touches[0];
        const { mx, my } = toCanvas(t.clientX, t.clientY);
        RepoMode.onMouseMove(e, mx, my);
        // Re-sync mobile preview after each move
        requestAnimationFrame(() => this._renderMobile());
      }, { passive: false });

      cvs.addEventListener('touchend',    () => RepoMode.onMouseUp());
      cvs.addEventListener('touchcancel', () => RepoMode.onMouseUp());
    });
  },

  _bindDropZone() {
    ['canvas-wrap-d', 'm-canvas-wrap'].forEach(id => {
      const wrap = document.getElementById(id);
      if (!wrap) return;
      wrap.addEventListener('dragover', e => e.preventDefault());
      wrap.addEventListener('drop', e => {
        e.preventDefault();
        const files = e.dataTransfer?.files;
        if (files?.length) this.loadFiles(files);
      });
    });
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
window.__App = App;
