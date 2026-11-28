# SBP Speurtocht

Digitale puzzels voor de geocache-speurtocht van Scouting Baden-Powell Roosendaal.
Deelnemers zetten een cijfercode op het slot van de "speurkist", krijgen de puzzel die bij die code hoort en ontvangen na het oplossen een aantal letter-cijfercombinaties (bijvoorbeeld `A = 4`, `B = 7`). Die vullen ze in op de letters in hun coördinaat en zo vinden ze het volgende punt.

Het is een statische site zonder server: HTML, CSS en JavaScript. Hij draait op GitHub Pages.

## Zo werkt het

1. Je schrijft een puzzel als leesbaar JSON-bestand in `bron/`.
2. `node tools/build.mjs` versleutelt alle puzzels naar `data/kluizen.json` en maakt `bron/coordinaten-overzicht.md` voor de geocache-app.
3. Alleen `data/kluizen.json` gaat online. De map `bron/` staat in `.gitignore`.

Er zitten twee sloten op elke puzzel:

- **De puzzel zelf** is versleuteld met de cijfercode. Zonder de juiste code is de puzzel niet te vinden en niet te lezen.
- **De beloning** (de letter-cijfercombinaties) is versleuteld met de juiste oplossing. Ook wie de code heeft en in de broncode kijkt, ziet de cijfers pas als de puzzel goed is opgelost.

Er staat dus nergens een leesbaar antwoord in de site. Een slimme deelnemer met programmeerkennis kan in theorie alle codes of oplossingen uitproberen; met een code van 4 cijfers kost dat in de browser een paar minuten rekenwerk.

Codes mogen verschillend lang zijn. Het slot krijgt zoveel wieltjes als de langste code; kortere codes vul je aan met nullen ervoor (130 wordt 0130). Bij het slot verschijnt dan vanzelf een uitleg daarover. In het overzicht voor de organisatie staat bij elke code wat er op het slot moet.

## Lokaal draaien

Een browser opent JavaScript-modules niet vanaf een losse schijf (`file://`), dus start een eenvoudige webserver in de projectmap:

```bash
python3 -m http.server 8000
# of: npx serve .
```

Ga daarna naar http://localhost:8000. De voorbeeldpuzzel opent met code **6142**.

## Een puzzel toevoegen

Kopieer `bron/murdoku-kampvuur.json`, pas hem aan en bouw opnieuw:

```bash
node tools/build.mjs
```

Je hebt Node 18 of nieuwer nodig. Er zijn geen npm-pakketten nodig.

Het build-script controleert of:

- elke code alleen uit cijfers bestaat, uniek is en alle codes even lang zijn;
- het speltype bestaat;
- de opgegeven oplossing aan alle regels en aanwijzingen voldoet.

Gaat er iets mis, dan meldt het script welk bestand en wat er niet klopt.

**Bestanden die met `_` beginnen** (bijvoorbeeld `bron/_concept.json`) slaat het script over. Handig voor puzzels waar je nog aan werkt.

### Velden die elke puzzel heeft

| Veld | Betekenis |
| --- | --- |
| `code` | De cijfercode op het slot, als tekst, bijvoorbeeld `"6142"`. Een voorloopnul mag (`"0165"`). |
| `type` | Het speltype: `"murdoku"`, `"rebus"`, `"morse"` of `"quiz"`. |
| `title` | Titel boven de puzzel. |
| `intro` | Korte inleiding of verhaal. |
| `solution` | De juiste oplossing. De vorm hangt af van het speltype. |
| `reward` | Wat de deelnemer ziet na het oplossen (zie hieronder). |

### De beloning

Wat de deelnemer na het oplossen ziet. Bij de murdoku blijft het bord ernaast staan, met de dader en het slachtoffer gemarkeerd.

```json
"reward": {
  "title": "Zaak opgelost",
  "text": "Kampkok Kwame was het! Houd dit scherm open voor de volgende opdracht in de geocache-app."
}
```

Optioneel kan de app ook losse cijfers tonen (`"pairs": [{ "letter": "A", "value": "4" }]`) of een coördinaat (`"coordinate"`, met `{A}` als plek voor een letter). Bij de huidige opzet staat het coördinaat in de geocache-app en niet in deze site, dus die velden gebruiken we niet.

