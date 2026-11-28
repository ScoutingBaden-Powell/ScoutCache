import { derive, decryptJSON, canon } from './core/crypto.js';
import { loadGame } from './games/index.js';
import { games } from './games/keys.js';

const $ = sel => document.querySelector(sel);
const LOG_KEY = 'sbp-speurtocht-logboek';
const STATE_KEY = code => `sbp-speurtocht-stand-${code}`;

let register = null;
let current = null; // { code, puzzle }
let codeLength = 4;

// ---------- opslag (mag ontbreken of falen) ----------
const store = {
  get(key, fallback) { try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; } },
  set(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* geen opslag beschikbaar */ } },
  del(key) { try { localStorage.removeItem(key); } catch { /* geen opslag beschikbaar */ } },
};

// ---------- schermen ----------
function show(view) {
  document.querySelectorAll('[data-view]').forEach(el => { el.hidden = el.dataset.view !== view; });
  window.scrollTo({ top: 0 });
}

function goHome() {
  current = null;
  $('#game').innerHTML = ''; // stopt ook geluid van een lopende puzzel
  $('#lockForm').classList.remove('open');
  renderLog();
  show('lock');
  setTimeout(() => document.querySelector('.wheel input')?.focus({ preventScroll: true }), 50);
}
document.querySelectorAll('[data-home]').forEach(el => el.addEventListener('click', e => { e.preventDefault(); goHome(); }));
$('[data-show-log]').addEventListener('click', () => { goHome(); $('#log').scrollIntoView({ behavior: 'smooth' }); });

// ---------- cijferslot ----------
const arrow = d => `<svg viewBox="0 0 20 20" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>`;

function buildWheels(n) {
  const wrap = $('#wheels');
  wrap.innerHTML = Array.from({ length: n }, (_, i) => `
    <div class="wheel">
      <button type="button" data-step="1" data-i="${i}" aria-label="Cijfer ${i + 1} hoger">${arrow('M10 4l7 9H3z')}</button>
      <input inputmode="numeric" pattern="[0-9]" maxlength="1" value="0" data-i="${i}" aria-label="Cijfer ${i + 1}">
      <button type="button" data-step="-1" data-i="${i}" aria-label="Cijfer ${i + 1} lager">${arrow('M10 16L3 7h14z')}</button>
    </div>`).join('');
  const inputs = [...wrap.querySelectorAll('input')];

  wrap.addEventListener('click', e => {
    const b = e.target.closest('button[data-step]');
    if (!b) return;
    const inp = inputs[+b.dataset.i];
    inp.value = String((+inp.value + +b.dataset.step + 10) % 10);
    clearMsg();
  });
  inputs.forEach((inp, i) => {
    inp.addEventListener('focus', () => inp.select());
    inp.addEventListener('input', () => {
      const d = inp.value.replace(/\D/g, '').slice(-1);
      inp.value = d || '0';
      clearMsg();
      if (d && i < inputs.length - 1) inputs[i + 1].focus();
    });
    inp.addEventListener('keydown', e => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        inp.value = String((+inp.value + (e.key === 'ArrowUp' ? 1 : 9)) % 10);
        inp.select();
      } else if (e.key === 'ArrowLeft' && i > 0) { e.preventDefault(); inputs[i - 1].focus(); }
      else if (e.key === 'ArrowRight' && i < inputs.length - 1) { e.preventDefault(); inputs[i + 1].focus(); }
      else if (e.key === 'Backspace' && i > 0 && inp.selectionStart === 0 && inp.selectionEnd === 0) inputs[i - 1].focus();
    });
  });
}

const readCode = () => [...document.querySelectorAll('.wheel input')].map(i => i.value || '0').join('');
function setCode(code) {
  [...document.querySelectorAll('.wheel input')].forEach((inp, i) => { inp.value = code[i] ?? '0'; });
}
function clearMsg() { $('#lockMsg').textContent = ''; }

function fail(msg) {
  const kist = $('#lockForm');
  $('#lockMsg').textContent = msg;
  kist.classList.remove('shake'); void kist.offsetWidth; kist.classList.add('shake');
}

