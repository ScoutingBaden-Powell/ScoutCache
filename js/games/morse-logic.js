// Spelregels van de morsepuzzel, zonder pagina-code (ook gebruikt door tools/build.mjs).
// Elk item is een woord in morse; het antwoord per item is één cijfer.

export const MORSE = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....', I: '..', J: '.---',
  K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.', Q: '--.-', R: '.-.', S: '...', T: '-',
  U: '..-', V: '...-', W: '.--', X: '-..-', Y: '-.--', Z: '--..',
  0: '-----', 1: '.----', 2: '..---', 3: '...--', 4: '....-', 5: '.....', 6: '-....', 7: '--...', 8: '---..', 9: '----.',
};
const BACK = Object.fromEntries(Object.entries(MORSE).map(([k, v]) => [v, k]));

// "...- .. .--- ..-." → "VIJF". Spatie = nieuwe letter, " / " = nieuw woord.
export function decode(morse) {
  return String(morse).trim().split(/\s*\/\s*/).map(w => w.split(/\s+/).map(c => BACK[c] ?? '?').join('')).join(' ');
}

export function encode(text) {
  return String(text).toUpperCase().trim().split(/\s+/).map(w => [...w].map(ch => MORSE[ch] ?? '').join(' ')).join(' / ');
}

export function normalize(sol) {
  const answers = {};
  for (const [k, v] of Object.entries(sol.answers || {})) answers[String(k).toUpperCase()] = String(v).trim();
  return { answers };
}

export function validate(p, sol) {
  const errs = [];
  const items = p.items || [];
  if (!items.length) errs.push('er staan geen woorden in "items"');
  const letters = new Set();
  for (const it of items) {
    if (!it.letter) errs.push('elk item heeft een "letter" nodig');
    if (letters.has(it.letter)) errs.push(`letter ${it.letter} komt twee keer voor`);
    letters.add(it.letter);
    if (!/^[.\-\s/]+$/.test(it.morse || '')) errs.push(`item ${it.letter}: "morse" mag alleen . - spatie en / bevatten`);
    else if (decode(it.morse).includes('?')) errs.push(`item ${it.letter}: "${it.morse}" bevat een teken dat geen morse is (${decode(it.morse)})`);
    const a = sol.answers?.[it.letter];
    if (a == null) errs.push(`oplossing mist het antwoord voor ${it.letter}`);
    else if (!/^\d$/.test(String(a))) errs.push(`antwoord voor ${it.letter} moet één cijfer zijn (nu: ${a})`);
    // Klopt de morse met het woord uit de oplossing?
    const w = sol.words?.[it.letter];
    if (w && it.morse && decode(it.morse) !== String(w).toUpperCase().trim()) {
      errs.push(`item ${it.letter}: morse betekent "${decode(it.morse)}", maar in solution.words staat "${w}"`);
    }
  }
  return errs;
}

export function valueOf(p, sol, ref) {
  const v = sol.answers?.[String(ref).toUpperCase()];
  if (v == null) throw new Error(`geen antwoord voor morse "${ref}"`);
  return Number(v);
}

export function summary(p, sol) {
  return (p.items || []).map(it => `Morse ${it.letter}: ${it.morse}  =  ${decode(it.morse)}  =  ${sol.answers[it.letter]}`);
}
