// Quiz: meerkeuzevragen en een vraag waarbij je lijnen trekt tussen twee kolommen.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function mount(host, puzzle, api) {
  const qs = puzzle.questions || [];
  const byLetter = Object.fromEntries(qs.map(q => [q.letter, q]));
  const saved = api.loadState() || {};
  const okAnswer = (q, v) => v != null && v !== '' && (q.type === 'choice' ? q.options.some(o => String(o.n) === String(v)) : /^\d{1,2}$/.test(String(v)));
  let answers = Object.fromEntries(Object.entries(saved.answers || {}).filter(([k, v]) => byLetter[k] && okAnswer(byLetter[k], v)));
  // Lijnen per match-vraag: { linkerIndex: rechterIndex }
  let links = {};
  for (const q of qs.filter(q => q.type === 'match')) {
    const l = saved.links?.[q.letter] || {};
    links[q.letter] = Object.fromEntries(Object.entries(l).filter(([a, b]) => q.left[a] != null && q.right[b] != null));
  }
  let picked = {}; // match-vraag: gekozen linkeritem dat nog verbonden moet worden
  const complete = () => qs.every(q => okAnswer(q, answers[q.letter]));
  let solved = api.solvedReward() && complete() ? api.solvedReward() : null;
  let message = '';
  let checking = false;
  const save = () => api.saveState({ answers, links });

  function choiceHTML(q) {
    return `<div class="qz-options" role="radiogroup" aria-label="Antwoord op vraag ${esc(q.letter)}">
      ${q.options.map(o => {
        const on = String(answers[q.letter]) === String(o.n);
        return `<button type="button" role="radio" aria-checked="${on}" class="qz-opt ${on ? 'on' : ''}" data-q="${esc(q.letter)}" data-n="${esc(o.n)}" ${solved ? 'disabled' : ''}>
          <span class="qz-n">${esc(o.n)}</span><span>${esc(o.text)}</span></button>`;
      }).join('')}
    </div>`;
  }

  function matchHTML(q) {
    const l = links[q.letter] || {};
    const usedRight = new Set(Object.values(l).map(String));
    return `
      <div class="qz-match" data-match="${esc(q.letter)}">
        <div class="qz-col">
          <span class="qz-colhead">${esc(q.leftLabel || '')}</span>
          ${q.left.map((t, i) => `<button type="button" class="qz-node left ${picked[q.letter] === i ? 'sel' : ''} ${l[i] != null ? 'linked' : ''}" data-side="l" data-i="${i}" data-q="${esc(q.letter)}" ${solved ? 'disabled' : ''}>${esc(t)}</button>`).join('')}
        </div>
        <svg class="qz-lines" aria-hidden="true"></svg>
        <div class="qz-col">
          <span class="qz-colhead">${esc(q.rightLabel || '')}</span>
          ${q.right.map((t, i) => `<button type="button" class="qz-node right ${usedRight.has(String(i)) ? 'linked' : ''}" data-side="r" data-i="${i}" data-q="${esc(q.letter)}" ${solved ? 'disabled' : ''}>${esc(t)}</button>`).join('')}
        </div>
      </div>
      ${solved ? '' : `<p class="muted small qz-howto">Tik links een leeftijd en daarna rechts een speltak om ze te verbinden. Tik een verbonden leeftijd opnieuw aan om de lijn weg te halen.</p>`}
      <label class="rb-answer qz-number">
        <span>${esc(q.answerLabel || 'Aantal kruisingen')}</span>
        <input inputmode="numeric" maxlength="2" autocomplete="off" data-num="${esc(q.letter)}" value="${esc(answers[q.letter] ?? '')}" ${solved ? 'disabled' : ''} aria-label="Antwoord op vraag ${esc(q.letter)}">
      </label>`;
  }

  function numberHTML(q) {
    return `<label class="rb-answer qz-number"><span>${esc(q.answerLabel || 'Antwoord')}</span>
      <input inputmode="numeric" maxlength="2" autocomplete="off" data-num="${esc(q.letter)}" value="${esc(answers[q.letter] ?? '')}" ${solved ? 'disabled' : ''} aria-label="Antwoord op vraag ${esc(q.letter)}"></label>`;
  }

  function questionsHTML() {
    return qs.map(q => `
      <li class="rb-card qz-card">
        <span class="rb-letter" aria-hidden="true">${esc(q.letter)}</span>
        <h3>Vraag ${esc(q.letter)}</h3>
        ${q.intro ? `<p class="qz-intro">${esc(q.intro)}</p>` : ''}
        <p class="qz-q">${esc(q.text)}</p>
        ${q.type === 'choice' ? choiceHTML(q) : q.type === 'match' ? matchHTML(q) : numberHTML(q)}
      </li>`).join('');
  }

  function sideHTML() {
    if (solved) return `<section class="md-reward" aria-live="polite"></section>`;
    const left = qs.filter(q => !okAnswer(q, answers[q.letter])).length;
    return `
      <section class="panel rb-check">
        <h2>Klaar?</h2>
        <p class="muted">Beantwoord alle ${qs.length} vragen. Je hoort pas of het klopt als alles goed is.</p>
        <button type="button" class="btn" data-act="check" ${left || checking ? 'disabled' : ''}>Controleer antwoorden</button>
        <p class="md-msg" role="status" aria-live="polite">${esc(message || (left ? `Nog ${left} ${left === 1 ? 'vraag' : 'vragen'} te beantwoorden.` : ''))}</p>
      </section>`;
  }
  function refreshSide() {
    const side = host.querySelector('.rb-check');
    if (side) side.outerHTML = sideHTML();
  }

  // Lijnen tekenen tussen de knoppen, op echte pixelposities.
  function drawLines() {
    for (const box of host.querySelectorAll('.qz-match')) {
      const q = box.dataset.match;
      const svg = box.querySelector('.qz-lines');
      const r0 = svg.getBoundingClientRect();
      const lefts = box.querySelectorAll('.qz-node.left');
      const rights = box.querySelectorAll('.qz-node.right');
      svg.setAttribute('viewBox', `0 0 ${r0.width} ${r0.height}`);
      svg.innerHTML = Object.entries(links[q] || {}).map(([a, b]) => {
        const la = lefts[a]?.getBoundingClientRect(), rb = rights[b]?.getBoundingClientRect();
        if (!la || !rb) return '';
        const y1 = la.top + la.height / 2 - r0.top, y2 = rb.top + rb.height / 2 - r0.top;
        return `<line x1="0" y1="${y1}" x2="${r0.width}" y2="${y2}"/><circle cx="0" cy="${y1}" r="4"/><circle cx="${r0.width}" cy="${y2}" r="4"/>`;
      }).join('');
    }
  }
  const ro = new ResizeObserver(() => drawLines());

  function render() {
    const focus = document.activeElement;
    const focusSel = focus?.dataset?.num ? `[data-num="${focus.dataset.num}"]` : null;
    host.innerHTML = `
      <div class="rb qz">
        <ol class="qz-list">${questionsHTML()}</ol>
        <div class="md-side">
          ${sideHTML()}
          ${solved ? '<p class="md-replay"><button type="button" class="link" data-act="replay">Quiz opnieuw spelen</button></p>' : ''}
        </div>
      </div>`;
    if (solved) api.renderReward(host.querySelector('.md-reward'), solved);
    ro.disconnect();
    host.querySelectorAll('.qz-match').forEach(m => ro.observe(m));
    drawLines();
    if (focusSel) host.querySelector(focusSel)?.focus();
  }

  host.addEventListener('click', async e => {
    if (solved) {
      if (e.target.closest('[data-act="replay"]')) { solved = null; answers = {}; links = {}; picked = {}; save(); message = ''; render(); }
      return;
    }
    const opt = e.target.closest('.qz-opt');
    if (opt) { answers[opt.dataset.q] = opt.dataset.n; save(); message = ''; return render(); }
    const node = e.target.closest('.qz-node');
    if (node) {
      const q = node.dataset.q, i = +node.dataset.i;
      const l = (links[q] ||= {});
      if (node.dataset.side === 'l') {
        if (picked[q] === i) delete picked[q];
        else if (l[i] != null && picked[q] == null) delete l[i]; // lijn weghalen
        else picked[q] = i;
      } else if (picked[q] != null) {
        for (const k of Object.keys(l)) if (+l[k] === i) delete l[k]; // speltak maar één keer
        l[picked[q]] = i;
        delete picked[q];
      }
      save();
      return render();
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act !== 'check' || checking) return;
    checking = true; message = 'Bezig met controleren…'; refreshSide();
    const reward = await api.tryKey({ answers });
    checking = false;
    if (reward) {
      solved = reward; message = '';
      render();
      host.querySelector('.md-reward')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    message = 'Nog niet alles klopt. Kijk de vragen nog eens na.';
    refreshSide();
  });

  host.addEventListener('input', e => {
    const inp = e.target.closest('input[data-num]');
    if (!inp) return;
    inp.value = inp.value.replace(/\D/g, '').slice(0, 2);
    answers[inp.dataset.num] = inp.value;
    save(); message = ''; refreshSide();
  });

  render();
}
