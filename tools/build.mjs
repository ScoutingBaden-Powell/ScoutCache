// Bouwt data/kluizen.json uit de leesbare puzzelbestanden in bron/,
// en schrijft bron/coordinaten-overzicht.md voor de organisatie.
// Gebruik:  node tools/build.mjs
//
// Elk bestand in bron/*.json bevat één puzzel met:
//   code      – de cijfercode waarmee deelnemers de puzzel openen
//   punt      – (optioneel) nummer van het punt in de route, voor de volgorde in het overzicht
//   type      – welk spel (bijv. "murdoku")
//   solution  – de juiste oplossing (wordt nergens leesbaar opgeslagen)
//   reward    – wat deelnemers zien na het oplossen
//   geocache  – (optioneel) de coördinaatpuzzel voor de geocache-app; komt NIET in de site
//   ...       – overige velden zijn de puzzel zelf
//
// LET OP: bron/ staat in .gitignore. Commit die map nooit naar een publieke repo.

import { readdir, readFile, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { derive, encryptJSON, randomB64, canon, ITERATIONS } from '../js/core/crypto.js';
import { games } from '../js/games/keys.js';

for (const ev of ['uncaughtException', 'unhandledRejection']) {
  process.on(ev, e => { console.error(`\n✖ ${e?.message || e}`); process.exit(1); });
}

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = join(root, 'bron');
const outFile = join(root, 'data', 'kluizen.json');
const overviewFile = join(srcDir, 'coordinaten-overzicht.md');

const files = (await readdir(srcDir)).filter(f => f.endsWith('.json') && !f.startsWith('_'));
if (!files.length) {
  console.error('Geen puzzels gevonden in bron/.');
  process.exit(1);
}

const salt = randomB64(16);
const seen = new Set();
const lengths = new Set();
const kluizen = [];
const pending = [];
const overview = [];

for (const file of files) {
  const src = JSON.parse(await readFile(join(srcDir, file), 'utf8'));
  const { code, solution, reward, geocache, punt, ...puzzle } = src;
  const where = `bron/${file}`;
  const game = games[puzzle.type];

  if (!/^\d+$/.test(String(code ?? ''))) throw new Error(`${where}: "code" moet uit cijfers bestaan.`);

  if (!game) throw new Error(`${where}: onbekend type "${puzzle.type}". Bekend: ${Object.keys(games).join(', ')}`);
  if (!solution || !reward) throw new Error(`${where}: "solution" en "reward" zijn verplicht.`);
  lengths.add(String(code).length);

  // Controle door het spel zelf (bijv. of de oplossing aan alle regels voldoet).
  const problems = game.validate?.(puzzle, solution) ?? [];
  if (problems.length) throw new Error(`${where}:\n  - ${problems.join('\n  - ')}`);

  // Coördinaatpuzzel narekenen (alleen voor het overzicht, gaat niet online).
  const coord = geocache ? checkCoordinate(where, geocache, puzzle, solution, game) : null;

  // Beloning: versleuteld met de oplossing.
  const rewardSalt = randomB64(16);
  const solKey = await derive(canon(game.normalize(solution)), rewardSalt);
  const rewardBox = await encryptJSON(reward, solKey.key);

  // Puzzel: versleuteld met de code (na de lus aangevuld tot de langste lengte).
  pending.push({ where, code: String(code), puzzle, rewardSalt, rewardBox });
  overview.push({ file, code: String(code), punt, puzzle, solution, game, coord });
  console.log(`✔ ${where}  →  code ${'•'.repeat(String(code).length)}  (${puzzle.type}: ${puzzle.title})${coord ? '  coördinaat klopt' : ''}`);
}

// Kortere codes krijgen nullen ervoor, zodat ze op het slot passen (130 wordt 0130).
const codeLength = Math.max(...lengths);
for (const it of overview) it.slot = it.code.padStart(codeLength, '0');
for (const p of pending) {
  const slot = p.code.padStart(codeLength, '0');
  if (seen.has(slot)) throw new Error(`${p.where}: code ${p.code} (op het slot ${slot}) wordt al door een andere puzzel gebruikt.`);
  seen.add(slot);
  const codeKey = await derive(slot, salt);
  const { puzzle, rewardSalt, rewardBox } = p;
  const box = await encryptJSON({ ...puzzle, reward: { salt: rewardSalt, box: rewardBox } }, codeKey.key);
  kluizen.push({ id: codeKey.id, ...box });
}

// Volgorde husselen zodat de positie niets verraadt.
kluizen.sort(() => Math.random() - 0.5);

await writeFile(outFile, JSON.stringify({ v: 1, iterations: ITERATIONS, codeLength, shortCodes: lengths.size > 1, salt, kluizen }, null, 1));
await writeFile(overviewFile, overviewMarkdown(overview));
console.log(`\n${kluizen.length} puzzel(s) geschreven naar data/kluizen.json`);
console.log(`Overzicht voor de organisatie: bron/coordinaten-overzicht.md`);

// ---------------------------------------------------------------------------

// Vult de letters in de opdracht in en vergelijkt met het verwachte antwoord.
function checkCoordinate(where, geo, puzzle, solution, game) {
  if (!geo.opdracht) throw new Error(`${where}: geocache.opdracht ontbreekt.`);
  const values = {};
  for (const l of geo.letters || []) {
    let v = l.value;
    if (l.uit) {
      if (!game.valueOf) throw new Error(`${where}: speltype ${puzzle.type} kent geen "uit".`);
      const fromSolution = game.valueOf(puzzle, solution, l.uit);
      if (v != null && Number(v) !== fromSolution) {
        throw new Error(`${where}: letter ${l.letter} heeft value ${v}, maar "${l.uit}" is in de oplossing ${fromSolution}.`);
      }
      v = fromSolution;
    }
    if (v == null) throw new Error(`${where}: letter ${l.letter} heeft geen "value" of "uit".`);
    values[l.letter] = Number(v);
  }

  const filled = geo.opdracht.replace(/\{([^}]+)\}/g, (m, expr) => {
    const js = expr.replace(/[×x]/g, '*').replace(/÷|:/g, '/').replace(/[A-Z]/g, ch => {
      if (!(ch in values)) throw new Error(`${where}: letter ${ch} in de opdracht staat niet in geocache.letters.`);
      return `(${values[ch]})`;
    });
    if (!/^[\d\s()+\-*/]+$/.test(js)) throw new Error(`${where}: "${expr}" is geen geldige som.`);
    const n = Function(`"use strict"; return (${js});`)();
    if (!Number.isInteger(n) || n < 0) throw new Error(`${where}: "${expr}" geeft ${n}, dat is geen heel getal van 0 of meer.`);
    return String(n);
  });

  const norm = s => String(s).replace(/\s+/g, ' ').trim();
  if (geo.antwoord && norm(filled) !== norm(geo.antwoord)) {
    throw new Error(`${where}: de opdracht geeft "${norm(filled)}", maar het antwoord is "${norm(geo.antwoord)}".`);
  }
  // Wat deelnemers te zien krijgen: {A} wordt A, {A×B} wordt (A×B).
  const shown = geo.opdracht.replace(/\{([^}]+)\}/g, (m, e) => (e.length > 1 ? `(${e})` : e));
  return { shown: norm(shown), filled: norm(filled), letters: (geo.letters || []).map(l => ({ ...l, value: values[l.letter] })), tekst: geo.tekst, hint: geo.hint };
}

