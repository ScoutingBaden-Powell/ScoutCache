// Murdoku: zet iedereen op het veld (één per rij en kolom) en wijs de dader aan.
import { setup, evaluate } from './murdoku-logic.js';
import { icon } from './icons.js';

const PATCH = ['#c0392b', '#2e6b9e', '#7a4f9a', '#2f7d4a', '#b8741a', '#3d4a57', '#8a3b6b', '#4f6b2a'];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function mount(host, puzzle, api) {
  const g = setup(puzzle);
  const n = g.size;
  const people = puzzle.people;
  const colour = Object.fromEntries(people.map((p, i) => [p.id, p.colour || PATCH[i % PATCH.length]]));
  const byId = Object.fromEntries(people.map(p => [p.id, p]));
  const victim = people.find(p => p.victim);
  const suspects = people.filter(p => !p.victim);
  const roomName = r => puzzle.rooms?.[r]?.name || r;
  const objName = t => puzzle.objectTypes?.[t]?.name || t;

  const saved = api.loadState() || {};
  // Opgeslagen stand opschonen: personen of vakken die niet (meer) bestaan, vallen weg.
  // Dat gebeurt bijvoorbeeld als de puzzel na het spelen is aangepast.
  const inGrid = v => Array.isArray(v) && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] >= 0 && v[1] >= 0 && v[0] < n && v[1] < n;
  const cleanPos = {};
  for (const [id, v] of Object.entries(saved.pos || {})) {
    if (byId[id] && inGrid(v) && !g.blocked(v[0], v[1]) && !Object.values(cleanPos).some(o => o[0] === v[0] && o[1] === v[1])) cleanPos[id] = v;
  }
  let state = {
    pos: cleanPos,
    marks: (saved.marks || []).filter(k => typeof k === 'string' && /^\d+,\d+$/.test(k) && inGrid(k.split(',').map(Number))),
    accused: suspects.some(p => p.id === saved.accused) ? saved.accused : null,
  };
  let selected = firstUnplaced() || people[0].id;
  let mode = 'place';
  let info = 'Kies een persoon en tik op een vak om die persoon daar neer te zetten.';
  let message = '';
  let checking = false;
  const history = [];
  // Al eerder opgelost en het bord staat nog goed? Dan meteen de beloning tonen.
  const allPlaced = () => people.every(x => state.pos[x.id]);
  let solved = api.solvedReward() && allPlaced() && state.accused ? api.solvedReward() : null;

  function firstUnplaced(after) {
    const order = people.map(p => p.id);
    const start = after ? order.indexOf(after) + 1 : 0;
    for (let k = 0; k < order.length; k++) {
      const id = order[(start + k) % order.length];
      if (!state.pos[id]) return id;
    }
    return null;
  }
  const occupant = (r, c) => Object.keys(state.pos).find(id => state.pos[id][0] === r && state.pos[id][1] === c);
  const marked = (r, c) => state.marks.includes(`${r},${c}`);

  function commit(mutator) {
    history.push(JSON.stringify(state));
    if (history.length > 200) history.shift();
    mutator();
    message = '';
    api.saveState(state);
    render();
  }

  function clashes() {
    const rows = {}, cols = {};
    for (const [id, [r, c]] of Object.entries(state.pos)) {
      (rows[r] ||= []).push(id); (cols[c] ||= []).push(id);
    }
    const bad = new Set();
    for (const list of [...Object.values(rows), ...Object.values(cols)]) if (list.length > 1) list.forEach(id => bad.add(id));
    return bad;
  }

  function describe(r, c) {
    const o = g.obj(r, c);
    const parts = [roomName(g.room(r, c))];
    if (o) parts.push(objName(o) + (g.blocked(r, c) ? ', hier kan niemand staan' : ''));
    return `${parts.join(', ')} (rij ${r + 1}, kolom ${c + 1})`;
  }

  function tapCell(r, c) {
    const who = occupant(r, c);
    if (mode === 'mark') {
      if (who) { info = `Hier staat ${byId[who].name}. Haal die persoon eerst weg in de stand Plaatsen.`; return render(); }
      const key = `${r},${c}`;
      return commit(() => { state.marks = marked(r, c) ? state.marks.filter(k => k !== key) : [...state.marks, key]; });
    }
    if (g.blocked(r, c)) { info = `${describe(r, c)}.`; return render(); }
    if (who) {
      commit(() => { delete state.pos[who]; });
      selected = who;
      info = `${byId[who].name} is van het veld gehaald. Tik op een ander vak om ${byId[who].name} neer te zetten.`;
      return render();
    }
    if (!selected) { info = 'Iedereen staat al op het veld. Tik op een persoon op het veld om die te verplaatsen.'; return render(); }
    const id = selected;
    commit(() => {
      state.pos[id] = [r, c];
      state.marks = state.marks.filter(k => k !== `${r},${c}`);
    });
    info = `${byId[id].name} staat nu in: ${describe(r, c)}.`;
    selected = firstUnplaced(id);
    render();
  }

  async function check() {
    if (checking) return;
    checking = true; message = 'Bezig met controleren…'; render();
    const reward = await api.tryKey({ positions: state.pos, murderer: state.accused });
    checking = false;
    if (reward) {
      solved = reward;
      message = '';
      render();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      host.querySelector('.md-play')?.scrollIntoView({ block: 'start', behavior: reduce ? 'auto' : 'smooth' });
      return;
    }
    message = 'Dat klopt nog niet. Controleer of elke getuigenis een vinkje heeft en of je de juiste dader hebt gekozen.';
    render();
  }

  // ---------- tekenen ----------
  function token(id, extra = '') {
    const p = byId[id];
    return `<span class="md-token ${p.victim ? 'is-victim' : ''} ${extra}" style="--c:${esc(colour[id])}">${esc(p.name.slice(0, 1))}</span>`;
  }

  function boardHTML() {
    const bad = clashes();
    const takenRows = new Set(Object.values(state.pos).map(x => x[0]));
    const takenCols = new Set(Object.values(state.pos).map(x => x[1]));
    const showTaken = mode === 'place' && selected && !state.pos[selected];
    let out = '';
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const room = g.room(r, c);
      const tint = puzzle.rooms?.[room]?.tint || '#bbb';
      const edge = [
        r === 0 || g.room(r - 1, c) !== room ? 'et' : '',
        r === n - 1 || g.room(r + 1, c) !== room ? 'eb' : '',
        c === 0 || g.room(r, c - 1) !== room ? 'el' : '',
        c === n - 1 || g.room(r, c + 1) !== room ? 'er' : '',
      ].join(' ');
      const o = g.obj(r, c);
      const who = occupant(r, c);
      const hl = solved && who && (who === state.accused || byId[who].victim) ? 'hl' : '';
      const dim = showTaken && !who && (takenRows.has(r) || takenCols.has(c)) ? 'dim' : '';
      const label = describe(r, c) + (who ? `. Hier staat ${byId[who].name}` : '') + (marked(r, c) ? '. Weggestreept' : '');
      out += `<button type="button" ${solved ? 'aria-disabled="true"' : ''} class="md-cell ${edge} ${g.blocked(r, c) ? 'blocked' : ''} ${dim}" style="--tint:${esc(tint)}" data-r="${r}" data-c="${c}" aria-label="${esc(label)}">
        ${o ? `<span class="md-obj" title="${esc(objName(o))}">${icon(o, objName(o))}</span>` : ''}
        ${marked(r, c) ? '<span class="md-x" aria-hidden="true"></span>' : ''}
        ${who ? token(who, [bad.has(who) ? 'clash' : '', hl].join(' ')) : ''}
      </button>`;
    }
    return out;
  }

  function trayHTML() {
    return people.map(p => {
      const placed = !!state.pos[p.id];
      return `<button type="button" class="md-chip ${selected === p.id ? 'sel' : ''} ${placed ? 'placed' : ''}" data-person="${esc(p.id)}" aria-pressed="${selected === p.id}">
        ${token(p.id)}<span><strong>${esc(p.name)}</strong><small>${p.victim ? 'slachtoffer' : esc(p.role || '')}${placed ? ', geplaatst' : ''}</small></span>
      </button>`;
    }).join('');
  }

  function cluesHTML() {
    const ev = evaluate(puzzle, state.pos);
    const sign = { ok: ['ok', 'Klopt'], fout: ['bad', 'Klopt niet'], open: ['open', 'Nog niet te zeggen'], geen: ['open', ''] };
    return people.map(p => {
      const [cls, txt] = sign[ev[p.id]] || sign.open;
      return `<li class="md-clue ${cls}">
        ${token(p.id)}
        <div><strong>${esc(p.name)}</strong> <span class="muted">${p.victim ? 'slachtoffer' : esc(p.role || '')}</span><p>${esc(p.clue?.text || '')}</p></div>
        <span class="md-state" title="${txt}"><span class="sr">${txt}</span></span>
      </li>`;
    }).join('');
  }

  function accuseHTML() {
    const left = people.filter(p => !state.pos[p.id]).length;
    const bad = clashes().size;
    const ready = left === 0 && bad === 0;
    return `
      <h2>Wie was het?</h2>
      <p class="muted">De dader is de enige die samen met ${esc(victim?.name || 'het slachtoffer')} in dezelfde ruimte was.</p>
      <div class="md-suspects" role="radiogroup" aria-label="Kies de dader">
        ${suspects.map(p => `<button type="button" role="radio" aria-checked="${state.accused === p.id}" class="md-chip ${state.accused === p.id ? 'sel' : ''}" data-accuse="${esc(p.id)}">${token(p.id)}<span><strong>${esc(p.name)}</strong><small>${esc(p.role || '')}</small></span></button>`).join('')}
      </div>
      <button type="button" class="btn md-check" data-act="check" ${ready && state.accused && !checking ? '' : 'disabled'}>Controleer oplossing</button>
      <p class="md-msg" role="status" aria-live="polite">${esc(message || (left ? `Nog ${left} ${left === 1 ? 'persoon' : 'personen'} te plaatsen.` : bad ? 'Er staan nog twee personen in dezelfde rij of kolom.' : !state.accused ? 'Kies de dader.' : ''))}</p>`;
  }

  function rulesHTML() {
    const blocked = Object.values(puzzle.objectTypes || {}).filter(o => o.blocked).map(o => o.name);
    const free = Object.values(puzzle.objectTypes || {}).filter(o => !o.blocked).map(o => o.name);
    const list = a => a.length > 1 ? `${a.slice(0, -1).join(', ')} of ${a.at(-1)}` : a[0];
    return `<summary>Spelregels</summary>
      <ul>
        <li>Zet alle ${n} personen op het veld. In elke rij en in elke kolom staat precies één persoon.</li>
        <li>Rijen tel je van boven naar beneden, kolommen van links naar rechts. De nummers staan langs het veld.</li>
        ${blocked.length ? `<li>Op een ${esc(list(blocked))} kan niemand staan.${free.length ? ` Op een ${esc(list(free))} wel.` : ''}</li>` : ''}
        <li><em>Naast</em> betekent direct links, rechts, boven of onder. Schuin telt niet.</li>
        <li><em>In dezelfde rij of kolom als</em> een voorwerp betekent dat dat voorwerp ergens in die rij of kolom staat.</li>
        <li>De dikke lijnen geven de ruimtes aan. De dader is de enige die samen met het slachtoffer in een ruimte was.</li>
        <li>Zet de stand op <em>Kruisje</em> om vakken weg te strepen waar niemand kan staan.</li>
      </ul>`;
  }

  function render() {
    const focus = document.activeElement?.closest?.('[data-r]');
    const fr = focus?.dataset.r, fc = focus?.dataset.c;
    host.innerHTML = `
      <div class="md" style="--n:${n}">
        <section class="panel md-play">
          ${solved ? '' : `<div class="md-tray" aria-label="Personen">${trayHTML()}</div>
          <div class="md-tools">
            <div class="md-seg" role="group" aria-label="Wat doet een tik op het veld">
              <button type="button" data-mode="place" aria-pressed="${mode === 'place'}">Plaatsen</button>
              <button type="button" data-mode="mark" aria-pressed="${mode === 'mark'}">Kruisje</button>
            </div>
            <button type="button" class="btn btn-ghost btn-small" data-act="undo" ${history.length ? '' : 'disabled'}>Ongedaan maken</button>
            <button type="button" class="btn btn-ghost btn-small" data-act="clear">Opnieuw</button>
          </div>`}
          <div class="md-field">
            <div class="md-cols" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>
            <div class="md-rows" aria-hidden="true">${Array.from({ length: n }, (_, i) => `<span>${i + 1}</span>`).join('')}</div>
            <div class="md-board" role="grid" aria-label="Speelveld">${boardHTML()}</div>
          </div>
          <p class="md-info" aria-live="polite">${esc(solved ? 'Opgelost. De dader en het slachtoffer zijn gemarkeerd. Gebruik de rij- en kolomnummers langs het veld voor de opdracht in de geocache-app.' : info)}</p>
          <ul class="md-legend" ${solved ? 'hidden' : ''}>${Object.entries(puzzle.rooms || {}).map(([k, v]) => `<li><span style="--tint:${esc(v.tint)}"></span>${esc(v.name)}</li>`).join('')}</ul>
        </section>
        <div class="md-side">
          ${solved ? '<section class="md-reward" aria-live="polite"></section>' : ''}
          <section class="panel"><h2>Getuigenissen</h2><ol class="md-clues">${cluesHTML()}</ol></section>
          ${solved ? '' : `<section class="panel md-accuse">${accuseHTML()}</section>`}
          <details class="panel md-rules" ${saved.pos || solved ? '' : 'open'}>${rulesHTML()}</details>
          ${solved ? '<p class="md-replay"><button type="button" class="link" data-act="replay">Puzzel opnieuw spelen</button></p>' : ''}
        </div>
      </div>`;
    if (solved) api.renderReward(host.querySelector('.md-reward'), solved);
    if (fr != null) host.querySelector(`[data-r="${fr}"][data-c="${fc}"]`)?.focus({ preventScroll: true });
  }

  host.addEventListener('click', e => {
    if (solved) {
      if (e.target.closest('[data-act="replay"]')) {
        solved = null;
        history.length = 0;
        state = { pos: {}, marks: [], accused: null };
        api.saveState(state);
        selected = people[0].id; mode = 'place';
        info = 'Het veld is leeg. Je coördinaat blijft in je logboek staan.';
        render();
      }
      return;
    }
    const cell = e.target.closest('[data-r]');
    if (cell) return tapCell(+cell.dataset.r, +cell.dataset.c);
    const chip = e.target.closest('[data-person]');
    if (chip) {
      selected = chip.dataset.person;
      mode = 'place';
      const p = byId[selected];
      info = state.pos[selected]
        ? `${p.name} is van het veld gepakt. Tik op een vak om ${p.name} ergens anders neer te zetten.`
        : `Tik op een vak om ${p.name} neer te zetten.`;
      if (state.pos[selected]) commit(() => { delete state.pos[selected]; });
      else render();
      return;
    }
    const m = e.target.closest('[data-mode]');
    if (m) { mode = m.dataset.mode; info = mode === 'mark' ? 'Tik op een vak om het weg te strepen. Tik nog eens om het kruisje weg te halen.' : 'Kies een persoon en tik op een vak.'; return render(); }
    const acc = e.target.closest('[data-accuse]');
    if (acc) return commit(() => { state.accused = acc.dataset.accuse; });
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'undo' && history.length) { state = JSON.parse(history.pop()); api.saveState(state); message = ''; selected = firstUnplaced() || selected; return render(); }
    if (act === 'clear') {
      const b = e.target.closest('[data-act]');
      if (b.dataset.sure) { commit(() => { state = { pos: {}, marks: [], accused: null }; }); selected = people[0].id; info = 'Het veld is leeg. Begin opnieuw.'; return render(); }
      b.dataset.sure = '1'; b.textContent = 'Zeker weten? Tik nog eens';
      setTimeout(() => { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'Opnieuw'; } }, 3000);
      return;
    }
    if (act === 'check') return check();
  });

  // Pijltjestoetsen over het veld
  host.addEventListener('keydown', e => {
    const cell = e.target.closest?.('[data-r]');
    if (!cell) return;
    const d = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const r = Math.min(n - 1, Math.max(0, +cell.dataset.r + d[0]));
    const c = Math.min(n - 1, Math.max(0, +cell.dataset.c + d[1]));
    host.querySelector(`[data-r="${r}"][data-c="${c}"]`)?.focus();
  });

  host.addEventListener('focusin', e => {
    const cell = e.target.closest?.('[data-r]');
    if (!cell || !e.target.matches(':focus-visible')) return;
    const p = host.querySelector('.md-info');
    if (p) p.textContent = describe(+cell.dataset.r, +cell.dataset.c);
  });

  render();
}
