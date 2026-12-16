# WME RO Color Speeds - CHANGELOG

## 2026-12-16 - v0.6.2 - Limba se aplică pe loc

- La schimbarea din **Limbă / Language**, panoul și pilulele se redesenează imediat (înainte era nevoie de reîncărcarea paginii, iar textele rămâneau în română până atunci).

## 2026-12-16 - v0.6.1 - Tipurile de drum traduse

- În interfața românească, tipurile de drum din setări apăreau în engleză (Street, Freeway…). Acum folosesc denumirile din WME în română.

## 2026-12-16 - v0.6.0 - Interfață în română și engleză

Cerere Paul: „fă-mi UI și restul de texte să fie și în Engleză la fel ca la RO Tools”.
- Limba urmează automat limba WME (`/ro/editor` -> română, altfel engleză); selector **Limbă / Language** (Auto / Română / English) sus în tab, aplicat după reîncărcare.
- Traduse: panoul de setări, pilulele de viteză redusă (în engleză „Drop”) și rândul de informații despre memorie. Mesajele din consolă au rămas în română.
- README-urile și descrierea din header spun acum „română și engleză”.

## 2026-12-16 - v0.5.2 - Prima publicare pe GitHub

- Header pentru publicare: descriere în engleză și română, licență CC BY-NC-SA 4.0 (cerută de funcția portată din WME Junction Angle Info), adrese de actualizare din GitHub, `@namespace` = profilul Greasy Fork (ca la WME RO Tools). README în engleză și română. Nicio schimbare de funcționare.
- Din cauza noului `@namespace`, Tampermonkey îl vede ca script nou: intrarea veche trebuie ștearsă (setările rămân, sunt în localStorage).

## 2026-12-16 - v0.5.1 - Randare fără layout forțat per etichetă/pilulă

Cerere Paul: „merge mai repede cu ColorSpeeds dezactivat … aplică și un fix la Color Speeds”.
- **Cauza** (confirmată live, WME 2.385): `sdk.Map.getPixelFromLonLat` cheamă intern `getBoundingClientRect` (~0,04 ms pe layout curat, ~5 ms după o scriere de stil). `performRenderPass` citea și scria pe rând, deci forța un layout complet la fiecare etichetă și pilulă.
- **Fix**: întâi se calculează etichetele și pilulele, apoi toate proiecțiile una după alta (fără scrieri DOM între ele), apoi toate scrierile. `textContent` se scrie doar dacă s-a schimbat.
- **Măsurat** (copii de test injectate, WME 2.385, doar citire):
  - Câștigul mare apare **doar când sunt multe etichete pe ecran**. În copiile de test cu etichetele pe sensuri activate (`showDirectionalSpeedLabels`, oprit în setările lui Paul), Bd. Unirii z19, 42 etichete: pasada 30-68 ms → 3-4 ms. Cu 5 pilule (prag VR coborât la 1 doar în copiile de test): 9-13 ms → 5-7 ms.
  - **Cu setările lui Paul, la selectare de segment câștigul e mic**: la poziția curentă a hărții (z19, 1 pilulă VR) selectare ~26 → ~23 ms, deselectare ~3 → ~1,8 ms; în Bd. Unirii z18 (fără etichete/pilule) identic: selectare 21-40 ms, deselectare ~3 ms în ambele versiuni.
- **Poziții identice** cu 0.5.0: 42/42 etichete și 5/5 pilule (inclusiv liniile punctate).
- NEtestat: scriptul instalat în Tampermonkey.
- Backup: `_recuperat/wme-ro-color-speeds.0.5.0.user.js`.

## 2026-12-16 - v0.5.0 - Migrare la SDK async + trackDataModelEvents (WME 2.385)

Cerere Paul: adaptare la actualizarea WME/SDK din 2026-12-15 (inclusiv modul async). Cercetarea comună: `../WME-SDK-NOTES.md`.
- **SDK în mod async** (`getWmeSdk({ ..., mode: async })`, cu rezervă pe sync dacă build-ul nu primește `mode`): toate apelurile de modul au `await`; modul sync e depreciat și va fi scos. Funcțiile atinse devin `async` (`resolveSegmentAddress`, `getVisibleExtentWithMargin`, `ensureLineLayer`, tot lanțul JAI `jai*`, `computeReducedSpeedPills`, `performRenderPass`, `setScriptEnabled`, `registerLayerSwitcherCheckbox`, `wireEvents`). Cele 2 `filter` cu apeluri JAI (viraje permise, avertizări VR) au devenit bucle `for`.
- **Pasade de randare serializate** (`renderRunning` / `renderPending`): o pasadă nu mai poate rula întrețesut cu alta; cererile primite în timpul unei pasade se contopesc într-una singură. `rebuildAndRender` așteaptă pasada în curs înainte să reconstruiască layerul.
- **Selecția se citește o singură dată pe pasadă** (`getSelectedSegmentIds`), nu pe segment.
- **`trackDataModelEvents`** pentru `segments`, `nodes`, `streets`: fără el `wme-data-model-objects-*` nu se declanșează în 2.385 (reîmprospătarea după editări/Undo nu pornea). `turns` nu e nume valid; viraje vin prin `wme-after-edit` (deja ascultat).
- **Pornire**: `await sdk.State.isReady()` înainte de `once(wme-ready)` (nu se mai blochează dacă scriptul pornește târziu).
- **Verificat live (WME 2.385, copie de test injectată, zona de test, segmente temporare, Undo la 0 nesalvate, harta readusă):** layerul și liniile se desenează; după `updateSegment` pilula „▼ VR 90→30” apare singură (evenimentele de date merg), JAI async întoarce BC; la Undo liniile și pilulele dispar; fără erori în consolă. NEtestat: scriptul instalat de Paul (Tampermonkey), performanța în zonă densă (Bd. Unirii) și panoul de setări după migrare.
- Backup al versiunii dinainte: `_recuperat/wme-ro-color-speeds.0.4.0.pre-async.user.js` (identic cu 0.4.0).

## 2026-11-22 - Restaurare: v0.4.0 devine fișierul principal

La cererea lui Paul („Restaurează 0.4.0”), după analiza comparativă
0.3.21 → 0.3.22 → 0.3.23 → 0.4.0 (fără lipsuri între CHANGELOG și cod).
- `_recuperat/wme-ro-color-speeds.0.4.0.user.js` copiat peste
  `wme-ro-color-speeds.user.js`. Verificat: md5 identic
  (`c3c98b99f91d1d68aaba60ac79e7aaf5`), `@version` = `SCRIPT_VERSION` =
  0.4.0, `node --check` OK. Codul nu a fost modificat.
- Include fixul z-index (0.3.22), fixul de index de noduri (0.3.23, acum
  înlocuit de logica JAI) și portul JAI (0.4.0).
- Ordinea intrărilor din acest fișier nu s-a rearanjat: cele 2026-11-22 sunt
  note de recuperare, cele de versiune sunt mai jos.
- `CONTEXT.md` (deja complet, conținând secțiunile 0.3.23/0.4.0) actualizat
  la „Probleme cunoscute”. `CLAUDE.md`: secțiunea „De verificat” ștearsă.
- **Netestat live.** Riscuri de verificat: Craiova (nodul 335458711, 437931483
  → 465969796/465969797): cu JAI „⚠️ VR? 50→10” poate reapărea; cot fără
  alternative (nod cu 2 segmente → VR); performanță într-o zonă densă.
  Cod mort: `angleDiffDeg`. Copiile 0.3.22 / 0.3.23 rămân în `_recuperat/`.
  Nimic nu a fost comis.

## 2026-11-22 - Completare la nota de recuperare (sesiunea Cowork „RO Color Speeds”)

Scrisă la cererea lui Paul, la mutarea în Claude Code. **Codul nu a fost
modificat.** Completează nota de mai jos (sesiunea WME RO Tools), nu o
înlocuiește.

**Cine a înlocuit fișierele pe 2026-11-16 ~21:44 UTC:** această sesiune
(Cowork RO Color Speeds), la livrarea v0.4.0. Scrierea în folder s-a făcut
cu instrumentul de copiere spre calculatorul lui Paul, din calea
`/mnt/user-data/outputs/…` a sesiunii. Pe disc au ajuns însă
`wme-ro-color-speeds.user.js`, `CHANGELOG.md` și `CONTEXT.md` în varianta
**0.3.21 (2026-09-25)**, nu 0.4.0. Ora coincide (21:44), iar în spațiul
sesiunii fișierele de la acea cale erau 0.4.0 (md5 verificat pe
2026-11-22). Mecanismul exact: **neconfirmat** - cel mai probabil calea a
fost rezolvată la fișierul trimis anterior pe aceeași cale (livrarea v0.3.21
din 2026-09-25). Atunci nu s-a recitit versiunea de pe disc după scriere,
de aceea nu s-a observat. Lecție: după orice scriere în folder verifică
`@version` / md5 pe disc.

**0.3.23 NU e pierdută** (corectură la nota de mai jos, „nu mai există
nicăieri pe disc”): înainte de 0.4.0, sesiunea a salvat o copie completă a
folderului (script + CHANGELOG + CONTEXT, md5 identic cu ce era în folder la
2026-11-16 21:40 UTC) în VM-ul Cowork. Acum e în acest folder:
- `_recuperat/wme-ro-color-speeds.0.3.23.user.js`
- `_recuperat/CHANGELOG.0.3.23.md` (conține și textul complet al intrării
  0.3.22, copiat mai jos)
- `_recuperat/CONTEXT.0.3.23.md`

**Ultima versiune lucrată: 0.4.0 (2026-11-16)**, construită peste 0.3.23:
- `_recuperat/wme-ro-color-speeds.0.4.0.user.js`
- `_recuperat/CHANGELOG.0.4.0.md`, `_recuperat/CONTEXT.0.4.0.md` (istoricul
  și contextul complet la acel moment)

Lanțul: 0.3.21 (fișierul principal din folder, acum) → 0.3.22 → 0.3.23 →
0.4.0. Fișierul principal rămâne 0.3.21 până decide Paul ce restaurează.

**De făcut / de verificat:**
- Paul decide ce devine fișierul principal (cel mai nou: 0.4.0). Restaurarea
  = copierea fișierului ales peste `wme-ro-color-speeds.user.js` + intrare
  în acest CHANGELOG.
- 0.4.0 NETESTAT live: pe 2026-11-16 Chrome-ul lui Paul a refuzat accesul
  la pagina WME („Cannot access a chrome-extension:// URL of different
  extension”, și la screenshot). Cauza: neconfirmată (probabil un iframe al
  altei extensii în pagina WME).
- 0.3.22 netestat cu scriptul complet (doar z-index-ul schimbat direct în
  pagină).
- Cazul Craiova (0.3.23) vs logica JAI (0.4.0): JAI ignoră segmentele spre
  care virajul nu e permis (ex. 465969797, sens unic spre nod), deci cu 0.4.0
  pilula „⚠️ VR? 50→10” poate reapărea. De verificat ce arată JAI la nodul
  335458711 pentru 437931483 → 465969796 și dacă e o instrucțiune forțată
  acolo. Dacă JAI și aplicația Waze diferă, decide Paul care are prioritate.

### 2026-09-30 - v0.3.22 (etichetele/pilulele VR nu mai apar peste panoul "Straturi hartă")

