/**
 * config.js
 * ─────────
 * Static configuration: canvas width, layout registry, sidebar SVG thumbnails.
 * To add a new layout:
 *   1. Add an entry to `layouts` with a unique id and display label.
 *   2. Add a matching SVG string to `thumbSVGs` (60×44 viewBox).
 *   3. Implement the draw function in layouts.js and register it in LayoutEngine.
 */

export const Config = {
  /** Base canvas width in CSS pixels (exported at scale × this) */
  W: 780,

  /** Ordered list of available layouts shown in the sidebar */
  layouts: [
    { id: 'grid',      label: 'Grid'      },
    { id: 'masonry',   label: 'Masonry'   },
    { id: 'featured',  label: 'Featured'  },
    { id: 'hstrip',    label: 'Strip'     },
    { id: 'freeform',  label: 'Freeform'  },
    { id: '2col',      label: '2-col'     },
    { id: '3top1bot',  label: '3+1'       },
    { id: '1top3bot',  label: '1+3'       },
    { id: 'brick',     label: 'Brick'     },
    { id: 'mosaic5',   label: 'Mosaic 5'  },
    { id: 'panorama',  label: 'Panorama'  },
  ],

  /** SVG inner markup for each layout thumbnail (60×44 viewBox, no fill attr — filled at runtime) */
  thumbSVGs: {
    grid:      `<rect x="2"  y="2"  width="25" height="18"/><rect x="31" y="2"  width="25" height="18"/><rect x="2"  y="24" width="25" height="18"/><rect x="31" y="24" width="25" height="18"/>`,
    masonry:   `<rect x="2"  y="2"  width="24" height="24"/><rect x="30" y="2"  width="24" height="14"/><rect x="2"  y="30" width="24" height="12"/><rect x="30" y="20" width="24" height="22"/>`,
    featured:  `<rect x="2"  y="2"  width="36" height="38"/><rect x="42" y="2"  width="16" height="12"/><rect x="42" y="16" width="16" height="12"/><rect x="42" y="30" width="16" height="10"/>`,
    hstrip:    `<rect x="2"  y="10" width="17" height="22"/><rect x="22" y="10" width="17" height="22"/><rect x="42" y="10" width="17" height="22"/>`,
    freeform:  `<rect x="5"  y="8"  width="28" height="20" rx="2" transform="rotate(-8 19 18)"/><rect x="22" y="14" width="28" height="20" rx="2" transform="rotate(6 36 24)"/>`,
    '2col':    `<rect x="2"  y="2"  width="27" height="38"/><rect x="33" y="2"  width="25" height="18"/><rect x="33" y="24" width="25" height="16"/>`,
    '3top1bot':`<rect x="2"  y="2"  width="18" height="20"/><rect x="23" y="2"  width="17" height="20"/><rect x="43" y="2"  width="15" height="20"/><rect x="2"  y="26" width="56" height="16"/>`,
    '1top3bot':`<rect x="2"  y="2"  width="56" height="20"/><rect x="2"  y="26" width="18" height="16"/><rect x="23" y="26" width="17" height="16"/><rect x="43" y="26" width="15" height="16"/>`,
    brick:     `<rect x="2"  y="2"  width="25" height="16"/><rect x="31" y="2"  width="25" height="16"/><rect x="2"  y="22" width="13" height="16"/><rect x="19" y="22" width="24" height="16"/><rect x="47" y="22" width="10" height="16"/>`,
    mosaic5:   `<rect x="2"  y="2"  width="28" height="20"/><rect x="34" y="2"  width="24" height="9" /><rect x="34" y="14" width="24" height="8" /><rect x="2"  y="26" width="28" height="16"/><rect x="34" y="26" width="24" height="16"/>`,
    panorama:  `<rect x="2"  y="4"  width="56" height="16"/><rect x="2"  y="24" width="18" height="18"/><rect x="22" y="24" width="17" height="18"/><rect x="42" y="24" width="16" height="18"/>`,
  },
};
