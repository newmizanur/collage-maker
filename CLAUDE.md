# Collage Maker — Project Documentation for Claude Code

## What this project is

A client-side photo collage maker that runs entirely in the browser.
No server. No framework. Built with Vite (single-file output). Deployed to Cloudflare Pages.

Users upload photos, pick a layout, adjust styling, and export a high-resolution PNG.

---

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| Language | Vanilla JS ES modules | No framework, works directly in browser |
| Styling | Plain CSS with custom properties | No preprocessor needed |
| Rendering | HTML5 Canvas API | Full control over image compositing |
| Fonts | Google Fonts (DM Sans + DM Mono) | Loaded via `<link>` in index.html |
| Build | Vite + vite-plugin-singlefile | Bundles to single `dist/index.html` |
| Hosting | Cloudflare Pages | Static file serving, no Node runtime |

**Build outputs a single file.** `npm run build` produces `dist/index.html` with all JS and CSS inlined. Google Fonts links remain external. Dev: `npm run dev` (Vite HMR at localhost:5173).

---

## File structure

```
/
├── index.html          ← Entry point. All HTML markup + inline event handlers.
├── css/
│   └── styles.css      ← All styles. CSS custom properties for theming.
└── js/
    ├── app.js          ← Orchestrator / entry point. Boots all modules.
    ├── config.js       ← Static config: layout registry, SVG thumbnails.
    ├── store.js        ← Image state (ImageStore). Single source of truth.
    ├── layouts.js      ← All layout draw functions (LayoutEngine object).
    ├── renderer.js     ← Canvas owner. Render loop + hit testing.
    ├── repoMode.js     ← Reposition mode: click-to-select + drag-to-pan.
    ├── trayUI.js       ← Bottom tray: thumbnails, drag-reorder, captions.
    ├── sidebarUI.js    ← Sidebar: layout thumbnail grid builder.
    └── export.js       ← PNG export at 1x/2x/3x/4x resolution.
```

---

## Module responsibilities

### `config.js` — Config
- `Config.W` — base canvas width (780px). Change this to resize the collage.
- `Config.layouts` — ordered array of `{ id, label }`. Drives sidebar layout picker.
- `Config.thumbSVGs` — SVG shapes for layout preview thumbnails (60×44 viewBox).

### `store.js` — ImageStore
Single mutable state object. No DOM access.

```js
ImageStore.list    // Array of image entries (see shape below)
ImageStore.freePos // Parallel array of freeform positions
ImageStore.add(items)       // Add loaded images
ImageStore.remove(i)        // Remove by index, revokes object URL
ImageStore.move(from, to)   // Reorder
ImageStore.clear()          // Remove all
```

**Image entry shape:**
```js
{
  img:     HTMLImageElement,  // loaded <img> element
  w:       number,            // natural width
  h:       number,            // natural height
  url:     string,            // object URL — revoked on remove/clear
  caption: string,            // caption text (empty string = no caption)
  ox:      number,            // pan X offset 0..1 (0=left, 0.5=center, 1=right)
  oy:      number,            // pan Y offset 0..1 (0=top, 0.5=center, 1=bottom)
}
```

### `layouts.js` — LayoutEngine
All layout draw functions live here as methods on `LayoutEngine`.

**Every layout function signature:**
```js
layoutName(ctx, canvas, W, options, hiRes) → { H: number, cells: Cell[] }
```

- Sets `canvas.width` / `canvas.height` only when `!hiRes`
- Fills background with `options.bg`
- Calls `this.drawImg()` for each image
- Returns `H` (total canvas height) and `cells` (hit-test array)

**Cell shape:**
```js
{ x: number, y: number, w: number, h: number, idx: number }
```
`idx` maps back to `ImageStore.list[idx]`.

**Options object** (built by `Renderer.getOptions(scale)`):
```js
{
  cols:     number,   // column count
  gap:      number,   // gap in px (already multiplied by scale)
  bg:       string,   // background CSS color
  lastMode: string,   // 'center' | 'stretch' | 'left'
  radius:   number,   // corner radius px (already scaled)
  shadow:   string,   // 'none' | 'soft' | 'medium' | 'hard'
  border:   string,   // 'none' | 'thin-white' | 'thick-white' | 'dark'
  cappos:   string,   // 'none' | 'below' | 'overlay-bot' | 'overlay-top'
  'cap-tc': string,   // caption text color
  'cap-bc': string,   // caption background color
  scale:    number,   // 1 = preview, 2/3/4 = export
}
```

