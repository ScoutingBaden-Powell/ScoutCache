// Spelregels van de murdoku, zonder iets van de pagina. Wordt gebruikt door
// de browser (live vinkjes bij aanwijzingen) en door tools/build.mjs (controle).

export function setup(p) {
  const rows = p.grid.rows;
  const size = rows.length;
  const objAt = new Map();
  for (const o of p.objects || []) objAt.set(`${o.r},${o.c}`, o.type);
  const blocked = (r, c) => !!p.objectTypes?.[objAt.get(`${r},${c}`)]?.blocked;
  const room = (r, c) => rows[r][c];
  const obj = (r, c) => objAt.get(`${r},${c}`);
  return { size, rows, room, obj, blocked };
}

const neighbours = (size, r, c) =>
  [[1, 0], [-1, 0], [0, 1], [0, -1]]
    .map(([dr, dc]) => [r + dr, c + dc])
    .filter(([y, x]) => y >= 0 && x >= 0 && y < size && x < size);

// Geeft per persoon 'ok', 'fout' of 'open' (nog niet te zeggen).
export function evaluate(p, positions) {
  const g = setup(p);
  const at = id => positions[id];
  const result = {};
  for (const person of p.people) {
    const checks = person.clue?.check || [];
    let state = 'ok';
    for (const ch of checks) {
      const s = checkOne(g, p, person.id, ch, at);
      if (s === 'fout') { state = 'fout'; break; }
      if (s === 'open') state = 'open';
    }
    if (!checks.length) state = 'geen';
    result[person.id] = state;
  }
  return result;
}

function checkOne(g, p, id, ch, at) {
  const me = at(id);
  if (!me) return 'open';
  const [r, c] = me;
  switch (ch.t) {
    case 'in': return g.room(r, c) === ch.room ? 'ok' : 'fout';
    case 'notin': return g.room(r, c) !== ch.room ? 'ok' : 'fout';
    case 'on': return g.obj(r, c) === ch.obj ? 'ok' : 'fout';
    case 'next': return neighbours(g.size, r, c).some(([y, x]) => g.obj(y, x) === ch.obj) ? 'ok' : 'fout';
    case 'rowobj': return [...Array(g.size).keys()].some(x => g.obj(r, x) === ch.obj) ? 'ok' : 'fout';
    case 'colobj': return [...Array(g.size).keys()].some(y => g.obj(y, c) === ch.obj) ? 'ok' : 'fout';
    case 'row': return r === ch.n ? 'ok' : 'fout';
    case 'col': return c === ch.n ? 'ok' : 'fout';
    case 'with': {
      const o = at(ch.person);
      if (!o) return 'open';
      return g.room(o[0], o[1]) === g.room(r, c) ? 'ok' : 'fout';
    }
    case 'notwith': {
      const o = at(ch.person);
      if (!o) return 'open';
      return g.room(o[0], o[1]) !== g.room(r, c) ? 'ok' : 'fout';
    }
    case 'alone': {
      let open = false;
      for (const other of p.people) {
        if (other.id === id) continue;
        const o = at(other.id);
        if (!o) { open = true; continue; }
        if (g.room(o[0], o[1]) === g.room(r, c)) return 'fout';
      }
      return open ? 'open' : 'ok';
    }
    default: return 'open';
  }
}

// Wie was er (als enige) samen met het slachtoffer in dezelfde ruimte?
export function withVictim(p, positions) {
  const g = setup(p);
  const victim = p.people.find(x => x.victim);
  const v = victim && positions[victim.id];
  if (!v) return [];
  return p.people
    .filter(x => !x.victim && positions[x.id])
    .filter(x => g.room(...positions[x.id]) === g.room(...v))
    .map(x => x.id);
}

export function normalize(sol) {
  const positions = {};
  for (const [k, v] of Object.entries(sol.positions || {})) positions[k] = [Number(v[0]), Number(v[1])];
  return { murderer: String(sol.murderer), positions };
}

export function validate(p, sol) {
  const errs = [];
  const g = setup(p);
  if (g.rows.some(r => r.length !== g.size)) errs.push('grid.rows moet vierkant zijn');
  if (p.people.length !== g.size) errs.push(`er moeten precies ${g.size} personen zijn (één per rij en kolom)`);
  const victims = p.people.filter(x => x.victim);
  if (victims.length !== 1) errs.push('er moet precies één slachtoffer zijn (victim: true)');
  const pos = sol.positions || {};
  const rowsUsed = new Set(), colsUsed = new Set();
  for (const person of p.people) {
    const at = pos[person.id];
    if (!at) { errs.push(`oplossing mist positie van ${person.id}`); continue; }
    const [r, c] = at;
    if (g.blocked(r, c)) errs.push(`${person.id} staat op een geblokkeerd vak (${r},${c})`);
    rowsUsed.add(r); colsUsed.add(c);
  }
  if (rowsUsed.size !== g.size || colsUsed.size !== g.size) errs.push('in elke rij en kolom moet precies één persoon staan');
  const ev = evaluate(p, pos);
  for (const [id, s] of Object.entries(ev)) if (s === 'fout' || s === 'open') errs.push(`aanwijzing van ${id} klopt niet met de oplossing`);
  const w = withVictim(p, pos);
  if (w.length !== 1 || w[0] !== sol.murderer) errs.push(`de dader moet als enige met het slachtoffer in een ruimte staan (nu: ${w.join(', ') || 'niemand'})`);
  return errs;
}

// Voor het organisatie-overzicht: haalt een getal uit de oplossing.
// ref: "dader.rij", "dader.kolom", "slachtoffer.rij", "slachtoffer.kolom" of "<id>.rij" / "<id>.kolom".
// Rijen en kolommen tellen vanaf 1 (zoals de nummers langs het bord).
export function valueOf(p, sol, ref) {
  const [who, what] = String(ref).split('.');
  const victim = p.people.find(x => x.victim);
  const id = who === 'dader' ? sol.murderer : who === 'slachtoffer' ? victim?.id : who;
  const at = sol.positions?.[id];
  if (!at) throw new Error(`onbekende persoon in "${ref}"`);
  if (what === 'rij') return at[0] + 1;
  if (what === 'kolom') return at[1] + 1;
  throw new Error(`gebruik .rij of .kolom in "${ref}"`);
}

export function summary(p, sol) {
  const victim = p.people.find(x => x.victim);
  const line = (label, id) => {
    const person = p.people.find(x => x.id === id);
    const [r, c] = sol.positions[id];
    return `${label}: ${person.role ? person.role + ' ' : ''}${person.name}, rij ${r + 1}, kolom ${c + 1}`;
  };
  return [line('Dader', sol.murderer), line('Slachtoffer', victim.id)];
}