Paul (captură cu panoul "Straturi hartă" deschis, pe care se vedea pilula
"VR 90→50" desenată PESTE panou), în timpul lucrului la WME RO Tools: "da,
rezolvă și în scriptul RO Color Speeds".

**Cauza (verificată live, 2026-09-30):** fix-ul din v0.3.6 a mutat
containerele în `#waze-map-container` presupunând că toate panourile WME
sunt atașate mai sus, în `<body>`. Nu e așa - unele panouri sunt FRAȚI cu
containerele noastre, în același `#waze-map-container`, și pentru ele
contează z-index-ul local:

| Element (copil al `#waze-map-container`) | z-index |
|---|---|
| `#WazeMap` (harta) | 0 |
| `#overlay-buttons` (butoanele din dreapta) | 1 |
| `.menu` din `#layer-switcher-region` ("Straturi hartă") | 2 |
| `#tippy-container` (tooltip-uri) | 4 |
| `#ISSUE_WINDOW_UPDATE_REQUEST` (fereastra UR) | 6 |
| `#wme-ro-color-speeds-labels` / `-vr-pills` (până acum) | **5** |

Cu z 5, etichetele și pilulele VR erau peste meniul Straturi, peste
butoanele din dreapta și peste tooltip-uri (sub fereastra UR, care are 6).

**Fix:** `z-index` 5 → **0** pe ambele containere
(`#wme-ro-color-speeds-labels`, `#wme-ro-color-speeds-vr-pills`). Fiind
atașate DUPĂ `#WazeMap` (`appendChild` → ultimii copii), la z-index egal
(0) sunt pictate peste hartă și sub toate panourile de mai sus. Elementele
individuale (etichetă z 2, pilulă z 2, linia punctată z 1) rămân
neschimbate - sunt valori LOCALE, în contextul containerului.

**Testat live** (pagina UR 27231297, panoul Straturi deschis): o pilulă VR
de test în containerul real `#wme-ro-color-speeds-vr-pills`, pusă pe
marginea stângă a panoului: cu z 0 → doar începutul pilulei vizibil,
restul acoperit de panou; comutat înapoi la z 5 → pilula întreagă peste
panou (reproduce captura lui Paul). Pilula de test de pe hartă, vizibilă
în ambele cazuri. Nu erau etichete de viteză afișate în zona de test, deci
containerul de etichete a fost verificat doar prin aceeași configurație
(aceeași poziție în DOM, același z-index). Scriptul nou n-a rulat integral
în browser (acolo e instalată v0.3.21) - s-a schimbat doar z-index-ul
containerelor direct în pagină.

### 2026-11-16 - v0.4.0 (VR decis cu logica Junction Angle Info)

Paul: „Ideea e ca noi să folosim Junction Angle Information, scriptul
JAI.”

Până acum scriptul decidea singur dacă la un nod Waze dă o instrucțiune
(`isJunctionContinuity`: plafon 45° + marjă de ambiguitate 15° față de
celelalte segmente). Logica asta diferea de JAI în multe cazuri. Acum
decizia o ia exact algoritmul JAI.

**Cum:** JAI calculează doar pentru selecția curentă și rulează izolat în
Tampermonkey, deci rezultatele lui nu pot fi citite pentru toată harta.
Funcția lui de decizie, `ja_guess_routing_instruction` din „WME Junction
Angle Info” 4.0.1 (Greasy Fork 35547, WazeDev; licență CC BY-NC-SA), e
portată 1:1 în `jaiGuessInstruction`: aceleași praguri (45,5° ține/virează,
zonă gri ±1,5°, U-turn 168,24°, suprapunere 0,666°), același calcul de
unghi (azimutul primelor 2 puncte de la nod), aceleași apeluri SDK
(`Turns.isTurnAllowedBySegmentDirections`, `Turns.isTurnAllowed`,
`Turns.getTurnsThroughNode`). VR apare doar dacă rezultatul JAI e „fără
instrucțiune” (BC) sau o instrucțiune forțată „NONE”.

Ce aduce în plus față de logica veche:
- best continuation după nume (principal / alternativ / încrucișat) și tip
  de drum, ca la Waze;
- „ține stânga / dreapta” la ramura cea mai din stânga, „exit” de pe drum
  principal sau rampă;
- virajele interzise și segmentele cu sens unic spre nod nu mai contează
  ca alternative (ca la JAI);
- instrucțiunile forțate de editori (override) sunt respectate;
- un nod cu doar 2 segmente nu dă instrucțiune la niciun unghi sub U-turn,
  deci VR poate apărea și pe un cot strâns fără alternative;
- zona gri (unghi ambiguu) - prudent, fără VR.

**Abatere intenționată de la JAI:** intrarea în sensul giratoriu. JAI o
marchează „fără instrucțiune”, dar Waze anunță giratoriul la intrare, deci
pentru VR e tratată ca instrucțiune.

**Eliminat:** setarea „Toleranță unghi continuare (°)”
(`vrBearingToleranceDeg`). Era un pre-filtru brut de unghi, inutil acum că
JAI decide singur.

**Atenție - cazul Craiova din v0.3.23:** acolo s-a presupus că Waze
numără și segmentele cu sens unic spre nod. JAI nu le numără (le filtrează
ca viraje nepermise). Dacă la nodul 335458711 nu există o instrucțiune
forțată, cu logica JAI pilula „⚠️ VR? 50→10” poate reapărea. De verificat
live: ce arată JAI pentru 437931483 → 465969796.

**Testat:** `node --check`; 17 teste izolate ale portului JAI cu un SDK
simulat (drept + lateral, Y cu / fără nume comun, cot cu 2 segmente,
alternativă cu sens unic spre nod, override KEEP_RIGHT / NONE, zonă gri,
viraj interzis, DN → stradă = exit, giratoriu); un test de integrare cu
`computeReducedSpeedPills` din script (VR pe continuare 90→50, nu pe
virajul de 90° spre 30). NETESTAT live: Chrome-ul lui Paul a refuzat
accesul la pagina WME („Cannot access a chrome-extension:// URL of
different extension”).

## 2026-11-22 - Notă de recuperare: v0.3.22 și v0.3.23 lipsesc din fișierul de pe disc

Scrisă la cererea lui Paul, la mutarea în Claude Code, de sesiunea Cowork
WME RO Tools. **Codul nu a fost modificat acum.**

Fișierul de pe disc (`wme-ro-color-speeds.user.js`) e **0.3.21**, cu data
2026-11-16 ~21:44 UTC (la fel `CHANGELOG.md` / `CONTEXT.md`). Înainte de
acel moment folderul conținea 0.3.22, apoi 0.3.23 (de mai jos) - au fost
înlocuite de o versiune mai veche (de cine / de ce: neconfirmat).

### v0.3.22 (2026-09-30) - pilulele VR / etichetele nu mai apar peste „Straturi hartă”
- Făcută dintr-o sesiune WME RO Tools. Paul: „da, rezolvă și în scriptul
  RO Color Speeds”. Containerele etichetelor / pilulelor VR, ancorate ca
  frați ai `#WazeMap`, au z-index 0 (era 5) - „Runda 5” în comentariile
  din cod.
- **Copie recuperată (exact fișierul 0.3.22 de pe disc, salvat pe
  2026-11-16 înainte de modificarea 0.3.23):**
  `_recuperat/wme-ro-color-speeds.0.3.22.user.js` (în acest folder).
  Textul complet al intrării 0.3.22 din vechiul CHANGELOG nu mai există.

### v0.3.23 (2026-11-16) - VR nu mai apare la un „ține dreapta / stânga” cauzat de un sens unic
- Paul (link Craiova, Calea Severinului / Str. Tufănele, segment
  438884319): „scriptul nostru afișează [...] viteză redusă de la 50 la 10
  km la oră. Și arată pentru virajul la dreapta [...] am mai zis că nu avem
  viteză redusă când sunt viraje implicate. Fie virează dreapta, ține
  dreapta, doar pentru drumuri de continuitate.”
- Cauza (verificată live): „⚠️ VR? 50→10” din lanțul Str. Tufănele
  437931482 (50) → 437931483 (30, 22 m) → 465969796 (stradă fără nume, 10,
  sens unic). La nodul 335458711, 465969796 pleacă la ~22° dreapta, iar
  465969797 (sens unic SPRE nod) e la ~8°. Waze numără geometric toate
  segmentele de la nod (și sensurile unice spre nod, și virajele
  interzise) → „ține dreapta”. Scriptul număra doar ieșirile permise.
- Modificare: în `wme-ro-color-speeds.user.js` (bazat pe 0.3.22),
  `buildNodeDepartureIndex` înlocuită cu varianta care indexează ambele
  capete ale fiecărui segment de la nodurile cerute, unghiul măsurat de la
  nod spre exterior, indiferent de sens:
  ```js
  function buildNodeDepartureIndex(allSegments, neededNodeKeys) {
    const index = new Map();
    const add = (key, segId, from, to) => {
      if (!neededNodeKeys.has(key)) return;
      if (!index.has(key)) index.set(key, []);
      index.get(key).push({ segId, bearing: vecAngleDeg(from, to) });
    };
    for (const segment of allSegments) {
      if (!segment.geometry || !Array.isArray(segment.geometry.coordinates) || segment.geometry.coordinates.length < 2) continue;
      const c = segment.geometry.coordinates;
      add(nodeKeyFor(c[0]), segment.id, c[0], c[1]);
      add(nodeKeyFor(c[c.length - 1]), segment.id, c[c.length - 1], c[c.length - 2]);
    }
    return index;
  }
  ```
  plus `@version` / `SCRIPT_VERSION` = 0.3.23. `isJunctionContinuity`
  neschimbată.
- Verificat atunci: `node --check`; unghiurile recalculate în pagină.
  NETESTAT cu scriptul instalat.
- **Fișierul 0.3.23 nu mai există nicăieri pe disc** (nu a fost păstrat
  separat). Dacă Paul îl are instalat în Tampermonkey, de acolo se poate
  recupera; altfel se reface aplicând modificarea de mai sus peste copia
  0.3.22 din `_recuperat/`.

## 2026-09-25 - v0.3.21 (comutator activare/dezactivare direct din panoul "Straturi hartă" > Userscripts)

Paul: "în dreapta există Straturi Hartă. Acolo putem activa anumite
straturi sau dezactiva. Fă-mi ca acest Script să poată fi activat/
dezactivat de acolo. Ajută uneori pentru când am nevoie de viteză în
afișarea WME... deja acolo sunt 2 scripturi JAI și PIE."

Scriptul avea deja un comutator complet ("Activ", checkbox în tab-ul de
setări din sidebar, `settings.enabled` - oprește TOT: layer-ul de linii,
etichetele, pilulele VR), dar accesibil doar deschizând acel tab. Paul
voia un al DOILEA loc, mai rapid, exact ca la "PIE – Highlight closed
Places" și "Junction Angle Info", vizibile deja acolo.

**Cum funcționează** (verificat live, direct în consola WME, înainte de
implementare - API-ul nu era documentat clar în cod până acum):
`sdk.LayerSwitcher.addLayerCheckbox({ name, isChecked })` adaugă un
checkbox în secțiunea "Userscripts" a panoului "Straturi hartă" - NU
acceptă un callback (verificat: parametrul e pur și simplu ignorat, fără
eroare); reacția la click vine separat, prin evenimentul SDK
`wme-layer-checkbox-toggled` (`{ name, checked }`).