**Shared drawing helpers** (available as `this.xxx` inside layout methods):
- `this.rr(c, x, y, w, h, r)` — rounded rect path
- `this.drawImg(c, im, x, y, w, h, o)` — draw image with pan, shadow, border, caption
- `this.setShadow(c, o)` / `this.clearShadow(c)`
- `this.drawBorder(c, x, y, w, h, r, o)`
- `this.drawCaption(c, im, x, y, w, h, o)`
- `this.capH(im, o)` — extra height needed when captions are below
- `this.lrX(...)` / `this.lrW(...)` — last-row alignment helpers

### `renderer.js` — Renderer
Owns the `<canvas id="cvs">` element.

```js
Renderer.activeLayout   // string — current layout id
Renderer.cells          // Cell[] from last render (for hit testing)
Renderer.selectedCell   // number — highlighted cell index (-1 = none)
Renderer.render()       // Re-render preview canvas
Renderer.hitTest(mx,my) // Returns image idx at canvas coords, or -1
Renderer.exportRender(scale) // Returns offscreen canvas at scale×
Renderer.getOptions(scale)   // Reads DOM controls → options object
```

### `repoMode.js` — RepoMode
Handles click-to-select + drag-to-pan on the canvas.

```js
RepoMode.active         // boolean
RepoMode.toggle()       // Toggle mode on/off
RepoMode.onMouseDown(e, mx, my)
RepoMode.onMouseMove(e, mx, my)
RepoMode.onMouseUp()
```

Pan offset is stored in `ImageStore.list[i].ox` / `.oy`.
Dragging left → `ox` decreases (image shifts right in frame).

### `trayUI.js` — TrayUI
Manages the bottom thumbnail tray.

```js
TrayUI.build()              // Rebuild entire tray from ImageStore
TrayUI.selectThumb(i)       // Select thumb + show caption editor
TrayUI.deselect()           // Hide caption editor
TrayUI.setCaption(val)      // Update caption for selected image
TrayUI.updateRepoDot(i)     // Refresh just the red reposition dot
```

Uses `window.__App.removeImage(i)` to delegate removal.

### `sidebarUI.js` — SidebarUI
```js
SidebarUI.build()           // Build layout thumbnail grid
SidebarUI.onCapPosChange()  // Toggle caption color pickers visibility
```

### `export.js` — ExportService
```js
ExportService.exportPNG()   // Read #res select, render offscreen, trigger download
// Returns { width, height, filename } or undefined if no images
```

### `app.js` — App (orchestrator)
- Calls `init()` on DOMContentLoaded
- `App.loadFiles(FileList)` — loads images, updates store + UI
- `App.removeImage(i)` — removes image, syncs all UI
- `App.clearAll()` — clears everything with confirm dialog
- Exposes itself as `window.__App` for HTML inline handlers and cross-module calls
- Binds canvas mouse events → RepoMode
- Binds drag-drop on canvas area

---

## How to add a new layout

1. **Add to Config** (`js/config.js`):
   ```js
   // In Config.layouts:
   { id: 'my-layout', label: 'My Layout' },

   // In Config.thumbSVGs:
   'my-layout': `<rect x="2" y="2" width="56" height="40"/>`, // 60×44 viewBox
   ```

2. **Implement in LayoutEngine** (`js/layouts.js`):
   ```js
   'my-layout'(c, cvs, W, o, hi) {
     const { gap, bg } = o;
     const imgs = ImageStore.list;
     const H = 400; // calculate real height
     if (!hi) { cvs.width = W; cvs.height = H; }
     c.fillStyle = bg; c.fillRect(0, 0, W, H);
     const cells = [];
     imgs.forEach((im, i) => {
       const x = ..., y = ..., w = ..., h = ...;
       this.drawImg(c, im, x, y, w, h, o);
       cells.push({ x, y, w, h, idx: i });
     });
     return { H, cells };
   },
   ```

That's it — the sidebar, hit testing, export, and reposition mode all work automatically.

---

## How to add a new export format

Add a method to `ExportService` in `js/export.js`:
```js
exportJPEG(quality = 0.9) {
  const scale = parseInt(document.getElementById('res').value);
  const off = Renderer.exportRender(scale);
  if (!off) { alert('Add some photos first.'); return; }
  const a = document.createElement('a');
  a.download = `collage_${Renderer.activeLayout}_${scale}x.jpg`;
  a.href = off.toDataURL('image/jpeg', quality);
  a.click();
},
```

Then add a button in `index.html`.

---

## How to add a new sidebar control

1. Add the HTML control to the relevant `<div class="sb-sec">` in `index.html`
2. Wire it with `oninput="__App.render()"` or `onchange="__App.render()"`
3. Read it in `Renderer.getOptions()` in `js/renderer.js`
4. Use it in the relevant layout or draw helper

---

## Deployment to Cloudflare Pages

