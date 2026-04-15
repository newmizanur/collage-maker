/**
 * sidebarUI.js
 * Desktop: 2-col grid in sidebar (#lt-grid)
 * Mobile:  horizontal scroll strip (#m-layout-strip) with bigger cards
 */

import { Config   } from './config.js';
import { Renderer } from './renderer.js';

export const SidebarUI = {

  build() {
    const grid = document.getElementById('lt-grid');
    if (!grid) return;
    grid.innerHTML = '';
    const fill = this._color();
    Config.layouts.forEach(l => {
      const card = document.createElement('div');
      card.className = 'lt-card' + (l.id === Renderer.activeLayout ? ' active' : '');
      card.innerHTML = `
        <svg viewBox="0 0 60 44" xmlns="http://www.w3.org/2000/svg">
          <g fill="${fill}">${Config.thumbSVGs[l.id] || ''}</g>
        </svg>
        <div class="lt-name">${l.label}</div>`;
      card.onclick = () => this.setActive(l.id, l.label);
      grid.appendChild(card);
    });
  },

  buildMobileStrip() {
    const strip = document.getElementById('m-layout-strip');
    if (!strip) return;
    strip.innerHTML = '';
    const fill = this._color();
    Config.layouts.forEach(l => {
      const card = document.createElement('div');
      card.className = 'm-strip-card' + (l.id === Renderer.activeLayout ? ' active' : '');
      card.dataset.id = l.id;
      // Icon only — no text label on mobile strip
      card.title = l.label; // tooltip on long-press
      card.innerHTML = `
        <svg viewBox="0 0 60 44" xmlns="http://www.w3.org/2000/svg" style="width:44px;height:auto;display:block">
          <g fill="${fill}">${Config.thumbSVGs[l.id] || ''}</g>
        </svg>`;
      card.onclick = () => this.setActive(l.id, l.label);
      strip.appendChild(card);
    });
  },

  setActive(id, label) {
    Renderer.activeLayout = id;
    // Desktop grid
    document.querySelectorAll('.lt-card').forEach(c => {
      c.classList.toggle('active', c.querySelector('.lt-name')?.textContent === label);
    });
    // Mobile strip
    document.querySelectorAll('.m-strip-card').forEach(c => {
      c.classList.toggle('active', c.dataset.id === id);
    });
    Renderer.render();
    requestAnimationFrame(() => window.__App?._renderMobile());
    window.__App?.showLayoutToast(label);
  },

  onCapPosChange() {
    const v = document.getElementById('cappos')?.value;
    const show = v === 'overlay-bot' || v === 'overlay-top';
    const dc = document.getElementById('cap-colors');
    if (dc) dc.style.display = show ? 'block' : 'none';
    Renderer.render();
    requestAnimationFrame(() => window.__App?._renderMobile());
  },

  _color() {
    try {
      return getComputedStyle(document.documentElement)
        .getPropertyValue('--text2').trim() || '#888';
    } catch { return '#888'; }
  },
};