**Fix**: `registerLayerSwitcherCheckbox()` adaugă checkbox-ul "WME RO
Color Speeds" la pornire și ascultă `wme-layer-checkbox-toggled`.
`setScriptEnabled(newValue, source)` e noul punct central prin care se
schimbă `settings.enabled`, indiferent de unde vine comanda (checkbox-ul
"Activ" din tab-ul de setări SAU cel din Straturi hartă) - sincronizează
AUTOMAT celălalt checkbox, ca ambele să arate mereu aceeași stare, fără
buclă infinită (parametrul `source` evită re-ecoul spre panoul care a
declanșat schimbarea).

Verificat live, în ambele sensuri: dezactivare din tab-ul de setări ->
checkbox-ul din Straturi hartă devine debifat automat; bifare/debifare din
Straturi hartă -> `settings.enabled` se schimbă corect și (dacă tab-ul de
setări e deschis) checkbox-ul "Activ" de acolo se resincronizează, fără
bucle repetate.

## 2026-09-23 - v0.3.20 (pilula DIRECTĂ ▼ folosește acum aceeași verificare de "continuitate" ca avertizarea ⚠️ - nicio manevră Waze nu mai declanșează VR)

Paul: "încearcă să folosești metoda de a detecta continuitate în afișarea
VR. de exemplu am găsit un exemplu unde apare la un viraj dinspre un
segment tip Major Highway spre un segment tip Street... Orice instrucțiune
(turn/keep/exit left/right) anulează alertarea de viteză redusă în
aplicația Waze."

Captură confirmată cu "Junction Angle Info": la nodul respectiv, drumul de
continuitate reală (aproape drept) era la 0.54°, iar segmentul Street spre
care apărea totuși o pilulă VR directă era la 67.65° - o diferență uriașă,
exact genul de intersecție unde Waze dă "ține stânga" (deci NU ar afișa
nicio alertă de viteză redusă acolo).

**Cauza**: verificarea de "continuitate" alternative-aware (`isJunctionContinuity`
- ține cont nu doar de unghiul absolut, ci și de dacă există o altă ieșire
la fel de dreaptă la același nod, exact ce declanșează "ține stânga/dreapta"
la Waze) exista deja în script din v0.3.9, dar era aplicată DOAR pilulei de
avertizare (⚠️ VR?, cazul tamponat). Pilula DIRECTĂ (▼) folosea doar un
prag simplu de unghi (`vrBearingToleranceDeg`, reglabil din panou, 55°
implicit) - suficient pentru a elimina intersecțiile complet perpendiculare,
dar nu și manevrele reale ("ține"/"virează") la un unghi mai mic.

**Fix**: `computeReducedSpeedPills` colectează acum candidații DIRECȚI la
fel ca pe cei tamponați - pragul de viteză brut se verifică imediat, dar
decizia finală ("chiar e o continuare a traseului, fără nicio instrucțiune
Waze?") se ia abia după ce construim topologia completă a nodului
(`buildNodeDepartureIndex`), folosind exact `isJunctionContinuity` deja
existentă. `directPairKeys` (folosit ca să elimine avertizările ⚠️
redundante cu o pilulă directă deja confirmată) se construiește acum DOAR
din candidații direcți CONFIRMAȚI, nu din toți cei bruți.

Verificat cu 4 teste izolate, inclusiv exemplul REAL al lui Paul (nod cu
3 ieșiri: 0.54°/67.65°/33.54° față de direcția de sosire - candidatul de
67.65° e corect suprimat) + teste de non-regresie (continuare reală fără
ambiguitate → VR apare; ambiguitate la unghi mic, 20° vs 22° → VR suprimat
chiar la unghi mic; nod fără topologie cunoscută → doar pragul absolut
contează).

## 2026-09-23 - v0.3.19 (pilula VR mereu pe partea DREAPTĂ a sensului de mers, nu pe "orice parte are mai mult loc")

Paul: "încă o mică îmbunătățire. pilula să fie pe partea pe care este
detectat VR-ul... adică pe partea dreaptă a segmentelor pe direcția de
detectare VR."

v0.3.18 alegea, dintre cele 2 părți ale nodului, pe cea cu mai mult spațiu
liber față de ambele segmente - corect ca să nu acopere drumul, dar
imprevizibil: în funcție de forma intersecției, pilula putea ajunge când
pe stânga, când pe dreapta sensului real de mers. Paul a cerut
consecvență, în aceeași convenție "dreapta direcției de mers" deja folosită
pentru liniile/etichetele de viteză colorate din script.

**Fix**: `computePillOffsetDirection` calculează acum direcția medie de
mers PRIN nod (continuarea segmentului de intrare + direcția segmentului
de ieșire, ca vectori unitate însumați), apoi rotește acea direcție cu
+90° pentru a obține partea DREAPTĂ a sensului de mers, în spațiul de
ecran. Lucrează tot direct în pixeli de ecran (geometria reală a ambelor
segmente, ca la v0.3.18), doar principiul de alegere a părții s-a schimbat
- de la "orice parte are mai mult loc" la "dreapta sensului de mers".

Verificat cu 5 teste izolate (drum drept spre est → dreapta = jos pe
ecran; sens de mers inversat → partea se inversează și ea; viraj de 90° →
dreapta direcției medii; caz degenerat viraj ~180° → fallback pe direcția
de sosire; fără geometrie → fallback sigur) și, înainte de livrare,
verificat live cu geometria EXACTĂ a intersecției de pe DN65 (segmentele
418162799/418162795) - captură confirmă vizual: pilula cade clar în afara
ambelor segmente, pe partea dreaptă a curbei de mers prin acel nod.

## 2026-09-23 - v0.3.18 (poziționarea pilulei VR pe baza geometriei REALE de pe ecran a ambelor segmente, nu a unui unghi fix)

Paul: "Există o metodă prin care să se obțină geometria segmentului de
pe ecran astfel încât pilula să fie poziționată să nu acopere segmentul
de drum în cauză?"

Da. Variantele anterioare (v0.3.14/15/17) foloseau un unghi FIX (145°)
calculat dintr-UN SINGUR segment - funcționa "de obicei", dar la o
intersecție în formă de "V" (2 segmente aproape paralele, exact cazul
raportat pe DN65) unghiul fix putea cădea chiar peste celălalt segment.

**Fix**: `computePillOffsetDirection` proiectează pe ecran (`sdk.Map.
getPixelFromLonLat`) câte un punct geometric real de pe FIECARE segment
implicat, chiar lângă nod - nu doar de pe unul. Cele 2 direcții rezultate
împart cercul din jurul nodului în 2 "pene" (wedges); pilula se
poziționează pe bisectoarea penei MARI - punctul cel mai depărtat de
AMBELE segmente, indiferent de unghiul real dintre ele. Caz degenerat
(segmente aproape opuse - drum ~drept prin nod): cade pe perpendiculara
segmentului de intrare, ca înainte. Lucrează direct în pixeli de ecran
(nu unghi lon/lat convertit ulterior), deci e robust și dacă harta WME
ar fi rotită.

Verificat cu 5 teste izolate (drum drept → fallback perpendicular; "V"
îngust → offset departe de ambele; unghi drept → bisectoarea penei mari,
nu a celei mici; fără geometrie → fallback sigur; segmente mai apropiate
→ mai mult spațiu liber găsit) și, înainte de livrare, verificat live cu
geometria EXACTĂ a intersecției raportate de Paul (segmentele reale de pe
DN65) - captură confirmă vizual: direcția calculată cade curat în afara
ambelor segmente.

## 2026-09-23 - v0.3.17 (fix REAL la linia punctată VR - invizibilă din cauza unui bug de randare SVG - + pilulă mai depărtată)

Paul (captură live, intersecție DN65 cu mai multe benzi): "confirm.
funcționează. pilula VR tot încalecă segmentul. depărtează mai mult ...
ziceai de linia punctată, dar nu apare."

Verificat live, direct pe pagina lui Paul, în 2 etape:

**1. Linia punctată nu apărea deloc** - nu doar prea subțire, ci complet
invizibilă. Primul fix încercat (înainte de livrare, testat live) a fost
un `<svg>` poziționat la (0,0) cu dimensiune 0x0 și `overflow: visible`
(truc "standard" pentru un overlay SVG peste tot ecranul) - TOT nu se
vedea, deși geometria era perfect corectă (`getBoundingClientRect`
raporta poziție/dimensiune exacte). Cauza reală, confirmată printr-un
test comparativ live: Chrome nu pictează conținut care depășește cutia
unui `<svg>` RĂDĂCINĂ de 0x0, chiar cu `overflow: visible` - acest truc
funcționează doar pentru un `<svg>` IMBRICAT în altul, nu pentru
elementul `<svg>` rădăcină al unei pagini. Fix real: `<svg>`-ul rădăcină
primește acum dimensiune explicită, cât toată fereastra (`100vw`/
`100vh`) - verificat live, linia se vede clar.

**2. Pilula tot încăleca segmentul** pe un drum cu mai multe benzi -
distanța de 42px (v0.3.15) era insuficientă pe un drum lat. Mărită la
60px.

Ambele verificate live, cu elemente de test identice cu cele din script,
direct pe pagina lui Paul, înainte de livrare - captură confirmată:
pilula clar depărtată de nod, linia punctată vizibilă și corect
poziționată între ele.

## 2026-09-23 - v0.3.16 (fix REAL - bug preexistent la VR pe segmente sens unic B->A - nu excluderea de Rampă)

Paul: "nu mai apare VR... la coordonatele 44.46906, 24.41897 ar trebui
să apară VR între segmentele DN65 de la 100 la 30."

Am verificat live segmentele exacte indicate de Paul (Major Highway pe
ambele părți, nu Rampă - deci NU excluderea din v0.3.14). Cauza reală:
un bug PREEXISTENT (independent de orice schimbare recentă) în detecția
VR, în 2 locuri (`buildNodeDepartureIndex` și bucla principală din
`performRenderPass`): sensul REAL de parcurgere a geometriei brute a
unui segment era decis prin `item.dirKey === 'rev'` - corect pentru
segmente cu 2 sensuri (`dirKey` e explicit `'fwd'`/`'rev'`), dar GREȘIT
pentru segmente cu SENS UNIC, care primesc mereu `dirKey: 'single'`,
indiferent de sens. Rezultat: geometria nu era NICIODATĂ inversată
pentru un sens unic parcurs B->A (`isAtoB === false`) - exact cazul
segmentului-țintă raportat (`fwd:100`/`rev:30`, viteza reală de parcurs,
30, fiind pe `rev`). Nodul de "intrare" calculat pentru un asemenea
segment cădea pe capătul GREȘIT, deci lanțul VR nu se mai lega de
segmentul anterior - VR nu se detecta niciodată pe segmente sens unic
B->A, indiferent de câtă vreme era prezent bug-ul (nu doar la această
locație).

**Fix**: `buildDirectionItems` întoarce acum explicit un câmp `reversed`
(true exact când parcurgerea reală e inversă ordinii brute a
geometriei - sensul 'rev' la segmente cu 2 sensuri, SAU sensul unic cu
`isAtoB === false`), în loc să se deducă greșit din `dirKey`. Ambele
locuri care inversează geometria verifică acum `item.reversed`.
Verificat cu un test izolat care reproduce exact cazul raportat
(segment sens unic B->A cu `fwd:100`/`rev:30`, care trebuie să se lege
de un segment anterior cu 2 sensuri la 100) - lanțul VR se detectează
acum corect, 100→30, peste pragul de 35.

## 2026-09-23 - v0.3.15 (fix REAL la offsetul pilulelor VR - diagonal, nu strict înapoi - + linie punctată către nod)

Paul (captură live, drum DJ117, pilule "▼ VR 90→50" și "⚠️ VR? 90→50"):
"încă mai acoperă nod și segment... depărtează mai mult și trage o linie
punctată către nodul respectiv. dacă se poate să nu acopere cele 2
segmente analizate."

Avea dreptate - fix-ul din v0.3.14 (deplasare 18px STRICT înapoi, de-a
lungul direcției de sosire) nu rezolva problema de fond: o deplasare
strict înapoi mută pilula DE-A LUNGUL liniei drumului - geometric,
rămâne tot PE linia drumului (doar mai departe de nod), deci tot
acoperă segmentul respectiv, exact ca înainte, doar deplasat.

**Fix real**: offset DIAGONAL (145° față de direcția de sosire, nu
180° strict) - componenta laterală introdusă de acest unghi scoate
pilula efectiv DE PE linia drumului, pentru orice orientare a
drumului (verificat cu teste izolate pentru drum orizontal și drum
vertical). Distanța a crescut și ea, de la 18px la 42px, ca să
limpezească vizual ambele segmente din jurul nodului, nu doar nodul
însuși. Adăugată și linia punctată cerută de Paul
(`makeLeaderEl`/`positionLeaderEl`) - un `div` cu `border-top` punctat,
rotit cu CSS spre pilulă, care leagă vizual pilula deplasată de nodul
real, colorată la fel ca pilula (verde pentru ▼, portocaliu pentru ⚠️)
și respectând aceeași opacitate generală.

## 2026-09-22 - v0.3.14 (verificare compatibilitate WME/SDK + excludere VR pentru Rampe + pilule VR care nu mai acoperă nodul)

Paul: "WME și SDK s-au actualizat. verifică compatibilitatea acestui
script." + 2 cereri noi.

**1. Verificare compatibilitate**: testat live, direct în editorul lui
Paul, fiecare API SDK folosit de script (`sdk.DataModel.Segments.
getAll()`/`getAddress()`, câmpurile de segment `isAtoB`/`isBtoA`/
`isTwoWay`/`allowNoDirection`/`fwdSpeedLimit`/`revSpeedLimit`/`roadType`/
`geometry`/`primaryStreetId`, `sdk.Map.*` - zoom/rezoluție/extent/pixel/
layer, `sdk.Editing.getSelection`, `sdk.Sidebar.registerScriptTab`,
`sdk.Events.on`/`once`). Toate prezente, cu aceleași tipuri și
comportament ca înainte - **niciun fix de compatibilitate necesar**,
scriptul rămâne pe deplin funcțional cu versiunea curentă de WME/SDK.

**2. Pilulele VR nu mai acoperă nodul**: Paul: "etichetele cu VR să nu
fie fix peste nod... să nu acopere nodul cu VR." Până acum pilula (atât
▼ directă cât și ⚠️ avertizare) era centrată exact pe coordonata
nodului. Fix: pilula se deplasează acum ~18px pe ecran, ÎNAPOI de-a
lungul segmentului dinspre care vine (folosind unghiul de sosire la
nod, deja calculat pentru restul logicii VR) - nodul rămâne complet
liber/vizibil, pilula "arată" spre el fără să-l acopere.

