// Spelregels van de quiz, zonder pagina-code (ook gebruikt door tools/build.mjs).
// Vraagtypes:
//   choice – meerkeuze; het antwoord is het nummer van de juiste optie
//   match  – lijnen trekken tussen twee kolommen; het antwoord is een getal dat de
//            deelnemer zelf invult (bijv. het aantal kruisingen)
//   number – open vraag met een getal als antwoord

export function normalize(sol) {
  const answers = {};
  for (const [k, v] of Object.entries(sol.answers || {})) answers[String(k).toUpperCase()] = String(v).trim();
  return { answers };
}

// Aantal kruisingen als je links[i] met rechts[match[i]] verbindt.
export function crossings(order) {
  let n = 0;
  for (let i = 0; i < order.length; i++) for (let j = i + 1; j < order.length; j++) if (order[i] > order[j]) n++;
  return n;
}

export function validate(p, sol) {
  const errs = [];
  const qs = p.questions || [];
  if (!qs.length) errs.push('er staan geen vragen in "questions"');
  const letters = new Set();
  for (const q of qs) {
    if (!q.letter) errs.push('elke vraag heeft een "letter" nodig');
    if (letters.has(q.letter)) errs.push(`letter ${q.letter} komt twee keer voor`);
    letters.add(q.letter);
    const a = sol.answers?.[q.letter];
    if (a == null) { errs.push(`oplossing mist het antwoord voor ${q.letter}`); continue; }
    if (!/^\d+$/.test(String(a))) errs.push(`antwoord voor ${q.letter} moet een getal zijn (nu: ${a})`);
    if (q.type === 'choice') {
      const nums = (q.options || []).map(o => String(o.n));
      if (!nums.includes(String(a))) errs.push(`vraag ${q.letter}: antwoord ${a} is geen van de opties (${nums.join(', ')})`);
    }
    if (q.type === 'match') {
      // Controle: tellen de juiste koppelingen op tot het opgegeven aantal kruisingen?
      const key = sol.match?.[q.letter];
      if (key) {
        const order = q.left.map(l => q.right.indexOf(key[l]));
        if (order.some(i => i < 0)) errs.push(`vraag ${q.letter}: solution.match noemt een speltak die niet in "right" staat`);
        else if (String(crossings(order)) !== String(a)) errs.push(`vraag ${q.letter}: de juiste koppelingen geven ${crossings(order)} kruisingen, maar het antwoord is ${a}`);
      }
    }
  }
  return errs;
}

export function valueOf(p, sol, ref) {
  const v = sol.answers?.[String(ref).toUpperCase()];
  if (v == null) throw new Error(`geen antwoord voor vraag "${ref}"`);
  return Number(v);
}

export function summary(p, sol) {
  return (p.questions || []).map(q => {
    const a = sol.answers[q.letter];
    if (q.type === 'choice') return `Vraag ${q.letter}: optie ${a} (${q.options.find(o => String(o.n) === String(a))?.text ?? '?'})`;
    return `Vraag ${q.letter}: ${a}`;
  });
}