### Coördinaatpuzzel voor de geocache-app

Het veld `geocache` gaat **niet** mee naar de site. Het build-script rekent het na en zet het in `bron/coordinaten-overzicht.md`, met per punt de tekst die je in de geocache-app overneemt en de antwoorden.

```json
"geocache": {
  "tekst": "Gebruik het opgeloste kampterrein uit de puzzel \"Het gedoofde kampvuur\".",
  "opdracht": "N 51° {C}0.{A×B}70′  E 4° {B}8.7{D}{C}′",
  "letters": [
    { "letter": "A", "text": "rij van de dader", "uit": "dader.rij" },
    { "letter": "B", "text": "kolom van de dader", "uit": "dader.kolom" },
    { "letter": "C", "text": "rij van het slachtoffer", "uit": "slachtoffer.rij" },
    { "letter": "D", "text": "kolom van het slachtoffer", "uit": "slachtoffer.kolom" }
  ],
  "antwoord": "N 51° 30.870′  E 4° 28.713′"
}
```

- `opdracht` is het coördinaat zoals deelnemers het in de geocache-app zien. Zet een letter tussen accolades: `{A}`. Een som mag ook: `{A×B}`, `{A+B}`, `{2×A}`. Deelnemers zien dat als `A` en `(A×B)`.
- Per letter geef je de betekenis (`text`) en de waarde. De waarde vul je zelf in met `"value": 4`, of je laat hem uit de oplossing halen met `"uit"`. Bij de murdoku kan dat met `dader.rij`, `dader.kolom`, `slachtoffer.rij`, `slachtoffer.kolom` of `<id>.rij` / `<id>.kolom`. Rijen en kolommen tellen vanaf 1, zoals de nummers langs het bord.
- `antwoord` is het echte coördinaat. Komt de ingevulde opdracht daar niet op uit, dan stopt het build-script met een foutmelding.
- `hint` (optioneel) is een hint voor de vindplek, bijvoorbeeld `"lantaarnpaal"`. Die komt bij de tekst voor de geocache-app.
- `punt` (bovenaan het bestand, optioneel) bepaalt de volgorde in het overzicht.

## Murdoku

Een murdoku is een logische puzzel: zet alle personen op een plattegrond, zó dat in elke rij en elke kolom precies één persoon staat en alle getuigenissen kloppen. De dader is de enige die samen met het slachtoffer in een ruimte was.

Na het oplossen blijft het bord staan en verschijnt de beloning ernaast (op mobiel eronder), zodat deelnemers de posities kunnen aflezen voor de opdracht in de geocache-app. Het bord is dan vergrendeld en de dader en het slachtoffer zijn gemarkeerd. Met *Puzzel opnieuw spelen* begint de deelnemer opnieuw; de beloning blijft in het logboek staan.

### Velden

- `grid.rows` – de plattegrond als rijen letters. Elke letter is een ruimte. Het veld moet vierkant zijn en er moeten evenveel personen zijn als rijen.
- `rooms` – per letter een `name` en een `tint` (kleur).
- `objectTypes` – soorten voorwerpen, met `name` en `blocked` (`true` = daar kan niemand staan).
- `objects` – waar de voorwerpen staan: `{ "r": rij, "c": kolom, "type": "boom" }`. Rij en kolom tellen vanaf 0, linksboven.
- `people` – de personen. Precies één heeft `"victim": true`. Elke persoon heeft een `clue` met de getuigenis als `text` en een `check` die de app gebruikt om live een vinkje te tonen.
- `solution` – `{ "murderer": "K", "positions": { "H": [2, 0], ... } }`.

Pictogrammen zijn er voor: `boom`, `vuur`, `mast`, `rek`, `tafel`, `bank`, `slaapzak`, `touw`, `emmer`, `jerrycan`. Een ander type krijgt automatisch de eerste letter van de naam. Nieuwe pictogrammen voeg je toe in `js/games/icons.js`.

### Soorten controles (`check`)