**3. VR exclus pentru Rampe**: Paul: "VR să nu apară când se face
trecerea către segmente tip Rampă." Extindem excluderea existentă
(offroad/parcare/drum privat, v0.3.7/v0.3.10) și la roadType 4 (Ramps) -
o scădere bruscă de viteză la intrarea pe o rampă e normală/așteptată,
nu un avertisment util. Constanta `VR_OFFROAD_ROAD_TYPES` a fost
redenumită `VR_EXCLUDED_TARGET_ROAD_TYPES` ca să reflecte scopul mai
general; excluderea se aplică în continuare atât pilulei directe cât și
sugestiei, la fel ca înainte.

## 2026-09-16 - v0.3.13 (fix REAL/definitiv la offset pe sens unic - v0.3.8 folosea un proxy greșit)

Paul (captură "Str. Slt. Popa", sens unic): "Că limita de viteză în
cazul segmentelor sens unic de la B la A că tot pe partea greșită apare
linia punctată... parcă rezolvasem acest bug."

Avea dreptate - v0.3.8 NU rezolvase bug-ul cu adevărat, doar îl
ascunsese parțial. Root cause real: `buildDirectionItems` folosea
`fwdSpeedLimit != null` ca PROXY pentru "sensul permis e A->B" - dar
`fwdSpeedLimit`/`revSpeedLimit` pot fi AMBELE `null` pe o stradă mică
FĂRĂ limită de viteză introdusă explicit (foarte frecvent - majoritatea
străzilor mici nu au limită setată), indiferent de care sens chiar e
permis. În acel caz, proxy-ul "ghicea" mereu greșit (cădea implicit pe
`isFwd = false`, adică presupunea sens B->A), afectând exact segmentele
sens unic FĂRĂ limită de viteză - motiv pentru care bug-ul păruse
rezolvat la testare (probabil segmentele testate atunci aveau limită
setată), dar tot apărea pe alte străzi.

**Fix real**: documentația SDK (interfața `Segment`) confirmă că există
câmpuri DEDICATE, corecte, pentru sens - `isAtoB`/`isBtoA` (booleene,
complet independente de limitele de viteză). `buildDirectionItems`
folosește acum `segment.isAtoB === true` direct, nu mai "ghicește" din
`fwdSpeedLimit`. Verificat cu un test izolat: sens unic B->A FĂRĂ nicio
limită de viteză setată (exact cazul din captură) → `sign: -1` corect;
sens unic A->B fără limită → `sign: 1` corect; ambele cazuri cu limită
de viteză setată (ce funcționa și înainte) rămân corecte, fără regresie.

## 2026-09-15 - v0.3.12 (extindere info memorie: cache geometrii + heap JS al paginii)

Paul: "o altă metrică nu este posibilă în propriul script? de unde
această limitare?"

Limitarea (explicată și în chat) rămâne: `@grant none` face ca acest
script să ruleze în ACELAȘI proces/heap JS ca restul paginii WME - nu
există niciun API de browser care să separe "memoria alocată de acest
script" de "memoria alocată de WME/alte scripturi", pentru că motorul JS
(V8) nu ține evidența cui aparține fiecare obiect, doar ce e încă
referențiat (pentru garbage collection). Am adăugat totuși 2 metrici noi,
tot ce se poate obține rezonabil din interiorul scriptului:

- **Cache geometrii (RAM, aprox.)**: dimensiunea reală a `currentLineFeatureGeom`
  - singura structură pe care o ținem în memorie ce reține text propriu-zis
  (JSON al coordonatelor fiecărui segment colorat, folosit ca să detectăm
  segmente editate live - vezi v0.3.1), proporțională cu numărul de
  segmente colorate curent. Aproximativă (lungime string × 2 pentru
  UTF-16), nu byte-count exact V8.
- **Heap JS al întregii pagini**: `performance.memory.usedJSHeapSize` /
  `jsHeapSizeLimit` - API neoficial, doar Chrome/Edge (V8). Etichetat
  explicit "WME + toate scripturile, nu doar al nostru", pentru că ASTA
  e limitarea reală a acestui API: dă heap-ul întregului proces/pagină,
  nu poate fi filtrat per-script. Util ca reper general ("pagina
  folosește X din Y MB disponibili"), nu ca măsură izolată a scriptului.

Nu există o cale de a obține o cifră izolată, exactă, "doar acest
script" - nici Chrome DevTools nu face asta automat (heap snapshot-urile
manuale pot atribui aproximativ prin lanțuri de referințe, dar e o
analiză manuală, nu un API automatizabil din script).

## 2026-09-15 - v0.3.11 (info memorie/consum în tab-ul de setări)

Paul: "putem adăuga undeva în tabul acestui script din setări un info
câtă memorie consumă acest script?"

Browserul nu expune memoria RAM reală consumată de UN SCRIPT anume -
Tampermonkey rulează în același proces/heap ca restul paginii WME, deci
nu există niciun API JS care să dea o cifră exactă de "memorie folosită
de acest script". Am adăugat, la finalul tab-ului de setări, informația
CARE SE POATE măsura exact:

- **Setări salvate (localStorage)**: dimensiunea reală (în octeți/KB) a
  blob-ului JSON salvat sub `WME RO Color Speeds` - crește dacă adăugați
  multe palete de culori/țări custom.
- **Randat acum**: câte segmente colorate sunt pe layerul nativ, câte
  etichete de viteză și câte pilule VR sunt desenate în acest moment (DOM)
  - cel mai direct indicator al "amprentei" curente a scriptului, care
    variază cu viewport-ul/zoom-ul.

Informația se actualizează live, fără să reconstruiască tot panoul de
setări, la fiecare randare (`updateMemoryInfo`, apelat din
`performRenderPass`) - deschideți tab-ul RO Speeds și veți vedea
numerele mișcându-se în timp ce navigați harta.

## 2026-09-14 - v0.3.10 (excluderea offroad/parcare/drum privat se aplică acum și pilulei DIRECTE)

Paul (captură DC6B, 2 pilule verzi "▼ VR 90→15" și "▼ VR 90→50" lângă un
drum de câmp): "aici apare că e viteză redusă între un drum stradă
principală și offroad. cum am zis să nu afișăm dacă apare VR către un
offroad."

