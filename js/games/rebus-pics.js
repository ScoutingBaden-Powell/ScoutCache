// Getekende plaatjes voor rebussen (viewBox 120×100, vaste kleuren zodat ze
// in licht en donker hetzelfde ogen). Nieuw plaatje? Voeg hier een sleutel toe,
// of gebruik in de puzzel { "img": "pad/naar/tekening.svg" }.

const INK = '#1f2a22';
const L = `stroke="${INK}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;

export const pics = {
  eend: `
    <path d="M10 84c8-4 16 4 24 0s16-4 24 0 16 4 24 0 16-4 24 0" fill="none" stroke="#4f8fbf" stroke-width="3" stroke-linecap="round"/>
    <path d="M18 58 8 46l14 6c4-8 18-10 32-7l16 2c1-8-2-14 1-21 3-9 15-12 22-6 6 5 6 13 1 18l-6 4c0 10-3 20-12 27-14 10-42 10-52 1-5-4-6-8-4-12z" fill="#f5d46b" ${L}/>
    <path d="M97 25l15 4-15 6z" fill="#f26b1d" ${L}/>
    <circle cx="88" cy="25" r="3.2" fill="${INK}"/>
    <path d="M32 58c10-9 27-7 34 1-11 8-26 7-34-1z" fill="#e8bf4a" ${L}/>`,

  draak: `
    <path d="M40 60C28 70 18 72 12 63l4-1c6 4 13 2 20-6z" fill="#6aa357" ${L}/>
    <path d="M12 63 3 57l4 11z" fill="#f26b1d" ${L}/>
    <path d="M54 50 62 6Q38 2 16 18 26 22 24 34 34 32 36 44 44 42 54 50z" fill="#b5d99c" ${L}/>
    <path d="M62 6 16 18M62 6 24 34M62 6 36 44" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M36 54l2-7 5 4M45 50l3-7 4 6" fill="#b5d99c" ${L} stroke-width="2.4"/>
    <path d="M30 65c0-12 11-17 23-16 14 1 23 8 23 18 0 9-10 13-22 13-13 0-24-5-24-15z" fill="#7fb069" ${L}/>
    <path d="M40 73c9 5 23 5 31-1" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    <path d="M64 55c2-12 8-22 16-27l8 6c-6 4-11 12-13 24z" fill="#7fb069" ${L}/>
    <path d="M84 21l-5-11 10 8M91 19V8l5 11" fill="#b5d99c" ${L}/>
    <path d="M78 31c1-8 9-12 18-11l14 4c4 1 5 6 1 8l-13 4c-7 2-15 2-20-1z" fill="#7fb069" ${L}/>
    <circle cx="92" cy="26" r="2.8" fill="${INK}"/>
    <circle cx="107" cy="27" r="1.3" fill="${INK}"/>
    <path d="M111 28c4-4 7 0 4 2 4 2 1 6-4 3" fill="#f26b1d" stroke="#f26b1d" stroke-width="2.5" stroke-linejoin="round"/>
    <path d="M42 78l-2 10h7M66 78l2 10h6" fill="none" ${L}/>`,

  ei: `
    <path d="M60 8c16 0 27 27 27 44 0 17-12 26-27 26S33 69 33 52C33 35 44 8 60 8z" fill="#f6efe0" ${L}/>
    <path d="M48 30c3-8 7-12 11-13" fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"/>
    <path d="M38 62h44l-6 18H44z" fill="#f26b1d" ${L}/>
    <path d="M50 80h20l4 10H46z" fill="#d95a10" ${L}/>`,

  beer: `
    <circle cx="35" cy="28" r="12" fill="#c08a5a" ${L}/>
    <circle cx="85" cy="28" r="12" fill="#c08a5a" ${L}/>
    <circle cx="35" cy="28" r="5.5" fill="#e3b98f"/>
    <circle cx="85" cy="28" r="5.5" fill="#e3b98f"/>
    <circle cx="60" cy="54" r="31" fill="#c08a5a" ${L}/>
    <ellipse cx="60" cy="65" rx="14" ry="10.5" fill="#e3b98f" ${L}/>
    <ellipse cx="60" cy="60" rx="5.5" ry="4" fill="${INK}"/>
    <path d="M60 64v5m-6 2c3 3 9 3 12 0" fill="none" ${L} stroke-width="2.4"/>
    <circle cx="48" cy="46" r="3.4" fill="${INK}"/>
    <circle cx="72" cy="46" r="3.4" fill="${INK}"/>`,

  vis: `
    <circle cx="12" cy="36" r="3" fill="none" stroke="#4f8fbf" stroke-width="2.5"/>
    <circle cx="7" cy="24" r="4" fill="none" stroke="#4f8fbf" stroke-width="2.5"/>
    <path d="M92 50l20-16-4 16 4 16z" fill="#5d9ccc" ${L}/>
    <path d="M52 30l14-12 6 14" fill="#5d9ccc" ${L}/>
    <path d="M20 50c16-24 54-26 72 0-18 26-56 24-72 0z" fill="#7fb3d5" ${L}/>
    <path d="M44 38c6 8 6 16 0 24" fill="none" ${L} stroke-width="2.4"/>
    <path d="M58 44c4 4 4 8 0 12m10-12c4 4 4 8 0 12" fill="none" stroke="#3f7fae" stroke-width="2.2" stroke-linecap="round"/>
    <circle cx="33" cy="46" r="3.2" fill="${INK}"/>`,
};

export function pic(name) {
  const body = pics[name];
  if (!body) return '';
  return `<svg viewBox="0 0 120 100" role="img" aria-label="plaatje" focusable="false">${body}</svg>`;
}