| `t` | Betekent | Extra veld |
| --- | --- | --- |
| `in` | staat in ruimte | `room` |
| `notin` | staat niet in ruimte | `room` |
| `on` | staat op voorwerp | `obj` |
| `next` | staat direct naast voorwerp (niet schuin) | `obj` |
| `rowobj` | staat in dezelfde rij als voorwerp | `obj` |
| `colobj` | staat in dezelfde kolom als voorwerp | `obj` |
| `row` / `col` | staat in rij / kolom (vanaf 0) | `n` |
| `with` | staat in dezelfde ruimte als persoon | `person` |
| `notwith` | staat niet in dezelfde ruimte als persoon | `person` |
| `alone` | is alleen in zijn of haar ruimte | |

Een getuigenis mag meerdere controles hebben; ze moeten dan allemaal kloppen.

**Let op:** het build-script controleert of jóuw oplossing klopt, maar niet of het de *enige* oplossing is. Laat een nieuwe murdoku altijd door iemand anders testen, of vraag Claude om hem met een solver te controleren. De voorbeeldpuzzel is met een solver gecontroleerd: er is precies één oplossing.

## Rebus

Kaarten met plaatjesraadsels. Elke kaart heeft een letter en levert één cijfer op. Deelnemers vullen per letter een cijfer in; pas als alles klopt, gaat de beloning open. Daarna blijven de kaarten met de ingevulde cijfers in beeld.

```json
"cards": [
  { "letter": "B", "parts": [{ "pic": "eend" }, { "op": "−" }, { "text": "d" }] },
  { "letter": "C", "parts": [{ "pic": "beer" }, { "swap": ["be", "vi"] }] }
],
"solution": {
  "answers": { "B": "1", "C": "4" },
  "words": { "B": "een", "C": "vier" }
}
```

Onderdelen van een kaart (`parts`):

| Onderdeel | Toont |
| --- | --- |
| `{ "pic": "eend" }` | een getekend plaatje uit `js/games/rebus-pics.js`: `eend`, `draak`, `ei`, `beer`, `vis` |
| `{ "img": "plaatjes/fiets.svg", "alt": "plaatje" }` | een eigen tekening uit de repo (svg, png of jpg) |
| `{ "pic": "ei", "flip": true }` | een plaatje met omdraaiteken: lees het woord achterstevoren (ei wordt ie) |
| `{ "op": "−" }` | een teken: `−`, `+` of `=` |
| `{ "text": "aak" }` | letters, bijvoorbeeld wat eraf moet |
| `{ "swap": ["be", "vi"] }` | vervang de eerste letters door de tweede |

`solution.words` is optioneel en komt alleen in het overzicht voor de organisatie. Zet het antwoordwoord nooit in de kaarten zelf: wie de toegangscode heeft, kan alles in de kaarten in de broncode terugvinden.

In `geocache.letters` gebruik je `"uit": "A"` om het cijfer van kaart A te gebruiken.

Een eigen tekening in `img` staat leesbaar in de repo. Geef het bestand dus een nietszeggende naam (`plaatjes/p1.svg`, niet `plaatjes/fiets.svg`).

## Morse

De app speelt woorden af als piepjes. Deelnemers schrijven de punten en strepen op, ontcijferen het woord en vullen per letter een cijfer in. Er is een rustige en een normale snelheid, een optionele seinlamp die meeknippert en een morsealfabet om te spieken.

```json
"showAlphabet": true,
"items": [
  { "letter": "A", "morse": "...- .. .--- ..-." },
  { "letter": "B", "morse": ". . -." }
],
"solution": {
  "answers": { "A": "5", "B": "1" },
  "words": { "A": "vijf", "B": "een" }
}
```

- In `morse` staat een punt voor kort en een streepje voor lang. Een spatie scheidt letters en ` / ` scheidt woorden.
- Het build-script vertaalt de morse terug naar tekst en vergelijkt die met `solution.words`. Een tikfout in de morse zie je dus meteen.
- `"showAlphabet": false` verbergt het morsealfabet, voor een moeilijkere versie.
- Het geluid wordt in de browser gemaakt; er zijn geen geluidsbestanden nodig.

## Quiz

Vragen met een letter. Elk antwoord is een getal: bij meerkeuze het nummer van de juiste optie, bij de andere types een getal dat de deelnemer invult.

