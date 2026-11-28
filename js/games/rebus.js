// Rebus: per kaart een plaatjesraadsel dat één cijfer oplevert.
import { pic } from './rebus-pics.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Omdraaiteken: het woord van dit plaatje achterstevoren lezen.
const FLIP = `<span class="rb-flip" title="Achterstevoren lezen" aria-label="achterstevoren"><svg viewBox="0 0 24 24" aria-hidden="true">
  <path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/>
  <path d="M18.5 2.8v4.6h-4.6" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg></span>`;

function partHTML(part) {
  const flip = part.flip ? FLIP : '';
  if (part.pic) return `<span class="rb-pic">${pic(part.pic)}${flip}</span>`;
  if (part.img) return `<span class="rb-pic"><img src="${esc(part.img)}" alt="${esc(part.alt || 'plaatje')}">${flip}</span>`;
  if (part.op) return `<span class="rb-op" aria-label="${part.op === '+' ? 'plus' : part.op === '=' ? 'is' : 'min'}">${esc(part.op)}</span>`;
  if (part.text) return `<span class="rb-text">${esc(part.text)}</span>`;
  if (part.swap) return `<span class="rb-swap"><span>${esc(part.swap[0])}</span><span class="rb-arrow" aria-label="wordt">→</span><span>${esc(part.swap[1])}</span></span>`;
  return '';
}

export function mount(host, puzzle, api) {
  const cards = puzzle.cards || [];
  const saved = api.loadState() || {};
  const known = new Set(cards.map(c => c.letter));
  let answers = Object.fromEntries(Object.entries(saved.answers || {}).filter(([k, v]) => known.has(k) && /^\d?$/.test(String(v))));
  const complete = () => cards.every(c => /^\d$/.test(answers[c.letter] || ''));
  let solved = api.solvedReward() && complete() ? api.solvedReward() : null;
  let message = '';
  let checking = false;

  function cardsHTML() {
    return cards.map(c => `
      <li class="rb-card ${c.parts.length >= 4 ? 'rb-long' : ''}">
        <span class="rb-letter" aria-hidden="true">${esc(c.letter)}</span>
        <div class="rb-parts">${c.parts.map(partHTML).join('')}</div>
        <label class="rb-answer">
          <span>${esc(c.letter)} =</span>
          <input inputmode="numeric" maxlength="1" pattern="[0-9]" autocomplete="off" data-letter="${esc(c.letter)}"
            value="${esc(answers[c.letter] || '')}" ${solved ? 'disabled' : ''} aria-label="Cijfer voor ${esc(c.letter)}">
        </label>
      </li>`).join('');
  }

  function sideHTML() {
    if (solved) return `<section class="md-reward" aria-live="polite"></section>`;
    const left = cards.filter(c => !/^\d$/.test(answers[c.letter] || '')).length;
    return `
      <section class="panel rb-check">
        <h2>Klaar?</h2>
        <p class="muted">Vul bij elke letter één cijfer in. Je hoort pas of het klopt als alle ${cards.length} cijfers goed zijn.</p>
        <button type="button" class="btn" data-act="check" ${left || checking ? 'disabled' : ''}>Controleer antwoorden</button>
        <p class="md-msg" role="status" aria-live="polite">${esc(message || (left ? `Nog ${left} ${left === 1 ? 'cijfer' : 'cijfers'} in te vullen.` : ''))}</p>
      </section>`;
  }

  function rulesHTML() {
    return `<details class="panel md-rules" ${saved.answers || solved ? '' : 'open'}>
      <summary>Zo werkt een rebus</summary>
      <ul>
        <li>Elk plaatje staat voor een woord. Zeg het woord hardop.</li>
        <li><em>− d</em> betekent: haal die letters uit het woord. <em>+</em> plakt er iets achter.</li>
        <li><em>be → vi</em> betekent: vervang die letters door de nieuwe.</li>
        ${cards.some(c => c.parts.some(p => p.flip)) ? `<li>Een plaatje met ${FLIP} lees je achterstevoren.</li>` : ''}
        <li>Elke rebus levert een getal op. Vul dat in als cijfer.</li>
      </ul>
    </details>`;
  }

  function render() {
    const focusLetter = document.activeElement?.dataset?.letter;
    host.innerHTML = `
      <div class="rb">
        <ol class="rb-cards">${cardsHTML()}</ol>
        <div class="md-side">
          ${sideHTML()}
          ${rulesHTML()}
          ${solved ? '<p class="md-replay"><button type="button" class="link" data-act="replay">Rebus opnieuw spelen</button></p>' : ''}
        </div>
      </div>`;
    if (solved) api.renderReward(host.querySelector('.md-reward'), solved);
    if (focusLetter) host.querySelector(`[data-letter="${focusLetter}"]`)?.focus();
  }

  host.addEventListener('input', e => {
    const inp = e.target.closest('input[data-letter]');
    if (!inp) return;
    const d = inp.value.replace(/\D/g, '').slice(-1);
    inp.value = d;
    answers[inp.dataset.letter] = d;
    api.saveState({ answers });
    message = '';
    // Alleen het controlepaneel bijwerken, zodat het invoerveld de focus houdt.
    const side = host.querySelector('.rb-check');
    if (side) side.outerHTML = sideHTML();
    if (d) {
      const all = [...host.querySelectorAll('input[data-letter]')];
      all[all.indexOf(inp) + 1]?.focus();
    }
  });

  host.addEventListener('focusin', e => { if (e.target.matches?.('input[data-letter]')) e.target.select(); });

  host.addEventListener('click', async e => {
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'replay') {
      solved = null; answers = {}; api.saveState({ answers }); message = '';
      return render();
    }
    if (act !== 'check' || checking || solved) return;
    checking = true; message = 'Bezig met controleren…'; render();
    const reward = await api.tryKey({ answers });
    checking = false;
    if (reward) {
      solved = reward; message = '';
      render();
      host.querySelector('.md-reward')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    message = 'Nog niet alles klopt. Kijk de plaatjes nog eens goed na.';
    render();
  });

  render();
}
