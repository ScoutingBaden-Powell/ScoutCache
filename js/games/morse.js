// Morse: woorden worden als piepjes afgespeeld. Deelnemers schrijven ze op,
// ontcijferen ze en vullen per letter een cijfer in.
import { MORSE } from './morse-logic.js';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

// Snelheden: eenheid in ms (punt = 1, streep = 3) en extra rust tussen letters,
// zodat er tijd is om op te schrijven.
const SPEEDS = {
  rustig: { label: 'Rustig', unit: 120, letterGap: 7 },
  normaal: { label: 'Normaal', unit: 90, letterGap: 4 },
};
const TONE = 650;
const RATE = 22050;

// Zet morse om in een lijst van piepjes: [{ start, end }] in seconden.
function timeline(morse, speed) {
  const u = speed.unit / 1000;
  const beeps = [];
  let t = 0.35; // korte stilte vooraf, zodat het begin niet wegvalt
  const words = morse.trim().split(/\s*\/\s*/);
  words.forEach((word, wi) => {
    const letters = word.split(/\s+/);
    letters.forEach((letter, li) => {
      [...letter].forEach((sym, si) => {
        const len = sym === '-' ? 3 * u : u;
        beeps.push({ start: t, end: t + len });
        t += len;
        if (si < letter.length - 1) t += u;
      });
      if (li < letters.length - 1) t += speed.letterGap * u;
    });
    if (wi < words.length - 1) t += Math.max(10, speed.letterGap * 2) * u;
  });
  return { beeps, duration: t + 0.3 };
}