```json
"questions": [
  { "letter": "A", "type": "choice", "text": "Hoeveel scoutinggroepen zijn er in Nederland?",
    "options": [{ "n": 1, "text": "0-100 groepen" }, { "n": 4, "text": "Meer dan 1.000 groepen" }] },
  { "letter": "C", "type": "match", "text": "Verbind leeftijd en speltak. Hoeveel kruisingen?",
    "leftLabel": "Leeftijd", "rightLabel": "Speltak",
    "left": ["5-7", "7-11"], "right": ["Welpen", "Bevers"], "answerLabel": "Aantal kruisingen" },
  { "letter": "E", "type": "number", "text": "Hoeveel speltakken zijn er?", "answerLabel": "Aantal" }
],
"solution": {
  "answers": { "A": "4", "C": "1", "E": "5" },
  "match": { "C": { "5-7": "Bevers", "7-11": "Welpen" } }
}
```

- `choice`: meerkeuze. `n` is het nummer dat deelnemers zien en dat als antwoord telt; dat hoeft niet bij 1 te beginnen.
- `match`: deelnemers trekken lijnen tussen links en rechts en vullen zelf een getal in. Met `solution.match` controleert het build-script of de juiste koppelingen echt op jouw antwoord uitkomen.
- `intro` (optioneel) is een tekstblok boven de vraag.

## Online zetten met GitHub Pages

1. Maak een repository aan en push alles behalve `bron/` (dat gaat automatisch via `.gitignore`).
2. Ga in GitHub naar **Settings > Pages**.
3. Kies bij **Source** voor **Deploy from a branch**, branch `main`, map `/ (root)`.
4. Na een minuut staat de site op `https://<gebruikersnaam>.github.io/<repo>/`.

Bewaar de map `bron/` op een veilige plek, bijvoorbeeld in een aparte privé-repository of op je eigen schijf. Zonder die map kun je puzzels niet meer aanpassen.

### Code via een link of QR-code

`https://<site>/?code=6142` zet de code direct op het slot en opent de puzzel. Handig als je bij een punt een QR-code wilt ophangen in plaats van losse cijfers.

## Een nieuw speltype toevoegen

1. Maak `js/games/<type>-logic.js` met `normalize(oplossing)` en `validate(puzzel, oplossing)`. Geen pagina-code hierin, want het build-script laadt dit bestand ook.
2. Registreer het in `js/games/keys.js`.
3. Maak `js/games/<type>.js` met `mount(element, puzzel, api)`. Roep `api.tryKey(oplossing)` aan als de deelnemer wil controleren. Die geeft de beloning terug als de oplossing klopt, anders `null`. Toon de beloning dan met `api.renderReward(element, beloning)` op een plek naast je puzzel, zodat deelnemers puzzel en coördinaat tegelijk zien. `api.solvedReward()` geeft de beloning als de puzzel op dit toestel al eens is opgelost.
4. Registreer het in `js/games/index.js` en voeg eventueel een stylesheet toe in `index.html`.

De vorm van de oplossing bepaal je zelf, zolang `normalize` van de oplossing in het bronbestand en van de invoer van de deelnemer precies hetzelfde object maakt.

## Mappen

```
index.html          startpagina met slot, puzzel en beloning
css/                opmaak (app.css algemeen, murdoku.css voor het bord)
fonts/              lettertypes, lokaal zodat ze ook bij slecht bereik werken
js/app.js           slot, laden, logboek en beloning
js/core/crypto.js   versleuteling (browser én Node)
js/games/           speltypes
data/kluizen.json   versleutelde puzzels (gegenereerd)
bron/               leesbare puzzels met codes en antwoorden (niet committen)
bron/coordinaten-overzicht.md   overzicht voor de geocache-app (gegenereerd)
tools/build.mjs     bouwt data/kluizen.json
```

Voortgang en het logboek worden alleen in de browser van de deelnemer bewaard (localStorage). Er wordt niets naar een server gestuurd.

Lettertypes: Saira Stencil One en Atkinson Hyperlegible, beide onder de SIL Open Font License (zie `fonts/`).
