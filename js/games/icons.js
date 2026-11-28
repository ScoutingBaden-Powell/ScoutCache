// Eenvoudige pictogrammen voor voorwerpen op het speelveld (24×24, currentColor).
// Onbekend type? Dan verschijnt de eerste letter van de naam.

const S = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';

const paths = {
  boom: `<path d="M12 2 5.5 10.5h3L4 17h6.5v5h3v-5H20l-4.5-6.5h3z" fill="currentColor"/>`,
  vuur: `<path d="M12 2.5c.8 2.6 4.5 4.6 4.5 8.4a4.5 4.5 0 0 1-9 0c0-2.4 1.6-3.6 2-5.9.9 1 1.6 2 1.8 3.2.5-1.6.9-3.4.7-5.7z" fill="currentColor"/><path d="M4 21l16-4.5M4 16.5 20 21" ${S} stroke-width="2.4"/>`,
  mast: `<path d="M6 2v20M3.5 22h5" ${S} stroke-width="2.2"/><path d="M7 3.5h11l-3 3.3 3 3.2H7z" fill="currentColor"/>`,
  rek: `<path d="M4 3v18M20 3v18M4 8.5h16M4 14.5h16M4 20.5h16" ${S}/><path d="M6.5 5h4v3.5h-4zM12 11h5v3.5h-5zM7 17h4v3.5H7z" fill="currentColor"/>`,
  tafel: `<path d="M2.5 8.5h19v3h-19z" fill="currentColor"/><path d="M5 11.5V21M19 11.5V21M9 5.5h6" ${S} stroke-width="2.2"/>`,
  bank: `<path d="M6 9.5h12.5a3 4.5 0 0 1 0 9H6" ${S}/><ellipse cx="6" cy="14" rx="3" ry="4.5" ${S}/><ellipse cx="6" cy="14" rx="1" ry="1.6" fill="currentColor"/>`,
  slaapzak: `<rect x="5" y="2.5" width="14" height="19" rx="5" ${S}/><ellipse cx="12" cy="7" rx="4" ry="2.4" fill="currentColor"/><path d="M8 12.5h8M8 16.5h8" ${S}/>`,
  touw: `<circle cx="12" cy="12" r="9" ${S}/><circle cx="12" cy="12" r="5.5" ${S}/><circle cx="12" cy="12" r="2" ${S}/><path d="M21 12c0 4-2 6-1 9" ${S}/>`,
  emmer: `<path d="M5 9h14l-1.8 12H6.8z" ${S}/><path d="M5.5 9C5.5 4 18.5 4 18.5 9" ${S}/><path d="M8 13.5h8" ${S}/>`,
  jerrycan: `<path d="M6 5.5h8.5l3.5 3.5v12.5H6z" ${S}/><path d="M9 3h4v2.5H9zM9 10l6 6M15 10l-6 6" ${S}/>`,
};

export function icon(type, name = '') {
  const body = paths[type]
    || `<text x="12" y="16.5" text-anchor="middle" font-size="13" font-weight="700" fill="currentColor">${(name || type || '?').slice(0, 1).toUpperCase().replace(/[<>&]/g, '')}</text>`;
  return `<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">${body}</svg>`;
}