Excluderea offroad/parcare/drum privat din v0.3.7 fusese aplicată doar
sugestiei "posibil VR" (⚠️) - cerința inițială a lui Paul ("nu vrem să
afișăm VR înspre offroad, lot de parcare, drum privat") era însă mai
generală, cum a confirmat acum cu un caz de pilulă DIRECTĂ (▼, 2
segmente, confirmată) tot spre offroad. Fix: excluderea (`VR_OFFROAD_
ROAD_TYPES` - Off Road, Private Road, Parking Lot Road, redenumită din
`VR_WARN_OFFROAD_ROAD_TYPES` ca să reflecte noul scop) se aplică acum și
la construirea pilulei directe, verificând `roadType`-ul segmentului de
IEȘIRE. Excluderea de "manevră"/"continuitate" (v0.3.9) rămâne în
continuare doar pentru sugestie, cum a cerut Paul explicit pentru acea
parte. Verificat cu 2 teste izolate: 90→15 spre offroad suprimat, 90→50
spre stradă normală tot apare (fără regresie).

## 2026-09-14 - v0.3.9 (sugestia "posibil VR" - continuitate relativă la alternativele nodului, ca la Waze/Junction Angle Info)

Paul: "mai bine ne folosim de Junction Angle Info și să detectăm dacă
acesta raportează că e continuitate - cerc cu fundal alb... eventual să
ne folosim de script sau să aplicăm și noi același stil de aplicare...
poate la un moment dat unghiul e de 20 de grade, dar e drumul de
'continuitate'."

Pragul absolut de 10° introdus în v0.3.8 tot nu era corect din punctul
lui Paul de vedere: clasificarea reală (Waze, replicată de scriptul
"Junction Angle Info", v3.3.1, găsit instalat local - `wme_ja_options`
în localStorage) NU se bazează pe un unghi absolut fix, ci pe unghiul
RELATIV la celelalte drumuri reale de la același nod - un drum poate
coti lin la 20-30° și tot să fie "continuitate" (fără nicio
instrucțiune), atâta timp cât nu există nicio altă stradă la fel de
"dreaptă" la acel nod.

Am verificat live scriptul "Junction Angle Info" (setările lui din
localStorage: `noInstructionColor`/`continueInstructionColor` = alb,
`keepInstructionColor` = verde deschis, `turnInstructionColor` = verde
închis, `exitInstructionColor` = albastru) - rulează izolat într-un
context Tampermonkey separat, fără nicio interfață publică pe pagină pe
care am putea-o citi direct, deci NU putem "asculta" rezultatul lui -
am reimplementat noi înșine aceeași filozofie de clasificare:

- **`buildNodeDepartureIndex`** (nou) - pentru nodurile relevante unui
  candidat "posibil VR", construiește topologia REALĂ și COMPLETĂ a
  nodului (TOATE segmentele care pleacă din el, indiferent de tip de
  drum/viteză/filtrele de viewport ale restului scriptului) - o singură
  trecere prin toate segmentele încărcate (`sdk.DataModel.Segments.
  getAll()`, deja disponibil din bucla principală), verificând doar
  segmentele ale căror capete brute cad pe un nod de care avem nevoie -
  ieftin chiar și cu multe segmente încărcate.
- **`isJunctionContinuity`** (nou) - o ieșire dintr-un nod e
  "continuitate" (fără nicio instrucțiune, ca fundalul alb din Junction
  Angle Info) doar dacă: (a) unghiul ei e sub un plafon absolut
  (`VR_CONTINUITY_MAX_DEG` = 45° - un cot de 90° tot e "viraj", oricât
  de singur ar fi drumul) ȘI (b) nicio ALTĂ ieșire reală de la acel nod
  (excluzând segmentul de intrare - o "întoarcere" nu e o alternativă) nu
  e la fel de dreaptă sau mai dreaptă, în marja `VR_CONTINUITY_AMBIGUITY_
  DEG` = 15° - exact ambiguitatea care declanșează "ține"/"virează" la
  Waze, indiferent de unghiul absolut al ieșirii alese.
- Înlocuiește complet pragul absolut `VR_WARN_TURN_THRESHOLD_DEG` din
  v0.3.7/v0.3.8 - verificarea se face acum la ambele noduri ale lanțului
  tamponat (inc→out și out→seg3). Excluderea offroad/parcare/drum privat
  din v0.3.7 rămâne neschimbată, la fel și neafectarea pilulei DIRECTE
  (▼, confirmată).
- Verificat cu 6 teste izolate (`test-vr6.js`): curbă lină de 20° FĂRĂ
  altă stradă la nod → continuitate (exact exemplul lui Paul); același
  20° dar cu o stradă alternativă la 10° (aproape la fel de dreaptă) →
  ambiguu, suprimat; alternativă clar diferită (80°) → nu creează
  ambiguitate, trece; 60° peste plafonul absolut → suprimat chiar fără
  nicio alternativă; fără regresie pe excluderea offroad și pe pilula
  directă.

## 2026-09-14 - v0.3.8 (fix offset pe sens unic invers + prag VR "continuitate" mult mai strict)

Paul (4 capturi, "Centura Galați" + roundabout pădure): 2 rapoarte
separate.

**1) Offset pe partea greșită la sens unic "invers"** - "în cazul
segmentelor sens unic care nu sunt cu nodurile A-B ci invers, B-A...
linia cu viteză este afișată pe partea stângă... deci nu întotdeauna
segmentele sens unic sunt A-B."

Cauză (bug real, nu doar un caz limită): pentru segmentele cu sens unic,
`buildDirectionItems` punea mereu `sign:1` (offset pe partea "dreaptă"
implicită), IGNORÂND complet dacă segmentul avea doar `fwdSpeedLimit`
(circulație A→B, ordinea brută a geometriei) sau doar `revSpeedLimit`
(circulație B→A, INVERSĂ geometriei) - iar la randare, offsetul pentru
sens unic ignora și el orice `sign`, aplicând mereu valoarea pozitivă.
Rezultat: pe un segment cu sens unic "invers" (doar rev setat), linia
colorată ieșea pe partea stângă a drumului, relativ la sensul REAL de
mers. Fix: `sign` reflectă acum sensul real (1 pentru fwd, -1 pentru
rev-only), la fel ca la segmentele cu 2 sensuri, iar calculul offsetului
liniei/etichetei nu mai tratează sensul unic ca un caz special - aplică
mereu `item.sign`. Verificat cu un test izolat: segment doar-fwd →
sign 1, segment doar-rev (exact cazul din capturi) → sign -1.

**2) Sugestia "posibil VR" - orice manevră exclude, nu doar viraj real**
- continuare a cererii din v0.3.7: "referitor la ultima modificare din
0.3.7 - nu doar la viraje de peste 45 de grade, ci orice tip de viraj,
fie că zice ține stânga sau virează stânga, nu mai afișăm VR că nici
aplicația Waze nu afișează... doar dacă e 'continuitate'... deci dacă e
viraj ține (keep) stânga/dreapta, virează (turn) stânga/dreapta, exit
left/right, nu afișăm VR."