function overviewMarkdown(items) {
  items.sort((a, b) => (a.punt ?? 999) - (b.punt ?? 999) || a.file.localeCompare(b.file));
  const now = new Date().toLocaleString('nl-NL', { timeZone: 'Europe/Amsterdam' });
  let md = `# Coördinaatpuzzels SBP Speurtocht\n\n`;
  md += `Gemaakt door \`tools/build.mjs\` op ${now}. Dit bestand bevat alle codes en antwoorden: niet delen met deelnemers en niet committen.\n\n`;
  md += `Per punt staat eerst de tekst die je in de geocache-app zet. Daaronder staan de antwoorden om te controleren. Elk eindcoördinaat is door het script nagerekend.\n\n`;
  md += `| Punt | Puzzel | Toegangscode | Volgende coördinaat |\n| --- | --- | --- | --- |\n`;
  const codeText = it => (it.slot && it.slot !== it.code ? `${it.code} (op het slot: ${it.slot})` : it.code);
  for (const it of items) md += `| ${it.punt ?? '–'} | ${it.puzzle.title} | ${codeText(it)} | ${it.coord?.filled ?? 'nog geen coördinaatpuzzel'} |\n`;
  for (const it of items) {
    md += `\n---\n\n## ${it.punt != null ? `Punt ${it.punt}: ` : ''}${it.puzzle.title}\n\n`;
    md += `- Toegangscode: **${codeText(it)}**\n- Type: ${it.puzzle.type}\n- Bronbestand: \`bron/${it.file}\`\n`;
    for (const line of it.game.summary?.(it.puzzle, it.solution) ?? []) md += `- ${line}\n`;
    if (!it.coord) { md += `\nGeen coördinaatpuzzel opgegeven (veld \`geocache\` ontbreekt).\n`; continue; }
    md += `\n### Tekst voor de geocache-app\n\n\`\`\`\n`;
    if (it.coord.tekst) md += `${it.coord.tekst}\n\n`;
    md += `${it.coord.shown}\n\n`;
    for (const l of it.coord.letters) md += `${l.letter} = ${l.text}\n`;
    if (it.coord.hint) md += `\nHint: ${it.coord.hint}\n`;
    md += `\`\`\`\n\n### Antwoorden\n\n| Letter | Betekenis | Waarde |\n| --- | --- | --- |\n`;
    for (const l of it.coord.letters) md += `| ${l.letter} | ${l.text} | ${l.value} |\n`;
    md += `\nVolgende coördinaat: **${it.coord.filled}**\n`;
  }
  return md;
}
