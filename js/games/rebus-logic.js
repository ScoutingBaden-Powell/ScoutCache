// Spelregels van de rebus, zonder pagina-code (ook gebruikt door tools/build.mjs).
// Elke kaart heeft een letter; het antwoord per kaart is één cijfer.

export function normalize(sol) {
  const answers = {};
  for (const [k, v] of Object.entries(sol.answers || {})) answers[String(k).toUpperCase()] = String(v).trim();
  return { answers };
}

export function validate(p, sol) {
  const errs = [];
  const cards = p.cards || [];
  if (!cards.length) errs.push('er staan geen kaarten in "cards"');
  const letters = new Set();
  for (const c of cards) {
    if (!c.letter) errs.push('elke kaart heeft een "letter" nodig');
    if (letters.has(c.letter)) errs.push(`letter ${c.letter} komt twee keer voor`);
    letters.add(c.letter);
    if (!c.parts?.length) errs.push(`kaart ${c.letter} heeft geen "parts"`);
    const a = sol.answers?.[c.letter];
    if (a == null) errs.push(`oplossing mist het antwoord voor ${c.letter}`);
    else if (!/^\d$/.test(String(a))) errs.push(`antwoord voor ${c.letter} moet één cijfer zijn (nu: ${a})`);
  }
  for (const k of Object.keys(sol.answers || {})) if (!letters.has(k)) errs.push(`oplossing noemt letter ${k}, maar die kaart bestaat niet`);
  return errs;
}

// Voor het organisatie-overzicht: "A" geeft het antwoord van kaart A.
export function valueOf(p, sol, ref) {
  const v = sol.answers?.[String(ref).toUpperCase()];
  if (v == null) throw new Error(`geen antwoord voor rebus "${ref}"`);
  return Number(v);
}

export function summary(p, sol) {
  // sol.words (optioneel) bevat het woord achter elk plaatje, alleen voor het overzicht.
  return (p.cards || []).map(c => `Rebus ${c.letter}: ${sol.words?.[c.letter] ? `${sol.words[c.letter]} = ` : ''}${sol.answers[c.letter]}`);
}