Pragul introdus în v0.3.7 (45°, limita exactă unde WME trece de la
"ține" la "virează") era prea permisiv - Paul vrea excluderea sugestiei
la ORICE manevră, inclusiv "ține" (keep, sub 45°). Doar continuarea
reală de traseu ("continuă înainte", fundal alb în Junction Angle Info,
unghi practic 0°) trebuie să lase sugestia să apară. Prag
(`VR_WARN_TURN_THRESHOLD_DEG`) redus de la 45° la **10°** - suficient de
strict cât să excludă orice "ține"/"virează"/"exit" confirmate live
(33°, 45°, 90°), dar suficient de tolerant pentru abaterea geometrică
inevitabilă a unui drum drept (Paul a arătat live, cu Junction Angle
Info, unghiuri de 0.05°-0.68° pe un tronson clar drept, "Centura
Galați"). Excluderea offroad/parcare/drum privat din v0.3.7 rămâne
neschimbată. Pilula DIRECTĂ (▼, confirmată) tot nu e afectată de niciuna
din cele 2 excluderi - cerute explicit doar pentru "sugestie".
Verificat cu 5 teste izolate (`test-vr5.js`): 33° acum suprimă (înainte
trecea), continuitate reală (0.5°) tot funcționează, exact 10° e tratat
ca manevră (prag inclusiv), offroad tot suprimat (fără regresie), pilula
directă neafectată.

## 2026-09-14 - v0.3.7 (excludem sugestia "posibil VR" la viraj real și spre offroad/parcare/drum privat)

Paul (2 capturi, roundabout cu drum spre pădure): "dacă un VR implică un
viraj - să nu afișăm sugestia de adăugare VR... totuși, acolo așa cum se
vede apare o instrucțiune de a 'ține stânga' și nu 'virează stânga' -
verde deschis, unghi sub 45 de grade... virează dreapta/stânga zice când
e unghi de 45 de grade - aia e afișat de Junction Angle Info... hai să
excludem astfel de situații când avem o instrucțiune de virare... și să
excludem și când ultimul segment din VR posibil este offroad... nu vrem
să afișăm VR înspre offroad, lot de parcare, drum privat."

Ambele excluderi de mai jos se aplică DOAR pilulei de avertizare
"posibil VR" (⚠️, cazul tamponat/gradual pe 3 segmente) - pilula DIRECTĂ
"▼" (confirmată, 2 segmente) rămâne neschimbată, cerută explicit doar
pentru "sugestie".

- **Excludere viraj real**: `VR_WARN_TURN_THRESHOLD_DEG = 45` (constantă
  nouă) - dacă unghiul dintre segmente la ORICARE dintre cele 2 treceri
  ale lanțului tamponat (inc→out sau out→seg3) e >=45°, nu mai construim
  avertizarea deloc. Pragul de 45° a fost confirmat live cu Paul folosind
  tool-ul nativ WME "Junction Angle Info": sub 45° WME arată "ține
  stânga/dreapta" (continuare firească a traseului), la >=45° arată
  "virează stânga/dreapta" (manevră reală de schimbare a direcției) -
  deci o scădere de viteză însoțită de o manevră de viraj se explică prin
  viraj, nu e un avertisment util. Acest prag e mai strict decât
  `vrBearingToleranceDeg` (implicit 55°), care rămâne neschimbat și
  decide în continuare doar dacă 2 segmente sunt "aceeași continuare de
  traseu" la nivel general (pentru ambele tipuri de pilule).
- **Excludere offroad/parcare/drum privat**: dacă segmentul FINAL (Z) al
  lanțului tamponat are `roadType` Off Road (8), Private Road (17) sau
  Parking Lot Road (20), nu mai afișăm avertizarea. Paul: tranziția
  tipică e asfaltat (50/30) -> neasfaltat (20) -> offroad (15) - o
  scădere firească datorată tipului de drum, nu o "viteză redusă"
  neașteptată.
- Adăugat `roadType` pe fiecare element din `vrItems` (colectat direct de
  la `segment.roadType`, aceeași sursă folosită și de restul scriptului
  pentru culori/filtrare), necesar pentru excluderea de mai sus.
- Verificat cu 5 teste izolate (`test-vr4.js`): suprimare corectă la
  offroad, fără regresie când segmentul final NU e offroad, suprimare la
  viraj real (90°) la a doua trecere, NEsuprimare la unghi de 33° ("ține",
  sub prag), suprimare la exact 45° (prag inclusiv), și confirmarea că
  pilula directă nu e afectată de niciuna dintre cele 2 excluderi noi.

## 2026-09-14 - v0.3.6 (fix definitiv z-index: etichete/pilule nu mai apar peste ferestre flotante)

Paul (2 capturi): "etichetele de viteză nu mai apar peste coloana din
stânga, dar apar în continuare peste alte elemente... cum ar fi această
fereastră de la Solicitare actualizare (UR)."

Sidebar-ul și toolbar-ul erau rezolvate de la v0.3.3 (z-index:2), dar
ferestrele FLOTANTE ale WME (dialogul de issue "Solicitare actualizare"
și altele similare) au z-index-uri variabile, imposibil de anticipat pe
toate cazurile - alegerea unui singur număr fix ar fi fost un joc
nesfârșit de "loterie" (o fereastră nouă cu z-index mai mic decât al
nostru ar strica din nou totul).

**Fix structural, nu un alt număr magic**: containerele de etichete și
pilule (`#wme-ro-color-speeds-labels`, `#wme-ro-color-speeds-vr-pills`)
nu mai sunt atașate direct în `<body>` (unde concurează la nivelul
rădăcinii paginii cu absolut orice altă fereastră WME), ci sunt mutate
ca FRAȚI ai `#WazeMap`, în interiorul `#waze-map-container`
(`getMapAnchorParent()`). Cum `#waze-map-container` are `z-index:auto`
(nu creează context de stivă propriu), containerele noastre moștenesc
automat plafonul de stivă al strămoșului poziționat al hărții
(`.edit-area-main`, z-index efectiv 1 la comparație globală) - exact ca
harta însăși. Practic, etichetele/pilulele devin structural parte din
"cutia" hărții: orice fereastră WME atașată mai sus în `<body>` (sidebar,
toolbar, dialoguri de issue, orice altceva) le acoperă AUTOMAT,
indiferent de z-index-ul ei exact, fără să mai fie nevoie să-l cunoaștem
sau să-l ghicim dinainte.

Elementele individuale (etichetă/pilulă) rămân `position:fixed` (poziția
lor e calculată direct în pixeli de ecran, din conversia sdk a
coordonatelor hărții) - mutarea în DOM nu schimbă poziția vizuală (nu
există niciun strămoș cu `transform`/`filter`/`perspective`/
`will-change`/`contain` între `#waze-map-container` și `<body>`, verificat
live), doar apartenența la contextul de stivă. z-index-ul containerelor a
fost crescut la 5 (relevant doar LOCAL, față de `#WazeMap` care are
z-index:0, suficient să rămână deasupra straturilor hărții).

## 2026-09-14 - v0.3.5 (rafinare vizuală pilule VR: opacitate + text alb)

Paul: "VR portocaliu nu aplică opacitatea. cel verde a apărut și aplică
corect opacitatea. doar că scriul de la pilula verde să fie tot cu alb
ca la portocaliu."

- Pilula de avertizare (portocalie, "⚠️") respectă acum și ea
  `opacityValue`, la fel ca cea directă (verde) - înainte rămânea fixă
  intenționat, dar Paul preferă consecvență între cele 2.
- Textul pilulei directe (verde) e acum ALB, la fel ca la cea
  portocalie - doar conturul rămâne colorat pe tipul de pilulă
  (verde/portocaliu), textul nu mai preia culoarea conturului.

## 2026-09-14 - v0.3.4 (avertizare VR redundantă peste o pilulă directă deja confirmată)

Paul a semnalat, cu o captură a roundabout-ului DN13, că la nodul unde
apărea "⚠️ VR? 100→30" ar fi trebuit să apară de fapt "▼ VR 70→30"
(verde, confirmat). Explicație: tronsonul era 100 -> 70 (segment scurt,
tampon) -> 30; fereastra de 3 segmente detecta corect avertizarea
100→30 (via tamponul de 70), DAR perechea 70->30 (segmentul-tampon și
cel final) e ea însăși o trecere DIRECTĂ (diferență 40 ≥ 35 km/h) - deci
exista deja o pilulă verde confirmată "70→30" la ACELAȘI nod. Cerință
Paul: "dacă segmentele unui posibil VR se suprapun cu segmentele unui
VR detectat, lăsăm doar VR-ul detectat (cu verde)."

Fix: `computeReducedSpeedPills` reține acum perechile de segmente care
au deja o pilulă DIRECTĂ confirmată (`directPairKeys`); orice avertizare
"tamponată" a cărei pereche finală (segmentul-tampon -> segmentul final)
se potrivește cu o asemenea pereche e eliminată înainte de deduplicarea
de lanț existentă (v0.3.1). Verificat cu un test izolat reproducând
exact scenariul lui Paul (100→70→30, cu 70→30 fiind el însuși o trecere
directă): rămâne o singură pilulă, cea verde ("70→30") - plus un test de
regresie confirmând că vechiul caz fără nicio pereche directă
suprapusă (100→70→50→30) tot funcționează neschimbat.

## 2026-09-14 - v0.3.3 (fix regresie v0.3.2: etichetele/pilulele dispăruseră complet)

Paul a testat v0.3.2 și a raportat că etichetele de viteză și pilulele VR
nu mai apăreau DELOC. Cauză: fix-ul de z-index din v0.3.2 punea
`z-index:0` doar pe CONTAINERUL etichetelor, dar fiecare etichetă/pilulă
e ea însăși `position: fixed` (nu `absolute` relativ la container) -
un element `position:fixed` NU moștenește z-index-ul containerului lui,
formează propria stivă de context, independentă, pe baza PROPRIULUI
z-index. Fără z-index explicit pe fiecare element în parte, acestea
rămâneau la `auto`, sub pragul efectiv al hărții (confirmat live: harta
se comportă, la comparație globală, ca un bloc cu z-index efectiv 1,
din cauza unui strămoș poziționat - `.edit-area-main` - cu
`z-index:1`).

Fix: z-index explicit (2) pus acum PE FIECARE etichetă și pilulă
individual (`makeLabelEl`/`makePillEl`), nu doar pe container. Verificat
live, vizual (captură de ecran zoom, nu doar `elementFromPoint` - care
s-a dovedit înșelător pentru conținut SVG): etichetele ("30", "100",
"50" etc.) și o pilulă VR apar acum clar deasupra hărții, exact ca
înainte de v0.3.0, dar rămân sub sidebar/toolbar (verificat separat, cu
un test vizual real: un overlay semi-transparent la z-index 2 colorează
vizibil toată harta ȘI conținutul sidebar-ului, confirmând ordinea
corectă de stivuire pentru ambele cazuri).

## 2026-09-14 - v0.3.2 (fix z-index: etichetele acopereau ferestre/panouri WME)

Paul a semnalat, cu 2 capturi (panoul "Solicitare actualizare" din issue
tracker), că etichetele de viteză ("30") apăreau PESTE fereastra de
dialog și peste coloana din dreapta - cerere: "repară Z-index să nu
apară etichetele de viteză peste alte ferestre sau peste bara/coloana
din dreapta."

Cauză: containerele DOM ale etichetelor/pilulelor foloseau `z-index:151`/
`152`, valori alese arbitrar, fără nicio legătură cu z-index-urile reale
folosite de interfața WME. Confirmat live (Chrome, scanare
`getComputedStyle` pe toate elementele paginii, în editorul lui Paul):
sidebar-ul are `z-index:5`, toolbar-ul `6`, panourile de editare/
dialogurile din jur `1-3` - toate mult sub 151, deci etichetele noastre
câștigau mereu.

Fix: `z-index:0` pentru ambele containere (etichete + pilule VR).
Verificat live că poziționează corect: un element de test cu
`z-index:0` NU câștigă hit-test-ul peste sidebar (confirmat cu
`document.elementFromPoint`), dar rămâne deasupra conținutului simplu,
nepoziționat al hărții (pictat mai devreme în ordinea de stivuire CSS,
indiferent de z-index). Nu mai există niciun risc ca vreun panou/dialog
viitor al WME (care folosește valori mici, 1-10) să fie acoperit.

## 2026-09-14 - v0.3.1 (fix stale-geometry la editare live + rafinări VR)

Paul a testat v0.3.0 live și a raportat, cu 2 capturi (o intersecție
DN13/roundabout unde a adăugat un nod, împărțind un segment): o linie
veche rămasă suprapusă peste segmentul nou creat, prea multe pilule VR
suprapuse pe un tronson cu scădere treptată, și 2 cereri de rafinare
vizuală/UX pentru VR.

**1. Linie veche rămasă pe ecran după split de segment (bug real, fix
de fond, nu doar pentru cazul semnalat)**

"am adăugat un nod și practic am împărțit un segment... se vede că linia
punctată verde (70) se suprapune cu cea albastră (100)... ar trebui un
refresh în acest cazuri." Root cause, IDENTICĂ arhitectural cu bug-ul de
offset din v0.2.2: diff-ul deciza doar pe baza existenței cheii
(`segId:dirKey`) - la un split, segmentul original își păstrează ID-ul
dar geometria i se scurtează, deci cheia rămâne aceeași și linia veche
(lungă) nu era niciodată ștearsă. Fix de fond, nu un hack punctual ca
`forceLineGeometryRefresh` (eliminat): diff-ul compară acum explicit
SEMNĂTURA geometriei (`currentLineFeatureGeom`, coordonatele complete)
pentru fiecare id deja existent pe layer, nu doar cheia - acoperă orice
schimbare de geometrie (offset, split, nod tras), nu doar cazul specific
raportat.

A doua parte a fix-ului: chiar cu diff-ul corect, era nevoie ca o
RANDARE să se producă după editare - niciun eveniment ascultat (move-end/
zoom/selecție/undo/redo) nu se declanșează la adăugarea unui nod. Am
confirmat live, direct în editorul lui Paul (Chrome, `sdk.Events.on` cu
diverse nume candidate), 4 evenimente SDK reale, nedocumentate până acum
în script: `wme-data-model-objects-added`, `wme-data-model-objects-changed`,
`wme-data-model-objects-removed`, `wme-after-edit` - acum declanșează
toate un `scheduleFastRender()`.

**2. Prag diferență viteză VR - ascuns din panou**

"Pragul diferență de viteză este fix. nu poate fi modificat. îl
ascundem." Sliderul a fost eliminat; pragul (35 km/h, definiția Waze de
"viteză redusă") e acum o constantă în cod (`VR_SPEED_DIFF_THRESHOLD`),
nu o setare.

**3. Deduplicare pilule VR "tamponate" suprapuse**

Exemplu Paul: 4 segmente consecutive 100→70→50→30 generau 2 avertizări
suprapuse ("100→50" ȘI "70→30", fiecare validă separat pe propria
fereastră de 3 segmente). Cerință: "dacă sunt 2 posibil VR detectate,
afișăm doar al doilea, cel cu viteza finală mai mică." Fix:
`suppressChainedWarnings()` - 2 avertizări sunt considerate același
lanț dacă segmentul-tampon al primeia e chiar segmentul de pornire al
celeilalte; păstrăm doar cea cu viteza finală mai mică. Verificat cu un
test izolat reproducând exact exemplul lui Paul (100/70/50/30) - rămâne
o singură pilulă, "70→30".

**4. Stil vizual pilulă VR directă (confirmată)**

"la VR-ul detectat, să afișăm cu verde, triunghi verde, contur verde.
aplicăm și aici opacitatea." Pilula directă (▼, fostă 🔻) e acum verde
(text + contur) și respectă `opacityValue` (ca cercurile de etichete de
viteză) - schimbare aplicată DOAR pilulei confirmate; cea de avertizare
(⚠️, doar posibilă) rămâne portocalie, cu opacitate fixă, ca să iasă
mereu în evidență indiferent cum e reglată opacitatea liniilor.

## 2026-09-14 - v0.3.0 (clustering segmente nedenumite + Detecție Viteză Redusă)

Paul a raportat, cu 2 capturi ale unei intersecții DN13/Str. Bârsei
(sens giratoriu), 3 lucruri: un mic bug de offset ne-reproductibil la
refresh, prea multe etichete pe segmentele nedenumite (Parking Lot Road),
și a cerut o funcție nouă: Detecție Viteză Redusă (VR).

**1. Bug-ul de offset la refresh (explicat, fără modificare de cod)**

"după restart wme/refresh, în primă instanță afișa offset pentru linii
la aproximativ 20 [...] la al doilea refresh nu a mai arătat greșit."
Cauză cel mai probabil: un artefact de migrare de setări, o singură
dată. `migrateSettings()` mută vechiul `offsetValue` (dintr-o versiune
de test anterioară, unde sliderul mergea până la 20) în
`lineOffsetValue`/`labelOffsetValue`, apoi ȘTERGE `offsetValue` din
setările salvate. Prima randare de după actualizare a pornit deci cu
valoarea veche, migrată; după acel prim `saveSettings()`, `offsetValue`
dispare definitiv din localStorage, deci migrarea nu se mai repetă - de
aceea NU s-a mai reprodus la al doilea refresh. Nu e un bug de cod, ci
un efect secundar normal, o singură dată, al migrării de schemă
(vezi și v0.2.0 -> v0.2.1, unde a fost introdusă). Nu necesită fix.

**2. Clustering pentru segmente nedenumite (ex. Parking Lot Road)**