// Maakt een WAV-bestand. Een <audio>-element speelt ook af als een iPhone op stil staat
// (Web Audio doet dat niet).
function wav({ beeps, duration }) {
  const n = Math.ceil(duration * RATE);
  const buf = new ArrayBuffer(44 + n * 2);
  const v = new DataView(buf);
  const str = (o, s) => [...s].forEach((ch, i) => v.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); str(8, 'WAVE'); str(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, RATE, true); v.setUint32(28, RATE * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  str(36, 'data'); v.setUint32(40, n * 2, true);
  const ramp = 0.005 * RATE;
  for (const b of beeps) {
    const s = Math.floor(b.start * RATE), e = Math.floor(b.end * RATE);
    for (let i = s; i < e && i < n; i++) {
      const env = Math.min(1, (i - s) / ramp, (e - i) / ramp);
      v.setInt16(44 + i * 2, Math.round(Math.sin(2 * Math.PI * TONE * (i / RATE)) * 0.55 * env * 32767), true);
    }
  }
  return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
}

export function mount(host, puzzle, api) {
  const items = puzzle.items || [];
  const saved = api.loadState() || {};
  const known = new Set(items.map(it => it.letter));
  let answers = Object.fromEntries(Object.entries(saved.answers || {}).filter(([k, v]) => known.has(k) && /^\d?$/.test(String(v))));
  let speed = SPEEDS[saved.speed] ? saved.speed : 'rustig';
  let lamp = !!saved.lamp;
  const complete = () => items.every(it => /^\d$/.test(answers[it.letter] || ''));
  let solved = api.solvedReward() && complete() ? api.solvedReward() : null;
  let message = '';
  let checking = false;
  let player = null; // { letter, audio, url, tl, raf }

  const save = () => api.saveState({ answers, speed, lamp });

  function stop() {
    if (!player) return;
    player.audio.pause();
    cancelAnimationFrame(player.raf);
    URL.revokeObjectURL(player.url);
    const card = host.querySelector(`[data-item="${player.letter}"]`);
    if (card) {
      card.classList.remove('playing', 'lit');
      card.querySelector('.ms-bar span').style.width = '0%';
      const btn = card.querySelector('[data-play]');
      btn.innerHTML = playLabel(player.letter);
      btn.setAttribute('aria-pressed', 'false');
    }
    player = null;
  }

  const SPEAKER = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`;
  const STOP = `<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/></svg>`;
  const playLabel = l => `${SPEAKER}<span>Speel ${esc(l)} af</span>`;

  async function play(letter) {
    const same = player?.letter === letter;
    stop();
    if (same) return;
    const it = items.find(x => x.letter === letter);
    const tl = timeline(it.morse, SPEEDS[speed]);
    const url = wav(tl);
    const audio = new Audio(url);
    const card = host.querySelector(`[data-item="${letter}"]`);
    const btn = card.querySelector('[data-play]');
    player = { letter, audio, url, tl, raf: 0 };
    btn.innerHTML = `${STOP}<span>Stop</span>`;
    btn.setAttribute('aria-pressed', 'true');
    card.classList.add('playing');
    const bar = card.querySelector('.ms-bar span');
    const tick = () => {
      if (!player || player.audio !== audio) return;
      const t = audio.currentTime;
      bar.style.width = `${Math.min(100, (t / tl.duration) * 100)}%`;
      card.classList.toggle('lit', lamp && tl.beeps.some(b => t >= b.start && t < b.end));
      player.raf = requestAnimationFrame(tick);
    };
    audio.addEventListener('ended', stop);
    try {
      await audio.play();
      player.raf = requestAnimationFrame(tick);
    } catch {
      stop();
      message = 'Het geluid kon niet starten. Zet het volume aan en probeer het opnieuw.';
      refreshSide();
    }
  }

  function itemsHTML() {
    return items.map(it => `
      <li class="rb-card ms-card" data-item="${esc(it.letter)}">
        <span class="rb-letter" aria-hidden="true">${esc(it.letter)}</span>
        <div class="ms-radio">
          <span class="ms-lamp" aria-hidden="true"></span>
          <button type="button" class="btn ms-play" data-play="${esc(it.letter)}" aria-pressed="false">${playLabel(it.letter)}</button>
          <div class="ms-bar" aria-hidden="true"><span></span></div>
        </div>
        <label class="rb-answer">
          <span>${esc(it.letter)} =</span>
          <input inputmode="numeric" maxlength="1" pattern="[0-9]" autocomplete="off" data-letter="${esc(it.letter)}"
            value="${esc(answers[it.letter] || '')}" ${solved ? 'disabled' : ''} aria-label="Cijfer voor ${esc(it.letter)}">
        </label>
      </li>`).join('');
  }

  function settingsHTML() {
    return `
      <div class="ms-settings">
        <div class="md-seg" role="group" aria-label="Snelheid">
          ${Object.entries(SPEEDS).map(([k, s]) => `<button type="button" data-speed="${k}" aria-pressed="${speed === k}">${s.label}</button>`).join('')}
        </div>
        <label class="ms-toggle"><input type="checkbox" data-lamp ${lamp ? 'checked' : ''}> Ook als lichtsignaal</label>
      </div>
      <p class="muted small ms-sound">Zet je geluid aan. Hoor je niets op een iPhone? Zet dan de stille modus uit.</p>`;
  }

  function sideHTML() {
    if (solved) return `<section class="md-reward" aria-live="polite"></section>`;
    const left = items.filter(it => !/^\d$/.test(answers[it.letter] || '')).length;
    return `
      <section class="panel rb-check">
        <h2>Klaar?</h2>
        <p class="muted">Elk woord is een getal. Vul het in als cijfer. Je hoort pas of het klopt als alle ${items.length} cijfers goed zijn.</p>
        <button type="button" class="btn" data-act="check" ${left || checking ? 'disabled' : ''}>Controleer antwoorden</button>
        <p class="md-msg" role="status" aria-live="polite">${esc(message || (left ? `Nog ${left} ${left === 1 ? 'cijfer' : 'cijfers'} in te vullen.` : ''))}</p>
      </section>`;
  }

  function refreshSide() {
    const side = host.querySelector('.rb-check');
    if (side) side.outerHTML = sideHTML();
  }

  function alphabetHTML() {
    if (puzzle.showAlphabet === false) return '';
    const letters = Object.entries(MORSE).filter(([k]) => /[A-Z]/.test(k));
    const sym = m => [...m].map(c => c === '.' ? '<i class="dot"></i>' : '<i class="dash"></i>').join('');
    return `<details class="panel md-rules ms-alpha">
      <summary>Morsealfabet</summary>
      <ul>${letters.map(([k, m]) => `<li><strong>${k}</strong><span aria-label="${m.replace(/\./g, 'kort ').replace(/-/g, 'lang ')}">${sym(m)}</span></li>`).join('')}</ul>
    </details>`;
  }

  function rulesHTML() {
    return `<details class="panel md-rules" ${saved.answers || solved ? '' : 'open'}>
      <summary>Zo werkt het</summary>
      <ul>
        <li>Druk op <em>Speel af</em> en luister. Een kort piepje is een punt, een lang piepje een streep.</li>
        <li>Tussen twee letters zit een korte stilte. Schrijf de punten en strepen per letter op papier.</li>
        <li>Zoek elke letter op en lees het woord. Elk woord is een getal.</li>
        <li>Te snel? Kies <em>Rustig</em>. Je mag zo vaak luisteren als je wilt.</li>
      </ul>
    </details>`;
  }

  function render() {
    stop();
    const focusLetter = document.activeElement?.dataset?.letter;
    host.innerHTML = `
      <div class="rb ms">
        <div class="ms-main">
          ${settingsHTML()}
          <ol class="rb-cards">${itemsHTML()}</ol>
        </div>
        <div class="md-side">
          ${sideHTML()}
          ${rulesHTML()}
          ${alphabetHTML()}
          ${solved ? '<p class="md-replay"><button type="button" class="link" data-act="replay">Opnieuw spelen</button></p>' : ''}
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
    save();
    message = '';
    refreshSide();
    if (d) {
      const all = [...host.querySelectorAll('input[data-letter]')];
      all[all.indexOf(inp) + 1]?.focus();
    }
  });
  host.addEventListener('focusin', e => { if (e.target.matches?.('input[data-letter]')) e.target.select(); });
  host.addEventListener('change', e => {
    if (e.target.matches('[data-lamp]')) { lamp = e.target.checked; save(); }
  });

  host.addEventListener('click', async e => {
    const p = e.target.closest('[data-play]');
    if (p) return play(p.dataset.play);
    const sp = e.target.closest('[data-speed]');
    if (sp) {
      speed = sp.dataset.speed; save(); stop();
      host.querySelectorAll('[data-speed]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.speed === speed)));
      return;
    }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'replay') { solved = null; answers = {}; save(); message = ''; return render(); }
    if (act !== 'check' || checking || solved) return;
    checking = true; message = 'Bezig met controleren…'; refreshSide();
    const reward = await api.tryKey({ answers });
    checking = false;
    if (reward) {
      solved = reward; message = '';
      render();
      host.querySelector('.md-reward')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    message = 'Nog niet alles klopt. Luister nog eens goed.';
    refreshSide();
  });

  // Geluid stoppen als de deelnemer weggaat.
  const observer = new MutationObserver(() => { if (!host.isConnected || !host.querySelector('.ms')) { stop(); observer.disconnect(); } });
  observer.observe(document.body, { childList: true, subtree: true });

  render();
}