async function openCode(code) {
  const btn = $('#openBtn');
  btn.disabled = true; btn.textContent = 'Slot draait…';
  try {
    if (!register) throw new Error('register');
    const { key, id } = await derive(code, register.salt, register.iterations);
    const entry = register.kluizen.find(k => k.id === id);
    const puzzle = entry && await decryptJSON(entry, key);
    if (!puzzle) return fail('Deze code opent geen kist. Kijk nog eens goed naar de cijfers op je aanwijzing.');
    $('#lockForm').classList.add('open');
    rememberOpened(code, puzzle);
    await new Promise(r => setTimeout(r, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 550));
    await startPuzzle(code, puzzle);
  } catch (err) {
    console.error(err);
    fail(err.message === 'register'
      ? 'De puzzels konden niet worden geladen. Controleer je internetverbinding en probeer het opnieuw.'
      : 'Er ging iets mis bij het openen. Probeer het opnieuw.');
  } finally {
    btn.disabled = false; btn.textContent = 'Open de kist';
  }
}

$('#lockForm').addEventListener('submit', e => { e.preventDefault(); openCode(readCode()); });

// ---------- puzzel starten ----------
async function startPuzzle(code, puzzle) {
  current = { code, puzzle };
  $('#puzzleTitle').textContent = puzzle.title || 'Puzzel';
  $('#puzzleIntro').textContent = puzzle.intro || '';
  const host = $('#game');
  host.innerHTML = '';
  show('puzzle');
  const game = await loadGame(puzzle.type);
  const mount = () => game.mount(host, puzzle, {
    loadState: () => store.get(STATE_KEY(code), null),
    saveState: s => store.set(STATE_KEY(code), s),
    // Probeert de beloning te openen met een voorgestelde oplossing.
    // Geeft de beloning terug als de oplossing klopt, anders null.
    async tryKey(solution) {
      const norm = games[puzzle.type].normalize(solution);
      const { key } = await derive(canon(norm), puzzle.reward.salt, register.iterations);
      const reward = await decryptJSON(puzzle.reward.box, key);
      if (reward) rememberSolved(code, puzzle, reward);
      return reward;
    },
    solvedReward: () => logbook().find(x => x.code === code)?.reward || null,
    // Zet de beloning in een element dat het spel zelf aanwijst (naast het bord).
    renderReward,
  });
  try {
    mount();
  } catch (err) {
    // Meestal een opgeslagen stand die niet meer bij de puzzel past: wissen en opnieuw.
    console.warn('Puzzel kon niet starten met de opgeslagen stand, opnieuw zonder.', err);
    store.del(STATE_KEY(code));
    host.innerHTML = '';
    try {
      mount();
    } catch (err2) {
      console.error(err2);
      host.innerHTML = '<p class="panel">Deze puzzel kon niet worden geladen. Ververs de pagina en probeer het opnieuw.</p>';
    }
  }
}

// ---------- beloning ----------
function esc(s) { return String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]); }

function pairsHTML(pairs = []) {
  return pairs.map(p => `<li class="pair"><span class="l">${esc(p.letter)}</span><span class="eq">=</span><span>${esc(p.value)}</span></li>`).join('');
}

// {A} wordt het cijfer uit pairs. Zonder waarde blijft de letter staan (gemarkeerd),
// zodat deelnemers hem zelf invullen. {A×B} wordt getoond als (A×B).
function fillCoordinate(tpl, pairs = []) {
  const map = Object.fromEntries((pairs || []).map(p => [p.letter, p.value]));
  let complete = true;
  const html = esc(tpl).replace(/\{([^}]+)\}/g, (m, l) => {
    if (l in map) return `<mark>${esc(map[l])}</mark>`;
    complete = false;
    return `<mark class="todo">${l.length > 1 ? `(${l})` : l}</mark>`;
  });
  // Delen gescheiden door twee spaties (N- en E-deel) breken nooit midden in.
  return { html: html.split(/\s{2,}/).map(p => `<span class="cpart">${p}</span>`).join(' '), complete };
}

function legendHTML(legend = []) {
  return legend.map(x => `<li><span class="l">${esc(x.letter)}</span><span>${esc(x.text)}</span></li>`).join('');
}