"fiind segmente nedenumite, putem considera că sunt o continuitate și
să afișăm mai puține etichete de viteză. ar ajuta un „clustering"."
Gruparea pe nume de stradă nu ajuta aici - fiecare segment nedenumit
avea grup propriu (`seg:<id>`), ca să nu amestece segmente fără nicio
legătură. Fix: `clusterUnnamedLabelCandidates()` - Union-Find pe
adiacență geometrică REALĂ (capete de geometrie brută comune), doar
între segmente nedenumite cu ACELAȘI tip de drum + sens + viteză. Un
lanț de segmente nedenumite conectate cap-la-cap devine un singur grup
(o singură etichetă), exact ca un lanț de segmente cu același nume de
stradă; segmente nedenumite separate (fără atingere) rămân în grupuri
distincte. Verificat cu un test izolat (Node, fără SDK): lanț de 3
segmente conectate -> 1 cluster; segment separat, aceeași viteză/tip ->
cluster propriu; segment NUMIT -> neatins de clustering.

**3. Detecție Viteză Redusă (VR) - funcție nouă, opt-in**

Cerere completă a lui Paul: o pilulă "🔻 VR 70→30" la nodul dintre 2
segmente consecutive (pe același sens de deplasare) a căror diferență
de viteză e >= 35 km/h; plus o detecție "tamponată" - 3 segmente
consecutive X->Y->Z, unde X-Y<35, Y (segmentul din mijloc) are cel mult
200m, dar X-Z>=35 - pilulă "⚠️ VR? 70→30" (transportă o cădere mare de
viteză "ascunsă" într-un segment scurt intermediar).

Implementare:
- Graf direcționat pe noduri, construit din segmentele deja filtrate pe
  viewport/tip/zoom (aceleași din bucla de randare existentă), pe
  geometria BRUTĂ (înainte de offset-ul liniilor).
- 2 segmente sunt considerate "consecutive, pe același sens" doar dacă
  au un nod comun (capăt de geometrie identic) ȘI direcția de mers e
  aproximativ aceeași la acel nod (`vrBearingToleranceDeg`, implicit
  55°) - elimină cazurile unde un drum doar ATINGE nodul (intersecție
  perpendiculară, sens giratoriu) fără să fie o continuare reală a
  traseului. Verificat cu un test izolat: o cotitură de 90° NU
  declanșează nicio pilulă.
- Lungimea segmentului-tampon (condiția "≤200m") se calculează în METRI
  REALI (haversine), distinct de funcțiile de lungime în grade folosite
  la poziționarea etichetelor.
- Pilule desenate pe un DOM overlay separat de etichetele de viteză
  (container/diffing propriu) - dreptunghiular, contur roșu pentru
  cazul direct, portocaliu pentru avertizarea tamponată; opacitatea NU
  e legată de setarea generală de opacitate a liniilor (un avertisment
  trebuie să rămână clar vizibil oricum ar fi reglată opacitatea).
- Setări noi, toate cu control în panou: comutator "Detecție Viteză
  Redusă", zoom minim, prag diferență viteză, lungime maximă segment-
  tampon, toleranță unghi continuare. Dezactivat implicit (opt-in), ca
  orice funcție nouă cu potențial de fals-pozitive la intersecții
  complexe.
- LIMITARE ASUMATĂ: analiza se face doar pe segmentele din viewport-ul
  curent (+ marjă) - un lanț care traversează chiar marginea ecranului
  poate rata un capăt, la fel ca la etichetele de viteză. Acceptabil
  pentru performanță (evită un graf global peste toate segmentele
  încărcate la fiecare randare).
- Verificat cu 4 teste izolate (Node, fără SDK): caz direct 70→30 pe o
  linie dreaptă; caz perpendicular (90°) - fără pilulă; caz tamponat
  70→50→30 cu segment scurt - pilulă de avertizare; același caz cu
  segmentul-tampon prea lung (>200m) - fără pilulă.

## 2026-09-14 - v0.2.4 (grupare etichete: același nume ȘI același tip de drum)

Precizare ulterioară a lui Paul la cerința de grupare a etichetelor
(v0.2.1): "condiție la etichete pentru segmente: să aibă același nume AND
să fie de același tip." Gruparea folosea până acum doar `primaryStreetId`
- insuficient, pentru că 2 segmente pot avea același `primaryStreetId` dar
tipuri de drum diferite (ex. o stradă care devine drum privat sau alee la
un capăt), caz în care ar fi trebuit să primească etichete separate, nu
una comună.

- `resolveSegmentAddress` extras acum și `addr.street.name` (confirmat
  live: câmpul există, `{cityId, direction, englishName, id, isEmpty,
  modificationData, name, signText, signType}`) - cache-uit împreună cu
  restul informației de adresă, deci fără apeluri suplimentare.
- Cheia de grupare a etichetelor a devenit `nume stradă + tip drum + sens
  + viteză` (înainte: `primaryStreetId + sens + viteză`). Segmentele fără
  nume rezolvat (`addr.street.name` gol sau lipsă - există live, confirmat
  pe un segment din testare) primesc grup propriu (`seg:<id>`), ca să nu
  se amestece etichete de pe segmente fără nicio legătură reală.

## 2026-09-14 - v0.2.3 (mijloc REAL al segmentului pentru etichete, nu un nod)

Paul a testat v0.2.2 și a arătat cu 2 capturi (intersecție Str. C.A.
Rosetti) că etichetele tot rămâneau vizibil lipite de noduri/intersecții,
nu la mijlocul segmentului. Cerințe exacte:

1. "Determină mijlocul segmentului și acolo atașează etichetele de
   viteză" - mijlocul trebuie să fie mijlocul REAL geometric (pe
   lungimea traseului), nu un vârf oarecare din lista de coordonate.
2. "dacă segmentul iese din ecranul de vizualizare, afișăm eticheta la
   mijlocul dintre nodul vizibil și limita ecranului" - pentru un
   segment tăiat de marginea ecranului, mijlocul PORȚIUNII vizibile, nu
   filtrarea brută de puncte de dinainte.
3. "dacă avem mai multe segmente cu aceeași viteză, luăm în calcul doar
   segmentele ce se văd integral în ecran pentru determinarea mijlocului"
   - la un grup cu mai multe segmente, cele parțial vizibile (tăiate de
   margine) se exclud complet din calcul, nu doar punctele lor din afara
   ecranului.

**Cauza reală a comportamentului "atașat de nod" din v0.2.1/v0.2.2**:
varianta anterioară filtra punctele traseului aflate strict în interiorul
ecranului și alegea punctul de la mijlocul LISTEI filtrate (după index) -
pe un traseu real, punctele sunt de obicei mult mai dese lângă
noduri/intersecții (acolo se editează/verifică mai des geometria) decât pe
mijlocul unei străzi drepte, deci "mijlocul listei" cădea sistematic
aproape de un nod, nu la mijlocul REAL pe lungime.

**Fix**: 3 funcții noi de geometrie - `polylineLength` (lungimea totală a
unui traseu), `pointAtArcLength` (punctul aflat la o anumită lungime
de-a lungul traseului, interpolat, nu ales din listă) și
`clipPolylineToBbox` (decupează traseul la porțiunea aflată în interiorul
unui dreptunghi, algoritm Liang-Barsky). Combinate în `displayMidpoint()`:
dacă tot traseul e vizibil, mijlocul lui REAL (jumătate din lungimea
totală); dacă nu, mijlocul porțiunii vizibile decupate. Pentru un grup cu
mai multe segmente, se filtrează întâi la cele integral vizibile (cerința
3) înainte de a concatena și aplica `displayMidpoint()`.

Confirmat live (3 teste analitice): mijloc pe segment drept complet
vizibil -> mijlocul geometric corect; segment tăiat de marginea ecranului
-> mijlocul porțiunii vizibile corect; traseu cu puncte inegal distribuite
(aglomerate la un capăt) -> mijlocul rămâne pe lungime, NU lângă capătul
aglomerat - exact problema raportată de Paul.

## 2026-09-14 - v0.2.2 (offset linie live, poziționare etichetă, badge circular)

Paul a instalat v0.2.1 (fix-ul "toate segmentele albe") și a continuat
testarea, cu 3 observații noi:

1. **BUG: offsetul liniei nu se vedea în timp real la mișcarea
   sliderului** - se vedea abia după ce bifa/debifa linie continuă/
   discontinuă. Cauza: diff-ul de pe layer-ul nativ adaugă doar
   feature-uri cu o cheie (`segId:sens`) care nu exista deja - schimbarea
   offsetului schimbă GEOMETRIA, nu cheia, deci feature-ul vechi rămânea
   neschimbat pe layer. Bifarea liniei punctate "funcționa" doar
   întâmplător, pentru că schimbă STILUL, ceea ce reconstruiește tot
   layer-ul de la zero (`rebuildAndRender` -> `ensureLineLayer(true)`).
   **Fix**: funcție nouă `forceLineGeometryRefresh()` - șterge explicit
   toate feature-urile curente (fără să distrugă layer-ul/stilul) înainte
   de randare, ca fiecare linie să fie re-adăugată cu geometria nouă;
   apelată cu debounce scurt (`scheduleFastGeometryRefresh`) direct din
   sliderul de offset linie.
2. **Poziționare etichetă la mijlocul porțiunii vizibile**: cerere Paul -
   "eticheta de viteză să fie pe cât posibil la mijlocul segmentului sau
   segmentelor. Dacă acestea ies din ecran... la jumătatea drumului pe
   partea vizibilă." Implementat: pentru fiecare grup de segmente cu
   aceeași etichetă (vezi gruparea din v0.2.1), se concatenează geometria
   TUTUROR segmentelor grupului, se filtrează doar punctele aflate în
   extent-ul EXACT vizibil pe ecran, și eticheta se poziționează la
   mijlocul acelui subșir vizibil - dacă tot tronsonul e pe ecran, cade
   la mijlocul lui real; dacă doar o parte e vizibilă, cade la mijlocul
   părții vizibile (nu mai poate ieși din cadru).
3. **Etichetă circulară cu contur roșu**: cerere Paul - "eticheta de
   viteză să fie într-un cerc cu contur roșu care respectă opacitatea
   generală." Badge circular (border-radius mare, flex centrat) cu contur
   roșu 2px, opacitate legată de `settings.opacityValue` (aceeași setare
   folosită și pentru linii) - confirmat vizual live.

## 2026-09-14 - v0.2.1 (fix-uri critice după testare live v0.2.0)

Paul a instalat v0.2.0 și a testat efectiv - a raportat un set nou de
probleme și cereri de fix (imagini atașate: zonă A0, segmente afișate
complet ALB, fără nicio culoare din paletă):

1. **BUG CRITIC: toate segmentele erau albe, fără culoare din paletă.**
   Cauza reală (nu era o eroare de rezolvare culoare/adresă, cum părea la
   prima vedere): `styleRules` din WME SDK NU se comportă "prima regulă
   care se potrivește câștigă" - regulile se aplică CUMULATIV, în ordinea
   din array, iar o regulă care se potrivește mai târziu îi suprascrie
   stilul celei dinainte (comportament de tip OpenLayers 2 StyleMap cu
   reguli non-exclusive). Regula de rezervă (`predicate: () => true`),
   fiind ULTIMA din array și potrivindu-se la absolut orice feature, își
   suprascria mereu culoarea albă peste culoarea corect aleasă de regula
   specifică anterioară - de-asta IEȘEA ÎNTOTDEAUNA ALB, indiferent de
   paletă. **Fix**: regula de rezervă e acum PRIMA în array; regulile de
   culoare specifică vin după și suprascriu corect stilul, dar doar pentru
   feature-urile care au chiar acea culoare. Confirmat live cu un test
   izolat (3 linii: roșu, albastru, o culoare fără corespondent -> au
   ieșit exact așa cum trebuie, nu toate albe).