**Live URL:** https://collage-maker-bc6.pages.dev

### Deploy via Wrangler CLI (current setup)

```bash
npm run build                                        # build dist/
npx wrangler pages deploy                            # preview deployment
npx wrangler pages deploy --branch main              # production deployment
```

`wrangler.toml` is configured:
```toml
name = "collage-maker"
pages_build_output_dir = "dist"
```

### Deploy via Cloudflare Pages dashboard (Git integration)

Connect repo and set:
- **Build command**: `npm run build`
- **Output directory**: `dist`

---

## Known constraints / gotchas

- **No bundler** — `import` paths must be exact relative paths including `.js` extension.
- **Local dev requires a server** — opening `index.html` directly via `file://` won't work due to CORS on module imports. Use `npm run dev` (Vite) or `python3 -m http.server` locally.
- **Canvas CORS** — images loaded from external URLs (not `file://` or same-origin) will taint the canvas and block PNG export. Only use local file uploads.
- **Freeform layout** — `freePos` positions are generated from a deterministic formula in `ImageStore._rebuildFree()`. They don't persist between sessions. To make them editable, add drag handles on the canvas (would require a new interaction mode similar to RepoMode).
- **No undo** — state mutations are direct. To add undo, wrap `ImageStore` mutations with a command pattern and keep a history stack in `app.js`.
- **Font loading** — DM Sans and DM Mono are loaded from Google Fonts. Captions on exported PNGs use the system fallback font (`system-ui, sans-serif`) since canvas doesn't wait for web fonts. To fix: use `document.fonts.ready` before exporting.

---

## Design tokens (CSS custom properties)

Defined in `:root` in `css/styles.css`. Change these to retheme the entire app:

```css
--bg        /* page background */
--surface   /* sidebar, topbar, tray */
--surface2  /* controls, cards */
--border    /* subtle borders */
--border2   /* interactive borders */
--accent    /* yellow-green highlight color */
--accent2   /* darker accent for hover */
--text      /* primary text */
--text2     /* secondary/muted text */
--text3     /* placeholder/disabled text */
```

---

## Mobile responsiveness

Breakpoint: `@media (max-width: 640px)` in `css/styles.css`.

### What changes on mobile

| Element | Desktop | Mobile |
|---|---|---|
| Logo | "COLLAGE/MAKER" text | Hidden |
| Add button | "+ Add photos" | "+" icon |
| Reposition button | "Reposition OFF/ON" | "↔" icon, border turns red when ON |
| Clear button | "Clear all" text | "🗑" icon (moved to right of topbar) |
| Export button | "Export PNG" | "↓PNG" |
| Sidebar | 212px fixed left column | Hidden |
| Layout picker | 2-col grid in sidebar | Horizontal scrollable strip above canvas |
| Settings | Sidebar sliders/selects | ⚙ button → bottom sheet |
| Tray | Fixed 82px | Collapsible via ▼/▲ toggle |

### Mobile-specific elements

**`#layout-strip`** — horizontal scroll row of layout cards above canvas.
Built by `SidebarUI.buildStrip()`. Each card is `.strip-card`.
Active state synced with desktop grid via `SidebarUI.setActiveLayout()`.

**`#settings-sheet`** — bottom sheet with all controls duplicated.
Mobile controls have prefix `m-` (e.g. `#m-cols`, `#m-gap`).
`sc(id, value)` function in index.html syncs mobile value → desktop input
so `Renderer.getOptions()` always reads from desktop element IDs.

**`#sheet-scrim`** — semi-transparent backdrop, closes sheet on tap.

**`#layout-toast`** — floating label that appears briefly after layout change.
Shown by `App.showLayoutToast(label)`.

**Tray collapse** — `App.toggleTray()` toggles `.collapsed` on `#tray-body`
which animates `max-height` from `--tray-h` to 0. `App._fixShellHeight()`
recalculates shell height after transition.

### Touch events

Canvas touch events in `app.js → _bindCanvasEvents()`:
- `touchstart` → `RepoMode.onMouseDown()` (with `e.preventDefault()`)
- `touchmove`  → `RepoMode.onMouseMove()` (with `e.preventDefault()`)
- `touchend`   → `RepoMode.onMouseUp()`

Both mouse and touch use the same `toCanvas(clientX, clientY)` helper
that accounts for canvas scaling via `getBoundingClientRect()`.

`touch-action: none` is set on `#cvs` to prevent browser scroll interference
during canvas dragging in reposition mode.

### Shell height calculation

`App._fixShellHeight()` sets `.shell` height dynamically:
```
shell height = 100vh − topbar − strip (if visible) − tray − capBar (if visible)
```
Called on: init, window resize, after tray toggle, after file load, after deselect.