const BADGE = `<svg class="reward-badge" viewBox="0 0 120 120" aria-hidden="true">
  <circle cx="60" cy="60" r="56" fill="var(--signal)"/>
  <circle cx="60" cy="60" r="48" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="3 5"/>
  <path d="M38 62l15 15 30-34" fill="none" stroke="#fff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

function renderReward(el, reward) {
  if (!el || !reward) return;
  const coord = reward.coordinate ? fillCoordinate(reward.coordinate, reward.pairs) : null;
  el.innerHTML = `
    <div class="reward-card">
      <div class="reward-head">${BADGE}<h2>${esc(reward.title || 'Opgelost')}</h2></div>
      ${reward.text ? `<p>${esc(reward.text)}</p>` : ''}
      ${reward.pairs?.length ? `<ul class="pairs">${pairsHTML(reward.pairs)}</ul>` : ''}
      ${coord ? `
        <div class="coord">
          <span class="muted">${coord.complete ? 'Je volgende coördinaat' : 'Maak dit coördinaat compleet'}</span>
          <strong class="coord-text">${coord.html}</strong>
          ${reward.legend?.length ? `<ul class="legend">${legendHTML(reward.legend)}</ul>` : ''}
          ${coord.complete ? '<button class="btn btn-ghost" type="button" data-copy>Kopieer coördinaat</button>' : ''}
        </div>` : ''}
      <p class="muted small">Dit staat ook in je logboek.</p>
      <button class="btn" type="button" data-next>Volgende kist openen</button>
    </div>`;
  el.querySelector('[data-next]').addEventListener('click', goHome);
  el.querySelector('[data-copy]')?.addEventListener('click', async e => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(el.querySelector('.coord-text').textContent); b.textContent = 'Gekopieerd'; }
    catch { b.textContent = 'Kopiëren lukt niet, schrijf hem over'; }
    setTimeout(() => { b.textContent = 'Kopieer coördinaat'; }, 2200);
  });
}

// ---------- logboek ----------
const logbook = () => store.get(LOG_KEY, []);

function rememberOpened(code, puzzle) {
  const log = logbook();
  if (!log.some(x => x.code === code)) {
    log.push({ code, title: puzzle.title, type: puzzle.type, openedAt: Date.now() });
    store.set(LOG_KEY, log);
  }
}

function rememberSolved(code, puzzle, reward) {
  const log = logbook();
  const item = log.find(x => x.code === code) || (log.push({ code, title: puzzle.title, type: puzzle.type }), log[log.length - 1]);
  item.reward = reward;
  item.solvedAt = Date.now();
  store.set(LOG_KEY, log);
}

function renderLog() {
  const log = logbook();
  $('#log').hidden = !log.length;
  $('[data-show-log]').hidden = !log.length;
  $('#logList').innerHTML = log.map(item => `
    <li class="log-item">
      <div>
        <strong>${esc(item.title || 'Puzzel')}</strong>
        ${!item.reward ? '<div class="muted small">Nog niet opgelost</div>'
          : item.reward.pairs?.length ? `<ul class="pairs">${pairsHTML(item.reward.pairs)}</ul>`
          : item.reward.coordinate ? `<div class="log-coord">${fillCoordinate(item.reward.coordinate).html}</div>`
          : '<div class="muted small">Opgelost</div>'}
      </div>
      <button class="btn btn-ghost btn-small" type="button" data-reopen="${esc(item.code)}">${item.reward ? 'Bekijk' : 'Verder'}</button>
    </li>`).join('');
}

$('#logList').addEventListener('click', e => {
  const b = e.target.closest('[data-reopen]');
  if (!b) return;
  setCode(b.dataset.reopen);
  openCode(b.dataset.reopen);
});

// ---------- start ----------
async function init() {
  try {
    const res = await fetch('data/kluizen.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(res.status);
    register = await res.json();
    codeLength = register.codeLength || 4;
  } catch (err) {
    console.error('Kon data/kluizen.json niet laden', err);
  }
  buildWheels(codeLength);
  if (register?.shortCodes) $('#codeHint').hidden = false;
  renderLog();
  // Code via de link meegeven, bijvoorbeeld vanaf een QR-code: ?code=1234
  const fromUrl = new URLSearchParams(location.search).get('code');
  if (register && fromUrl && /^\d+$/.test(fromUrl) && fromUrl.length <= codeLength) {
    const padded = fromUrl.padStart(codeLength, '0');
    setCode(padded);
    openCode(padded);
  }
}
init();