2. **Fix prag zoom Off Road**: era implicit 16 (inconsecvent cu cerința
   inițială - toate tipurile "mici" trebuiau 17+); acum 17, la fel ca
   Street/Narrow Street/Parking Lot Road/Private Road. Explică și
   observația "la offroad offsetul e mult mai mare decât la restul":
   offsetul se calculează din pixeli -> metri geografici folosind
   rezoluția curentă a hărții, care e mai mare la zoom mic - la zoom 16
   ieșea vizibil mai mare decât la zoom 17+, unde apăreau toate celelalte.
   Cu prag unic, comportamentul e consecvent.
3. **Fix: viteza pe un sens apărea pe partea STÂNGĂ, trebuia pe DREAPTA.**
   Formula perpendicularei de offset avea semnul greșit (rotea direcția de
   mers cu +90° - stânga - în loc de -90° - dreapta). Corectat și
   confirmat live (test analitic: pe un segment orientat spre Est,
   sensul "fwd" iese acum la Sud - dreapta reală când mergi spre Est -
   iar "rev", care merge spre Vest, iese la Nord - dreapta LUI).
4. **2 offset-uri separate** (cerere explicită Paul: "offset trebuie să
   funcționeze și pentru linii. propun 2 offset-uri: pentru viteză și
   pentru linie."): `lineOffsetValue` (offsetul liniei desenate) și
   `labelOffsetValue` (offsetul etichetei de viteză, implicit dublu față
   de linie, ca eticheta să nu se suprapună peste linie) - fiecare cu
   propriul slider în Setări. Migrare automată din `offsetValue` vechi
   (v0.2.0) la prima încărcare, fără să piardă valoarea setată de Paul.
5. **Etichetă "atașată" liniei ei**: eticheta cu viteza brută (pentru
   viteze fără corespondent în paletă) se poziționează acum pe geometria
   offsetată cu `labelOffsetValue` ÎN ACEEAȘI PARTE/SENS ca linia ei
   (folosind același `sign` +1/-1), nu pe geometria brută a segmentului -
   rămâne vizual lipită de linia căreia îi aparține.
6. **Reducere etichete repetate pe tronsoane lungi cu aceeași viteză**
   (propunere Paul): grupare simplificată după `primaryStreetId` + sens +
   viteză rotunjită, o singură etichetă afișată per grup (cea de la
   mijlocul listei de segmente ale grupului). Simplificare asumată: nu e
   un graf real de adiacență a segmentelor (ar fi mult mai costisitor de
   calculat la fiecare randare) - grupează după stradă, nu neapărat după
   segmente fizic consecutive; suficient pentru cazul comun (un bulevard
   lung cu aceeași viteză nu mai umple ecranul de etichete identice).

Toate fix-urile de mai sus au fost verificate live (Chrome, editorul lui
Paul) înainte de livrare - vezi CONTEXT.md pentru detalii tehnice complete.

## 2026-09-14 - v0.1.0 (implementare inițială)

Continuare directă a cercetării din
`../wme-ro-tools/RESEARCH-color-speeds-rewrite.md` (concluzie: fezabil,
cauzele blocajelor sunt arhitecturale, nu limitări SDK). Paul a cerut acum
implementarea efectivă, ca script separat (nu integrat în `wme-ro-tools`),
plus 2 funcții noi față de original: viteză afișată per sens, și valoare
brută pentru viteze fără corespondent în paletă, plus recomandări de
optimizare pe zoom.

Sesiune live (Claude in Chrome, `waze.com/ro/editor`) pentru confirmarea
API-urilor și extragerea paletei/setărilor reale ale lui Paul înainte de
scris codul:

- Confirmat `sdk.Map.getMapExtent()` → array `[minLon,minLat,maxLon,maxLat]`
  (nu obiect - verificat direct, nu presupus).
- Confirmat `sdk.DataModel.Segments.getAddress({segmentId})` întoarce deja
  `country`/`state` rezolvate (un singur apel, nu lanțul de 4-5 din
  original) - schimbare majoră de arhitectură față de plan.
- Confirmat pe un segment real: `fwdSpeedLimit`/`revSpeedLimit` există ca
  2 câmpuri separate pe segment → posibil să facem corect cerința "viteză
  per sens", lucru pe care originalul nu-l face deloc.
- Extras din `localStorage["WME Color Speeds"]` paleta customizată
  "Romania" a lui Paul (`Countries.Romania.kmh`) - diferă de paleta
  implicită globală a originalului.
- Restul valorilor implicite (offset/opacity/thickness, tipuri de drum
  bifate, praguri de zoom pt. Street/Narrow/Parking/Private/Off Road la 17)
  luate din imaginea trimisă de Paul cu panoul de setări - diferă de ce era
  efectiv salvat în localStorage la acel moment (vezi CONTEXT.md, secțiunea
  "Paletă și setări implicite", pentru presupunerea făcută și cum se
  corectează dacă e greșită).

Scris `wme-ro-color-speeds.user.js` (v0.1.0) de la zero:

- Debounce dublu (2000ms pan/zoom, 150ms evenimente directe) + overlay
  ascuns instant la fiecare reprogramare - fixează blocajul principal.
- Filtrare pe viewport (bbox intersect, marjă 15%) înainte de bucla de
  colorare.
- Cache stradă→țară pe `primaryStreetId`, invalidat la `wme-map-data-loaded`.
- Actualizare incrementală DOM (`Map<"segId:sens", element>`, diff la
  fiecare randare) - overlay SVG + div-uri, pattern reutilizat din
  `wme-node-angle-length` (deja validat live în acest proiect), nu layer
  nativ `sdk.Map` (nefolosit/netestat încă în proiect - vezi CONTEXT.md).
- Colorare per sens (fwd/rev separate) când vitezele diferă pe cele 2
  sensuri ale unui segment - funcție nouă, nu exista în original.
- Etichetă opțională cu viteza pe fiecare sens (`showDirectionalSpeedLabels`,
  implicit OFF).
- Etichetă implicit ON cu valoarea brută pentru viteze fără corespondent
  în paletă (`showUnmatchedSpeedValue`).
- `labelMinZoom` (implicit 17) - nicio etichetă text sub acest zoom,
  indiferent de celelalte praguri, ca optimizare suplimentară cerută de
  Paul.
- Panou de setări flotant (buton "RO Speeds" lângă hartă): tipuri de drum
  cu checkbox+zoom per rând, editor de paletă per țară (adaugă/șterge
  intrări viteză→culoare, adaugă țări noi), offset/opacitate/grosime,
  opțiunile de etichete, delay-ul de randare. Fiecare rând de tip de drum
  capturează cheia road-type ca parametru de funcție (nu variabilă de
  buclă comună) - fix structural pentru bug-ul raportat de Paul în
  original ("zoom-ul se poate schimba o singură dată, apoi doar restart de
  editor deblochează").

Nu am rulat încă live scriptul complet finalizat în editor (dincolo de
probele individuale de API de mai sus, făcute înainte de scris codul) -
Paul urmează să-l instaleze în Tampermonkey și să confirme comportamentul
pe teren; posibile ajustări ulterioare, în special pe: detectarea
giratoriilor (roadType 999, nefolosit/neconfirmat), și validarea vizuală a
offsetului pe segmente foarte curbate (aproximarea de normală medie la
puncte interioare).

## 2026-09-14 - v0.2.0 (rescriere pe layer nativ, după testare live cu Paul)

Paul a instalat v0.1.0 și a testat efectiv în editor - a găsit 4 probleme
pe care testarea mea (statică + probe izolate de API) nu le prinsese:

1. Nu exista tab nativ de setări în panoul lateral "UserScripts" (se
   aștepta la unul, nu la panoul flotant livrat).
2. Linia era continuă, nu punctată/discontinuă cum ceruse.
3. Nu se afișau ambele sensuri de deplasare la testare.
4. **Bug arhitectural**: la drag pe hartă, harta se mută dar liniile
   colorate rămân fixe pe ecran (overlay `position:fixed` fără hook de
   repoziționare în timpul mișcării).

Paul a clarificat că întrebarea lui anterioară despre folosirea SDK-ului
"la maxim" era motivată explicit de performanță, și a cerut, înainte de
orice alt fix, o comparație directă: overlay DOM (varianta livrată) vs.
layer nativ `sdk.Map` (nefolosit până acum în proiect) - testat live, atât
la drag cât și la zoom-uri diferite, ca să decidem arhitectura corectă
înainte de a continua.

Sesiune live extinsă (Claude in Chrome, `waze.com/ro/editor`):

- Confirmat că `sdk.Map.addLayer`/`addFeaturesToLayer`/`removeFeaturesFromLayer`
  funcționează și că feature-urile de pe un layer nativ se repoziționează
  automat, corect, în timpul drag/pan/zoom - fără cod propriu (rezolvă
  bug-ul #4 STRUCTURAL, nu printr-un workaround de tipul "ascunde liniile
  la început de drag").
- Descoperit (după o sesiune lungă de depanare a unui fals-pozitiv "liniile
  nu se văd deloc"): `styleRules` NU suportă șabloane per-feature
  (`'${color}'`/`'{color}'` - randare invizibilă, fără eroare). Rezolvat cu
  reguli de stil statice, una per culoare distinctă din paletă
  (`buildStyleRules`/`styleSignature`).
- Confirmat `strokeDashstyle: 'dash'` - rezolvă bug-ul #2 (linie punctată).
- Confirmat `sdk.Sidebar.registerScriptTab()` - rezolvă bug-ul #1 (tab
  nativ real, nu panou flotant).
- Fixat bug-ul #3: `buildDirectionItems` desenează acum ÎNTOTDEAUNA 2 linii
  pentru un segment cu 2 sensuri, chiar dacă vitezele sunt egale (cauza
  reală: o singură linie centrată, la viteze egale, arăta vizual ca "lipsă
  un sens").
- Test drag live (900,500)→(500,300, zoom 18, Bd. Unirii): liniile au
  rămas corect poziționate pe segmente pe tot parcursul mișcării - bug #4
  confirmat rezolvat.
- Măsurat timp de randare (`performRenderPass` complet) la 2 zoom-uri
  extreme, aceeași zonă (Bd. Unirii): zoom 18 → 341 feature-uri, 3.4ms;
  zoom 16 → 2014 feature-uri (din 4858 segmente încărcate), 244.5ms.
  Ambele sub pragul de "randare o singură dată, după debounce" - nu
  afectează fluiditatea pan/zoom-ului propriu-zis. Măsurătorile la
  zoom 14/15/17/19 au rămas neterminate din cauza unei indisponibilități
  temporare a instrumentului de automatizare browser în această sesiune -
  de reluat la nevoie (vezi CONTEXT.md, secțiunea Performanță).

Rescris `wme-ro-color-speeds.user.js` la v0.2.0 pe baza acestor descoperiri
(detalii arhitecturale complete în CONTEXT.md, secțiunile dedicate). Fișier
validat sintactic (`node --check`) și livrat lui Paul.
