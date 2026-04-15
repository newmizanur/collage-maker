/**
 * trayUI.js
 * Manages photo trays — desktop (#tray) and mobile (#m-tray).
 * Both are rebuilt together on every build() call.
 */

import { ImageStore } from './store.js';
import { Renderer   } from './renderer.js';

export const TrayUI = {
  selectedThumb: -1,
  _dragSrc: -1,

  build() {
    this._buildTray('tray',   'no-photos');
    this._buildTray('m-tray', 'm-no-photos');
  },

  _buildTray(trayId, hintId) {
    const tray = document.getElementById(trayId);
    if (!tray) return;
    const hint = document.getElementById(hintId);
    Array.from(tray.querySelectorAll('.thumb')).forEach(el => el.remove());
    if (hint) hint.style.display = ImageStore.list.length ? 'none' : '';

    ImageStore.list.forEach((im, i) => {
      const div = document.createElement('div');
      div.className   = 'thumb' + (i === this.selectedThumb ? ' sel' : '');
      div.draggable   = true;
      div.dataset.idx = i;

      const img = document.createElement('img');
      img.src = im.url; div.appendChild(img);

      const rm = document.createElement('div');
      rm.className = 'rm'; rm.textContent = '×';
      rm.onclick = e => { e.stopPropagation(); window.__App.removeImage(i); };
      div.appendChild(rm);

      const capDot = document.createElement('div');
      capDot.className = 'cap-dot' + (im.caption ? ' on' : '');
      div.appendChild(capDot);

      const repoDot = document.createElement('div');
      repoDot.className = 'repomark' + (this._hasPos(im) ? ' on' : '');
      div.appendChild(repoDot);

      // Caption pencil icon — tap to open caption editor
      const capBtn = document.createElement('div');
      capBtn.className = 'cap-btn';
      capBtn.title = 'Add caption';
      capBtn.innerHTML = '<svg width="13" height="13" viewBox="0 0 12 12" fill="none"><path d="M8 2l2 2-6 6H2V8L8 2z" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
      capBtn.onclick = e => { e.stopPropagation(); this.selectThumb(i); };
      div.appendChild(capBtn);

      div.onclick = () => this.selectThumb(i);

      div.addEventListener('dragstart', e => {
        this._dragSrc = i; e.dataTransfer.effectAllowed = 'move';
      });
      div.addEventListener('dragover', e => {
        e.preventDefault(); div.classList.add('drag-over');
      });
      div.addEventListener('dragleave', () => div.classList.remove('drag-over'));
      div.addEventListener('drop', e => {
        e.preventDefault(); div.classList.remove('drag-over');
        const dst = parseInt(div.dataset.idx);
        if (this._dragSrc !== dst) {
          if (this.selectedThumb === this._dragSrc) this.selectedThumb = dst;
          else if (this.selectedThumb > this._dragSrc && this.selectedThumb <= dst) this.selectedThumb--;
          else if (this.selectedThumb < this._dragSrc && this.selectedThumb >= dst) this.selectedThumb++;
          ImageStore.move(this._dragSrc, dst);
          this.build(); Renderer.render();
          requestAnimationFrame(() => window.__App?._renderMobile());
        }
      });
      tray.appendChild(div);
    });
  },

  selectThumb(i) {
    this.selectedThumb = i;
    // Scope to each tray separately so indices don't double-count
    ['tray','m-tray'].forEach(trayId => {
      const container = document.getElementById(trayId);
      if (!container) return;
      container.querySelectorAll('.thumb').forEach((el, j) => el.classList.toggle('sel', j === i));
    });
    // Show cap-bar for current viewport
    const mobile = window.innerWidth <= 640;
    const barId = mobile ? 'm-cap-bar' : 'cap-bar';
    const hideId = mobile ? 'cap-bar' : 'm-cap-bar';
    const bar  = document.getElementById(barId);
    const hide = document.getElementById(hideId);
    if (bar)  { bar.classList.remove('cap-hidden'); bar.classList.add('show'); }
    if (hide) { hide.classList.remove('show'); hide.classList.add('cap-hidden'); }
    // Populate input
    const val = ImageStore.list[i]?.caption || '';
    ['cap-input','m-cap-input'].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = val;
    });
    // Focus the visible input
    const inputId = mobile ? 'm-cap-input' : 'cap-input';
    document.getElementById(inputId)?.focus();
  },

  deselect() {
    this.selectedThumb = -1;
    ['tray','m-tray'].forEach(trayId => {
      document.getElementById(trayId)?.querySelectorAll('.thumb')
        .forEach(el => el.classList.remove('sel'));
    });
    ['cap-bar','m-cap-bar'].forEach(id => {
      const el = document.getElementById(id);
      if (el) { el.classList.remove('show'); el.classList.add('cap-hidden'); }
    });
  },

  setCaption(val) {
    if (this.selectedThumb < 0 || !ImageStore.list[this.selectedThumb]) return;
    ImageStore.list[this.selectedThumb].caption = val;
    // Sync both caption inputs
    const dIn = document.getElementById('cap-input');
    const mIn = document.getElementById('m-cap-input');
    if (dIn && document.activeElement !== dIn) dIn.value = val;
    if (mIn && document.activeElement !== mIn) mIn.value = val;
    // Update cap dots — scope per tray to keep indices correct
    ['tray','m-tray'].forEach(trayId => {
      const container = document.getElementById(trayId);
      if (!container) return;
      container.querySelectorAll('.thumb').forEach((el, j) => {
        if (j === this.selectedThumb)
          el.querySelector('.cap-dot')?.classList.toggle('on', !!val);
      });
    });
    Renderer.render();
    requestAnimationFrame(() => window.__App?._renderMobile());
  },

  updateRepoDot(i) {
    ['tray','m-tray'].forEach(trayId => {
      const container = document.getElementById(trayId);
      if (!container) return;
      container.querySelectorAll('.thumb').forEach((el, j) => {
        if (j === i) {
          const dot = el.querySelector('.repomark');
          if (dot) dot.className = 'repomark' + (this._hasPos(ImageStore.list[i]) ? ' on' : '');
        }
      });
    });
  },

  _hasPos(im) {
    return im && (Math.abs(im.ox - 0.5) > 0.001 || Math.abs(im.oy - 0.5) > 0.001);
  },
};
